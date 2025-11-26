# dashboard/views.py 
from django.utils import timezone
from django.db.models import Sum, Q, Count
from django.db.models.functions import TruncDate
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from datetime import datetime, timedelta
from decimal import Decimal

from pedidos.models import Pedido
from alquileres.models import Alquiler, Cargo
from incidentes.models import Incidente
from pagos.models import Pago  # 👈 Import para el gráfico de pagos


class MetricsSummaryView(APIView):
    """Resumen de métricas principales del dashboard"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        year, month = now.year, now.month

        # 💰 Calcular Balance Total de Caja (INGRESOS - EGRESOS)
        ingresos_totales = Pago.objects.filter(
            sentido='INGRESO'
        ).aggregate(total=Sum('monto'))['total'] or Decimal('0')
        
        egresos_totales = Pago.objects.filter(
            sentido='EGRESO'
        ).aggregate(total=Sum('monto'))['total'] or Decimal('0')
        
        balance_total_caja = ingresos_totales - egresos_totales

        # 💰 Ingresos del mes (pedidos confirmados/entregados)
        ingresos_mes = Pedido.objects.filter(
            estado__in=["confirmado", "entregado"],
            fecha_hora_evento__year=year,
            fecha_hora_evento__month=month,
        ).aggregate(
            total=Sum("total")
        )["total"] or Decimal('0')

        # ⏳ Pedidos pendientes
        pedidos_pendientes = Pedido.objects.filter(estado="pendiente").count()

        # 📦 Alquileres totales (todos los registros)
        alquileres_total = Alquiler.objects.count()

        # ⚠️ Incidentes ABIERTOS
        incidentes_abiertos = Incidente.objects.filter(
            estado_incidente="abierto"
        ).count()

        return Response({
            "balance_total_caja": float(balance_total_caja),
            "ingresos_mes": float(ingresos_mes),
            "alquileres_total": alquileres_total,
            "pedidos_pendientes": pedidos_pendientes,
            "incidentes_abiertos": incidentes_abiertos,
        })


class RecentActivityView(APIView):
    """Actividad reciente del sistema"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = []

        # 🧾 Últimos 6 pedidos
        for p in Pedido.objects.select_related('cliente').order_by('-id')[:6]:
            tone = "ok" if p.estado in ("confirmado", "entregado") else \
                   "warning" if p.estado == "pendiente" else "info"

            dt = p.fecha_hora_evento or p.creado_en
            # Corregir datetime naive
            if timezone.is_naive(dt):
                dt = timezone.make_aware(dt, timezone.get_current_timezone())
            time_txt = timezone.localtime(dt).strftime("%d/%m %H:%M")

            items.append({
                "tone": tone,
                "title": f"Pedido {p.get_estado_display()}",
                "ref": f"#PO{p.id:05d}",
                "time": time_txt,
                "amount": f"${p.total:,.2f}",
                "badge": None,
                "ts": dt,
            })

        # ⚠️ Últimos 4 incidentes
        for inc in Incidente.objects.select_related(
            'det_alquiler__alquiler',
            'det_alquiler__producto'
        ).order_by('-id')[:4]:
            dt = inc.fecha_incidente
            if timezone.is_naive(dt):
                dt = timezone.make_aware(dt, timezone.get_current_timezone())
            estado_display = {
                'abierto': 'warning',
                'resuelto': 'ok',
                'anulado': 'info'
            }.get(inc.estado_incidente, 'info')

            items.append({
                "tone": estado_display,
                "title": f"Incidente {inc.get_estado_incidente_display()}",
                "ref": f"#INC{inc.id:04d}",
                "time": timezone.localtime(dt).strftime("%d/%m %H:%M"),
                "amount": None,
                "badge": inc.get_tipo_incidente_display()[:15] if inc.tipo_incidente else None,
                "ts": dt,
            })

        # Ordenar por fecha descendente y limitar a 10
        items.sort(key=lambda x: x["ts"], reverse=True)
        items = [{k: v for k, v in it.items() if k != "ts"} for it in items[:10]]

        return Response({"items": items})


class MetricsChartView(APIView):
    """
    Datos para gráfico de Ingresos vs Egresos
    Ingresos: suma de pedidos confirmados/entregados
    Egresos: cargos adicionales (incidentes, demoras, etc.)
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start_date = request.GET.get('start_date')
        end_date = request.GET.get('end_date')

        if not start_date or not end_date:
            return Response({
                "error": "Faltan parámetros start_date o end_date"
            }, status=400)

        try:
            start = datetime.strptime(start_date, '%Y-%m-%d').date()
            end = datetime.strptime(end_date, '%Y-%m-%d').date()
        except ValueError:
            return Response({
                "error": "Formato de fecha inválido. Use YYYY-MM-DD"
            }, status=400)

        # INGRESOS: Pedidos confirmados/entregados agrupados por fecha
        ingresos_query = Pedido.objects.filter(
            fecha_hora_evento__date__gte=start,
            fecha_hora_evento__date__lte=end,
            estado__in=['confirmado', 'entregado']
        ).annotate(
            fecha=TruncDate('fecha_hora_evento')
        ).values('fecha').annotate(
            total_ingresos=Sum('total')
        ).order_by('fecha')

        # EGRESOS: Cargos adicionales agrupados por fecha
        egresos_query = Cargo.objects.filter(
            creado_en__date__gte=start,
            creado_en__date__lte=end,
        ).annotate(
            fecha=TruncDate('creado_en')
        ).values('fecha').annotate(
            total_egresos=Sum('monto')
        ).order_by('fecha')

        # Crear diccionario de fechas para combinar datos
        data_dict = {}
        
        # Agregar ingresos
        for item in ingresos_query:
            fecha = item['fecha']
            data_dict[fecha] = {
                'fecha': fecha.strftime('%Y-%m-%d'),
                'ingresos': float(item['total_ingresos'] or 0),
                'egresos': 0
            }
        
        # Agregar egresos
        for item in egresos_query:
            fecha = item['fecha']
            if fecha not in data_dict:
                data_dict[fecha] = {
                    'fecha': fecha.strftime('%Y-%m-%d'),
                    'ingresos': 0,
                    'egresos': 0
                }
            data_dict[fecha]['egresos'] = float(item['total_egresos'] or 0)

        # Convertir a lista ordenada
        chart_data = [
            {
                'fecha': v['fecha'],
                'ingresos': round(v['ingresos'], 2),
                'egresos': round(v['egresos'], 2)
            }
            for k, v in sorted(data_dict.items())
        ]

        return Response({
            "chart_data": chart_data,
            "start_date": start_date,
            "end_date": end_date,
        })


class PaymentDistributionView(APIView):
    """
    Distribución de formas de pago en pedidos confirmados/entregados
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        pedidos = Pedido.objects.filter(
            estado__in=['confirmado', 'entregado']
        ).exclude(
            forma_pago=''
        ).values('forma_pago').annotate(
            count=Count('id')
        )

        total_pedidos = sum(p['count'] for p in pedidos)
        
        if total_pedidos == 0:
            return Response({
                "distribution": [
                    {"name": "Efectivo", "value": 45, "color": "#10b981"},
                    {"name": "Transferencia", "value": 55, "color": "#3b82f6"},
                ]
            })

        efectivo_count = transferencia_count = tarjeta_count = otros_count = 0

        for p in pedidos:
            forma = p['forma_pago'].lower()
            count = p['count']
            
            if 'efectivo' in forma or 'cash' in forma:
                efectivo_count += count
            elif 'transfer' in forma or 'deposito' in forma or 'banco' in forma:
                transferencia_count += count
            elif 'tarjeta' in forma or 'card' in forma or 'debito' in forma or 'credito' in forma:
                tarjeta_count += count
            else:
                otros_count += count

        distribution = []
        if efectivo_count > 0:
            distribution.append({"name": "Efectivo", "value": round((efectivo_count / total_pedidos) * 100, 1), "color": "#10b981"})
        if transferencia_count > 0:
            distribution.append({"name": "Transferencia", "value": round((transferencia_count / total_pedidos) * 100, 1), "color": "#3b82f6"})
        if tarjeta_count > 0:
            distribution.append({"name": "Tarjeta", "value": round((tarjeta_count / total_pedidos) * 100, 1), "color": "#f59e0b"})
        if otros_count > 0:
            distribution.append({"name": "Otros", "value": round((otros_count / total_pedidos) * 100, 1), "color": "#8b5cf6"})

        if not distribution:
            distribution = [
                {"name": "Efectivo", "value": 45, "color": "#10b981"},
                {"name": "Transferencia", "value": 55, "color": "#3b82f6"},
            ]

        return Response({"distribution": distribution})


class DashboardStatsExtendedView(APIView):
    """
    Estadísticas extendidas para el dashboard
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        
        alquileres_activos = Alquiler.objects.exclude(
            estado__in=['finalizado', 'cancelado']
        ).count()

        productos_en_incidente = Incidente.objects.filter(
            estado_incidente='abierto'
        ).aggregate(
            total=Sum('cantidad_afectada')
        )['total'] or 0

        garantias_pendientes = Alquiler.objects.filter(
            garantia_estado='pendiente',
            estado='finalizado'
        ).count()

        fecha_limite = now + timedelta(days=7)
        pedidos_proximos = Pedido.objects.filter(
            fecha_hora_evento__gte=now,
            fecha_hora_evento__lte=fecha_limite,
            estado='confirmado'
        ).count()

        return Response({
            "alquileres_activos": alquileres_activos,
            "productos_en_incidente": productos_en_incidente,
            "garantias_pendientes": garantias_pendientes,
            "pedidos_proximos": pedidos_proximos,
        })


class PaymentsFlowChartView(APIView):
    """
    Gráfico de flujo de caja basado en PAGOS (modelo Pago).
    - Usa fecha_pago
    - Filtra por rango de fechas [start_date, end_date] inclusive
    - Devuelve totales de ingresos y egresos + datos diarios para gráfico
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        start_date_str = request.GET.get('start_date')
        end_date_str = request.GET.get('end_date')

        if not start_date_str or not end_date_str:
            return Response({
                "error": "Faltan parámetros start_date o end_date"
            }, status=400)

        try:
            # Parseamos como date (naive, sin zona horaria)
            start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
            end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
        except ValueError:
            return Response({
                "error": "Formato de fecha inválido. Use YYYY-MM-DD"
            }, status=400)

        if start_date > end_date:
            return Response({
                "error": "La fecha de inicio no puede ser mayor a la fecha de fin"
            }, status=400)

        # Filtro base (naive)
        base_filter = Q(
            fecha_pago__date__gte=start_date,
            fecha_pago__date__lte=end_date
        )

        # 1️⃣ Totales generales del período
        totals = Pago.objects.filter(base_filter).aggregate(
            total_ingresos=Sum('monto', filter=Q(sentido='INGRESO')),
            total_egresos=Sum('monto', filter=Q(sentido='EGRESO')),
        )

        total_ingresos_general = float(totals['total_ingresos'] or 0)
        total_egresos_general = float(totals['total_egresos'] or 0)

        # 2️⃣ Datos diarios para gráfico

        # Ingresos
        ingresos_query = (
            Pago.objects
            .filter(base_filter, sentido='INGRESO')
            .annotate(fecha=TruncDate('fecha_pago'))
            .values('fecha')
            .annotate(total_ingresos=Sum('monto'))
            .order_by('fecha')
        )

        # Egresos
        egresos_query = (
            Pago.objects
            .filter(base_filter, sentido='EGRESO')
            .annotate(fecha=TruncDate('fecha_pago'))
            .values('fecha')
            .annotate(total_egresos=Sum('monto'))
            .order_by('fecha')
        )

        data_dict = {}

        # Agregar ingresos
        for item in ingresos_query:
            fecha = item['fecha']
            if fecha is None:
                continue
            data_dict[fecha] = {
                'fecha': fecha.strftime('%Y-%m-%d'),
                'ingresos': float(item['total_ingresos'] or 0),
                'egresos': 0.0,
            }

        # Agregar egresos
        for item in egresos_query:
            fecha = item['fecha']
            if fecha is None:
                continue
            if fecha not in data_dict:
                data_dict[fecha] = {
                    'fecha': fecha.strftime('%Y-%m-%d'),
                    'ingresos': 0.0,
                    'egresos': 0.0,
                }
            data_dict[fecha]['egresos'] = float(item['total_egresos'] or 0)

        chart_data = [
            {
                'fecha': v['fecha'],
                'ingresos': round(v['ingresos'], 2),
                'egresos': round(v['egresos'], 2),
            }
            for _, v in sorted(data_dict.items())
        ]

        return Response({
            "chart_data": chart_data,
            "start_date": start_date_str,
            "end_date": end_date_str,
            "total_ingresos": total_ingresos_general,
            "total_egresos": total_egresos_general,
        })


class DriverDeliveriesView(APIView):
    """
    Entregas asignadas al chofer actual
    Solo para usuarios con rol 'chofer'
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        
        # Verificar que el usuario sea chofer
        if not hasattr(user, 'role') or user.role != 'chofer':
            return Response({
                "error": "Solo los choferes pueden acceder a este endpoint"
            }, status=403)
        
        # Importar el modelo y serializer de Entrega
        from entregas.models import Entrega
        from entregas.serializers import EntregaSerializer
        
        # Filtrar entregas asignadas al chofer con estado pendiente o en_camino
        entregas = Entrega.objects.filter(
            responsable_principal__usuario=user,
            estado_entrega__in=['pendiente', 'en_camino']
        ).select_related(
            'alquiler',
            'alquiler__cliente_fk',
            'responsable_principal'
        ).order_by('-fecha_hora_entrega', '-id')
        
        serializer = EntregaSerializer(entregas, many=True)
        
        return Response(serializer.data)
