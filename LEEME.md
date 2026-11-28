# Agentes SGC «El Sol Tucumano» en Netlify (con Gemini)

Sitio de los dos agentes (Gestor del SGC y Auditor y de Mejora) listo para publicar en Netlify.
Las respuestas las genera la API de Gemini (plan gratuito). La clave queda guardada en Netlify y nunca se ve en la página.

## Qué hay en esta carpeta

- `public/index.html`: la página.
- `netlify/functions/agente.mjs`: la función que recibe la pregunta y se la pasa a Gemini.
- `netlify/functions/conocimiento.mjs`: lo que sabe cada agente (TFI + ISO 9001).
- `netlify.toml` y `package.json`: configuración para Netlify.

## Paso 1: sacar la clave de Gemini

1. Entrar a https://aistudio.google.com con la cuenta de Google.
2. Ir a **Get API key / Obtener clave de API** y tocar **Crear clave de API**.
3. Copiar la clave y guardarla (no la compartan ni la suban a GitHub).

## Paso 2: subir la carpeta a GitHub

1. En https://github.com, crear un repositorio nuevo (puede ser privado), por ejemplo `agentes-sgc`.
2. En el repositorio vacío, tocar **uploading an existing file**.
3. Arrastrar **el contenido** de esta carpeta (`public`, `netlify`, `netlify.toml`, `package.json`), no la carpeta entera.
4. Tocar **Commit changes**.

## Paso 3: publicar en Netlify

1. En https://app.netlify.com, **Add new site → Import an existing project → GitHub**, y elegir el repositorio.
2. En la configuración del build dejar todo como viene (lo toma de `netlify.toml`; el comando de build va vacío).
3. Antes de publicar, en **Environment variables** agregar:
   - Key: `GEMINI_API_KEY`
   - Value: la clave del paso 1
4. Tocar **Deploy**.

Si la variable se carga después de publicar: **Deploys → Trigger deploy → Deploy site** para que la tome.

## Paso 4: probar

Abrir la dirección que da Netlify (termina en `.netlify.app`), ir a «Probá los agentes» y tocar una de las preguntas de ejemplo.

## Si algo falla

- «El sitio todavía no tiene cargada la clave»: falta `GEMINI_API_KEY` o no se volvió a publicar.
- «La clave de Gemini no es válida»: revisar que se haya copiado completa.
- «Se alcanzó el límite gratuito»: el plan gratuito limita las preguntas por minuto; esperar un minuto.
- Si Google cambia los modelos gratuitos, agregar la variable `GEMINI_MODEL` con el nombre del modelo (por ejemplo `gemini-2.5-flash`) y volver a publicar. La función ya prueba sola varios modelos.

## Opción sin GitHub (línea de comandos)

Con Node.js instalado, dentro de esta carpeta:

```
npx netlify-cli login
npx netlify-cli deploy --prod
npx netlify-cli env:set GEMINI_API_KEY "la-clave"
npx netlify-cli deploy --prod
```
