# Spotifree

Reproductor web instalable (PWA) de música libre y legal, para uso privado entre amigos.

## Fuentes

| Fuente | Qué aporta | Clave |
|---|---|---|
| Audius | Más de 1 millón de temas de artistas independientes | No |
| Jamendo | ~500.000 temas Creative Commons | Incluida en la app |
| Internet Archive | Live Music Archive (conciertos autorizados) y material con licencia abierta | No |
| Radio Browser | Más de 50.000 emisoras en directo: búsqueda mundial, por país y región, por estilo, públicas de España y favoritas | No |
| LRCLIB | Letras sincronizadas | No |

## Publicarla con GitHub + Cloudflare Pages (gratis)

1. Crea un repositorio en GitHub (por ejemplo `spotifree`) y sube todos estos archivos a la raíz.
2. En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git** y elige el repositorio.
3. Configuración de compilación: *Framework preset* = None, *Build command* vacío, *Build output directory* = `/`.
4. Deploy. Tendrás una dirección del tipo `https://spotifree.pages.dev`.
5. Cada vez que subas cambios a GitHub, Cloudflare la actualiza solo.

## Instalarla en el móvil (Android)

Abre la dirección en Chrome → menú ⋮ → **Instalar aplicación**. Aparecerá como una app más, con controles en la pantalla de bloqueo.

## Clave de Jamendo

La app ya trae un Client ID (es público por diseño). Cualquiera puede usar el suyo desde Ajustes. El Client Secret nunca va en el código.

## Probar en local

```
python3 -m http.server 8000
```
y abre http://localhost:8000

## Próximas versiones

- Descargas MP3 a una carpeta del móvil (solo temas que lo permitan)
- Favoritos y playlists
