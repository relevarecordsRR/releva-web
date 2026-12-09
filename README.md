# Releva Records

Sitio estático de una sola página con HTML, CSS y JavaScript. La pantalla del PSP admite un MP4 de introducción. Supabase es el backend opcional de comentarios.

## Desarrollo local

Usa Node.js 22 o superior. Desde la carpeta que contiene `package.json`, ejecuta en PowerShell:

```powershell
npm.cmd run dev
```

Abre [http://127.0.0.1:4173](http://127.0.0.1:4173). El servidor lee el código de `frontend/` en cada solicitud. Guarda y recarga para ver tus cambios. El proyecto no necesita instalar dependencias.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Sirve el código fuente. |
| `npm run build` | Genera el sitio estático en `dist/`. |
| `npm run preview` | Genera y sirve la versión de publicación. |
| `npm run check` | Genera el sitio y comprueba recursos, navegación interna, IDs y sintaxis JavaScript. |
| `npm test` | Ejecuta las pruebas del reproductor y los comentarios. |

Si el puerto está ocupado, configura otro con `$env:RELEVA_PREVIEW_PORT = '4180'` antes de iniciar el servidor.

## Organización

```text
frontend/
  templates/
    index.html              Estructura general de la página
    components/             Navegación, intro, hub, reproductor, comentarios y secciones
  public/                   CSS, imágenes, fuentes y archivos públicos
  src/
    app.js                  Inicialización y conexión de los módulos
    config.js               Video, enlaces y configuración pública de Supabase
    features/
      comments/
        domain/             Validación del comentario
        application/        Carga, envío y guardado local ante fallos de red
        infrastructure/     Adaptadores de localStorage y de la API de Supabase
        ui/                 Formulario, lista y mensajes en el DOM
      …                     Módulos de intro, navegación, reproductor, hub y audio
backend/
  supabase/migrations/      Esquema y políticas de comentarios
scripts/                    Composición HTML, servidor local, build y validación
tests/                      Pruebas con Node.js
dist/                       Sitio generado para publicar
```

Edita el HTML en `frontend/templates/`, los estilos en `frontend/public/assets/css/` y el comportamiento en `frontend/src/`. Las plantillas se componen en Node y el navegador recibe una página HTML completa.

En comentarios, la interfaz llama al servicio de aplicación. El servicio usa las reglas del dominio y recibe los adaptadores de almacenamiento como dependencias. El frontend funciona en modo local con el mismo formulario aun si Supabase está sin configurar.

## Contenido y comentarios

Para cambiar la intro del PSP, guarda tu MP4 en `frontend/public/assets/videos/intro-psp.mp4` y recarga la página. El video se reproduce en silencio y en bucle mientras la pantalla del PSP está visible. Cuando no hay un MP4 o está activada la preferencia de movimiento reducido, se muestra el logo fijo.

El último capítulo publicado desde `/admin/index.html` aparece en la barra roja y en el reproductor. Mientras el panel esté sin configurar o el catálogo esté vacío, el sitio usa el bloque `video` de `frontend/src/config.js`.

Mientras la URL del MP4 esté vacía, el reproductor muestra «Señal en espera». Merch está anunciado como próximo. En Play se puede abrir Bloody Bottles, un minijuego con controles táctiles y de teclado.

Para habilitar comentarios públicos, aplica el SQL de `backend/supabase/migrations/20261115000000_create_comments.sql` en el SQL Editor de Supabase y configura `comments.supabaseUrl` y `comments.supabaseAnonKey` en el frontend. Usa la clave pública `anon`. Los comentarios llegan pendientes y se publican al cambiar `approved` a `true` desde Supabase.

## Panel privado de capítulos

El panel pide la serie, el número de capítulo, su nombre y el archivo MP4. Cada serie tiene su propia numeración. Si una subida se interrumpe, vuelve a pulsar **Subir y publicar** con el mismo archivo y los mismos datos en la misma pestaña para continuar.

### Activación inicial

1. En un proyecto activo de Supabase, ejecuta [el SQL del panel](backend/supabase/setup/episodes.sql) desde el SQL Editor. Crea la tabla de capítulos, el bucket de MP4 y sus políticas de acceso.
2. Crea la cuenta de administración en **Authentication → Users**. Concede acceso al panel desde el SQL Editor usando el UUID de esa cuenta.

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
     || '{"releva_admin": true}'::jsonb
   where id = 'UUID-DE-LA-CUENTA';
   ```

3. En `frontend/src/config.js`, configura `episodes.supabaseUrl` y `episodes.supabasePublishableKey` con la URL del proyecto y su clave pública. El panel usa el correo y la contraseña de la cuenta para publicar.
4. Publica esta versión del sitio una vez. Después abre `admin/index.html` bajo la URL del sitio, incluso si se publica bajo una subcarpeta. En local, el panel está en [localhost:4173/admin/](http://127.0.0.1:4173/admin/).

Los MP4 quedan en Supabase Storage y su tamaño máximo depende de la [configuración del proyecto](https://supabase.com/docs/guides/storage/uploads/file-limits). Los visitantes ven el nuevo capítulo al recargar la página.

## Textos del sitio

Aplica una vez [la migración del editor](backend/supabase/migrations/20261208234743_create_site_copy.sql) en el mismo proyecto de Supabase que usa el panel de capítulos. El editor usa la cuenta de administración existente y los campos iniciales definidos en `frontend/src/features/site-copy/fields.js`.

En `/admin/`, inicia sesión, abre **Textos del sitio** y selecciona **Publicar textos** después de editar. La portada muestra el contenido publicado al recargar. Si todavía no hay una versión guardada de un campo, la portada muestra su texto original.

## Clasificación de Bloody Bottles

Ejecuta [el SQL de la clasificación](backend/supabase/setup/bloody-bottles.sql) en el SQL Editor del proyecto de Supabase que usa `episodes` en `frontend/src/config.js`. El jugador elige un alias antes de empezar y la ronda se guarda automáticamente al romper la última botella. El servidor calcula el tiempo entre el primer y el último clic y el sitio muestra los diez mejores tiempos, uno por alias.

## Publicación

Haz los cambios en `frontend/`. Por ejemplo, el encabezado del blog está en `frontend/templates/components/garage.html`. Cada build reemplaza `dist/` con los archivos generados a partir de esas fuentes.

- **GitHub Pages**. Selecciona **Settings → Pages → GitHub Actions** como fuente de publicación y sube a `main` el commit que contiene los cambios en `frontend/`. El workflow genera y valida `dist/`, ejecuta las pruebas y publica el sitio.
- **Publicación desde la carpeta local**. Ejecuta `npm run build` antes de volver a publicar `dist/`. Así la carpeta contiene tus últimos cambios.
