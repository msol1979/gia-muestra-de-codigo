# Sonidos de la Ciudad — Festival de música

Sitio web de un festival de música local en Santiago del Estero: artistas, cronograma, entradas, compra online, ubicación y contacto.

> **Proyecto colaborativo** desarrollado en equipo de 3 integrantes.

**Demo en vivo:** https://msol1979.github.io/sonidos-de-la-ciudad/

![Captura de la página de inicio](captura.png)

## Sobre el proyecto

Trabajo práctico grupal de **Programación III** — Tecnicatura Superior en Desarrollo de Software, ITSE (Instituto Tecnológico Santiago del Estero), 2026.

Se desarrolló en tres etapas: estructura HTML, estilos CSS y funcionalidad con JavaScript. Todo el equipo trabajó en las tres áreas, y cada integrante se encargó de pantallas distintas. El trabajo se organizó con Git, usando una rama por integrante y la integración final en `main`.

## Equipo

- **Jorge Ariel Pardo** — [@Pardinho10](https://github.com/Pardinho10)
- **María Cecilia Arce** — [@Materia2025](https://github.com/Materia2025)
- **María Sol Martínez** — [@msol1979](https://github.com/msol1979)

## Páginas

| Página | Contenido |
| --- | --- |
| Inicio | Presentación del festival, escenarios y accesos rápidos |
| Artistas | Line up con reproductores de audio de cada artista |
| Cronograma | Horarios por día y tabla de escenarios |
| Entradas | Tipos de entrada, beneficios y preguntas frecuentes |
| Compra | Formulario de compra con validaciones y comprobante con QR |
| Ubicación | Datos del predio, medios de transporte y mapa |
| Contacto | Información y formulario de consultas |

## Funcionalidades destacadas

- **Navbar y footer reutilizables**, cargados en todas las páginas con `fetch()`.
- **Menú hamburguesa** en celulares y resaltado de la página actual.
- **Compra de entradas:**
  - Eventos cargados desde una estructura JSON.
  - Validación de cada campo con expresiones regulares y mensajes de error.
  - Detección automática de la tarjeta (Visa / MasterCard).
  - Cálculo del precio total.
  - Comprobante simulado con código QR.
- **Reproductores de audio** en Artistas: al reproducir uno, se pausan los demás.
- **Carrusel automático** de imágenes en Entradas.
- **Mapa interactivo** de Google Maps en Ubicación.
- **Diseño responsive** para escritorio, tablet y celular.

## Tecnologías

HTML5 semántico · CSS3 (variables, Flexbox y Grid) · JavaScript vanilla · Git y GitHub

Recursos externos: Google Fonts, Font Awesome y QRCode.js.

## Estructura

```
sonidos-de-la-ciudad/
├── index.html, artistas.html, cronograma.html, entradas.html,
│   compra.html, ubicacion.html, contacto.html
├── components/   → navbar.html, footer.html
├── css/          → style.css (global), navbar.css, footer.css y un CSS por página
├── js/           → components/ (navbar.js, footer.js), main.js y scripts por página
├── assets/       → img/ y audio/
└── data/         → datos de los eventos
```
