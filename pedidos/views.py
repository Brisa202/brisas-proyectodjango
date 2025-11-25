# pedidos/views.py
import json
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.http import HttpResponse
from django.core.files.base import ContentFile
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status, viewsets, filters
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action

from .serializers import (
    PedidoCreateSerializer,
    PedidoOutSerializer,
    PedidoDetailSerializer,
    PedidoUpdateSerializer,
)
from pedidos.services import crear_pedido_y_alquiler, cancelar_pedido
from alquileres.serializers import AlquilerSerializer
from .models import Pedido

# 🔥 IMPORTAR LAS FUNCIONES PARA GENERAR PDF
from .utils.pdf_generator import generar_presupuesto_pdf, generar_factura_pdf

# 🔥 IMPORTAR MODELOS DE PAGOS / COMPROBANTE
from pagos.models import Pago, ComprobantePago


# =========================================================
# CREAR PEDIDO
# =========================================================
class PedidoCreateView(APIView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # ============================================
        # 1. VERIFICAR CAJA ABIERTA
        # ============================================
        from caja.models import Caja
        caja_abierta = Caja.objects.filter(estado='ABIERTA').first()
        if not caja_abierta:
            return Response(
                {
                    "error": "No se pueden crear pedidos sin una caja abierta",
                    "detail": "Por favor, abre una caja antes de crear pedidos. Ve a Gestión de Caja."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # ============================================
        # 2. PREPARAR DATOS
        # ============================================
        data = request.data.copy()

        # Convertir items JSON string
        if isinstance(data.get("items"), str):
            try:
                data["items"] = json.loads(data["items"])
            except Exception:
                return Response(
                    {"detail": "Formato inválido de 'items'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        # ============================================
        # 3. VALIDAR DATOS
        # ============================================
        s = PedidoCreateSerializer(data=data)
        s.is_valid(raise_exception=True)

        # ============================================
        # 4. EXTRAER DATOS DE PAGO
        # ============================================
        senia = s.validated_data.get("senia")
        forma_pago = (s.validated_data.get("forma_pago") or "").upper()
        comprobante_url = s.validated_data.get("comprobante_url") or ""
        comprobante_file = request.FILES.get("comprobante_file")

        # Convertir monto de seña
        try:
            monto_senia = Decimal(str(senia)) if senia not in (None, "", 0) else Decimal("0")
        except (ValueError, TypeError, Exception):
            monto_senia = Decimal("0")

        # ============================================
        # 5. CREAR PEDIDO + ALQUILER
        # ============================================
        try:
            ped, alq = crear_pedido_y_alquiler(
                cliente_id=s.validated_data["cliente_id"],
                items=s.validated_data["items"],
                fecha_hora_evento=s.validated_data["fecha_hora_evento"],
                fecha_hora_devolucion=s.validated_data["fecha_hora_devolucion"],
                senia=senia,
                forma_pago=forma_pago,
                comprobante_url=comprobante_url,
                comprobante_file=comprobante_file,
            )
        except ValidationError as e:
            mensajes = getattr(e, "messages", None) or getattr(e, "message_list", None)
            detail = mensajes[0] if mensajes else str(e)

            return Response(
                {
                    "error": "Error al crear el pedido",
                    "detail": detail,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # ============================================
        # 6. COMPLETAR GARANTÍA
        # ============================================
        for field in [
            "garantia_monto",
            "garantia_tipo",
            "garantia_estado",
            "garantia_dni_url",
            "garantia_serv_url",
            "garantia_otro_url",
        ]:
            val = s.validated_data.get(field, None)
            if val not in (None, ""):
                setattr(ped, field, val)

        # Archivos garantía
        files = {
            "garantia_dni_file": request.FILES.get("garantia_dni_file"),
            "garantia_serv_file": request.FILES.get("garantia_serv_file"),
            "garantia_otro_file": request.FILES.get("garantia_otro_file"),
        }
        for model_field, f in files.items():
            if f:
                setattr(ped, model_field, f)

        # ============================================
        # 7. ENTREGA Y FLETE
        # ============================================
        ped.tipo_entrega = s.validated_data.get("tipo_entrega", "retiro")
        ped.direccion_evento = s.validated_data.get("direccion_evento", "")
        ped.referencia_entrega = s.validated_data.get("referencia_entrega", "")
        ped.costo_flete = s.validated_data.get("costo_flete", 0)

        ped.save()

        # ============================================
        # 8. VALIDAR Y REGISTRAR SEÑA EN MODELO PAGO
        # ============================================
        if "TRANS" in forma_pago:
            metodo_pago = "TRANSFERENCIA"
        else:
            metodo_pago = "EFECTIVO"

        if monto_senia > ped.total_a_pagar:
            return Response(
                {
                    "error": "La seña no puede ser mayor al total a pagar",
                    "detail": f"Total a pagar: ${ped.total_a_pagar}, Seña: ${monto_senia}",
                    "pedido_id": ped.id
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if monto_senia > 0:
            pago_senia = Pago.objects.create(
                pedido=ped,
                cliente=ped.cliente,
                caja=caja_abierta,
                tipo_pago="SENIA",
                sentido="INGRESO",
                monto=monto_senia,
                metodo_pago=metodo_pago,
                comprobante_pago=comprobante_url,
                notas="Seña registrada al crear el pedido",
            )

            ComprobantePago.objects.create(
                pago=pago_senia,
                tipo_pago=pago_senia.tipo_pago,
                tipo_pago_display=pago_senia.get_tipo_pago_display(),
                sentido=pago_senia.sentido,
                monto=pago_senia.monto,
                metodo_pago=pago_senia.metodo_pago,
                metodo_pago_display=dict(Pago.METODOS).get(pago_senia.metodo_pago, pago_senia.metodo_pago),
                comprobante_referencia=pago_senia.comprobante_pago,
                notas=pago_senia.notas or "",
                cliente_nombre=str(ped.cliente),
                cliente_documento=getattr(ped.cliente, "dni", "") or "",
                cliente_telefono=getattr(ped.cliente, "telefono", "") or "",
                cliente_email=getattr(ped.cliente, "email", "") or "",
                cliente_domicilio=getattr(ped.cliente, "direccion", "") or "",
                pedido_id=ped.id,
                fecha_evento=ped.fecha_hora_evento.date() if ped.fecha_hora_evento else None,
                fecha_devolucion=ped.fecha_hora_devolucion.date() if ped.fecha_hora_devolucion else None,
                tipo_servicio="Retiro en local" if ped.tipo_entrega == "retiro" else "Envío a domicilio",
                estado_pedido=ped.estado,
                subtotal_productos=ped.total,
                total_servicio=ped.costo_flete,
                senia_pagada=ped.total_pagos,
                saldo_pendiente=ped.saldo_pendiente,
                garantia_monto=ped.garantia_monto,
            )

        # ============================================
        # 9. RETORNAR RESPUESTA
        # ============================================
        return Response(
            {
                "pedido": PedidoDetailSerializer(
                    ped, context={"request": request}
                ).data,
                "alquiler": AlquilerSerializer(
                    alq, context={"request": request}
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


# =========================================================
# REGISTRAR PAGO ADICIONAL
# =========================================================
class PedidoRegistrarPagoView(APIView):
    """
    Endpoint para registrar pagos adicionales a un pedido.
    
    POST /api/pedidos/{id}/registrar-pago/
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        from caja.models import Caja

        try:
            pedido = Pedido.objects.get(pk=pk)
        except Pedido.DoesNotExist:
            return Response(
                {"error": "Pedido no encontrado"},
                status=status.HTTP_404_NOT_FOUND
            )

        caja_abierta = Caja.objects.filter(estado='ABIERTA').first()
        if not caja_abierta:
            return Response(
                {
                    "error": "No hay una caja abierta",
                    "detail": "Debes abrir una caja para registrar pagos"
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        tipo_pago = request.data.get("tipo_pago")
        monto = request.data.get("monto")
        metodo_pago = request.data.get("metodo_pago", "EFECTIVO")
        comprobante = request.data.get("comprobante_pago", "")
        notas = request.data.get("notas", "")

        if not tipo_pago or tipo_pago not in ["SALDO", "GARANTIA"]:
            return Response(
                {"error": "tipo_pago debe ser 'SALDO' o 'GARANTIA'"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            monto = Decimal(str(monto))
            if monto <= 0:
                raise ValueError
        except (ValueError, TypeError):
            return Response(
                {"error": "El monto debe ser un número positivo"},
                status=status.HTTP_400_BAD_REQUEST
            )

        if tipo_pago == "SALDO":
            if monto > pedido.saldo_pendiente:
                return Response(
                    {
                        "error": "El monto excede el saldo pendiente del pedido",
                        "saldo_pendiente": str(pedido.saldo_pendiente),
                        "monto_recibido": str(monto)
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )
        elif tipo_pago == "GARANTIA":
            if monto > pedido.garantia_saldo_pendiente:
                return Response(
                    {
                        "error": "El monto excede el saldo pendiente de la garantía",
                        "garantia_pendiente": str(pedido.garantia_saldo_pendiente),
                        "monto_recibido": str(monto)
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

        pago = Pago.objects.create(
            pedido=pedido,
            cliente=pedido.cliente,
            caja=caja_abierta,
            tipo_pago=tipo_pago,
            sentido="INGRESO",
            monto=monto,
            metodo_pago=metodo_pago,
            comprobante_pago=comprobante,
            notas=notas or f"Pago de {tipo_pago.lower()} registrado manualmente"
        )

        comprobante_pago = ComprobantePago.objects.create(
            pago=pago,
            tipo_pago=pago.tipo_pago,
            tipo_pago_display=pago.get_tipo_pago_display(),
            sentido=pago.sentido,
            monto=pago.monto,
            metodo_pago=pago.metodo_pago,
            metodo_pago_display=dict(Pago.METODOS).get(pago.metodo_pago, pago.metodo_pago),
            comprobante_referencia=pago.comprobante_pago,
            notas=pago.notas or "",
            cliente_nombre=str(pedido.cliente),
            cliente_documento=getattr(pedido.cliente, "dni", "") or "",
            cliente_telefono=getattr(pedido.cliente, "telefono", "") or "",
            cliente_email=getattr(pedido.cliente, "email", "") or "",
            cliente_domicilio=getattr(pedido.cliente, "direccion", "") or "",
            pedido_id=pedido.id,
            fecha_evento=pedido.fecha_hora_evento.date() if pedido.fecha_hora_evento else None,
            fecha_devolucion=pedido.fecha_hora_devolucion.date() if pedido.fecha_hora_devolucion else None,
            tipo_servicio="Retiro en local" if pedido.tipo_entrega == "retiro" else "Envío a domicilio",
            estado_pedido=pedido.estado,
            subtotal_productos=pedido.total,
            total_servicio=pedido.costo_flete,
            senia_pagada=pedido.total_pagos,
            saldo_pendiente=pedido.saldo_pendiente,
            garantia_monto=pedido.garantia_monto,
        )

        if tipo_pago == "GARANTIA" and pedido.garantia_saldo_pendiente == 0:
            pedido.garantia_estado = "recibida"
            pedido.save()

        return Response(
            {
                "success": True,
                "pago_id": pago.id_pago,
                "comprobante_id": comprobante_pago.id_comprobante,
                "mensaje": f"Pago de ${monto} registrado correctamente",
                "saldo_pendiente": str(pedido.saldo_pendiente),
                "garantia_pendiente": str(pedido.garantia_saldo_pendiente),
                "saldo_total_pendiente": str(pedido.saldo_total_pendiente),
                "pedido": PedidoDetailSerializer(pedido, context={"request": request}).data
            },
            status=status.HTTP_201_CREATED
        )


# =========================================================
# CANCELAR PEDIDO
# =========================================================
class PedidoCancelarView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        ped = cancelar_pedido(pk)
        return Response(
            PedidoDetailSerializer(ped, context={"request": request}).data
        )


# =========================================================
# CRUD COMPLETO DE PEDIDOS
# =========================================================
class PedidoViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    queryset = (
        Pedido.objects
        .select_related("cliente")
        .prefetch_related("detalles__producto", "pagos")
        .order_by("-id")
    )

    filter_backends = [filters.OrderingFilter, filters.SearchFilter]
    ordering_fields = ["id", "fecha_hora_evento", "fecha_hora_devolucion", "creado_en"]
    search_fields = ["cliente__nombre", "cliente__apellido", "estado"]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return PedidoDetailSerializer
        elif self.action in ("update", "partial_update"):
            return PedidoUpdateSerializer
        return PedidoOutSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["request"] = self.request
        return context

    def update(self, request, *args, **kwargs):
        return self._actualizar_y_devolver_detalle(
            request, partial=False, *args, **kwargs
        )

    def partial_update(self, request, *args, **kwargs):
        return self._actualizar_y_devolver_detalle(
            request, partial=True, *args, **kwargs
        )

    def _actualizar_y_devolver_detalle(self, request, partial, *args, **kwargs):
        instance = self.get_object()
        serializer = PedidoUpdateSerializer(
            instance, data=request.data, partial=partial
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        detalle = PedidoDetailSerializer(
            instance, context={"request": request}
        ).data
        return Response(detalle, status=status.HTTP_200_OK)

    def destroy(self, request, *args, **kwargs):
        pedido = self.get_object()

        if not pedido.can_delete():
            return Response(
                {
                    "detail": "Este pedido no puede eliminarse. Solo los pedidos cancelados o entregados pueden borrarse."
                },
                status=status.HTTP_405_METHOD_NOT_ALLOWED,
            )

        pedido_id = pedido.id
        pedido.delete()
        return Response(
            {"detail": f"Pedido #{pedido_id} eliminado correctamente."},
            status=status.HTTP_204_NO_CONTENT,
        )

    # =========================================================
    # 🔥 VERIFICAR SI EXISTE COMPROBANTE (MEJORADO)
    # =========================================================
    @action(detail=True, methods=['GET'], url_path='verificar-comprobante')
    def verificar_comprobante(self, request, pk=None):
        """
        Verifica si ya existe un comprobante generado para este pedido.
        
        GET /api/pedidos/{id}/verificar-comprobante/
        """
        try:
            pedido = self.get_object()
            
            # Determinar tipo según estado
            if pedido.estado == 'pendiente':
                tipo_doc = "PRESUPUESTO"
            elif pedido.estado in ('confirmado', 'entregado'):
                tipo_doc = "FACTURA"
            else:
                return Response({
                    "existe": False,
                    "mensaje": "Este pedido no puede tener comprobante en su estado actual",
                    "estado_pedido": pedido.estado
                })
            
            # Buscar último pago
            pago = pedido.pagos.order_by('-fecha_pago').first()
            if not pago:
                return Response({
                    "existe": False,
                    "tipo_documento": tipo_doc,
                    "mensaje": "No hay pagos registrados"
                })
            
            # Buscar comprobante
            comprobante = ComprobantePago.objects.filter(pago=pago).first()
            
            if comprobante:
                return Response({
                    "existe": True,
                    "comprobante_id": comprobante.id_comprobante,
                    "numero_comprobante": comprobante.numero_comprobante,
                    "fecha_emision": comprobante.fecha_emision,
                    "tipo_documento": tipo_doc
                })
            else:
                return Response({
                    "existe": False,
                    "tipo_documento": tipo_doc,
                    "mensaje": "No se ha generado comprobante"
                })
                
        except Exception as e:
            return Response(
                {"error": f"Error: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    # =========================================================
    # 🔥 VER DOCUMENTO EN NAVEGADOR (NUEVO)
    # =========================================================
    @action(detail=True, methods=['GET'], url_path='ver-documento')
    def ver_documento(self, request, pk=None):
        """
        Abre el PDF en el navegador sin descargarlo.
        Solo funciona si ya existe un comprobante.
        
        GET /api/pedidos/{id}/ver-documento/
        """
        try:
            pedido = self.get_object()
            
            if pedido.estado not in ['pendiente', 'confirmado', 'entregado']:
                return Response(
                    {"error": "Estado no permite ver documento"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Buscar comprobante existente
            pago = pedido.pagos.order_by('-fecha_pago').first()
            if not pago:
                return Response(
                    {"error": "No hay pagos registrados"},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            comprobante = ComprobantePago.objects.filter(pago=pago).first()
            if not comprobante:
                return Response(
                    {"error": "No existe documento generado. Genera uno primero."},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Generar PDF
            if pedido.estado == 'pendiente':
                pdf_buffer = generar_presupuesto_pdf(pedido)
                filename = f'presupuesto_{pedido.id}.pdf'
            else:
                pdf_buffer = generar_factura_pdf(pedido)
                filename = f'factura_{pedido.id}.pdf'
            
            # Respuesta INLINE (se abre en navegador)
            response = HttpResponse(pdf_buffer, content_type='application/pdf')
            response['Content-Disposition'] = f'inline; filename="{filename}"'
            response['X-Comprobante-ID'] = str(comprobante.id_comprobante)
            
            return response
            
        except Exception as e:
            return Response(
                {"error": f"Error al mostrar PDF: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    # =========================================================
    # 🔥 DESCARGAR DOCUMENTO (MEJORADO)
    # =========================================================
    @action(detail=True, methods=['GET'], url_path='descargar-documento')
    def descargar_documento(self, request, pk=None):
        """
        Genera y descarga PDF según estado:
        - PENDIENTE → Presupuesto
        - CONFIRMADO/ENTREGADO → Factura
        
        Query params:
        - ?force=true : Regenera aunque ya exista
        """
        try:
            pedido = self.get_object()
            
            # Determinar tipo
            if pedido.estado == 'pendiente':
                tipo_doc = "PRESUPUESTO"
                filename = f'presupuesto_{pedido.id}.pdf'
            elif pedido.estado in ('confirmado', 'entregado'):
                tipo_doc = "FACTURA"
                filename = f'factura_{pedido.id}.pdf'
            else:
                return Response(
                    {"error": "Solo PENDIENTE, CONFIRMADO o ENTREGADO"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            force = request.query_params.get('force', 'false').lower() == 'true'
            
            # Buscar comprobante existente
            pago = pedido.pagos.order_by('-fecha_pago').first()
            comprobante = None
            
            if pago:
                comprobante = ComprobantePago.objects.filter(pago=pago).first()
            
            # Si existe y NO se fuerza → retornar info
            if comprobante and not force:
                return Response({
                    "ya_existe": True,
                    "comprobante_id": comprobante.id_comprobante,
                    "numero": comprobante.numero_comprobante,
                    "fecha": comprobante.fecha_emision,
                    "tipo": tipo_doc,
                    "mensaje": f"{tipo_doc} ya existe. Usa ?force=true para regenerar."
                })
            
            # Generar PDF
            if pedido.estado == 'pendiente':
                pdf_buffer = generar_presupuesto_pdf(pedido)
            else:
                pdf_buffer = generar_factura_pdf(pedido)
            
            # Crear/actualizar comprobante
            if pago:
                comprobante, created = ComprobantePago.objects.get_or_create(
                    pago=pago,
                    defaults={
                        "tipo_pago": pago.tipo_pago,
                        "tipo_pago_display": pago.get_tipo_pago_display(),
                        "sentido": pago.sentido,
                        "monto": pago.monto,
                        "metodo_pago": pago.metodo_pago,
                        "metodo_pago_display": dict(Pago.METODOS).get(pago.metodo_pago, ""),
                        "comprobante_referencia": pago.comprobante_pago,
                        "notas": pago.notas or "",
                        "cliente_nombre": str(pedido.cliente),
                        "cliente_documento": getattr(pedido.cliente, "dni", "") or "",
                        "cliente_telefono": getattr(pedido.cliente, "telefono", "") or "",
                        "cliente_email": getattr(pedido.cliente, "email", "") or "",
                        "cliente_domicilio": getattr(pedido.cliente, "direccion", "") or "",
                        "pedido_id": pedido.id,
                        "fecha_evento": pedido.fecha_hora_evento.date() if pedido.fecha_hora_evento else None,
                        "fecha_devolucion": pedido.fecha_hora_devolucion.date() if pedido.fecha_hora_devolucion else None,
                        "tipo_servicio": "Retiro en local" if pedido.tipo_entrega == "retiro" else "Envío a domicilio",
                        "estado_pedido": pedido.estado,
                        "subtotal_productos": pedido.total,
                        "total_servicio": pedido.costo_flete,
                        "senia_pagada": pedido.total_pagos,
                        "saldo_pendiente": pedido.saldo_pendiente,
                        "garantia_monto": pedido.garantia_monto,
                        "observaciones": f"{tipo_doc} generado para pedido #{pedido.id}"
                    }
                )
                
                if not created and force:
                    # Actualizar si se forzó regeneración
                    comprobante.fecha_emision = timezone.now()
                    comprobante.estado_pedido = pedido.estado
                    comprobante.senia_pagada = pedido.total_pagos
                    comprobante.saldo_pendiente = pedido.saldo_pendiente
                    comprobante.observaciones = f"{tipo_doc} regenerado"
                    comprobante.save()
            
            # Respuesta ATTACHMENT (descarga)
            response = HttpResponse(pdf_buffer, content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            
            if comprobante:
                response['X-Comprobante-ID'] = str(comprobante.id_comprobante)
                response['X-Creado-Nuevo'] = 'true' if created else 'false'
            
            return response
            
        except Exception as e:
            import traceback
            print("❌ ERROR AL GENERAR PDF:")
            print(traceback.format_exc())
            
            return Response(
                {"error": f"Error: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
