"""
RF02 / RN-22: permisos por rol en Documentación.

- Vendedor: solo consulta el estado de la documentación.
- Administrativo, Gerente y Superadministrador: pueden además cargar y
  modificar documentos, gestionar gestores y ver sus alertas.

Los permisos se validan antes que los datos, por eso estas pruebas no
necesitan crear vehículos: un 403 significa "rol sin permiso" y un 400 o
404 significa "el rol pasó el control y falló la validación o la búsqueda".
"""
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from usuario.models import Rol

User = get_user_model()

DOCUMENTOS = '/api/documentacion/documentacion-vehiculo/'
GESTORES = '/api/documentacion/gestores/'
TIPOS = '/api/documentacion/tipos-documento/'

ROLES_CON_ESCRITURA = ['administrativo', 'gerente', 'superadministrador']


def cliente_con_rol(rol_nombre):
    rol, _ = Rol.objects.get_or_create(nombre=rol_nombre)
    usuario = User.objects.create_user(
        username=f'usuario_{rol_nombre}', password='testpass123',
        email=f'{rol_nombre}@example.com', first_name='Test', last_name='User',
        rol=rol,
    )
    client = APIClient()
    client.force_authenticate(user=usuario)
    return client


class VendedorSoloConsultaTests(TestCase):
    def setUp(self):
        self.client = cliente_con_rol('vendedor')

    def test_puede_consultar_documentos_y_tipos(self):
        self.assertEqual(self.client.get(DOCUMENTOS).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(TIPOS).status_code, status.HTTP_200_OK)

    def test_puede_consultar_el_estado_de_documentacion(self):
        response = self.client.get(f'{DOCUMENTOS}estado-vehiculos/', {'ids': '1'})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_no_puede_cargar_un_documento(self):
        response = self.client.post(DOCUMENTOS, {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_no_puede_modificar_ni_borrar_un_documento(self):
        self.assertEqual(
            self.client.patch(f'{DOCUMENTOS}1/', {}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'{DOCUMENTOS}1/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_no_puede_crear_un_tipo_de_documento(self):
        response = self.client.post(TIPOS, {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_no_accede_a_gestores(self):
        self.assertEqual(self.client.get(GESTORES).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(GESTORES, {}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_no_ve_las_alertas_de_gestoria(self):
        response = self.client.get(f'{DOCUMENTOS}alertas-gestoria/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class RolesConEscrituraTests(TestCase):
    def test_pasan_el_control_de_permisos(self):
        for rol in ROLES_CON_ESCRITURA:
            with self.subTest(rol=rol):
                client = cliente_con_rol(rol)
                # Sin datos válidos la API responde 400: el rol pasó el control.
                self.assertEqual(
                    client.post(DOCUMENTOS, {}, format='json').status_code,
                    status.HTTP_400_BAD_REQUEST,
                )
                self.assertEqual(client.get(GESTORES).status_code, status.HTTP_200_OK)
                self.assertEqual(
                    client.get(f'{DOCUMENTOS}alertas-gestoria/').status_code,
                    status.HTTP_200_OK,
                )
                User.objects.all().delete()
                Rol.objects.all().delete()


class UsuarioSinSesionTests(TestCase):
    def test_sin_iniciar_sesion_no_accede_a_nada(self):
        client = APIClient()
        for url in (DOCUMENTOS, GESTORES, TIPOS):
            with self.subTest(url=url):
                self.assertEqual(client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)
