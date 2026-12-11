from rest_framework import serializers

from .models import DocumentacionVehiculo, Gestor, TipoDocumento
from inventario.permissions import nivel_rol, JERARQUIA_ROLES

# Orden en el que puede avanzar un documento — nunca hacia atrás.
ORDEN_ESTADOS = ["pendiente", "recibido", "en_tramite", "completado"]


class TipoDocumentoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoDocumento
        fields = "__all__"


class GestorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Gestor
        fields = "__all__"


class DocumentacionVehiculoSerializer(serializers.ModelSerializer):

    nombre_tipo_documento = serializers.CharField(source="tipo_documento.nombre", read_only=True)
    patente_vehiculo = serializers.CharField(source="vehiculo.patente", read_only=True)
    vin_vehiculo = serializers.CharField(source="vehiculo.vin", read_only=True)
    marca_vehiculo = serializers.CharField(source="vehiculo.marca.nombre", read_only=True)
    modelo_vehiculo = serializers.CharField(source="vehiculo.modelo.nombre", read_only=True)
    nombre_gestor = serializers.SerializerMethodField()
    esta_vencido = serializers.ReadOnlyField()

    class Meta:
        model = DocumentacionVehiculo
        fields = "__all__"
        read_only_fields = ["activo", "fecha_alta", "updated_at"]

    def get_nombre_gestor(self, obj):
        if obj.gestor_id:
            return f"{obj.gestor.nombre} {obj.gestor.apellido}"
        return None

    def _valor(self, data, campo):
        """
        Devuelve el valor efectivo de un campo, sea que venga en el payload
        (create, o PATCH que sí lo toca) o que haya que ir a buscarlo a la
        instancia ya guardada (PATCH que no lo toca). Así una actualización
        parcial nunca "pierde de vista" datos que ya estaban guardados.
        """
        if campo in data:
            return data[campo]
        if self.instance is not None:
            return getattr(self.instance, campo, None)
        return None

    def validate_archivo_pdf(self, value):
        if value and getattr(value, "content_type", None) != "application/pdf":
            raise serializers.ValidationError("El archivo debe ser un PDF.")
        return value

    def validate(self, data):
        gestor = self._valor(data, "gestor")
        fecha_entrega_gestor = self._valor(data, "fecha_entrega_gestor")
        fecha_estimada = self._valor(data, "fecha_estimada_devolucion")
        fecha_real = self._valor(data, "fecha_devolucion_real")
        fecha_recepcion = self._valor(data, "fecha_recepcion")
        fecha_vencimiento = self._valor(data, "fecha_vencimiento")
        estado_documento = self._valor(data, "estado_documento")
        tipo_documento = self._valor(data, "tipo_documento")
        vehiculo = self._valor(data, "vehiculo")

        errores = {}

        # -- Permisos: cambiar un gestor ya asignado requiere rol habilitado --
        # (alta inicial del gestor queda abierta a cualquiera, según RF02)
        if self.instance and self.instance.gestor_id and "gestor" in data:
            gestor_nuevo_id = data["gestor"].id if data["gestor"] else None
            if gestor_nuevo_id != self.instance.gestor_id:
                request = self.context.get("request")
                usuario = getattr(request, "user", None)
                if nivel_rol(usuario) < JERARQUIA_ROLES["gerente"]:
                    errores["gestor"] = (
                        "Solo un superadministrador o gerente puede modificar "
                        "el gestor de un documento que ya tiene uno asignado."
                    )

        # -- Un solo gestor por vehículo --
        # Si se está asignando un gestor, todos los demás documentos activos
        # de ese mismo vehículo (si ya tienen gestor) deben tener el MISMO.
        if gestor and vehiculo and "gestor" not in errores:
            otros_con_gestor_distinto = DocumentacionVehiculo.objects.filter(
                vehiculo=vehiculo, activo=True, gestor__isnull=False,
            ).exclude(gestor_id=gestor.id)
            if self.instance:
                otros_con_gestor_distinto = otros_con_gestor_distinto.exclude(pk=self.instance.pk)
            otro = otros_con_gestor_distinto.first()
            if otro:
                errores["gestor"] = (
                    f"Este vehículo ya tiene asignado a {otro.gestor.nombre} {otro.gestor.apellido} "
                    "en otro documento. Un vehículo solo puede tener un gestor a la vez."
                )

        # -- El gestor asignado debe estar activo --
        if gestor and gestor.estado != "activo" and "gestor" not in errores:
            errores["gestor"] = "No se puede asignar un gestor dado de baja."

        # -- RN-19: gestor requiere fecha de entrega y fecha estimada --
        if gestor:
            if not fecha_entrega_gestor:
                errores["fecha_entrega_gestor"] = "Obligatoria cuando se asigna un gestor."
            if not fecha_estimada:
                errores["fecha_estimada_devolucion"] = "Obligatoria cuando se asigna un gestor."

        # -- Coherencia de fechas de gestoría --
        if fecha_entrega_gestor and fecha_estimada and fecha_estimada < fecha_entrega_gestor:
            errores["fecha_estimada_devolucion"] = "No puede ser anterior a la fecha de entrega al gestor."

        if fecha_entrega_gestor and fecha_real and fecha_real < fecha_entrega_gestor:
            errores["fecha_devolucion_real"] = "No puede ser anterior a la fecha de entrega al gestor."

        # -- Recepción / completado --
        if estado_documento in ["recibido", "completado"] and not fecha_recepcion:
            errores["fecha_recepcion"] = f"Obligatoria cuando el estado es '{estado_documento}'."

        if estado_documento == "completado" and gestor and not fecha_real:
            errores["fecha_devolucion_real"] = "Obligatoria al completar un documento que tiene gestor asignado."

        # -- requiere_vencimiento --
        if tipo_documento and getattr(tipo_documento, "requiere_vencimiento", False):
            if estado_documento == "completado" and not fecha_vencimiento:
                errores["fecha_vencimiento"] = "Obligatoria al completar este tipo de documento."

        # -- El estado solo puede avanzar, nunca retroceder --
        if self.instance and "estado_documento" in data:
            estado_actual = self.instance.estado_documento
            estado_nuevo = data["estado_documento"]
            if estado_actual in ORDEN_ESTADOS and estado_nuevo in ORDEN_ESTADOS:
                if ORDEN_ESTADOS.index(estado_nuevo) < ORDEN_ESTADOS.index(estado_actual):
                    errores["estado_documento"] = (
                        f"No se puede retroceder de '{estado_actual}' a '{estado_nuevo}'."
                    )

        if errores:
            raise serializers.ValidationError(errores)

        return data
