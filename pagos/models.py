# pagos/models.py

from django.db import models
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile  # 👈 para guardar PDFs si lo necesitás desde acá

from clientes.models import Cliente
from pedidos.models import Pedido
from alquileres.models import Alquiler


class Pago(models.Model):
    """
    Modelo unificado para TODOS los movimientos de dinero.
    Incluye ingresos, egresos, garantías y los nuevos tipos generales.
    """

    # ----------- TIPOS DE PAGO -----------  
    TIPO_CHOICES = (
        # --- TIPOS OPERATIVOS NUEVOS ---
        ("ALQUILER", "Pago de Alquiler"),
        ("COMPRA_INSUMOS", "Compra de Insumos"),
        ("PAGO_TRABAJADORES", "Pago a Trabajadores"),
        ("SERVICIOS", "Servicios"),
        ("MANTENIMIENTO", "Mantenimiento"),
        ("OTRO_MOVIMIENTO", "Otro Movimiento"),

        # --- INGRESOS EXISTENTES ---
        ("SENIA", "Seña / Anticipo"),
        ("SALDO", "Saldo"),
        ("GARANTIA", "Garantía cobrada"),
        ("DEVOLUCION_TARDIA", "Cobro por devolución tardía"),
        ("OTRO_INGRESO", "Otro ingreso"),

        # --- EGRESOS EXISTENTES ---
        ("DEVOLUCION_GARANTIA", "Devolución garantía"),
        ("APLICACION_GARANTIA", "Garantía aplicada a daños"),
        ("OTRO_EGRESO", "Otro egreso"),
    )

    # ----------- MÉTODOS DE PAGO -----------  
    METODOS = (
        ("EFECTIVO", "Efectivo"),
        ("TRANSFERENCIA", "Transferencia"),
        ("TARJETA", "Tarjeta"),
    )

    # ----------- INGRESO / EGRESO -----------  
    SENTIDO_CHOICES = (
        ("INGRESO", "Ingreso"),
        ("EGRESO", "Egreso"),
    )

    # ----------- ESTADOS GARANTÍA -----------  
    GARANTIA_ESTADOS = (
        ("PENDIENTE", "Pendiente"),
        ("DEVUELTA", "Devuelta"),
        ("APLICADA", "Aplicada"),
    )

    # ----------- CAMPOS PRINCIPALES -----------  
    id_pago = models.AutoField(primary_key=True)
    fecha_pago = models.DateTimeField(default=timezone.now)

    pedido = models.ForeignKey(
        Pedido,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="pagos"
    )

    alquiler = models.ForeignKey(
        Alquiler,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="pagos"
    )

    cliente = models.ForeignKey(
        Cliente,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="pagos"
    )

    tipo_pago = models.CharField(max_length=30, choices=TIPO_CHOICES)
    sentido = models.CharField(max_length=10, choices=SENTIDO_CHOICES, default="INGRESO")

    monto = models.DecimalField(max_digits=12, decimal_places=2)
    metodo_pago = models.CharField(max_length=20, choices=METODOS, blank=True)

    comprobante_pago = models.CharField(max_length=120, blank=True)
    notas = models.CharField(max_length=255, blank=True)

    estado_garantia = models.CharField(
        max_length=20,
        choices=GARANTIA_ESTADOS,
        null=True,
        blank=True
    )

    caja = models.ForeignKey(
        'caja.Caja',
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="pagos"
    )

    class Meta:
        ordering = ["-fecha_pago", "-id_pago"]
        verbose_name = "Pago"
        verbose_name_plural = "Pagos"

    def __str__(self):
        if self.pedido_id:
            origen = f"PED-{self.pedido_id}"
        elif self.alquiler_id:
            origen = f"ALQ-{self.alquiler_id}"
        else:
            origen = "Extraordinario"

        return f"Pago #{self.id_pago} {self.get_tipo_pago_display()} ${self.monto} ({origen})"

    # ----------- VALIDACIONES LIGERAS EN MODELO -----------  
    def clean(self):
        super().clean()

        # Tipos que requieren origen
        tipos_con_origen = [
            "SENIA", "SALDO", "GARANTIA",
            "DEVOLUCION_GARANTIA", "APLICACION_GARANTIA"
        ]
        if self.tipo_pago in tipos_con_origen:
            if not self.pedido and not self.alquiler:
                raise ValidationError(
                    f"El tipo '{self.get_tipo_pago_display()}' debe estar asociado a un Pedido o Alquiler."
                )
            if self.pedido and self.alquiler:
                raise ValidationError("No se puede asociar a Pedido y Alquiler al mismo tiempo.")

        # GARANTÍA → solo alquiler
        tipos_garantia = ["GARANTIA", "DEVOLUCION_GARANTIA", "APLICACION_GARANTIA"]
        if self.tipo_pago in tipos_garantia and not self.alquiler:
            raise ValidationError(
                f"El tipo '{self.get_tipo_pago_display()}' debe estar asociado a un Alquiler."
            )

        # Auto asignaciones leves: si tipo es garantía/ devolución/aplicación, set estado por defecto si no hay
        if self.tipo_pago == "GARANTIA" and not self.estado_garantia:
            self.estado_garantia = "PENDIENTE"
        if self.tipo_pago == "DEVOLUCION_GARANTIA":
            self.estado_garantia = "DEVUELTA"
        if self.tipo_pago == "APLICACION_GARANTIA":
            self.estado_garantia = "APLICADA"

    def save(self, *args, **kwargs):
        self.full_clean()

        # Auto cliente si no viene
        if not self.cliente:
            if self.pedido:
                self.cliente = getattr(self.pedido, "cliente", None) or getattr(self.pedido, "cliente_fk", None)
            elif self.alquiler:
                self.cliente = getattr(self.alquiler, "cliente_fk", None) or getattr(self.alquiler, "cliente", None)

        # Auto caja abierta si existe
        if not self.caja_id:
            try:
                from caja.models import Caja
                caja_abierta = Caja.objects.filter(estado="ABIERTA").first()
                if caja_abierta:
                    self.caja = caja_abierta
            except Exception:
                # si no existe app caja, ignoramos
                pass

        super().save(*args, **kwargs)


# ========================================================================
# 🔥 COMPROBANTE DE PAGO (POR CADA PAGO)
# ========================================================================

class ComprobantePago(models.Model):
    """
    Comprobante generado automáticamente al registrar un pago.
    Similar a una factura, pero para pagos internos.
    Cada pago tendrá un comprobante único con número correlativo.
    """
    
    id_comprobante = models.AutoField(primary_key=True)
    
    # Número único de comprobante (ej: COMP-2024-00000001)
    numero_comprobante = models.CharField(
        max_length=50, 
        unique=True, 
        db_index=True,
        help_text="Número correlativo único generado automáticamente"
    )
    
    # Relación ONE-TO-ONE con el pago
    pago = models.OneToOneField(
        Pago,
        on_delete=models.PROTECT,
        related_name='comprobante',
        help_text="Pago asociado a este comprobante"
    )
    
    # Fecha de emisión (se toma del pago)
    fecha_emision = models.DateTimeField(default=timezone.now)
    
    # ==================== DATOS DEL CLIENTE ====================
    cliente_nombre = models.CharField(max_length=255, blank=True)
    cliente_documento = models.CharField(max_length=50, blank=True)
    cliente_telefono = models.CharField(max_length=50, blank=True)
    cliente_email = models.CharField(max_length=255, blank=True)
    cliente_domicilio = models.CharField(max_length=255, blank=True)
    
    # ==================== DATOS DEL SERVICIO/ALQUILER ====================
    alquiler_id = models.IntegerField(null=True, blank=True)
    pedido_id = models.IntegerField(null=True, blank=True)
    
    fecha_evento = models.DateField(null=True, blank=True)
    fecha_devolucion = models.DateField(null=True, blank=True)
    tipo_servicio = models.CharField(
        max_length=100, 
        blank=True,
        help_text="Ej: 'Retiro en local' o 'Envío a domicilio'"
    )
    estado_pedido = models.CharField(
        max_length=50, 
        blank=True,
        help_text="Estado del pedido/alquiler al momento de emitir el comprobante"
    )
    
    # ==================== DETALLES DEL PAGO ====================
    tipo_pago = models.CharField(max_length=30)  # SENIA, SALDO, GARANTIA, etc
    tipo_pago_display = models.CharField(
        max_length=100,
        help_text="Nombre legible del tipo de pago para mostrar en el PDF"
    )
    sentido = models.CharField(max_length=10)  # INGRESO / EGRESO
    monto = models.DecimalField(max_digits=12, decimal_places=2)
    metodo_pago = models.CharField(max_length=20)  # EFECTIVO / TRANSFERENCIA / TARJETA
    metodo_pago_display = models.CharField(max_length=100, blank=True)
    
    comprobante_referencia = models.CharField(
        max_length=120, 
        blank=True,
        help_text="Referencia del comprobante original (del campo comprobante_pago)"
    )
    notas = models.TextField(blank=True)
    
    # ==================== RESUMEN FINANCIERO ====================
    # Para mostrar contexto completo en el comprobante
    subtotal_productos = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    total_servicio = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    senia_pagada = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    saldo_pendiente = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    garantia_monto = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    
    # ==================== DATOS DE LA EMPRESA ====================
    empresa_nombre = models.CharField(max_length=255, default="Hollywood Producciones")
    empresa_cuit = models.CharField(max_length=20, default="30-00000000-0")
    empresa_direccion = models.TextField(default="Salta, Argentina")
    empresa_telefono = models.CharField(max_length=50, default="+54 387 XXX-XXXX")
    empresa_email = models.CharField(max_length=255, default="contacto@hollywood.com")
    
    # ==================== PRODUCTOS/ITEMS ====================
    # Guardado como JSON para flexibilidad
    items_json = models.JSONField(
        default=list, 
        blank=True,
        help_text='Lista de items: [{"descripcion": "Cucharas", "cantidad": 10, "precio_unitario": 1000, "importe": 10000}]'
    )
    
    # ==================== OBSERVACIONES ====================
    observaciones = models.TextField(
        blank=True,
        help_text="Texto adicional que aparece al pie del comprobante"
    )
    
    # ==================== METADATA ====================
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-fecha_emision', '-id_comprobante']
        verbose_name = "Comprobante de Pago"
        verbose_name_plural = "Comprobantes de Pago"
        indexes = [
            models.Index(fields=['-fecha_emision']),
            models.Index(fields=['numero_comprobante']),
            models.Index(fields=['sentido']),
            models.Index(fields=['alquiler_id']),
            models.Index(fields=['pedido_id']),
        ]
    
    def __str__(self):
        return f"{self.numero_comprobante} - ${self.monto} ({self.get_sentido_display()})"
    
    def get_sentido_display(self):
        """Retorna 'Ingreso' o 'Egreso' de forma legible"""
        return "Ingreso" if self.sentido == "INGRESO" else "Egreso"
    
    @staticmethod
    def generar_numero_comprobante():
        """
        Genera un número único correlativo: COMP-AAAA-00000001
        El número se reinicia cada año.
        """
        import re
        
        anio_actual = timezone.now().year
        prefijo = f"COMP-{anio_actual}-"
        
        # Buscar el último comprobante del año actual
        ultimo = ComprobantePago.objects.filter(
            numero_comprobante__startswith=prefijo
        ).order_by('-numero_comprobante').first()
        
        if ultimo:
            # Extraer el número y sumar 1
            match = re.search(r'-(\d+)$', ultimo.numero_comprobante)
            if match:
                siguiente = int(match.group(1)) + 1
            else:
                siguiente = 1
        else:
            # Primer comprobante del año
            siguiente = 1
        
        # Formato con 8 dígitos: 00000001
        return f"{prefijo}{str(siguiente).zfill(8)}"
    
    def save(self, *args, **kwargs):
        """
        Sobrescribimos save para generar el número de comprobante automáticamente
        """
        # Generar número de comprobante si no existe
        if not self.numero_comprobante:
            self.numero_comprobante = self.generar_numero_comprobante()
        
        super().save(*args, **kwargs)


# ========================================================================
# 🔥 NUEVO: DOCUMENTO DE PEDIDO (PRESUPUESTO / FACTURA PDF)
# ========================================================================

class ComprobanteDocumento(models.Model):
    """
    Comprobantes en PDF vinculados a un Pedido:
    - presupuesto
    - factura
    Se usa para guardar los PDFs generados desde pedidos (presupuesto/factura).
    """
    TIPO_CHOICES = (
        ('presupuesto', 'Presupuesto'),
        ('factura', 'Factura'),
    )

    pedido = models.ForeignKey(
        Pedido,
        on_delete=models.CASCADE,
        related_name='documentos',
        verbose_name='Pedido',
    )
    tipo = models.CharField(max_length=20, choices=TIPO_CHOICES)
    archivo = models.FileField(
        upload_to='documentos_pedidos/',
        blank=True,
        null=True,
        help_text="Archivo PDF generado (presupuesto/factura)"
    )
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Documento de Pedido"
        verbose_name_plural = "Documentos de Pedido"
        ordering = ['-creado_en']

    def __str__(self):
        return f"{self.get_tipo_display()} - Pedido #{self.pedido_id}"
