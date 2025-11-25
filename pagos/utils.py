# pagos/utils.py
from decimal import Decimal


def _sync_pedido_por_pago(pago):
    """
    Reglas automáticas sobre PEDIDO cuando se crea/actualiza un pago.
    """
    pedido = getattr(pago, "pedido", None)
    if not pedido:
        return

    tipo = pago.tipo_pago
    monto = Decimal(str(pago.monto or 0))

    # ---------- REGLAS DE ESTADO POR TIPO DE PAGO ----------
    # Si se registra una SEÑA, al menos lo marcamos como "confirmado"
    if tipo == "SENIA":
        if pedido.estado == "pendiente":
            pedido.estado = "confirmado"

    # Si se paga SALDO y ya no hay saldo pendiente, lo dejamos en "confirmado"
    if tipo == "SALDO":
        try:
            saldo_total = Decimal(str(getattr(pedido, "saldo_total_pendiente", pedido.saldo_total_pendiente)))
        except Exception:
            saldo_total = Decimal("0")

        # si después de este pago ya no queda saldo
        if saldo_total <= 0:
            if pedido.estado in ("pendiente", "confirmado"):
                pedido.estado = "confirmado"

    # ---------- GARANTÍA EN PEDIDO (si la usás) ----------
    if tipo == "GARANTIA":
        # Si usás campos de garantía en Pedido, podés ajustar estado acá
        if hasattr(pedido, "garantia_estado"):
            # solo la marco como "pendiente"/"recibida" si antes no tenía valor
            if not pedido.garantia_estado:
                pedido.garantia_estado = "recibida"

    pedido.save(update_fields=["estado"] if hasattr(pedido, "estado") else None)


def _sync_alquiler_por_pago(pago):
    """
    Reglas automáticas sobre ALQUILER cuando se crea/actualiza un pago.
    """
    alquiler = getattr(pago, "alquiler", None)
    pedido = getattr(pago, "pedido", None)

    # Si el pago está asociado solo a pedido, pero el pedido tiene alquiler,
    # usamos ese alquiler espejo.
    if not alquiler and pedido and hasattr(pedido, "alquiler"):
        alquiler = pedido.alquiler

    if not alquiler:
        return

    tipo = pago.tipo_pago

    # ---------- ESTADO DEL ALQUILER POR TIPO DE PAGO ----------
    # SEÑA o SALDO → al menos "confirmado"
    if tipo in ("SENIA", "SALDO", "ALQUILER"):
        if alquiler.estado == "pendiente":
            alquiler.estado = "confirmado"

    # ---------- GARANTÍA ----------
    # GARANTIA → marcamos como pendiente/recibida
    if tipo == "GARANTIA":
        if hasattr(alquiler, "garantia_estado"):
            if not alquiler.garantia_estado or alquiler.garantia_estado == "pendiente":
                alquiler.garantia_estado = "pendiente"
        # si tiene helper registrar_pago_garantia, lo usamos
        if hasattr(alquiler, "registrar_pago_garantia"):
            try:
                alquiler.registrar_pago_garantia(pago)
            except Exception:
                pass

    # DEVOLUCION_GARANTIA → devuelta
    if tipo == "DEVOLUCION_GARANTIA":
        if hasattr(alquiler, "garantia_estado"):
            alquiler.garantia_estado = "devuelta"

    # APLICACION_GARANTIA → descontada/aplicada a daños
    if tipo == "APLICACION_GARANTIA":
        if hasattr(alquiler, "garantia_estado"):
            alquiler.garantia_estado = "descontada"
        if hasattr(alquiler, "marcar_garantia_aplicada"):
            try:
                alquiler.marcar_garantia_aplicada(pago)
            except Exception:
                pass

    # Guardar cambios
    campos = []
    if hasattr(alquiler, "estado"):
        campos.append("estado")
    if hasattr(alquiler, "garantia_estado"):
        campos.append("garantia_estado")

    if campos:
        alquiler.save(update_fields=campos)


def after_pago_created_or_updated(pago):
    """
    Función pública: llamarla SIEMPRE que se cree o actualice un Pago
    desde serializers o views.

    Se encarga de actualizar Pedido + Alquiler coherentemente.
    """
    _sync_pedido_por_pago(pago)
    _sync_alquiler_por_pago(pago)
