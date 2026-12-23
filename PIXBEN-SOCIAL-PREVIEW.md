# PixBen Social - prueba

Sección después de productos destacados. Perfil oficial por defecto; TikTok controla la reproducción de las publicaciones recientes (hover escritorio, en pantalla móvil).

Para probar la playlist personalizada, abre la portada de esta rama con `?pbvideo=URL_COMPLETA&pbvideo=OTRA_URL_COMPLETA#pixben-social` usando URLs públicas de @pixbengrafic codificadas con encodeURIComponent. Para fijarlas, añádelas a campaignUrls en public_html/js/paginas/pixben-social.js.

La playlist usa un iframe oficial, mute y play después de onPlayerReady, pausa fuera de pantalla y navegación secuencial. Respeta movimiento reducido. La reproducción depende de TikTok y del navegador. No hay cambios de backend, almacenamiento, ni integración de Display API ni gestión administrativa aún. CSP permite solo el script oficial embed.js y frames de www.tiktok.com.

Antes de fusionar: comprobar vista previa de Netlify, reproducción perfil/playlist en escritorio/móvil, bloqueo de cookies/terceros y que carrito, login, catálogo y PWA siguen funcionando. La publicación automática requiere aprobación y OAuth de TikTok.
