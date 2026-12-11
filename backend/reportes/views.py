import datetime
from decimal import Decimal
from django.db.models import Count, Sum, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from inventario.models import Vehiculo, TrasladoVehiculo
from sucursal.models import Sucursal
from ventas.models import (
    OperacionVenta, TituloCredito, CuotaCredito, RegistroCobro, FormaPago,
)
from ventas.calculo_pagos import monto_en_moneda_base
from .serializers import ReporteMensualVentasSerializer, ReporteVehiculosPorEstadoSerializer, ReporteChequesSerializer, ReportePagaresSerializer, ReporteCuotasSerializer, ReporteDeudoresSerializer, ReporteDiarioSerializer
from inventario.permissions import nivel_rol, JERARQUIA_ROLES

# RF10 (reportes gerenciales) + RF02 (permisos por rol):
# - Ventas: dato financiero, vedado a Vendedor → nivel mínimo administrativo.
# - Stock: RF02 dice explícitamente que Vendedor sí tiene "acceso a
#   reportes básicos de stock" → nivel mínimo vendedor (sin restricción real).

ESTADOS_VEHICULO = [choice[0] for choice in Vehiculo._meta.get_field('estado').choices]
ESTADOS_VEHICULO_DISPLAY = dict(Vehiculo._meta.get_field('estado').choices)

ANIO_MINIMO = 2000
ANIO_MAXIMO = 2100


def _sucursal_permitida(request):
    """
    Devuelve (sucursal_id, response_de_error). Si response_de_error no es
    None, hay que devolverlo tal cual y cortar la ejecución de la vista.

    Superadministrador: puede pedir cualquier sucursal por querystring, o
    ninguna (ve todas, consolidado — RF10).
    Cualquier otro rol: siempre se fuerza a su propia sucursal asignada,
    ignorando lo que haya mandado en la URL (RNF03 / CU01 paso 8).
    """
    param_sucursal = request.query_params.get('sucursal')

    if nivel_rol(request.user) >= JERARQUIA_ROLES['superadministrador']:
        return (param_sucursal, None)

    if not request.user.sucursal_id:
        return (None, Response(
            {'detail': 'Tu usuario no tiene una sucursal asignada.'},
            status=status.HTTP_400_BAD_REQUEST,
        ))
    return (request.user.sucursal_id, None)


def _nombre_sucursal(sucursal_id):
    """Devuelve (nombre, response_de_error). None de error si todo bien."""
    if not sucursal_id:
        return ('Todas las sucursales', None)
    try:
        return (Sucursal.objects.get(pk=sucursal_id).nombre, None)
    except Sucursal.DoesNotExist:
        return (None, Response(
            {'detail': 'La sucursal indicada no existe.'},
            status=status.HTTP_404_NOT_FOUND,
        ))
    except (ValueError, TypeError):
        return (None, Response(
            {'detail': 'El parámetro "sucursal" debe ser un id numérico.'},
            status=status.HTTP_400_BAD_REQUEST,
        ))


class ReporteMensualVentasView(APIView):
    """
    GET /api/reportes/mensual-ventas/?mes=&anio=&sucursal=

    Cuenta como "venta realizada" una OperacionVenta con estado='completada'
    (coincide con la definición del documento: "Vendido: Operación
    concretada, boleto firmado").
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['administrativo']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            mes = int(request.query_params.get('mes'))
            anio = int(request.query_params.get('anio'))
        except (TypeError, ValueError):
            return Response(
                {'detail': 'Los parámetros "mes" y "anio" son obligatorios y deben ser números.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not (1 <= mes <= 12):
            return Response({'detail': 'El mes debe estar entre 1 y 12.'}, status=status.HTTP_400_BAD_REQUEST)

        if not (ANIO_MINIMO <= anio <= ANIO_MAXIMO):
            return Response(
                {'detail': f'El año debe estar entre {ANIO_MINIMO} y {ANIO_MAXIMO}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        queryset = OperacionVenta.objects.filter(
            estado='completada', fecha_operacion__year=anio, fecha_operacion__month=mes,
        ).select_related('vehiculo_vendido__marca', 'vehiculo_vendido__modelo', 'vendedor', 'sucursal')

        if sucursal_id:
            queryset = queryset.filter(sucursal_id=sucursal_id)

        queryset = queryset.order_by('fecha_operacion')

        total_facturado = queryset.aggregate(total=Sum('precio_final'))['total'] or 0

        vehiculos_vendidos = [
            {
                'patente': op.vehiculo_vendido.patente if op.vehiculo_vendido else None,
                'vin': op.vehiculo_vendido.vin if op.vehiculo_vendido else '',
                'marca': op.vehiculo_vendido.marca.nombre if op.vehiculo_vendido and op.vehiculo_vendido.marca else '',
                'modelo': op.vehiculo_vendido.modelo.nombre if op.vehiculo_vendido and op.vehiculo_vendido.modelo else '',
                'fecha_operacion': op.fecha_operacion,
                'precio_final': op.precio_final,
                'vendedor': op.vendedor.get_full_name() if op.vendedor else '',
                'sucursal': op.sucursal.nombre if op.sucursal else '',
            }
            for op in queryset
        ]

        data = {
            'mes': mes,
            'anio': anio,
            'sucursal': nombre_sucursal,
            'cantidad_ventas': len(vehiculos_vendidos),
            'total_facturado': total_facturado,
            'vehiculos_vendidos': vehiculos_vendidos,
        }
        serializer = ReporteMensualVentasSerializer(data)
        return Response(serializer.data)


class ReporteVehiculosPorEstadoView(APIView):
    """
    GET /api/reportes/vehiculos-por-estado/?sucursal=

    Siempre devuelve los 3 estados posibles (en_stock, reservado, vendido),
    incluso con cantidad 0, para que el frontend no tenga que adivinar qué
    estados existen.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['vendedor']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        queryset = Vehiculo.objects.all()  # Vehiculo.objects ya excluye los inactivos (ActiveManager)
        if sucursal_id:
            queryset = queryset.filter(sucursal_id=sucursal_id)

        conteos = dict.fromkeys(ESTADOS_VEHICULO, 0)
        for fila in queryset.values('estado').annotate(cantidad=Count('id')):
            conteos[fila['estado']] = fila['cantidad']

        totales_por_estado = [
            {'estado': estado, 'estado_display': ESTADOS_VEHICULO_DISPLAY[estado], 'cantidad': cantidad}
            for estado, cantidad in conteos.items()
        ]

        data = {
            'sucursal': nombre_sucursal,
            'total_vehiculos': sum(conteos.values()),
            'totales_por_estado': totales_por_estado,
        }
        serializer = ReporteVehiculosPorEstadoSerializer(data)
        return Response(serializer.data)


class ReporteVencimientoChequesView(APIView):
    """
    GET /api/reportes/vencimiento-cheques/?estado=&desde=&hasta=&sucursal=

    Cheques (TituloCredito tipo='cheque'), ordenados por fecha de cobro
    (fecha de vencimiento real, ya calculada por el modelo).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['administrativo']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        queryset = TituloCredito.objects.filter(tipo='cheque').select_related(
            'forma_pago__operacion__cliente', 'forma_pago__operacion__sucursal',
            'anticipo__cliente', 'anticipo__vehiculo__sucursal',
        )

        estado_param = request.query_params.get('estado')
        if estado_param:
            queryset = queryset.filter(estado=estado_param)

        desde = request.query_params.get('desde')
        hasta = request.query_params.get('hasta')
        if desde:
            queryset = queryset.filter(fecha_cobro__gte=desde)
        if hasta:
            queryset = queryset.filter(fecha_cobro__lte=hasta)

        queryset = queryset.order_by('fecha_cobro')

        estados_display = dict(TituloCredito.ESTADO_CHOICES)
        filas = []
        for titulo in queryset:
            cliente = None
            sucursal_obj = None

            if titulo.forma_pago_id and titulo.forma_pago.operacion_id:
                op = titulo.forma_pago.operacion
                cliente = op.cliente
                sucursal_obj = op.sucursal
            elif titulo.anticipo_id:
                cliente = titulo.anticipo.cliente
                if titulo.anticipo.vehiculo_id:
                    sucursal_obj = titulo.anticipo.vehiculo.sucursal

            if sucursal_id and (not sucursal_obj or str(sucursal_obj.id) != str(sucursal_id)):
                continue

            filas.append({
                'id': titulo.id,
                'numero_documento': titulo.numero_documento,
                'banco_emisor': titulo.banco_emisor,
                'monto': titulo.monto,
                'fecha_cobro': titulo.fecha_cobro,
                'estado': titulo.estado,
                'estado_display': estados_display.get(titulo.estado, titulo.estado),
                'cliente': cliente.get_full_name() if cliente else '—',
                'sucursal': sucursal_obj.nombre if sucursal_obj else '—',
            })

        monto_total = sum((f['monto'] for f in filas), Decimal('0'))

        data = {
            'sucursal': nombre_sucursal,
            'total_cheques': len(filas),
            'monto_total': monto_total,
            'cheques': filas,
        }
        serializer = ReporteChequesSerializer(data)
        return Response(serializer.data)

class ReporteVencimientoPagaresView(APIView):
    """
    GET /api/reportes/vencimiento-pagares/?estado=&desde=&hasta=&sucursal=

    Pagarés (TituloCredito tipo='pagare'), ordenados por fecha de cobro.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['administrativo']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        queryset = TituloCredito.objects.filter(tipo='pagare').select_related(
            'forma_pago__operacion__cliente', 'forma_pago__operacion__sucursal',
            'anticipo__cliente', 'anticipo__vehiculo__sucursal',
        )

        estado_param = request.query_params.get('estado')
        if estado_param:
            queryset = queryset.filter(estado=estado_param)

        desde = request.query_params.get('desde')
        hasta = request.query_params.get('hasta')
        if desde:
            queryset = queryset.filter(fecha_cobro__gte=desde)
        if hasta:
            queryset = queryset.filter(fecha_cobro__lte=hasta)

        queryset = queryset.order_by('fecha_cobro')

        estados_display = dict(TituloCredito.ESTADO_CHOICES)
        filas = []
        for titulo in queryset:
            cliente = None
            sucursal_obj = None

            if titulo.forma_pago_id and titulo.forma_pago.operacion_id:
                op = titulo.forma_pago.operacion
                cliente = op.cliente
                sucursal_obj = op.sucursal
            elif titulo.anticipo_id:
                cliente = titulo.anticipo.cliente
                if titulo.anticipo.vehiculo_id:
                    sucursal_obj = titulo.anticipo.vehiculo.sucursal

            if sucursal_id and (not sucursal_obj or str(sucursal_obj.id) != str(sucursal_id)):
                continue

            filas.append({
                'id': titulo.id,
                'numero_documento': titulo.numero_documento,
                'titular': titulo.titular,
                'monto': titulo.monto,
                'fecha_cobro': titulo.fecha_cobro,
                'estado': titulo.estado,
                'estado_display': estados_display.get(titulo.estado, titulo.estado),
                'cliente': cliente.get_full_name() if cliente else '—',
                'sucursal': sucursal_obj.nombre if sucursal_obj else '—',
            })

        monto_total = sum((f['monto'] for f in filas), Decimal('0'))

        data = {
            'sucursal': nombre_sucursal,
            'total_pagares': len(filas),
            'monto_total': monto_total,
            'pagares': filas,
        }
        serializer = ReportePagaresSerializer(data)
        return Response(serializer.data)

class ReporteCuotasACobrarView(APIView):
    """
    GET /api/reportes/cuotas-a-cobrar/?desde=&hasta=&sucursal=

    Cuotas de CreditoInterno pendientes de cobro (estado 'pendiente' o
    'vencida'), ordenadas por fecha de vencimiento.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['administrativo']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        queryset = CuotaCredito.objects.filter(
            estado__in=['pendiente', 'vencida'],
        ).select_related('credito_interno__operacion__cliente', 'credito_interno__operacion__sucursal')

        desde = request.query_params.get('desde')
        hasta = request.query_params.get('hasta')
        if desde:
            queryset = queryset.filter(fecha_vencimiento__gte=desde)
        if hasta:
            queryset = queryset.filter(fecha_vencimiento__lte=hasta)

        if sucursal_id:
            queryset = queryset.filter(credito_interno__operacion__sucursal_id=sucursal_id)

        queryset = queryset.order_by('fecha_vencimiento')

        estados_display = dict(CuotaCredito.ESTADO_CHOICES)
        filas = []
        for cuota in queryset:
            operacion = cuota.credito_interno.operacion
            filas.append({
                'id': cuota.id,
                'numero_cuota': cuota.numero_cuota,
                'monto_cuota': cuota.monto_cuota,
                'fecha_vencimiento': cuota.fecha_vencimiento,
                'estado': cuota.estado,
                'estado_display': estados_display.get(cuota.estado, cuota.estado),
                'cliente': operacion.cliente.get_full_name() if operacion.cliente else '—',
                'sucursal': operacion.sucursal.nombre if operacion.sucursal else '—',
            })

        monto_total = sum((f['monto_cuota'] for f in filas), Decimal('0'))

        data = {
            'sucursal': nombre_sucursal,
            'total_cuotas': len(filas),
            'monto_total': monto_total,
            'cuotas': filas,
        }
        serializer = ReporteCuotasSerializer(data)
        return Response(serializer.data)

class ReporteDeudoresView(APIView):
    """
    GET /api/reportes/deudores/?cliente=&sucursal=&desde=&hasta=

    Resumen de deuda pendiente por cliente, juntando cheques, pagarés y
    cuotas de crédito interno sin cobrar. Separado en dos secciones:
    deuda ya vencida (siempre completa, sin filtro de fecha — es la
    urgente) y próximos vencimientos (acotable por "desde"/"hasta").
    "cliente" filtra por texto libre contra nombre/apellido/razón social.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['administrativo']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        texto_cliente = (request.query_params.get('cliente') or '').strip().lower()
        desde = request.query_params.get('desde')
        hasta = request.query_params.get('hasta')
        hoy = timezone.now().date()

        # Juntamos las 3 fuentes de deuda pendiente en una sola lista de
        # tuplas (cliente, sucursal, monto, fecha, tipo) antes de agrupar.
        items = []

        titulos = TituloCredito.objects.exclude(estado__in=['cobrado', 'rechazado']).select_related(
            'forma_pago__operacion__cliente', 'forma_pago__operacion__sucursal',
            'anticipo__cliente', 'anticipo__vehiculo__sucursal',
        )
        for t in titulos:
            cliente = None
            sucursal_obj = None
            if t.forma_pago_id and t.forma_pago.operacion_id:
                op = t.forma_pago.operacion
                cliente = op.cliente
                sucursal_obj = op.sucursal
            elif t.anticipo_id:
                cliente = t.anticipo.cliente
                if t.anticipo.vehiculo_id:
                    sucursal_obj = t.anticipo.vehiculo.sucursal
            if not cliente:
                continue
            tipo = 'cheques' if t.tipo == 'cheque' else 'pagares'
            items.append((cliente, sucursal_obj, t.monto, t.fecha_cobro, tipo))

        cuotas = CuotaCredito.objects.filter(estado__in=['pendiente', 'vencida']).select_related(
            'credito_interno__operacion__cliente', 'credito_interno__operacion__sucursal',
        )
        for q in cuotas:
            operacion = q.credito_interno.operacion
            items.append((operacion.cliente, operacion.sucursal, q.monto_cuota, q.fecha_vencimiento, 'cuotas'))

        if texto_cliente:
            items = [i for i in items if texto_cliente in i[0].get_full_name().lower()]
        if sucursal_id:
            items = [i for i in items if i[1] and str(i[1].id) == str(sucursal_id)]

        vencidos_agrupado = {}
        proximos_agrupado = {}

        for cliente, sucursal_obj, monto, fecha, tipo in items:
            if fecha is None:
                continue

            if fecha < hoy:
                destino = vencidos_agrupado
            else:
                if desde and fecha < datetime.date.fromisoformat(desde):
                    continue
                if hasta and fecha > datetime.date.fromisoformat(hasta):
                    continue
                destino = proximos_agrupado

            clave = cliente.id
            if clave not in destino:
                destino[clave] = {
                    'cliente_id': cliente.id,
                    'cliente': cliente.get_full_name(),
                    'sucursal': sucursal_obj.nombre if sucursal_obj else '—',
                    'monto_cheques': Decimal('0'),
                    'monto_pagares': Decimal('0'),
                    'monto_cuotas': Decimal('0'),
                    'monto_total': Decimal('0'),
                }
            destino[clave][f'monto_{tipo}'] += monto
            destino[clave]['monto_total'] += monto

        deudores_vencidos = sorted(vencidos_agrupado.values(), key=lambda d: -d['monto_total'])
        proximos_vencimientos = sorted(proximos_agrupado.values(), key=lambda d: -d['monto_total'])

        data = {
            'sucursal': nombre_sucursal,
            'deudores_vencidos': deudores_vencidos,
            'total_vencido': sum((d['monto_total'] for d in deudores_vencidos), Decimal('0')),
            'proximos_vencimientos': proximos_vencimientos,
            'total_proximo': sum((d['monto_total'] for d in proximos_vencimientos), Decimal('0')),
        }
        serializer = ReporteDeudoresSerializer(data)
        return Response(serializer.data)

class ReporteDiarioView(APIView):
    """
    GET /api/reportes/diario/?sucursal=

    Movimientos de hoy: ventas completadas, cobros registrados, traslados
    confirmados y vehículos nuevos en stock. El "stock actualizado" en sí
    ya lo cubre el reporte de Vehículos por Estado (mismo criterio).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if nivel_rol(request.user) < JERARQUIA_ROLES['administrativo']:
            return Response(
                {'detail': 'No tenés permiso para ver este reporte.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sucursal_id, error = _sucursal_permitida(request)
        if error:
            return error

        nombre_sucursal, error = _nombre_sucursal(sucursal_id)
        if error:
            return error

        hoy = timezone.localdate()
        inicio_dia = timezone.make_aware(
            datetime.datetime.combine(hoy, datetime.time.min),
            timezone.get_current_timezone(),
        )
        fin_dia = inicio_dia + datetime.timedelta(days=1)

        # -- Ventas completadas hoy --
        ventas_qs = OperacionVenta.objects.filter(
            estado='completada', fecha_operacion=hoy,
        ).select_related('vehiculo_vendido__marca', 'vehiculo_vendido__modelo', 'cliente', 'sucursal')
        if sucursal_id:
            ventas_qs = ventas_qs.filter(sucursal_id=sucursal_id)

        ventas = [{
            'id': v.id,
            'cliente': v.cliente.get_full_name() if v.cliente else '—',
            'vehiculo': f"{v.vehiculo_vendido.marca.nombre} {v.vehiculo_vendido.modelo.nombre}" if v.vehiculo_vendido else '—',
            'precio_final': v.precio_final,
            'sucursal': v.sucursal.nombre if v.sucursal else '—',
        } for v in ventas_qs]

        cobros = []

        # -- Pagos directos de ventas de hoy (efectivo/transferencia/dólares) --
        # No todos los pagos generan RegistroCobro: efectivo, transferencia y
        # dólares se cobran en el momento de la venta. Se listan acá para que
        # "Cobros de hoy" no muestre solo cheques/pagarés y cuotas.
        pagos_venta_qs = FormaPago.objects.filter(
            fecha_registro__gte=inicio_dia,
            fecha_registro__lt=fin_dia,
            tipo_pago__in=['efectivo', 'transferencia', 'dolares'],
            operacion__estado__in=['confirmada', 'completada'],
        ).select_related('operacion__sucursal')
        for pago in pagos_venta_qs:
            sucursal_obj = pago.operacion.sucursal if pago.operacion else None
            if sucursal_id and (not sucursal_obj or str(sucursal_obj.id) != str(sucursal_id)):
                continue
            cobros.append({
                'id': pago.id,
                'origen': 'venta',
                'origen_display': 'Venta',
                'monto_pagado': monto_en_moneda_base(
                    pago.tipo_pago, pago.monto, pago.cotizacion_dolar
                ),
                'forma_cobro': pago.tipo_pago,
                'sucursal': sucursal_obj.nombre if sucursal_obj else '—',
            })

        # -- Cobros registrados hoy (títulos: cheques y pagarés) --
        cobros_qs = RegistroCobro.objects.filter(fecha_pago_real=hoy).select_related(
            'titulo__forma_pago__operacion__sucursal', 'titulo__anticipo__vehiculo__sucursal',
        )
        for c in cobros_qs:
            sucursal_obj = None
            titulo = c.titulo
            if titulo.forma_pago_id and titulo.forma_pago.operacion_id:
                sucursal_obj = titulo.forma_pago.operacion.sucursal
            elif titulo.anticipo_id and titulo.anticipo.vehiculo_id:
                sucursal_obj = titulo.anticipo.vehiculo.sucursal

            if sucursal_id and (not sucursal_obj or str(sucursal_obj.id) != str(sucursal_id)):
                continue

            cobros.append({
                'id': c.id,
                'origen': 'titulo',
                'origen_display': 'Título',
                'monto_pagado': c.monto_pagado,
                'forma_cobro': c.forma_cobro,
                'sucursal': sucursal_obj.nombre if sucursal_obj else '—',
            })

        # -- Cuotas de crédito interno pagadas hoy --
        # No generan RegistroCobro (ese modelo es solo para títulos), por eso
        # se suman acá de forma explícita. Sin esto el "Cobrado hoy" quedaba
        # incompleto cuando el cliente pagaba una cuota interna.
        cuotas_qs = CuotaCredito.objects.filter(
            estado='pagada', fecha_pago_real=hoy,
        ).select_related(
            'credito_interno__operacion__cliente',
            'credito_interno__operacion__sucursal',
        )
        for cuota in cuotas_qs:
            operacion = cuota.credito_interno.operacion
            sucursal_obj = operacion.sucursal if operacion else None
            if sucursal_id and (not sucursal_obj or str(sucursal_obj.id) != str(sucursal_id)):
                continue
            cobros.append({
                'id': cuota.id,
                'origen': 'cuota_interna',
                'origen_display': 'Cuota interna',
                'monto_pagado': cuota.monto_pagado or cuota.monto_cuota,
                'forma_cobro': cuota.forma_pago_cuota or '—',
                'sucursal': sucursal_obj.nombre if sucursal_obj else '—',
            })

        # -- Traslados confirmados hoy --
        traslados_qs = TrasladoVehiculo.objects.filter(
            estado='completado', fecha_traslado=hoy,
        ).select_related('vehiculo__marca', 'vehiculo__modelo', 'sucursal_origen', 'sucursal_destino')
        if sucursal_id:
            traslados_qs = traslados_qs.filter(
                Q(sucursal_origen_id=sucursal_id) | Q(sucursal_destino_id=sucursal_id)
            )

        traslados = [{
            'id': t.id,
            'vehiculo': f"{t.vehiculo.marca.nombre} {t.vehiculo.modelo.nombre}",
            'origen': t.sucursal_origen.nombre,
            'destino': t.sucursal_destino.nombre,
        } for t in traslados_qs]

        # -- Vehículos nuevos ingresados hoy --
        vehiculos_qs = Vehiculo.objects.filter(fecha_alta__date=hoy)
        if sucursal_id:
            vehiculos_qs = vehiculos_qs.filter(sucursal_id=sucursal_id)

        vehiculos_nuevos = [{
            'id': v.id,
            'vehiculo': f"{v.marca.nombre} {v.modelo.nombre}",
            'sucursal': v.sucursal.nombre if v.sucursal else '—',
        } for v in vehiculos_qs]

        data = {
            'fecha': hoy,
            'sucursal': nombre_sucursal,
            'ventas': ventas,
            'total_facturado_hoy': sum((v['precio_final'] for v in ventas), Decimal('0')),
            'cobros': cobros,
            'total_cobrado_hoy': sum((c['monto_pagado'] for c in cobros), Decimal('0')),
            'traslados': traslados,
            'vehiculos_nuevos': vehiculos_nuevos,
        }
        serializer = ReporteDiarioSerializer(data)
        return Response(serializer.data)