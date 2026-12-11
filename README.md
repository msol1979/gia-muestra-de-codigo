# GIA – Muestra de código

**Gestión Integral Automotriz** · Sistema web de gestión para una concesionaria multisucursal

> Este es un **repositorio de muestra**. El sistema completo es privado porque se desarrolló en equipo para un cliente real. Acá incluyo algunos archivos que desarrollé yo, para mostrar cómo programo.

---

## El proyecto

GIA es una aplicación web para **Del Valle Automotores** (Concepción, Tucumán), una concesionaria que trabajaba solo con planillas de Excel. El sistema centraliza el stock de vehículos 0 km y usados, los clientes, las ventas con formas de pago combinadas, las cobranzas, la documentación, los traslados entre sucursales, los reportes gerenciales y la auditoría, con permisos según el rol de cada usuario.

Fue el proyecto final de la **Tecnicatura en Desarrollo de Software** del ITSE (Instituto Tecnológico Santiago del Estero), desarrollado por un equipo de cuatro personas y presentado ante el tribunal docente en noviembre de 2026 (versión integrada 0.9.0-beta.1).

**Tecnologías:** Python · Django · Django REST Framework · JWT · MySQL · React · Vite · Bootstrap · Vitest · Git

## Mi participación

- **Diseño:** diseño inicial del frontend en Figma.
- **Frontend inicial:** primeras pantallas de listado de clientes y de vehículos en React.
- **Módulo de Documentación (completo, backend y frontend):** matriz de 12 documentos por vehículo con estado *Completa / Incompleta*, administración de gestores externos, carga de archivos PDF y búsqueda por patente o VIN.
- **Módulo de Reportes (completo, backend y frontend):** siete reportes gerenciales (diario, mensual de ventas, vehículos por estado, vencimiento de cheques y de pagarés, cuotas a cobrar y deudores), con acceso según el rol y exportación a CSV.
- **Calidad:** pruebas automatizadas de backend (Django) y de frontend (Vitest).
- **Trabajo en equipo:** integración de mis módulos con Git y GitHub (ramas, merges, resolución de conflictos y migraciones compatibles).
- **Análisis:** participación en el documento de análisis y diseño del sistema, y su actualización posterior contrastándolo con el código implementado.

## Archivos de esta muestra

### Backend (Django + Django REST Framework)

| Archivo | Qué muestra |
|---|---|
| [`backend/documentacion/models.py`](backend/documentacion/models.py) | Modelos de datos (tipos de documento, gestores y documentación por vehículo) y la regla de negocio que calcula qué documentos le faltan a un vehículo y por qué motivo: no iniciado, vencido o en trámite. |
| [`backend/documentacion/serializers.py`](backend/documentacion/serializers.py) | Validaciones de la API: los estados de un documento solo avanzan, un único gestor por vehículo, coherencia entre fechas y control de permisos al cambiar un gestor ya asignado. |
| [`backend/documentacion/permissions.py`](backend/documentacion/permissions.py) | Permiso por rol: el vendedor solo consulta; desde el rol administrativo se puede crear y modificar. |
| [`backend/documentacion/tests_permisos.py`](backend/documentacion/tests_permisos.py) | Pruebas automatizadas de los permisos de cada rol sobre la API. |
| [`backend/documentacion/views.py`](backend/documentacion/views.py) | Endpoints de la API de Documentación y Gestores. |
| [`backend/reportes/views.py`](backend/reportes/views.py) | Endpoints de los siete reportes gerenciales, con filtros por fecha y sucursal y acceso según el rol. |

### Frontend (React)

| Archivo | Qué muestra |
|---|---|
| [`frontend/documentacion/DocumentacionPage.jsx`](frontend/documentacion/DocumentacionPage.jsx) | Matriz de documentación por vehículo: 12 documentos con su estado, búsqueda por patente o VIN y paginación. |
| [`frontend/documentacion/GestoresPage.jsx`](frontend/documentacion/GestoresPage.jsx) | Listado y administración de gestores externos. |
| [`frontend/documentacion/GestorForm.jsx`](frontend/documentacion/GestorForm.jsx) | Formulario en ventana emergente para crear y editar gestores: carga de datos, validación, estados de carga y manejo de errores. |
| [`frontend/documentacion/GestorForm.test.jsx`](frontend/documentacion/GestorForm.test.jsx) | Pruebas del formulario con Vitest y Testing Library. |
| [`frontend/reportes/ReportesPage.jsx`](frontend/reportes/ReportesPage.jsx) | Pantalla de los siete reportes, con filtros, totales y exportación a CSV. |
| [`frontend/reportes/ReportesPage.test.jsx`](frontend/reportes/ReportesPage.test.jsx) | Pruebas de la pantalla de Reportes con Vitest. |
| [`frontend/utils/exportarCSV.js`](frontend/utils/exportarCSV.js) | Utilidad reutilizable que exporta cualquier reporte a CSV, compatible con Excel y con acentos. |

> Los archivos dependen del resto del sistema (por ejemplo, del modelo de vehículos y de los componentes comunes de la interfaz), así que no se pueden ejecutar por separado: están acá como muestra de código.

## Capturas

> Capturas tomadas con datos de prueba ficticios.

### Documentación de vehículos

Matriz de los 12 documentos de cada vehículo, con su estado, gestoría y alertas de vencimiento.

![Documentación de vehículos](capturas/documentacion.png)

### Reportes

Reporte diario con las ventas y los cobros del día, uno de los siete reportes gerenciales.

![Reporte diario](capturas/reportes.png)

---

## English summary

**GIA** is a web management system for a real multi-branch car dealership that was running entirely on Excel. It was my final project for my Software Development degree, built by a team of four. **This repository is a code sample**: the full system is private, and here I share some files I wrote myself.

**My contribution:** initial frontend design in Figma; first Customers and Vehicles screens in React; the complete **Documentation** and **Reports** modules (backend and frontend); automated tests with Django and Vitest; Git integration with the team; and the system's analysis and design document.

**Tech stack:** Python · Django · Django REST Framework · JWT · MySQL · React · Vite · Bootstrap · Vitest · Git

---

**María Sol Martínez** · Técnica en Desarrollo de Software
[LinkedIn](https://www.linkedin.com/in/maria-sol-martinezse) · [GitHub](https://github.com/msol1979)
