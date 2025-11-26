# productos/serializers.py
from django.db.models import Sum
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from .models import Producto


class ProductoSerializer(serializers.ModelSerializer):
    categoria_display = serializers.CharField(
        source='get_categoria_display', read_only=True
    )
    stock_reservado = serializers.SerializerMethodField()
    stock_disponible = serializers.SerializerMethodField()

    class Meta:
        model = Producto
        fields = (
            'id', 'nombre', 'descripcion', 'categoria', 'categoria_display',
            'precio', 'stock', 'stock_reservado', 'stock_disponible',
            'imagen_url', 'activo'
        )

    def get_stock_reservado(self, obj: Producto) -> int:
        from pedidos.models import DetPedido
        from alquileres.models import DetAlquiler

        activos = ('pendiente', 'confirmado')

        pedidos = (
            DetPedido.objects
            .filter(producto=obj, pedido__estado__in=activos)
            .aggregate(s=Sum('cantidad'))
            .get('s') or 0
        )

        alquileres = (
            DetAlquiler.objects
            .filter(producto=obj, alquiler__estado__in=activos, alquiler__pedido__isnull=True)
            .aggregate(s=Sum('cantidad'))
            .get('s') or 0
        )

        return int(pedidos + alquileres)

    def get_stock_disponible(self, obj: Producto) -> int:
        reservado = self.get_stock_reservado(obj)
        try:
            return max(int(obj.stock) - int(reservado), 0)
        except Exception:
            return 0

    def validate_nombre(self, value):
        """Valida que el nombre sea único (exacto)"""
        if not value or not value.strip():
            raise serializers.ValidationError("El nombre del producto es obligatorio.")

        nombre_exacto = value.strip()
        
        # Query para buscar duplicados
        query = Producto.objects.filter(nombre=nombre_exacto)
        
        # Si es edición, excluir el producto actual
        if self.instance and self.instance.pk:
            query = query.exclude(pk=self.instance.pk)

        if query.exists():
            raise serializers.ValidationError(
                f"Ya existe un producto con el nombre '{nombre_exacto}'. "
                "Por favor, usa un nombre diferente."
            )

        return value

    def validate_activo(self, value):
        """Impide desactivar si tiene reservas activas"""
        # Solo validar cuando se intenta desactivar (activo=False)
        if not value and self.instance:
            stock_reservado = self.get_stock_reservado(self.instance)
            if stock_reservado > 0:
                raise serializers.ValidationError(
                    f"No se puede desactivar este producto porque tiene {stock_reservado} "
                    f"unidades reservadas en pedidos o alquileres activos."
                )
        return value

    def create(self, validated_data):
        """Crea el producto y valida con clean()"""
        producto = Producto(**validated_data)
        try:
            producto.full_clean()  # Ejecuta clean() de models.py
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.messages if hasattr(e, 'messages') else str(e))
        producto.save()
        return producto

    def update(self, instance, validated_data):
        """Actualiza el producto y valida con clean()"""
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        try:
            instance.full_clean()  # Ejecuta clean() de models.py
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.messages if hasattr(e, 'messages') else str(e))
        instance.save()
        return instance


class ProductoDisponibilidadSerializer(serializers.ModelSerializer):
    disponible = serializers.IntegerField(read_only=True)
    categoria_display = serializers.CharField(
        source='get_categoria_display', read_only=True
    )

    class Meta:
        model = Producto
        fields = (
            'id', 'nombre', 'categoria', 'categoria_display', 'precio',
            'stock', 'stock_reservado', 'disponible'
        )