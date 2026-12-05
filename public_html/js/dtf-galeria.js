const DTF_MUESTRAS_PIXBEN = [
    ["mickey", "Mickey y amigos"],
    ["looney", "Looney Tunes"],
    ["stitch", "Stitch y Angel"],
    ["kitty", "Hello Kitty"],
    ["variados", "Diseños variados"],
    ["urbano", "Estilo urbano y anime"],
    ["snoopy", "Snoopy"]
];
const DTF_RUTA_PIXBEN = "../assets/dtf/";

function renderizarTarjetaDtfPixBen(producto, categoria) {
    return `<article class="producto producto-servicio producto-dtf">
        <button type="button" class="producto-imagen-contenedor dtf-portada" data-dtf-abrir aria-label="Ver ejemplos de diseños DTF">
            <span class="badge-destacado">Venta por metro</span>
            <img src="${DTF_RUTA_PIXBEN}portada.webp" alt="Ejemplos de láminas para impresión textil DTF" loading="lazy" decoding="async" width="660" height="420">
            <span class="dtf-portada-texto"><i class="fa-solid fa-images" aria-hidden="true"></i> 7 láminas de ejemplo</span>
        </button>
        <div class="producto-info">
            <span class="producto-categoria">${escaparHtmlSeguro(categoria)}</span>
            <h3>${escaparHtmlSeguro(producto.nombre)}</h3>
            <p class="servicio-descripcion">${escaparHtmlSeguro(producto.descripcion)}</p>
            <button type="button" class="dtf-ver" data-dtf-abrir>Ver diseños de ejemplo</button>
            <p class="precio precio-cotizar">Precio a cotizar</p>
            <button type="button" class="btn-cotizar-servicio dtf-cotizar" data-dtf-cotizar><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Consultar por WhatsApp</button>
        </div>
    </article>`;
}

function abrirGaleriaDtfPixBen(origen) {
    let dialogo = document.getElementById("galeriaDtfPixBen");
    if (!dialogo) {
        dialogo = document.createElement("dialog");
        dialogo.id = "galeriaDtfPixBen";
        dialogo.className = "dtf-dialogo";
        dialogo.setAttribute("aria-labelledby", "dtfTituloPixBen");
        dialogo.innerHTML = `<div class="dtf-dialogo-cabecera">
            <div><span class="dtf-eyebrow">IMPRESIÓN TEXTIL · POR METRO</span><h2 id="dtfTituloPixBen">Film DTF Premium</h2></div>
            <button type="button" class="dtf-cerrar" aria-label="Cerrar galería" autofocus>✕</button>
        </div>
        <p class="dtf-intro">Explora ejemplos de cómo se pueden distribuir varios diseños en una lámina. También puedes enviarnos tu propio arte. El precio se cotiza según el metraje necesario.</p>
        <div class="dtf-cuadricula">${DTF_MUESTRAS_PIXBEN.map(([archivo, nombre], i) => `<a class="dtf-lamina" href="${DTF_RUTA_PIXBEN}${archivo}.webp" target="_blank" rel="noopener noreferrer" aria-label="Ampliar lámina ${i + 1}: ${nombre} (nueva pestaña)"><img src="${DTF_RUTA_PIXBEN}${archivo}-mini.webp" alt="Lámina de ejemplo: ${nombre}" loading="lazy" decoding="async"><span>${nombre} <i class="fa-solid fa-expand" aria-hidden="true"></i></span></a>`).join("")}</div>
        <div class="dtf-dialogo-pie"><p>¿Tienes un diseño listo? Envíanoslo para cotizar tu impresión.</p><button type="button" class="btn-cotizar-servicio dtf-cotizar" data-dtf-cotizar><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Cotizar por WhatsApp</button></div>`;
        document.body.appendChild(dialogo);
        dialogo.querySelector(".dtf-cerrar").addEventListener("click", () => dialogo.close());
        dialogo.querySelector("[data-dtf-cotizar]").addEventListener("click", () => consultarServicioPixBen("dtf"));
        dialogo.addEventListener("click", evento => {
            if (evento.target !== dialogo) return;
            const r = dialogo.getBoundingClientRect();
            if (evento.clientX < r.left || evento.clientX > r.right || evento.clientY < r.top || evento.clientY > r.bottom) dialogo.close();
        });
    }
    if (dialogo.open) return;
    dialogo.addEventListener("close", () => { if (origen?.isConnected) origen.focus(); }, {once: true});
    dialogo.showModal();
}

function configurarTarjetaDtfPixBen(tarjeta) {
    tarjeta.querySelectorAll("[data-dtf-abrir]").forEach(boton => boton.addEventListener("click", () => abrirGaleriaDtfPixBen(boton)));
    tarjeta.querySelector("[data-dtf-cotizar]").addEventListener("click", () => consultarServicioPixBen("dtf"));
}
