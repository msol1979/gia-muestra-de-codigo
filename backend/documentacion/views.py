from datetime import timedelta

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from inventario.models import Vehiculo
from inventario.permissions import EsAdministrativoOSuperior

from .models import DocumentacionVehiculo, Gestor, TipoDocumento
from .permissions import SoloLecturaOAdministrativo

from .serializers import (
    DocumentacionVehiculoSerializer,
    GestorSerializer,
    TipoDocumentoSerializer,
)


class TipoDocumentoViewSet(viewsets.ModelViewSet):
    queryset = TipoDocumento.objects.filter(activo=True)
    serializer_class = TipoDocumentoSerializer
    permission_classes = [SoloLecturaOAdministrativo]


class GestorViewSet(viewsets.ModelViewSet):
    serializer_class = GestorSerializer
    permission_classes = [EsAdministrativoOSuperior]

    def get_queryset(self):
        # El filtro por estado solo aplica al listado — al buscar un gestor
        # puntual por ID (editar, cambiar estado) hay que poder encontrarlo
        # sin importar si está activo o no.
        if self.action != "list":
            return Gestor.objects.all()

        estado = self.request.query_params.get("estado")
        if estado:
            return Gestor.objects.filter(estado=estado)
        return Gestor.objects.filter(estado="activo").order_by("-id")

    def destroy(self, request, *args, **kwargs):
        """Baja lógica: nunca se borra físicamente un gestor.

        La UI de Gestores envía PATCH para activar/desactivar, pero el
        ModelViewSet también expone DELETE. Lo interceptamos para que un
        DELETE accidental no desvincule documentación histórica ni pierda
        el registro del gestor.
        """
        gestor = self.get_object()
        gestor.estado = "inactivo"
        gestor.save(update_fields=["estado", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class DocumentacionVehiculoViewSet(viewsets.ModelViewSet):
    queryset = DocumentacionVehiculo.objects.filter(activo=True)
    serializer_class = DocumentacionVehiculoSerializer
    permission_classes = [SoloLecturaOAdministrativo]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["vehiculo", "estado_documento", "gestor", "tipo_documento"]

    def get_permissions(self):
        # Las alertas de gestoría son seguimiento administrativo: el vendedor no las ve.
        if self.action == "alertas_gestoria":
            return [EsAdministrativoOSuperior()]
        return super().get_permissions()
    
    @action(detail=False, methods=["get"], url_path="buscar")
    def buscar_por_patente_o_vin(self, request):
        """Búsqueda de documentación por patente o VIN del vehículo."""
        query = request.query_params.get("q")
        if not query:
            return Response(
                {"error": "Debe proporcionar una patente o VIN en el parámetro 'q'"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        docs = DocumentacionVehiculo.objects.filter(activo=True).filter(
            Q(vehiculo__patente__iexact=query) | Q(vehiculo__vin__iexact=query)
        )

        serializer = self.get_serializer(docs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="estado-vehiculo/(?P<vehiculo_id>[^/.]+)")
    def estado_vehiculo(self, request, vehiculo_id=None):
        """
        Informa si la documentación de un vehículo está Completa,
        y en caso contrario, qué tipos de documento obligatorios faltan.
        Pensado para ser consultado por la app 'ventas' antes de permitir
        la entrega del vehículo al cliente.
        """
        vehiculo = get_object_or_404(Vehiculo, pk=vehiculo_id)

        faltantes = DocumentacionVehiculo.documentos_faltantes(vehiculo)

        return Response(
            {
                "vehiculo_id": vehiculo.id,
                "documentacion_completa": len(faltantes) == 0,
                "documentos_faltantes": faltantes,
            }
        )

    @action(detail=False, methods=["get"], url_path="estado-vehiculos")
    def estado_vehiculos(self, request):
        """
        Versión en lote de estado-vehiculo, para la columna Completa/Incompleta
        de la matriz: recibe ?ids=1,2,3 y devuelve, por cada vehículo, si su
        documentación está completa y qué falta (RF08 / RN-18). Usa la misma
        regla (documentos_faltantes) para que el criterio esté en un solo lugar.
        """
        ids_param = request.query_params.get("ids", "")
        try:
            ids = [int(valor) for valor in ids_param.split(",") if valor.strip()]
        except ValueError:
            return Response(
                {"detail": "ids debe ser una lista de números separados por coma."},
                status=400,
            )

        if len(ids) > 200:
            return Response(
                {"detail": "Se pueden consultar hasta 200 vehículos por vez."},
                status=400,
            )

        resultado = []
        for vehiculo in Vehiculo.objects.filter(pk__in=ids):
            faltantes = DocumentacionVehiculo.documentos_faltantes(vehiculo)
            resultado.append(
                {
                    "vehiculo_id": vehiculo.id,
                    "documentacion_completa": len(faltantes) == 0,
                    "cantidad_faltantes": len(faltantes),
                    "documentos_faltantes": faltantes,
                }
            )

        return Response(resultado)

    @action(detail=False, methods=["get"], url_path="alertas-vencimiento")
    def alertas_vencimiento(self, request):
        """
        Documentos con fecha_vencimiento vencida o próxima a vencer
        (por defecto, dentro de los próximos 30 días). Uso: dashboard de
        alertas para VTV / Informe de Multas.
        """
        dias = int(request.query_params.get("dias", 30))
        limite = timezone.now().date() + timedelta(days=dias)

        docs = DocumentacionVehiculo.objects.filter(
            activo=True,
            fecha_vencimiento__isnull=False,
            fecha_vencimiento__lte=limite,
        ).order_by("fecha_vencimiento")

        serializer = self.get_serializer(docs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="alertas-gestoria")
    def alertas_gestoria(self, request):
        """
        Documentos con gestor asignado cuya fecha_estimada_devolucion ya
        pasó y que todavía no volvieron (sin fecha_devolucion_real). Uso:
        alertas de plazo de gestoría en el navbar.
        """
        hoy = timezone.now().date()

        docs = DocumentacionVehiculo.objects.filter(
            activo=True,
            gestor__isnull=False,
            fecha_devolucion_real__isnull=True,
            fecha_estimada_devolucion__isnull=False,
            fecha_estimada_devolucion__lt=hoy,
        ).order_by("fecha_estimada_devolucion")

        serializer = self.get_serializer(docs, many=True)
        return Response(serializer.data)