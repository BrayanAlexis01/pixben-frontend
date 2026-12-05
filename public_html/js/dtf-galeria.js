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
            <span class="dtf-portada-texto"><i class="fa-solid fa-images" aria-hidden="true"></i> ${DTF_MUESTRAS_PIXBEN.length} láminas de ejemplo</span>
        </button>
        <div class="producto-info">
            <span class="producto-categoria">${escaparHtmlSeguro(categoria)}</span>
            <h3>${escaparHtmlSeguro(producto.nombre)}</h3>
            <p class="servicio-descripcion">${escaparHtmlSeguro(producto.descripcion)}</p>
            <button type="button" class="dtf-ver" data-dtf-abrir>Elegir diseños de ejemplo</button>
            <p class="precio precio-cotizar">Precio a cotizar</p>
            <button type="button" class="btn-cotizar-servicio dtf-cotizar" data-dtf-cotizar><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Consultar por WhatsApp</button>
        </div>
    </article>`;
}

function mensajeCotizacionDtfPixBen(seleccion) {
    if (!seleccion.length) return "Hola, vengo de PixBen. Quisiera cotizar Film DTF Premium por metro con mi propio diseño. ¿Me indican el precio y cómo enviar mi archivo?";
    return "Hola, vengo de PixBen. Quisiera cotizar Film DTF Premium por metro con estas referencias:\n\n" +
        seleccion.map(([archivo, nombre]) => `• ${nombre} (DTF-${archivo.toUpperCase()})\nhttps://pixben.netlify.app/assets/dtf/${archivo}.webp`).join("\n\n") +
        "\n\n¿Me pueden indicar el precio, metraje necesario y opciones de impresión?";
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
        <p class="dtf-intro">Selecciona las láminas que te gustan para solicitar una cotización. Puedes ampliar cada imagen y comentar por WhatsApp qué diseños específicos deseas imprimir.</p>
        <div class="dtf-cuadricula">${DTF_MUESTRAS_PIXBEN.map(([archivo, nombre]) => `<article class="dtf-lamina">
            <a class="dtf-ampliar" href="${DTF_RUTA_PIXBEN}${archivo}.webp" target="_blank" rel="noopener noreferrer" aria-label="Ampliar ${escaparHtmlSeguro(nombre)} (nueva pestaña)">
                <img src="${DTF_RUTA_PIXBEN}${archivo}-mini.webp" alt="Lámina de ejemplo: ${escaparHtmlSeguro(nombre)}" loading="lazy" decoding="async">
                <span>${escaparHtmlSeguro(nombre)} <i class="fa-solid fa-expand" aria-hidden="true"></i></span>
            </a>
            <label class="dtf-elegir"><input type="checkbox" data-dtf-elegir value="${escaparHtmlSeguro(archivo)}"><span>Seleccionar lámina</span></label>
        </article>`).join("")}</div>
        <div class="dtf-dialogo-pie">
            <div class="dtf-seleccion-info"><strong data-dtf-contador role="status" aria-live="polite">0 láminas seleccionadas</strong><button type="button" class="dtf-limpiar" data-dtf-limpiar disabled>Limpiar selección</button></div>
            <div class="dtf-acciones"><button type="button" class="btn-cotizar-servicio dtf-cotizar" data-dtf-enviar disabled><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Cotizar selección</button>
            <button type="button" class="dtf-propio" data-dtf-propio>Tengo mi propio diseño</button></div>
        </div>`;
        document.body.appendChild(dialogo);
        const opciones = [...dialogo.querySelectorAll("[data-dtf-elegir]")];
        const enviar = dialogo.querySelector("[data-dtf-enviar]");
        const limpiar = dialogo.querySelector("[data-dtf-limpiar]");
        const obtenerSeleccion = () => {
            const elegidas = new Set(opciones.filter(opcion => opcion.checked).map(opcion => opcion.value));
            return DTF_MUESTRAS_PIXBEN.filter(([archivo]) => elegidas.has(archivo));
        };
        const actualizarSeleccion = () => {
            const cantidad = obtenerSeleccion().length;
            dialogo.querySelector("[data-dtf-contador]").textContent = cantidad === 1 ? "1 lámina seleccionada" : `${cantidad} láminas seleccionadas`;
            enviar.disabled = cantidad === 0;
            limpiar.disabled = cantidad === 0;
            opciones.forEach(opcion => {
                opcion.closest(".dtf-lamina").classList.toggle("dtf-seleccionada", opcion.checked);
                opcion.nextElementSibling.textContent = opcion.checked ? "Seleccionada" : "Seleccionar lámina";
            });
        };
        opciones.forEach(opcion => opcion.addEventListener("change", actualizarSeleccion));
        limpiar.addEventListener("click", () => {
            opciones.forEach(opcion => { opcion.checked = false; });
            actualizarSeleccion();
            opciones[0]?.focus();
        });
        enviar.addEventListener("click", () => {
            const seleccion = obtenerSeleccion();
            if (seleccion.length) abrirWhatsAppPixBen(mensajeCotizacionDtfPixBen(seleccion));
        });
        dialogo.querySelector("[data-dtf-propio]").addEventListener("click", () => abrirWhatsAppPixBen(mensajeCotizacionDtfPixBen([])));
        dialogo.querySelector(".dtf-cerrar").addEventListener("click", () => dialogo.close());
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
    tarjeta.querySelectorAll("[data-dtf-abrir], [data-dtf-cotizar]").forEach(boton => boton.addEventListener("click", () => abrirGaleriaDtfPixBen(boton)));
}
