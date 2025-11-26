from rest_framework import viewsets, filters, status
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.decorators import action
from django.utils import timezone
from django.db import IntegrityError

from .models import Entrega, DetEntrega, Devolucion, DetalleDevolucion
from .serializers import (
    EntregaSerializer,
    EntregaDetailSerializer,
    DetEntregaSerializer,
    DevolucionSerializer,
    DevolucionCreateSerializer,
    DetalleDevolucionSerializer,
)


class EntregaViewSet(viewsets.ModelViewSet):
    queryset = Entrega.objects.select_related('alquiler', 'responsable_principal')
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['direccion', 'alquiler__cliente', 'alquiler__cliente_fk__nombre']
    ordering_fields = ['fecha_hora_entrega', 'creado_en']
    ordering = ['-fecha_hora_entrega']

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return EntregaDetailSerializer
        return EntregaSerializer

    def get_permissions(self):
        # listar / ver detalle: cualquier autenticado
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated()]
        # crear / editar / borrar: solo admin
        return [IsAdminUser()]

    def get_queryset(self):
        qs = super().get_queryset()
        estado = self.request.query_params.get('estado')
        alquiler_id = self.request.query_params.get('alquiler')
        tipo_operacion = self.request.query_params.get('tipo_operacion')
        
        if estado:
            qs = qs.filter(estado_entrega=estado)
        if alquiler_id:
            qs = qs.filter(alquiler_id=alquiler_id)
        if tipo_operacion:
            qs = qs.filter(tipo_operacion=tipo_operacion)
            
        return qs

    def create(self, request, *args, **kwargs):
        alquiler_id = request.data.get('alquiler_id')
        
        # Verificar si ya existe una entrega para este alquiler
        if alquiler_id and Entrega.objects.filter(alquiler_id=alquiler_id).exists():
            return Response(
                {
                    'error': 'Ya existe una entrega/retiro registrado para este alquiler.',
                    'detail': f'El alquiler #{alquiler_id} ya tiene una operación asociada.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # 🔹 NUEVO: Capturar error de fecha/hora duplicada
        try:
            return super().create(request, *args, **kwargs)
        except IntegrityError as e:
            if 'unique_fecha_hora_entrega' in str(e):
                return Response(
                    {
                        'error': 'Conflicto de horario',
                        'detail': 'Ya existe una entrega/retiro programada para esta fecha y hora. Por favor selecciona otro horario.',
                        'field': 'fecha_hora_entrega'
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )
            raise
    
    def update(self, request, *args, **kwargs):
        # 🔹 NUEVO: También capturar error en actualización
        try:
            return super().update(request, *args, **kwargs)
        except IntegrityError as e:
            if 'unique_fecha_hora_entrega' in str(e):
                return Response(
                    {
                        'error': 'Conflicto de horario',
                        'detail': 'Ya existe una entrega/retiro programada para esta fecha y hora. Por favor selecciona otro horario.',
                        'field': 'fecha_hora_entrega'
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )
            raise
    
    @action(detail=False, methods=['get'])
    def por_tipo(self, request):
        """
        GET /api/entregas/por_tipo/?tipo=entrega
        GET /api/entregas/por_tipo/?tipo=retiro
        Obtener entregas o retiros agrupados
        """
        tipo = request.query_params.get('tipo', 'entrega')
        qs = self.get_queryset().filter(tipo_operacion=tipo)
        serializer = self.get_serializer(qs, many=True)
        return Response({
            'tipo': tipo,
            'total': qs.count(),
            'resultados': serializer.data
        })
    
    @action(detail=False, methods=['get'])
    def pendientes(self, request):
        """
        GET /api/entregas/pendientes/
        Obtener todas las entregas/retiros pendientes
        """
        qs = self.get_queryset().filter(
            estado_entrega__in=['pendiente', 'en_camino']
        )
        serializer = self.get_serializer(qs, many=True)
        return Response({
            'total': qs.count(),
            'resultados': serializer.data
        })
    
    # 🔹 NUEVO: Endpoint para obtener horarios ocupados
    @action(detail=False, methods=['get'])
    def horarios_ocupados(self, request):
        """
        GET /api/entregas/horarios_ocupados/?fecha=2024-01-15
        Devuelve lista de horarios ocupados para una fecha específica
        """
        fecha = request.query_params.get('fecha')
        if not fecha:
            return Response(
                {'error': 'Debe proporcionar el parámetro "fecha"'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        entregas = Entrega.objects.filter(
            fecha_hora_entrega__date=fecha
        ).values_list('fecha_hora_entrega', flat=True)
        
        return Response({
            'fecha': fecha,
            'horarios_ocupados': list(entregas)
        })


class DetEntregaViewSet(viewsets.ModelViewSet):
    queryset = DetEntrega.objects.select_related('entrega', 'empleado')
    serializer_class = DetEntregaSerializer
    permission_classes = [IsAdminUser]


def _puede_operar_entrega(user, entrega: Entrega):
    """
    Devuelve True si user es admin o es el empleado responsable_principal.
    """
    if user.is_staff or user.is_superuser:
        return True
    empleado = getattr(user, 'empleado', None)
    return bool(
        empleado and entrega.responsable_principal_id == empleado.id_empleados
    )


class EntregaEnCaminoView(APIView):
    """
    POST /api/entregas/<id>/en-camino/
    Cambia estado a 'en_camino'.
    Solo admin o chofer responsable.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            entrega = Entrega.objects.get(pk=pk)
        except Entrega.DoesNotExist:
            return Response(
                {"detail": "Entrega no encontrada."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not _puede_operar_entrega(request.user, entrega):
            return Response(
                {"detail": "No tenés permisos para actualizar esta entrega."},
                status=status.HTTP_403_FORBIDDEN,
            )

        entrega.estado_entrega = 'en_camino'
        entrega.save(update_fields=['estado_entrega'])

        return Response(
            {
                "detail": "Entrega marcada como 'en camino'.",
                "estado_entrega": entrega.estado_entrega,
            },
            status=status.HTTP_200_OK,
        )


class EntregaConfirmarView(APIView):
    """
    POST /api/entregas/<id>/confirmar/
    Marca estado_entrega='entregado' y setea fecha_hora_entrega_real=ahora.
    Solo admin o chofer responsable.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            entrega = Entrega.objects.get(pk=pk)
        except Entrega.DoesNotExist:
            return Response(
                {"detail": "Entrega no encontrada."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not _puede_operar_entrega(request.user, entrega):
            return Response(
                {"detail": "No tenés permisos para confirmar esta entrega."},
                status=status.HTTP_403_FORBIDDEN,
            )

        entrega.estado_entrega = 'entregado'
        entrega.fecha_hora_entrega_real = timezone.now()
        entrega.save(update_fields=['estado_entrega', 'fecha_hora_entrega_real'])

        return Response(
            {
                "detail": "Entrega marcada como entregada.",
                "estado_entrega": entrega.estado_entrega,
                "fecha_hora_entrega_real": entrega.fecha_hora_entrega_real,
            },
            status=status.HTTP_200_OK,
        )


# ============== VIEWS PARA DEVOLUCIÓN ==============

class DevolucionViewSet(viewsets.ModelViewSet):
    queryset = Devolucion.objects.select_related('alquiler').prefetch_related('detalles')
    serializer_class = DevolucionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_permissions(self):
        # Solo admin puede crear/editar/borrar
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminUser()]
        return [IsAuthenticated()]
    
    def get_queryset(self):
        qs = super().get_queryset()
        alquiler_id = self.request.query_params.get('alquiler')
        if alquiler_id:
            qs = qs.filter(alquiler_id=alquiler_id)
        return qs
    
    def create(self, request, *args, **kwargs):
        serializer = DevolucionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        # Verificar que no exista ya una devolución para este alquiler
        alquiler_id = serializer.validated_data['alquiler_id']
        if Devolucion.objects.filter(alquiler_id=alquiler_id).exists():
            return Response(
                {
                    'error': 'Ya existe una devolución registrada para este alquiler.',
                    'detail': f'El alquiler #{alquiler_id} ya tiene una devolución asociada.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        devolucion = serializer.save()
        
        # Devolver con el serializer completo
        output_serializer = DevolucionSerializer(devolucion)
        return Response(output_serializer.data, status=status.HTTP_201_CREATED)


class DetalleDevolucionViewSet(viewsets.ModelViewSet):
    queryset = DetalleDevolucion.objects.select_related('devolucion', 'producto')
    serializer_class = DetalleDevolucionSerializer
    permission_classes = [IsAdminUser]




        