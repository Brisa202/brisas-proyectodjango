from django.contrib import admin
from .models import Entrega, DetEntrega, Devolucion, DetalleDevolucion


# ------------------- Clase genérica -------------------
class AutoAdmin(admin.ModelAdmin):
    list_per_page = 25

    def get_list_display(self, request):
        return [field.name for field in self.model._meta.fields]

    def get_search_fields(self, request):
        field_names = [f.name for f in self.model._meta.fields]
        candidatos = [
            "cliente",
            "nombre_cliente",
            "pedido",
            "alquiler",
            "direccion",
            "direccion_entrega",
        ]
        return [n for n in candidatos if n in field_names] or field_names

    def get_list_filter(self, request):
        field_names = [f.name for f in self.model._meta.fields]
        candidatos = ["estado", "tipo", "forma_entrega", "tipo_operacion"]
        return [n for n in candidatos if n in field_names]

    def get_date_hierarchy(self, request):
        field_names = [f.name for f in self.model._meta.fields]
        for name in ("fecha_entrega", "fecha", "created_at", "created"):
            if name in field_names:
                return name
        return None


# ------------------- Inline para detalles -------------------
class DetEntregaInline(admin.TabularInline):
    model = DetEntrega
    extra = 0
    readonly_fields = ("empleado", "cantidad_entregada")
    can_delete = False


# ------------------- Entrega admin -------------------
@admin.register(Entrega)
class EntregaAdmin(AutoAdmin):
    list_display = (
        "id_entrega",
        "alquiler",
        "tipo_operacion",  # 🔹 NUEVO
        "direccion",
        "estado_entrega",
        "responsable_principal",
        "fecha_hora_entrega",
        "fecha_hora_entrega_real",
        "creado_en",
    )
    list_filter = (
        "tipo_operacion",  # 🔹 NUEVO
        "estado_entrega",
    )
    search_fields = (
        "alquiler__id",
        "direccion",
        "responsable_principal__apellido",
        "responsable_principal__nombre"
    )
    readonly_fields = ("creado_en", "actualizado_en")
    inlines = [DetEntregaInline]
    
    # 🔹 Organizar los campos por secciones
    fieldsets = (
        ('Información de la Operación', {
            'fields': ('tipo_operacion', 'alquiler', 'responsable_principal')
        }),
        ('Detalles de Entrega/Retiro', {
            'fields': ('direccion', 'estado_entrega')
        }),
        ('Fechas', {
            'fields': ('fecha_hora_entrega', 'fecha_hora_entrega_real')
        }),
        ('Control', {
            'fields': ('creado_en', 'actualizado_en'),
            'classes': ('collapse',)
        }),
    )

    actions = ["marcar_entregado", "marcar_en_camino", "marcar_cancelado"]

    def marcar_entregado(self, request, queryset):
        """Action para marcar una entrega como entregada"""
        updated = queryset.update(estado_entrega="entregado")
        self.message_user(request, f"{updated} operación(es) marcada(s) como entregada(s).")
    marcar_entregado.short_description = "Marcar seleccionadas como entregadas"
    
    def marcar_en_camino(self, request, queryset):
        """Action para marcar una entrega como en camino"""
        updated = queryset.update(estado_entrega="en_camino")
        self.message_user(request, f"{updated} operación(es) marcada(s) como en camino.")
    marcar_en_camino.short_description = "Marcar seleccionadas como en camino"
    
    def marcar_cancelado(self, request, queryset):
        """Action para marcar una entrega como cancelada"""
        updated = queryset.update(estado_entrega="cancelado")
        self.message_user(request, f"{updated} operación(es) cancelada(s).")
    marcar_cancelado.short_description = "Cancelar seleccionadas"


# ============== ADMIN PARA DEVOLUCIONES ==============

class DetalleDevolucionInline(admin.TabularInline):
    model = DetalleDevolucion
    extra = 0
    fields = (
        'producto',
        'cantidad_alquilada',
        'cantidad_devuelta',
        'cantidad_rotas_perdidas'
    )
    readonly_fields = ('producto', 'cantidad_alquilada')
    can_delete = False


@admin.register(Devolucion)
class DevolucionAdmin(admin.ModelAdmin):
    list_display = (
        'id_devolucion',
        'alquiler',
        'fecha_hora_devolucion',
        'observaciones',
        'creado_en',
    )
    list_filter = ('fecha_hora_devolucion',)
    search_fields = ('alquiler__id', 'observaciones')
    inlines = [DetalleDevolucionInline]
    readonly_fields = ('fecha_hora_devolucion', 'creado_en', 'actualizado_en')


@admin.register(DetalleDevolucion)
class DetalleDevolucionAdmin(admin.ModelAdmin):
    list_display = (
        'id_detalle_devolucion',
        'devolucion',
        'producto',
        'cantidad_alquilada',
        'cantidad_devuelta',
        'cantidad_rotas_perdidas'
    )
    list_filter = ('devolucion',)
    search_fields = ('producto__nombre',)
