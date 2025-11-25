# pagos/serializers.py - CÓDIGO COMPLETO

from rest_framework import serializers
from .models import Pago, ComprobantePago
from alquileres.models import Alquiler
from decimal import Decimal
from django.db.models import Sum


class PagoSerializer(serializers.ModelSerializer):

    class Meta:
        model = Pago
        fields = "__all__"
        read_only_fields = ("id_pago", "fecha_pago", "cliente", "sentido")

    # ----------------------------------
    # TIPOS (ORIGINALES + NUEVOS)
    # ----------------------------------
    INGRESO_TYPES = {
        "SENIA",
        "SALDO",
        "GARANTIA",
        "DEVOLUCION_TARDIA",
        "OTRO_INGRESO",
        "ALQUILER",
        "OTRO_MOVIMIENTO",
    }

    EGRESO_TYPES = {
        "DEVOLUCION_GARANTIA",
        "APLICACION_GARANTIA",
        "OTRO_EGRESO",
        "COMPRA_INSUMOS",
        "PAGO_TRABAJADORES",
        "SERVICIOS",
        "MANTENIMIENTO",
    }

    # ----------------------------------
    # VALIDACIÓN
    # ----------------------------------
    def validate(self, data):
        instance = self.instance

        pedido = data.get("pedido", getattr(instance, "pedido", None))
        alquiler = data.get("alquiler", getattr(instance, "alquiler", None))
        tipo_pago = data.get("tipo_pago", getattr(instance, "tipo_pago", None))

        # TIPOS QUE NECESITAN ORIGEN
        tipos_con_origen = [
            "SENIA", "SALDO", "GARANTIA",
            "DEVOLUCION_GARANTIA", "APLICACION_GARANTIA"
        ]

        if tipo_pago in tipos_con_origen:
            if not pedido and not alquiler:
                raise serializers.ValidationError(
                    "El pago debe estar asociado a un Pedido o un Alquiler."
                )
            if pedido and alquiler:
                raise serializers.ValidationError(
                    "No puedes asociar el pago a Pedido y Alquiler al mismo tiempo."
                )

        # GARANTÍA → SOLO ALQUILER
        if tipo_pago in ("GARANTIA", "DEVOLUCION_GARANTIA", "APLICACION_GARANTIA") and not alquiler:
            raise serializers.ValidationError(
                f"El tipo de pago '{tipo_pago}' debe estar asociado a un Alquiler."
            )

        # ----------------------------------
        # --- VALIDACIÓN ADICIONAL: SALDO PENDIENTE
        # ----------------------------------
        if tipo_pago == "SALDO":
            try:
                monto_intentado = Decimal(str(data.get("monto", "0") or "0"))
            except Exception:
                raise serializers.ValidationError("Monto inválido.")

            # Caso 1: Pedido
            if pedido:
                pedido_total = getattr(pedido, "monto_total", None) or getattr(pedido, "total", None) or getattr(pedido, "monto", None)
                
                pagos_realizados_qs = pedido.pagos.filter(tipo_pago__in=["SENIA", "SALDO"])
                if instance:
                    pagos_realizados_qs = pagos_realizados_qs.exclude(id_pago=getattr(instance, "id_pago", None))
                
                pagos_agg = pagos_realizados_qs.aggregate(t=Sum("monto"))["t"] or Decimal("0")
                total_cobrado = Decimal(str(pagos_agg))
                
                if pedido_total is not None:
                    pendiente = Decimal(str(pedido_total)) - total_cobrado
                    pendiente = max(pendiente, Decimal("0"))
                    if monto_intentado > pendiente:
                        raise serializers.ValidationError(
                            f"El saldo pendiente para el pedido es {pendiente}. No podés cobrar más."
                        )

            # Caso 2: Alquiler - ✅ USAR calcular_total()
            if alquiler:
                # Usar el método calcular_total() del modelo
                total_alquiler = None
                if hasattr(alquiler, "calcular_total"):
                    try:
                        total_alquiler = Decimal(str(alquiler.calcular_total()))
                    except Exception as e:
                        print(f"Error al calcular total del alquiler: {e}")
                        total_alquiler = None

                # ✅ Incluir SEÑA + SALDO
                pagos_realizados_qs = alquiler.pagos.filter(tipo_pago__in=["SENIA", "SALDO"])
                if instance:
                    pagos_realizados_qs = pagos_realizados_qs.exclude(id_pago=getattr(instance, "id_pago", None))
                
                pagos_agg = pagos_realizados_qs.aggregate(t=Sum("monto"))["t"] or Decimal("0")
                total_cobrado = Decimal(str(pagos_agg))

                if total_alquiler is not None and total_alquiler > 0:
                    pendiente = total_alquiler - total_cobrado
                    pendiente = max(pendiente, Decimal("0"))
                    if monto_intentado > pendiente:
                        raise serializers.ValidationError(
                            f"El saldo pendiente para el alquiler es {pendiente}. No podés cobrar más."
                        )

        # ----------------------------------
        # --- VALIDACIÓN ADICIONAL: GARANTÍA PENDIENTE
        # ----------------------------------
        if tipo_pago == "GARANTIA" and alquiler:
            try:
                monto_intentado = Decimal(str(data.get("monto", "0") or "0"))
            except Exception:
                raise serializers.ValidationError("Monto inválido.")

            garantia_total = None
            garantia_total = getattr(alquiler, "garantia_monto", None) or getattr(alquiler, "garantia_monto_cobrado", None)
            
            if not garantia_total and getattr(alquiler, "pedido", None):
                garantia_total = getattr(alquiler.pedido, "garantia_monto", None)

            garantia_total = Decimal(str(garantia_total or "0"))

            pagos_gar_qs = alquiler.pagos.filter(tipo_pago="GARANTIA")
            if instance:
                pagos_gar_qs = pagos_gar_qs.exclude(id_pago=getattr(instance, "id_pago", None))
            
            pagos_agg = pagos_gar_qs.aggregate(t=Sum("monto"))["t"] or Decimal("0")
            total_garantia_cobrada = Decimal(str(pagos_agg))

            restante = garantia_total - total_garantia_cobrada
            restante = max(restante, Decimal("0"))

            if monto_intentado > restante:
                raise serializers.ValidationError(
                    f"La garantía pendiente es {restante}. No podés cobrar más."
                )

        # ----------------------------------
        # ESTADO DE GARANTÍA AUTOMÁTICO
        # ----------------------------------
        if tipo_pago == "GARANTIA":
            data["estado_garantia"] = "PENDIENTE"

        elif tipo_pago == "DEVOLUCION_GARANTIA":
            data["estado_garantia"] = "DEVUELTA"

        elif tipo_pago == "APLICACION_GARANTIA":
            data["estado_garantia"] = "APLICADA"

        else:
            data["estado_garantia"] = None

        # ----------------------------------
        # SENTIDO (INGRESO / EGRESO)
        # ----------------------------------
        if tipo_pago in self.INGRESO_TYPES:
            data["sentido"] = "INGRESO"

        elif tipo_pago in self.EGRESO_TYPES:
            data["sentido"] = "EGRESO"

        return data

    # ----------------------------------
    # INFERENCIA AUTOMÁTICA DE CLIENTE
    # ----------------------------------
    def _infer_cliente(self, pedido, alquiler):

        if pedido:
            if hasattr(pedido, "cliente") and pedido.cliente:
                return pedido.cliente
            if hasattr(pedido, "cliente_fk") and pedido.cliente_fk:
                return pedido.cliente_fk

        if alquiler:
            if hasattr(alquiler, "cliente_fk") and alquiler.cliente_fk:
                return alquiler.cliente_fk
            if hasattr(alquiler, "cliente") and alquiler.cliente:
                return alquiler.cliente

        return None

    # ----------------------------------
    # CREATE
    # ----------------------------------
    def create(self, validated_data):
        pedido = validated_data.get("pedido")
        alquiler = validated_data.get("alquiler")

        if not validated_data.get("cliente"):
            cliente = self._infer_cliente(pedido, alquiler)
            if cliente:
                validated_data["cliente"] = cliente

        return super().create(validated_data)

    # ----------------------------------
    # UPDATE
    # ----------------------------------
    def update(self, instance, validated_data):
        instance = super().update(instance, validated_data)

        if not instance.cliente:
            cliente = self._infer_cliente(instance.pedido, instance.alquiler)
            if cliente:
                instance.cliente = cliente
                instance.save(update_fields=["cliente"])

        return instance


class AlquilerSerializer(serializers.ModelSerializer):
    cliente_nombre = serializers.CharField(source='cliente', read_only=True)
    
    # ✅ CAMPOS CALCULADOS PARA EL FRONTEND
    monto_total = serializers.SerializerMethodField()
    total_pagos = serializers.SerializerMethodField()
    saldo_pendiente = serializers.SerializerMethodField()
    garantia_saldo_pendiente = serializers.SerializerMethodField()

    class Meta:
        model = Alquiler
        fields = '__all__'

    def get_monto_total(self, obj):
        """
        ✅ Obtiene el total del alquiler usando calcular_total()
        """
        try:
            if hasattr(obj, "calcular_total"):
                return float(obj.calcular_total())
            return 0
        except Exception as e:
            print(f"Error calculando monto_total: {e}")
            return 0

    def get_total_pagos(self, obj):
        """
        Calcula el total pagado (SEÑA + SALDO) para este alquiler
        """
        try:
            pagos = obj.pagos.filter(tipo_pago__in=["SENIA", "SALDO"]).aggregate(
                total=Sum("monto")
            )
            return float(pagos["total"] or 0)
        except Exception:
            return 0

    def get_saldo_pendiente(self, obj):
        """
        Calcula el saldo pendiente: Total Alquiler - Pagos Realizados
        """
        try:
            # ✅ Usar calcular_total()
            total_alquiler = Decimal("0")
            if hasattr(obj, "calcular_total"):
                total_alquiler = Decimal(str(obj.calcular_total()))

            # Obtener pagos realizados (SEÑA + SALDO)
            pagos = obj.pagos.filter(tipo_pago__in=["SENIA", "SALDO"]).aggregate(
                total=Sum("monto")
            )
            total_pagado = Decimal(str(pagos["total"] or 0))

            # Calcular saldo pendiente
            saldo = total_alquiler - total_pagado
            return float(max(saldo, Decimal("0")))
        except Exception as e:
            print(f"Error calculando saldo pendiente: {e}")
            return 0

    def get_garantia_saldo_pendiente(self, obj):
        """
        Calcula cuánto falta cobrar de la garantía
        """
        try:
            # Obtener monto total de garantía
            garantia_total = Decimal(str(getattr(obj, "garantia_monto", 0) or 0))

            # Obtener garantía ya cobrada
            pagos_garantia = obj.pagos.filter(tipo_pago="GARANTIA").aggregate(
                total=Sum("monto")
            )
            garantia_cobrada = Decimal(str(pagos_garantia["total"] or 0))

            # Calcular pendiente
            pendiente = garantia_total - garantia_cobrada
            return float(max(pendiente, Decimal("0")))
        except Exception:
            return 0


# ========================================================================
# 🔥 NUEVOS SERIALIZERS PARA COMPROBANTES
# ========================================================================

class ComprobantePagoSerializer(serializers.ModelSerializer):
    """
    Serializer para ver y listar comprobantes
    """
    pago_id = serializers.IntegerField(source='pago.id_pago', read_only=True)
    sentido_display = serializers.CharField(source='get_sentido_display', read_only=True)
    
    class Meta:
        model = ComprobantePago
        fields = '__all__'
        read_only_fields = (
            'id_comprobante',
            'numero_comprobante',
            'fecha_emision',
            'created_at',
            'updated_at'
        )


class ComprobantePagoCreateSerializer(serializers.Serializer):
    """
    Serializer para crear un comprobante a partir de un pago.
    Este serializer extrae toda la información necesaria del pago
    y sus relaciones (alquiler, pedido, cliente, items).
    """
    pago_id = serializers.IntegerField(required=True)
    
    def validate_pago_id(self, value):
        """Validar que el pago existe y no tenga ya un comprobante"""
        try:
            pago = Pago.objects.get(id_pago=value)
        except Pago.DoesNotExist:
            raise serializers.ValidationError("El pago no existe.")
        
        # Verificar si ya tiene comprobante
        if hasattr(pago, 'comprobante'):
            raise serializers.ValidationError(
                f"Este pago ya tiene un comprobante generado: {pago.comprobante.numero_comprobante}"
            )
        
        return value
    
    def create(self, validated_data):
        """
        Crea el comprobante extrayendo todos los datos necesarios del pago
        """
        pago_id = validated_data['pago_id']
        pago = Pago.objects.get(id_pago=pago_id)
        
        # --- EXTRAER DATOS DEL CLIENTE ---
        cliente = pago.cliente
        cliente_nombre = ""
        cliente_documento = ""
        cliente_telefono = ""
        cliente_email = ""
        cliente_domicilio = ""
        
        if cliente:
            # Intentar diferentes combinaciones de nombres de campos
            apellido = getattr(cliente, 'apellido', '')
            nombre = getattr(cliente, 'nombre', '')
            cliente_nombre = f"{apellido} {nombre}".strip()
            
            if not cliente_nombre:
                cliente_nombre = getattr(cliente, 'nombre_completo', '') or str(cliente)
            
            cliente_documento = getattr(cliente, 'dni', '') or getattr(cliente, 'documento', '')
            cliente_telefono = getattr(cliente, 'telefono', '')
            cliente_email = getattr(cliente, 'email', '')
            cliente_domicilio = getattr(cliente, 'domicilio', '') or getattr(cliente, 'direccion', '')
        
        # --- EXTRAER DATOS DEL ALQUILER/PEDIDO ---
        alquiler = pago.alquiler
        pedido = pago.pedido
        
        alquiler_id = alquiler.id if alquiler else None
        pedido_id = pedido.id if pedido else None
        
        fecha_evento = None
        fecha_devolucion = None
        tipo_servicio = ""
        estado_pedido = ""
        items_json = []
        subtotal_productos = Decimal('0')
        total_servicio = Decimal('0')
        senia_pagada = Decimal('0')
        saldo_pendiente = Decimal('0')
        garantia_monto = Decimal('0')
        
        # --- SI ES ALQUILER ---
        if alquiler:
            fecha_evento = getattr(alquiler, 'fecha_evento', None)
            fecha_devolucion = getattr(alquiler, 'fecha_devolucion', None)
            
            # Tipo de servicio
            tipo_entrega = getattr(alquiler, 'tipo_entrega', '')
            if tipo_entrega:
                tipo_servicio = "Retiro" if tipo_entrega == "retiro" else "Envío"
            
            # Estado
            estado_pedido = getattr(alquiler, 'estado', 'Confirmado')
            
            # Datos financieros
            if hasattr(alquiler, 'calcular_total'):
                try:
                    total_servicio = Decimal(str(alquiler.calcular_total()))
                except:
                    total_servicio = Decimal(str(getattr(alquiler, 'monto_total', 0) or 0))
            else:
                total_servicio = Decimal(str(getattr(alquiler, 'monto_total', 0) or 0))
            
            # Calcular pagos realizados
            pagos_realizados = alquiler.pagos.filter(tipo_pago__in=["SENIA", "SALDO"]).aggregate(
                total=Sum("monto")
            )
            senia_pagada = Decimal(str(pagos_realizados["total"] or 0))
            saldo_pendiente = max(total_servicio - senia_pagada, Decimal('0'))
            
            garantia_monto = Decimal(str(getattr(alquiler, 'garantia_monto', 0) or 0))
            
            # Intentar obtener items del pedido relacionado
            if hasattr(alquiler, 'pedido') and alquiler.pedido:
                pedido_relacionado = alquiler.pedido
                pedido_id = pedido_relacionado.id
                
                if hasattr(pedido_relacionado, 'items'):
                    for item in pedido_relacionado.items.all():
                        producto_nombre = "Producto"
                        if hasattr(item, 'producto') and item.producto:
                            producto_nombre = getattr(item.producto, 'nombre', 'Producto')
                        
                        cantidad = int(getattr(item, 'cantidad', 0))
                        precio_unit = float(getattr(item, 'precio_unitario', 0))
                        subtotal = float(getattr(item, 'subtotal', 0))
                        
                        items_json.append({
                            "descripcion": producto_nombre,
                            "cantidad": cantidad,
                            "precio_unitario": precio_unit,
                            "importe": subtotal
                        })
                        subtotal_productos += Decimal(str(subtotal))
        
        # --- SI ES PEDIDO DIRECTO ---
        elif pedido:
            pedido_id = pedido.id
            fecha_evento = getattr(pedido, 'fecha_evento', None)
            estado_pedido = getattr(pedido, 'estado', 'Confirmado')
            
            if hasattr(pedido, 'items'):
                for item in pedido.items.all():
                    producto_nombre = "Producto"
                    if hasattr(item, 'producto') and item.producto:
                        producto_nombre = getattr(item.producto, 'nombre', 'Producto')
                    
                    cantidad = int(getattr(item, 'cantidad', 0))
                    precio_unit = float(getattr(item, 'precio_unitario', 0))
                    subtotal = float(getattr(item, 'subtotal', 0))
                    
                    items_json.append({
                        "descripcion": producto_nombre,
                        "cantidad": cantidad,
                        "precio_unitario": precio_unit,
                        "importe": subtotal
                    })
                    subtotal_productos += Decimal(str(subtotal))
            
            total_servicio = Decimal(str(getattr(pedido, 'monto_total', 0) or 0))
        
        # --- TIPO DE PAGO DISPLAY ---
        tipo_pago_display = pago.get_tipo_pago_display()
        metodo_pago_display = pago.get_metodo_pago_display()
        
        # --- CREAR COMPROBANTE ---
        comprobante = ComprobantePago.objects.create(
            pago=pago,
            fecha_emision=pago.fecha_pago,
            
            cliente_nombre=cliente_nombre,
            cliente_documento=cliente_documento,
            cliente_telefono=cliente_telefono,
            cliente_email=cliente_email,
            cliente_domicilio=cliente_domicilio,
            
            alquiler_id=alquiler_id,
            pedido_id=pedido_id,
            fecha_evento=fecha_evento,
            fecha_devolucion=fecha_devolucion,
            tipo_servicio=tipo_servicio,
            estado_pedido=estado_pedido,
            
            tipo_pago=pago.tipo_pago,
            tipo_pago_display=tipo_pago_display,
            sentido=pago.sentido,
            monto=abs(pago.monto),  # Siempre positivo en el comprobante
            metodo_pago=pago.metodo_pago,
            metodo_pago_display=metodo_pago_display,
            
            comprobante_referencia=pago.comprobante_pago or "",
            notas=pago.notas or "",
            
            subtotal_productos=subtotal_productos,
            total_servicio=total_servicio,
            senia_pagada=senia_pagada,
            saldo_pendiente=saldo_pendiente,
            garantia_monto=garantia_monto,
            
            items_json=items_json,
            
            observaciones=self._generar_observaciones(pago)
        )
        
        print(f"✅ Comprobante {comprobante.numero_comprobante} creado para pago #{pago.id_pago}")
        
        return comprobante
    
    def _generar_observaciones(self, pago):
        """
        Genera texto de observaciones según el tipo de pago
        """
        tipo = pago.tipo_pago
        
        observaciones_map = {
            "SENIA": "Esta seña corresponde al servicio de alquiler de vajilla y/o ambientaciones según condiciones previamente acordadas con el cliente. Ante cualquier duda o modificación, contactarse con el equipo de administración.",
            
            "SALDO": "Este comprobante corresponde al saldo del servicio de alquiler. El servicio se considera totalmente pagado.",
            
            "GARANTIA": "Esta garantía será devuelta al cliente al finalizar el servicio, previo control del estado de los productos alquilados.",
            
            "DEVOLUCION_GARANTIA": "Se realiza la devolución de la garantía al cliente. Los productos fueron devueltos en condiciones satisfactorias.",
            
            "APLICACION_GARANTIA": "La garantía ha sido aplicada para cubrir daños o faltantes según lo acordado en el contrato de alquiler.",
        }
        
        return observaciones_map.get(tipo, "Gracias por confiar en Hollywood Producciones. Ante cualquier duda o modificación, contactarse con el equipo de administración.")