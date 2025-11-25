# pagos/admin.py

from django.contrib import admin
from django.utils.html import format_html

from .models import Pago, ComprobantePago


class AutoAdmin(admin.ModelAdmin):
    """
    ModelAdmin genérico:
    - Muestra todos los campos en list_display
    - Intenta armar search_fields y list_filter automáticamente
    """
    list_per_page = 25

    def get_list_display(self, request):
        # Todos los campos del modelo
        return [field.name for field in self.model._meta.fields]

    def get_search_fields(self, request):
        field_names = [f.name for f in self.model._meta.fields]
        # Campos típicos para buscar
        candidatos = [
            "cliente", "cliente_nombre", "nombre_cliente",
            "descripcion", "detalle",
            "referencia", "comprobante", "numero_comprobante",
        ]
        return [n for n in candidatos if n in field_names] or field_names

    def get_list_filter(self, request):
        field_names = [f.name for f in self.model._meta.fields]
        # Campos típicos para filtrar
        candidatos = ["metodo", "metodo_pago", "tipo", "tipo_pago", "estado", "sentido"]
        return [n for n in candidatos if n in field_names]

    def get_date_hierarchy(self, request):
        # Usa fecha / created / created_at si existe
        field_names = [f.name for f in self.model._meta.fields]
        for name in ("fecha", "fecha_pago", "fecha_emision", "created_at", "created"):
            if name in field_names:
                return name
        return None


# ========================================================================
# 💰 ADMIN DE PAGO
# ========================================================================

@admin.register(Pago)
class PagoAdmin(AutoAdmin):
    list_display = (
        "id_pago",
        "fecha_pago",
        "cliente",
        "tipo_pago",
        "sentido",
        "monto",
        "metodo_pago",
        "pedido",
        "alquiler",
        "caja",
    )

    list_filter = (
        "sentido",
        "tipo_pago",
        "metodo_pago",
        "estado_garantia",
        ("fecha_pago", admin.DateFieldListFilter),
        "caja",
    )

    search_fields = (
        "id_pago",
        "cliente__apellido",
        "cliente__nombre",
        "cliente__dni",
        "comprobante_pago",
        "notas",
    )

    date_hierarchy = "fecha_pago"
    ordering = ("-fecha_pago", "-id_pago")


# ========================================================================
# 📄 ADMIN DE COMPROBANTE DE PAGO
# ========================================================================

@admin.register(ComprobantePago)
class ComprobantePagoAdmin(admin.ModelAdmin):
    """
    Admin personalizado para visualizar y gestionar comprobantes
    """
    list_display = [
        "numero_comprobante",
        "fecha_emision",
        "cliente_nombre",
        "tipo_pago_display",
        "monto_formateado",
        "sentido_badge",
        "metodo_pago_display",
    ]

    list_filter = [
        "sentido",
        "tipo_pago",
        "metodo_pago",
        ("fecha_emision", admin.DateFieldListFilter),
    ]

    search_fields = [
        "numero_comprobante",
        "cliente_nombre",
        "cliente_documento",
        "comprobante_referencia",
        "notas",
    ]

    readonly_fields = [
        "numero_comprobante",
        "pago",
        "fecha_emision",
        "created_at",
        "updated_at",
    ]

    date_hierarchy = "fecha_emision"

    list_per_page = 50

    ordering = ["-fecha_emision", "-id_comprobante"]

    fieldsets = (
        ("📄 Información del Comprobante", {
            "fields": (
                "numero_comprobante",
                "pago",
                "fecha_emision",
                "sentido",
            )
        }),
        ("👤 Datos del Cliente", {
            "fields": (
                "cliente_nombre",
                "cliente_documento",
                "cliente_telefono",
                "cliente_email",
                "cliente_domicilio",
            )
        }),
        ("📅 Datos del Servicio", {
            "fields": (
                "alquiler_id",
                "pedido_id",
                "fecha_evento",
                "fecha_devolucion",
                "tipo_servicio",
                "estado_pedido",
            )
        }),
        ("💰 Detalles del Pago", {
            "fields": (
                "tipo_pago",
                "tipo_pago_display",
                "monto",
                "metodo_pago",
                "metodo_pago_display",
                "comprobante_referencia",
                "notas",
            )
        }),
        ("📊 Resumen Financiero", {
            "fields": (
                "subtotal_productos",
                "total_servicio",
                "senia_pagada",
                "saldo_pendiente",
                "garantia_monto",
            ),
            "classes": ("collapse",)
        }),
        ("🏢 Datos de la Empresa", {
            "fields": (
                "empresa_nombre",
                "empresa_cuit",
                "empresa_direccion",
                "empresa_telefono",
                "empresa_email",
            ),
            "classes": ("collapse",)
        }),
        ("📝 Observaciones", {
            "fields": ("observaciones",),
            "classes": ("collapse",)
        }),
        ("🕐 Metadata", {
            "fields": ("created_at", "updated_at"),
            "classes": ("collapse",)
        }),
    )

    # Métodos personalizados para mejorar la visualización

    @admin.display(description="Monto")
    def monto_formateado(self, obj):
        return f"${obj.monto:,.2f}"

    @admin.display(description="Tipo", ordering="sentido")
    def sentido_badge(self, obj):
        # Usamos format_html (allow_tags está deprecado)
        if obj.sentido == "INGRESO":
            color = "#10b981"
            texto = "✅ Ingreso"
        else:
            color = "#ef4444"
            texto = "❌ Egreso"

        return format_html(
            '<span style="color: {}; font-weight: bold;">{}</span>',
            color,
            texto,
        )

    def has_add_permission(self, request):
        # Los comprobantes se generan automáticamente, no se crean manualmente
        return False

    def has_delete_permission(self, request, obj=None):
        # Proteger los comprobantes de eliminación accidental
        return request.user.is_superuser

