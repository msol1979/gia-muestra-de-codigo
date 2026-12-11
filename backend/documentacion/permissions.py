from rest_framework.permissions import SAFE_METHODS, BasePermission

from inventario.permissions import JERARQUIA_ROLES, nivel_rol


class SoloLecturaOAdministrativo(BasePermission):
    """
    RF02: el vendedor solo consulta (GET, HEAD, OPTIONS). Crear, modificar
    y borrar requiere rol Administrativo o superior.
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True
        return nivel_rol(request.user) >= JERARQUIA_ROLES['administrativo']
