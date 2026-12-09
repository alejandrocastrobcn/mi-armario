# Mi Armario

Un armario digital para el móvil: haces una foto a cada prenda (por delante y por detrás), la IA le quita el fondo y luego combinas tus prendas en looks.

Todo se guarda **solo en tu móvil**. No hay cuentas ni servidores propios.

## Qué hace

- **Añadir prendas.** Foto de delante y de detrás. La IA quita el fondo dentro del propio móvil y, si algún borde queda mal, se retoca con el pincel.
- **Etiquetas automáticas (opcional).** Con una clave de Claude, la app rellena sola el tipo de prenda, los colores, la temporada y la ocasión.
- **Armario y lista de deseos.** Búsqueda, filtros por color, temporada y estilo, y favoritas.
- **Looks de cuatro maneras:**
  - **Collage libre:** mueves, giras y cambias el tamaño de cada prenda.
  - **Por partes:** deslizas la prenda de arriba, la de abajo, los zapatos…
  - **Sorpréndeme:** propone combinaciones según el tiempo y el plan, y también puede pedir ideas a Claude.
  - **Compartir:** guarda el look como imagen para enviarlo.
- **Hoy:** el tiempo de tu ciudad y una propuesta de look para el día.
- **Calendario:** qué te pusiste cada día y qué vas a ponerte.
- **Estadísticas:** lo que más usas, lo olvidado, el coste por uso y tus colores.
- **Maletas:** looks para cada día del viaje, el tiempo en el destino y una lista de lo que ya está en la maleta.
- **Copia de seguridad:** un archivo .zip con todo, que se puede restaurar en otro móvil.

## Instalarla en el móvil

Abre la dirección de la app (por ejemplo `https://TU-USUARIO.github.io/mi-armario/`) y:

- **iPhone:** en Safari, pulsa el botón **Compartir** y luego **Añadir a pantalla de inicio**.
- **Android:** en Chrome, abre el menú **⋮** y pulsa **Instalar aplicación** (o **Añadir a pantalla de inicio**).

A partir de ahí se abre como una app más y funciona sin conexión.

**La primera vez que quites un fondo**, la app descarga la IA (unos 90 MB, mejor con WiFi). Después queda guardada en el móvil. En **Más → Ajustes** puedes descargarla de antemano o activar el **modo ligero** (unos 45 MB, bordes algo menos finos). Si la IA no se puede descargar, la app usa un método básico que funciona bien con la prenda sobre una superficie lisa.

## Claude (opcional)

Sin clave la app funciona igual; solo hay que rellenar los datos a mano.

Con clave, Claude rellena los datos de cada prenda y propone looks explicando por qué:

1. Entra en [console.anthropic.com](https://console.anthropic.com/settings/keys), crea una cuenta y añade un poco de saldo.
2. Crea una clave de API.
3. Pégala en **Más → Ajustes → IA de Claude** y pulsa **Probar clave**.

**Coste aproximado:**

| Uso | Claude Opus 5.5 (por defecto) | Claude Haiku 5.5 (en Ajustes) |
|---|---|---|
| Rellenar los datos de una prenda | unos 2 céntimos | casi nada |
| Pedir 3 ideas de looks | unos 2–4 céntimos | casi nada |

La clave se guarda solo en ese móvil y **no se incluye en las copias de seguridad**. Las fotos que se envían a Claude son las prendas ya recortadas.

## Copias de seguridad

Como todo vive en el móvil, si se borra Safari o cambias de teléfono se pierde el armario.

Para evitarlo:

1. Ve a **Más → Ajustes → Crear copia** de vez en cuando.
2. Guarda el .zip en Archivos, iCloud o Google Drive.
3. Para recuperarlo, pulsa **Restaurar** en el móvil nuevo.

La app avisa en **Más** si hace tiempo que no haces una copia.

## Publicarla en GitHub Pages

El repositorio incluye un workflow (`.github/workflows/deploy.yml`) que compila y publica la app cada vez que se sube algo a `main`.

1. El repositorio tiene que ser **público** para usar Pages gratis (o tener GitHub Pro).
2. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Sube un cambio a `main` o lanza el workflow a mano desde la pestaña **Actions**.
4. La app queda en `https://TU-USUARIO.github.io/mi-armario/`.

## Desarrollo

```bash
npm install
npm run dev      # servidor local (también accesible desde el móvil en la misma WiFi)
npm run build    # genera la versión final en dist/
npm run preview  # sirve dist/ para probarla
```

Hecha con Preact y Vite. Los datos se guardan en IndexedDB. Un service worker permite usarla sin conexión.

## Licencias

- La eliminación de fondos usa [@imgly/background-removal](https://github.com/imgly/background-removal-js), con licencia **AGPL-3.0**. Para un uso personal con el código público en GitHub no hay problema. Si algún día quisieras venderla o cerrar el código, necesitarías una licencia comercial de IMG.LY.
- El tiempo viene de [Open-Meteo](https://open-meteo.com/) (gratis y sin clave).
- Tipografías: Fraunces y DM Sans (SIL Open Font License).
