from rest_framework import serializers
from .models import Entrega, DetEntrega, Devolucion, DetalleDevolucion
from alquileres.models import Alquiler
from empleados.models import Empleado


class EmpleadoSimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Empleado
        fields = ('id_empleados', 'nombre', 'apellido')


class DetEntregaSerializer(serializers.ModelSerializer):
    empleado_data = EmpleadoSimpleSerializer(source='empleado', read_only=True)
    
    class Meta:
        model = DetEntrega
        fields = (
            'id_det_entregas',
            'entrega',
            'empleado',
            'empleado_data',
            'cantidad_entregada',
        )


class EntregaSerializer(serializers.ModelSerializer):
    alquiler_id = serializers.PrimaryKeyRelatedField(
        source='alquiler',
        queryset=Alquiler.objects.all()
    )
    responsable_principal_id = serializers.PrimaryKeyRelatedField(
        source='responsable_principal',
        queryset=Empleado.objects.filter(activo=True),
        required=False,
        allow_null=True,
        write_only=True
    )
    responsable_principal = EmpleadoSimpleSerializer(read_only=True)
    
    tipo_operacion_display = serializers.CharField(
        source='get_tipo_operacion_display',
        read_only=True
    )
    estado_entrega_display = serializers.CharField(
        source='get_estado_entrega_display',
        read_only=True
    )
    
    class Meta:
        model = Entrega
        fields = (
            'id_entrega',
            'alquiler_id',
            'tipo_operacion',
            'tipo_operacion_display',
            'fecha_hora_entrega',
            'fecha_hora_entrega_real',
            'direccion',
            'estado_entrega',
            'estado_entrega_display',
            'responsable_principal',
            'responsable_principal_id',
            'creado_en',
            'actualizado_en',
        )
        read_only_fields = ('fecha_hora_entrega_real',)
    
    # 🔹 NUEVO: Validación para evitar entregas a la misma hora
    def validate_fecha_hora_entrega(self, value):
        """
        Verifica que no exista otra entrega/retiro programada a la misma hora
        """
        # Si estamos actualizando, excluir el registro actual
        instance_id = self.instance.id_entrega if self.instance else None
        
        queryset = Entrega.objects.filter(fecha_hora_entrega=value)
        
        if instance_id:
            queryset = queryset.exclude(id_entrega=instance_id)
        
        if queryset.exists():
            raise serializers.ValidationError(
                "Ya existe una entrega/retiro programada para esta fecha y hora. "
                "Por favor selecciona otro horario."
            )
        
        return value


class EntregaDetailSerializer(EntregaSerializer):
    detalles = DetEntregaSerializer(many=True, read_only=True)
    alquiler_detalles = serializers.SerializerMethodField()
    
    class Meta(EntregaSerializer.Meta):
        fields = EntregaSerializer.Meta.fields + ('detalles', 'alquiler_detalles')
    
    def get_alquiler_detalles(self, obj):
        """Devuelve los items del alquiler para usar en el modal de devolución"""
        try:
            items = obj.alquiler.items.all()
            return [
                {
                    'producto_id': item.producto.id,
                    'producto_nombre': str(item.producto),
                    'cantidad': item.cantidad
                }
                for item in items
            ]
        except Exception as e:
            print(f"Error obteniendo items del alquiler: {e}")
            return []


# ============== SERIALIZERS PARA DEVOLUCIÓN ==============

class DetalleDevolucionSerializer(serializers.ModelSerializer):
    producto_nombre = serializers.CharField(source='producto.nombre', read_only=True)
    
    class Meta:
        model = DetalleDevolucion
        fields = (
            'id_detalle_devolucion',
            'devolucion',
            'producto',
            'producto_nombre',
            'cantidad_alquilada',
            'cantidad_devuelta',
            'cantidad_rotas_perdidas',
        )
        read_only_fields = ('id_detalle_devolucion',)


class DevolucionSerializer(serializers.ModelSerializer):
    detalles = DetalleDevolucionSerializer(many=True, read_only=True)
    
    class Meta:
        model = Devolucion
        fields = (
            'id_devolucion',
            'alquiler',
            'fecha_hora_devolucion',
            'observaciones',
            'detalles',
            'creado_en',
            'actualizado_en',
        )
        read_only_fields = ('id_devolucion', 'fecha_hora_devolucion', 'creado_en', 'actualizado_en')


class DevolucionCreateSerializer(serializers.Serializer):
    """Serializer específico para crear devolución desde el frontend"""
    alquiler_id = serializers.IntegerField()
    observaciones = serializers.CharField(required=False, allow_blank=True, default='')
    detalles = serializers.ListField(
        child=serializers.DictField(),
        required=True
    )

    def validate_detalles(self, value):
        if not value:
            raise serializers.ValidationError("Debe incluir al menos un producto en la devolución.")
        
        for detalle in value:
            if 'producto_id' not in detalle:
                raise serializers.ValidationError("Cada detalle debe incluir producto_id.")
            if 'cantidad_alquilada' not in detalle:
                raise serializers.ValidationError("Cada detalle debe incluir cantidad_alquilada.")
            if 'cantidad_devuelta' not in detalle:
                raise serializers.ValidationError("Cada detalle debe incluir cantidad_devuelta.")
                
        return value

    def create(self, validated_data):
        detalles_data = validated_data.pop('detalles')
        
        # Crear la devolución
        devolucion = Devolucion.objects.create(
            alquiler_id=validated_data['alquiler_id'],
            observaciones=validated_data.get('observaciones', '')
        )
        
        # Crear los detalles
        for detalle in detalles_data:
            DetalleDevolucion.objects.create(
                devolucion=devolucion,
                producto_id=detalle['producto_id'],
                cantidad_alquilada=detalle['cantidad_alquilada'],
                cantidad_devuelta=detalle['cantidad_devuelta'],
                cantidad_rotas_perdidas=detalle.get('cantidad_rotas_perdidas', 0)
            )
        
        return devolucion
