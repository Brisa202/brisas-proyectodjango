from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import (
    EntregaViewSet,
    DetEntregaViewSet,
    EntregaConfirmarView,
    EntregaEnCaminoView,
    DevolucionViewSet,
    DetalleDevolucionViewSet,
)

router = DefaultRouter()
router.register(r'entregas', EntregaViewSet, basename='entrega')
router.register(r'det-entregas', DetEntregaViewSet, basename='det-entrega')
router.register(r'devoluciones', DevolucionViewSet, basename='devolucion')
router.register(r'det-devoluciones', DetalleDevolucionViewSet, basename='det-devolucion')

urlpatterns = [
    *router.urls,
    
    # 🔹 Endpoints de acción para Entregas
    # POST /api/entregas/<id>/en-camino/
    path(
        'entregas/<int:pk>/en-camino/',
        EntregaEnCaminoView.as_view(),
        name='entrega-en-camino'
    ),
    
    # POST /api/entregas/<id>/confirmar/
    path(
        'entregas/<int:pk>/confirmar/',
        EntregaConfirmarView.as_view(),
        name='entrega-confirmar'
    ),
]
