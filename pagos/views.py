# pagos/views.py

from io import BytesIO
from datetime import datetime

from django.http import HttpResponse
from django.db.models import Sum, Count
from django.utils import timezone

from rest_framework.viewsets import ModelViewSet
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated

from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4

from .models import Pago, ComprobantePago
from .serializers import (
    PagoSerializer,
    ComprobantePagoSerializer,
    ComprobantePagoCreateSerializer,
)

# 🔹 IMPORTAMOS LOS SERIALIZERS DETALLADOS
from pedidos.serializers import PedidoDetailSerializer
from alquileres.serializers import AlquilerSerializer

# 🔥 IMPORTAR LA FUNCIÓN PARA GENERAR PDF MODERNO
from .utils.pdf_generator import generar_comprobante_pdf


# ========================================================================
# 🔹 VIEWSET DE PAGOS
# ========================================================================

class PagoViewSet(ModelViewSet):
    serializer_class = PagoSerializer

    # -----------------------------------------------------
    # FILTRADO POR QUERY PARAMS (flexible)
    # -----------------------------------------------------
    def get_queryset(self):
        qs = Pago.objects.all().order_by("-fecha_pago")

        # Aceptar tanto "pedido" como "pedido_id"
        pedido_id = (
            self.request.query_params.get("pedido_id")
            or self.request.query_params.get("pedido")
        )
        # Aceptar "alquiler" o "alquiler_id"
        alquiler_id = (
            self.request.query_params.get("alquiler_id")
            or self.request.query_params.get("alquiler")
        )
        # Aceptar "incidente" o "incidente_id"
        incidente_id = (
            self.request.query_params.get("incidente_id")
            or self.request.query_params.get("incidente")
        )

        if pedido_id:
            qs = qs.filter(pedido_id=pedido_id)

        if alquiler_id:
            qs = qs.filter(alquiler_id=alquiler_id)

        if incidente_id:
            qs = qs.filter(incidente_id=incidente_id)

        return qs

    # -----------------------------
    # CREACIÓN PERSONALIZADA
    # -----------------------------
def create(self, request, *args, **kwargs):
    """
    🔥 Crea el pago Y genera el comprobante automáticamente
    """
    data = request.data.copy()
    tipo_pago = data.get("tipo_pago")

    TIPOS_EGRESO = {
        "DEVOLUCION_GARANTIA",
        "APLICACION_GARANTIA",
        "COMPRA_INSUMOS",
        "PAGO_TRABAJADORES",
        "SERVICIOS",
        "MANTENIMIENTO",
        "OTRO_EGRESO",
    }

    TIPOS_INGRESO = {
        "SENIA",
        "SALDO",
        "GARANTIA",
        "DEVOLUCION_TARDIA",
        "ALQUILER",
        "OTRO_INGRESO",
    }

    # SENTIDO
    if tipo_pago in TIPOS_INGRESO:
        data["sentido"] = "INGRESO"
    elif tipo_pago in TIPOS_EGRESO:
        data["sentido"] = "EGRESO"
    else:
        return Response(
            {"error": "Tipo de pago inválido."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Ajuste de monto
    try:
        monto = float(data.get("monto", 0))
    except Exception:
        return Response(
            {"error": "Monto inválido"}, status=status.HTTP_400_BAD_REQUEST
        )

    if data["sentido"] == "EGRESO":
        data["monto"] = -abs(monto)
    if data["sentido"] == "INGRESO":
        data["monto"] = abs(monto)

    # Crear pago
    serializer = self.get_serializer(data=data)
    serializer.is_valid(raise_exception=True)
    self.perform_create(serializer)

    # 🔹 Pago recién creado
    pago = serializer.instance

    # 🔥 GENERAR COMPROBANTE AUTOMÁTICAMENTE
    comprobante = None
    try:
        comprobante_serializer = ComprobantePagoCreateSerializer(
            data={"pago_id": pago.id_pago}
        )
        if comprobante_serializer.is_valid(raise_exception=True):
            comprobante = comprobante_serializer.save()
            # ✅ Aquí se quitó el print
    except Exception:
        # ⚠️ Aquí se quitó el print, no queremos mostrar errores en consola
        pass

    # 🔹 Armamos respuesta con:
    #    - el pago
    #    - el comprobante generado (si existe)
    #    - y, si existe, el pedido / alquiler actualizados
    payload = {
        "pago": PagoSerializer(pago, context={"request": request}).data
    }

    if comprobante:
        payload["comprobante"] = ComprobantePagoSerializer(comprobante).data

    if pago.pedido:
        payload["pedido"] = PedidoDetailSerializer(
            pago.pedido,
            context={"request": request},
        ).data

    if pago.alquiler:
        payload["alquiler"] = AlquilerSerializer(
            pago.alquiler,
            context={"request": request},
        ).data

    return Response(payload, status=status.HTTP_201_CREATED)


    # -----------------------------
    # PAGOS POR PEDIDO
    # -----------------------------
    @action(detail=False, methods=["GET"])
    def por_pedido(self, request):
        pedido_id = request.query_params.get("pedido_id")

        if not pedido_id:
            return Response(
                {"error": "Debe enviar pedido_id."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pagos = Pago.objects.filter(pedido_id=pedido_id).order_by("-fecha_pago")
        serializer = self.get_serializer(pagos, many=True)
        return Response(serializer.data)

    # -----------------------------
    # PAGOS POR ALQUILER
    # -----------------------------
    @action(detail=False, methods=["GET"])
    def por_alquiler(self, request):
        alquiler_id = request.query_params.get("alquiler_id")

        if not alquiler_id:
            return Response(
                {"error": "Debe enviar alquiler_id."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pagos = Pago.objects.filter(alquiler_id=alquiler_id).order_by("-fecha_pago")
        serializer = self.get_serializer(pagos, many=True)
        return Response(serializer.data)

    # -----------------------------
    # PAGOS POR INCIDENTE
    # -----------------------------
    @action(detail=False, methods=["GET"])
    def por_incidente(self, request):
        incidente_id = request.query_params.get("incidente_id")

        if not incidente_id:
            return Response(
                {"error": "Debe enviar incidente_id."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pagos = Pago.objects.filter(incidente_id=incidente_id).order_by("-fecha_pago")
        serializer = self.get_serializer(pagos, many=True)
        return Response(serializer.data)

    # -----------------------------
    # RESUMEN
    # -----------------------------
    @action(detail=False, methods=["GET"])
    def resumen(self, request):
        ingresos = (
            Pago.objects.filter(sentido="INGRESO").aggregate(total=Sum("monto"))["total"]
            or 0
        )
        egresos = (
            Pago.objects.filter(sentido="EGRESO").aggregate(total=Sum("monto"))["total"]
            or 0
        )

        return Response(
            {
                "ingresos": ingresos,
                "egresos": abs(egresos),
                "balance": ingresos + egresos,
            }
        )


# ========================================================================
# 🔥 VIEWSET: COMPROBANTES
# ========================================================================

class ComprobanteViewSet(ModelViewSet):
    """
    ViewSet para gestionar comprobantes de pago.
    Permite listar, ver detalles, filtrar y descargar PDF.
    """

    queryset = ComprobantePago.objects.all()
    serializer_class = ComprobantePagoSerializer
    http_method_names = ["get", "post"]  # Solo lectura y creación manual si se necesita
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        """
        Filtros disponibles via query params:
        - ?fecha_desde=2024-01-01
        - ?fecha_hasta=2024-12-31
        - ?sentido=INGRESO / EGRESO
        - ?cliente_nombre=Juan
        - ?alquiler_id=123
        - ?pedido_id=456
        """
        qs = (
            ComprobantePago.objects.all()
            .select_related("pago")
            .order_by("-fecha_emision")
        )

        # Filtro por fecha
        fecha_desde = self.request.query_params.get("fecha_desde")
        fecha_hasta = self.request.query_params.get("fecha_hasta")

        if fecha_desde:
            try:
                fecha_desde_dt = datetime.strptime(fecha_desde, "%Y-%m-%d")
                qs = qs.filter(fecha_emision__gte=fecha_desde_dt)
            except ValueError:
                pass

        if fecha_hasta:
            try:
                fecha_hasta_dt = datetime.strptime(fecha_hasta, "%Y-%m-%d")
                # Incluir todo el día
                fecha_hasta_dt = fecha_hasta_dt.replace(
                    hour=23, minute=59, second=59
                )
                qs = qs.filter(fecha_emision__lte=fecha_hasta_dt)
            except ValueError:
                pass

        # Filtro por sentido (INGRESO/EGRESO)
        sentido = self.request.query_params.get("sentido")
        if sentido in ["INGRESO", "EGRESO"]:
            qs = qs.filter(sentido=sentido)

        # Filtro por cliente
        cliente_nombre = self.request.query_params.get("cliente_nombre")
        if cliente_nombre:
            qs = qs.filter(cliente_nombre__icontains=cliente_nombre)

        # Filtro por alquiler
        alquiler_id = self.request.query_params.get("alquiler_id")
        if alquiler_id:
            qs = qs.filter(alquiler_id=alquiler_id)

        # Filtro por pedido
        pedido_id = self.request.query_params.get("pedido_id")
        if pedido_id:
            qs = qs.filter(pedido_id=pedido_id)

        return qs

    @action(detail=False, methods=["GET"])
    def estadisticas(self, request):
        """
        Retorna estadísticas de comprobantes según filtros aplicados.

        Ejemplo:
        GET /api/comprobantes/estadisticas/?fecha_desde=2024-01-01&fecha_hasta=2024-12-31
        """
        qs = self.get_queryset()

        # Total de comprobantes
        total_comprobantes = qs.count()

        # Total por sentido
        ingresos_stats = qs.filter(sentido="INGRESO").aggregate(
            total=Sum("monto"), count=Count("id_comprobante")
        )

        egresos_stats = qs.filter(sentido="EGRESO").aggregate(
            total=Sum("monto"), count=Count("id_comprobante")
        )

        total_ingresos = float(ingresos_stats["total"] or 0)
        total_egresos = float(egresos_stats["total"] or 0)

        return Response(
            {
                "total_comprobantes": total_comprobantes,
                "ingresos": {
                    "total": total_ingresos,
                    "cantidad": ingresos_stats["count"],
                },
                "egresos": {
                    "total": total_egresos,
                    "cantidad": egresos_stats["count"],
                },
                "balance": total_ingresos - total_egresos,
            }
        )

    # -----------------------------
    # DESCARGAR PDF CON DISEÑO MODERNO
    # -----------------------------
    @action(detail=True, methods=["GET"])
    def descargar_pdf(self, request, pk=None):
        """
        Devuelve el comprobante en PDF con diseño moderno.

        Uso: GET /api/comprobantes/{id}/descargar_pdf/
        """
        try:
            comprobante = self.get_object()
            
            # Generar el PDF con diseño moderno
            pdf_buffer = generar_comprobante_pdf(comprobante)
            
            # Crear la respuesta HTTP
            response = HttpResponse(pdf_buffer, content_type='application/pdf')
            response['Content-Disposition'] = (
                f'attachment; filename="comprobante_{comprobante.numero_comprobante}.pdf"'
            )
            
            return response
            
        except Exception as e:
            return Response(
                {"error": f"Error al generar PDF: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    # -----------------------------
    # CREAR COMPROBANTE MANUAL
    # -----------------------------
    def create(self, request, *args, **kwargs):
        """
        Permite crear un comprobante manualmente si es necesario.
        Normalmente se generan automáticamente al crear pagos.
        """
        pago_id = request.data.get("pago_id")
        if not pago_id:
            return Response(
                {"error": "Debe proporcionar pago_id"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = ComprobantePagoCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comprobante = serializer.save()

        output_serializer = self.get_serializer(comprobante)
        return Response(output_serializer.data, status=status.HTTP_201_CREATED)
