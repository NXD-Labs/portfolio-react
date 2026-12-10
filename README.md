# Portafolio profesional

El portafolio personal se sirve en [about.nxdlabs.dev](https://about.nxdlabs.dev/).

## Desarrollo y validación

Usa Node 22 y ejecuta `npm ci`. Inicia el servidor de desarrollo con `npm run dev`, o ejecuta `npm run lint`, `npm run build` y `npm run preview` para comprobar la compilación. El visor del currículum se abre en `/#/resume`.

## Despliegue

GitHub Pages publica desde la raíz de la rama `gh-pages`, con `about.nxdlabs.dev` como dominio personalizado y HTTPS obligatorio. Cloudflare resuelve `about` mediante un CNAME hacia `thepowerty.github.io` en modo Solo DNS. GitHub Actions valida y compila el código de `main`.

Desde el commit de `main` que quieras publicar, ejecuta `npm run deploy` con una cuenta de GitHub que tenga permisos de escritura. El script compila y publica `dist`, incluido el `CNAME` copiado desde `public/CNAME`. GitHub Pages despliega al detectar la actualización de `gh-pages`. Para revertir, vuelve a publicar desde el último commit de código que funcionaba con este dominio.

Cuando esté publicada la web corporativa en `https://www.nxdlabs.dev/`, configura `VITE_SHOW_NXD_LABS_LINK=true` al compilar para mostrar su enlace en el pie de página.

## Formulario de contacto

Configura `VITE_TURNSTILE_SITE_KEY` con la **site key pública** del widget de Cloudflare Turnstile en el entorno de compilación o en `.env.production.local`, según `.env.example`. Vite la incorpora a los archivos estáticos al ejecutar `npm run build` o `npm run deploy`. El workflow de validación puede compilar sin ella y en ese caso el formulario queda deshabilitado. Guarda la clave secreta de Turnstile en Mail Service.

El navegador publica JSON en `POST https://mail-api.nxdlabs.dev/api/v1/contact` con `application: "PORTFOLIO"`, `name`, `email`, `subject`, `message`, `locale` (`es` o `en`) y `turnstileToken`. Turnstile usa la acción `contact`. El navegador añade `Origin` y la solicitud prescinde de `X-API-Key`. La interfaz espera HTTP 202 y un cuerpo como `{"status":"ACCEPTED","reference":"NXD-PRUEBA"}`.

Ejecuta `node --experimental-strip-types --test tests/contact-mail.test.mjs` con Node 22 para comprobar el contrato y las respuestas simuladas. Para probar también la interfaz, inicia Vite con la [site key de prueba de Cloudflare](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) `1x00000000000000000000AA` en el entorno e intercepta el POST antes de pulsar «Enviar mensaje». Simula el 202 anterior o responde con 400, 403, 409, 429 o 503 para verificar los avisos y la conservación de los datos. Bloquea la petición en el interceptor para simular un fallo de red.

Antes de probar con correo real, comprueba que Mail Service autoriza el origen `https://about.nxdlabs.dev` para `PORTFOLIO` y su preflight CORS, y que el widget de producción admite el hostname `about.nxdlabs.dev`.

Una vez publicado el build con la site key de producción, envía una única solicitud desde el sitio con un correo de remitente que controles y un asunto identificable. Anota la referencia `NXD-…` y verifica los dos envíos por separado.

- El buzón de NXDLabs configurado para `PORTFOLIO` debe recibir la notificación con el nombre, correo, asunto y mensaje del formulario.
- El buzón indicado como remitente debe recibir su confirmación con el mensaje correspondiente.

El 202 confirma la aceptación de la solicitud. Para comprobar la entrega, verifica ambos buzones y, si falta un mensaje, usa la referencia para revisar el envío en Mail Service.
