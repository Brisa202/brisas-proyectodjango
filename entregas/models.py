from django.db import models
from alquileres.models import Alquiler
from empleados.models import Empleado


class Entrega(models.Model):
    ESTADOS = [
        ('pendiente', 'Pendiente'),
        ('en_camino', 'En camino'),
        ('entregado', 'Entregado'),
        ('no_entregado', 'No entregado'),
        ('cancelado', 'Cancelado'),
    ]
    
    TIPO_OPERACION = [
        ('entrega', 'Entrega'),
        ('retiro', 'Retiro'),
    ]
    
    id_entrega = models.AutoField(primary_key=True)
    alquiler = models.ForeignKey(
        Alquiler,
        on_delete=models.CASCADE,
        related_name='entregas'
    )
    
    tipo_operacion = models.CharField(
        max_length=10,
        choices=TIPO_OPERACION,
        default='entrega',
        help_text='Tipo de operación: entrega o retiro'
    )
    
    # Fecha/hora planificada
    fecha_hora_entrega = models.DateTimeField()
    # Fecha/hora real, cuando el chofer confirma la entrega
    fecha_hora_entrega_real = models.DateTimeField(null=True, blank=True)
    direccion = models.CharField(max_length=255)
    estado_entrega = models.CharField(
        max_length=20,
        choices=ESTADOS,
        default='pendiente'
    )
    # Responsable principal (chofer)
    responsable_principal = models.ForeignKey(
        Empleado,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='entregas_responsable'
    )
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = 'Entrega/Retiro'
        verbose_name_plural = 'Entregas y Retiros'
        ordering = ['-fecha_hora_entrega', '-id_entrega']
        constraints = [
            models.UniqueConstraint(
                fields=['alquiler'],
                name='unique_entrega_per_alquiler'
            ),
            # 🔹 NUEVO: Evitar misma fecha/hora para diferentes entregas
            models.UniqueConstraint(
                fields=['fecha_hora_entrega'],
                name='unique_fecha_hora_entrega'
            )
        ]
    
    def __str__(self):
        tipo = "Entrega" if self.tipo_operacion == 'entrega' else "Retiro"
        return f"{tipo} #{self.id_entrega} - Alquiler {self.alquiler_id}"


class DetEntrega(models.Model):
    id_det_entregas = models.AutoField(primary_key=True)
    entrega = models.ForeignKey(
        Entrega,
        on_delete=models.CASCADE,
        related_name='detalles'
    )
    empleado = models.ForeignKey(
        Empleado,
        on_delete=models.PROTECT,
        related_name='detalles_entrega'
    )
    cantidad_entregada = models.PositiveIntegerField(default=0)
    
    class Meta:
        verbose_name = 'Detalle de entrega'
        verbose_name_plural = 'Detalles de entregas'
    
    def __str__(self):
        return f"DetEntrega #{self.id_det_entregas} - Entrega {self.entrega_id}"


# ============== MODELOS PARA DEVOLUCIÓN ==============

class Devolucion(models.Model):
    id_devolucion = models.AutoField(primary_key=True)
    alquiler = models.ForeignKey(
        Alquiler,
        on_delete=models.CASCADE,
        related_name='devoluciones'
    )
    fecha_hora_devolucion = models.DateTimeField(auto_now_add=True)
    observaciones = models.TextField(blank=True, null=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Devolución'
        verbose_name_plural = 'Devoluciones'
        ordering = ['-fecha_hora_devolucion']

    def __str__(self):
        return f"Devolución #{self.id_devolucion} - Alquiler {self.alquiler_id}"


class DetalleDevolucion(models.Model):
    id_detalle_devolucion = models.AutoField(primary_key=True)
    devolucion = models.ForeignKey(
        Devolucion,
        on_delete=models.CASCADE,
        related_name='detalles'
    )
    producto = models.ForeignKey(
        'productos.Producto',
        on_delete=models.PROTECT,
        related_name='detalles_devolucion'
    )
    cantidad_alquilada = models.PositiveIntegerField()
    cantidad_devuelta = models.PositiveIntegerField()
    cantidad_rotas_perdidas = models.PositiveIntegerField(default=0)
    
    class Meta:
        verbose_name = 'Detalle de devolución'
        verbose_name_plural = 'Detalles de devoluciones'

    def __str__(self):
        return f"Detalle #{self.id_detalle_devolucion}"