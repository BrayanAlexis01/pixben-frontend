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

let dtfCatalogoCache = null;
let dtfCatalogoFecha = 0;
let dtfConsulta = null;
function urlDtfValida(valor) {
    try {
        const u = new URL(valor);
        return u.protocol === "https:" && !u.username && !u.password &&
            (u.hostname === "res.cloudinary.com" && u.pathname.includes("/image/upload/") ||
             u.hostname === "pixben.netlify.app" && u.pathname.startsWith("/assets/dtf/")) &&
            u.pathname.endsWith(".webp");
    } catch { return false; }
}
async function cargarLaminasDtfPixBen() {
    if (dtfCatalogoCache !== null && Date.now() - dtfCatalogoFecha < 60000) return dtfCatalogoCache;
    if (!dtfConsulta) {
        dtfConsulta = (async () => {
            const controlador = new AbortController();
            const timeout = setTimeout(() => controlador.abort(), 10000);
            let respuesta;
            try { respuesta = await fetch(API_URL + "/dtf/laminas", {signal: controlador.signal}); }
            finally { clearTimeout(timeout); }
            if (respuesta.status === 404) {
                dtfCatalogoCache = DTF_MUESTRAS_PIXBEN.map(([id, nombre]) => [id, nombre,
                    "https://pixben.netlify.app/assets/dtf/" + id + ".webp",
                    "https://pixben.netlify.app/assets/dtf/" + id + "-mini.webp"]);
                dtfCatalogoFecha = Date.now();
                return dtfCatalogoCache;
            }
            if (!respuesta.ok) throw new Error("No se pudo cargar la galería");
            const datos = await respuesta.json();
            if (!Array.isArray(datos)) throw new Error("Galería inválida");
            dtfCatalogoCache = datos.filter(d => d.visible === true && /^[a-z0-9-]+$/.test(d.id) &&
                typeof d.nombre === "string" && urlDtfValida(d.imagen) && urlDtfValida(d.miniatura))
                .map(d => [d.id, d.nombre, d.imagen, d.miniatura]);
            dtfCatalogoFecha = Date.now();
            return dtfCatalogoCache;
        })().finally(() => {dtfConsulta = null;});
    }
    return dtfConsulta;
}

function renderizarTarjetaDtfPixBen(producto, categoria) {
    return `<article class="producto producto-servicio producto-dtf">
        <button type="button" class="producto-imagen-contenedor dtf-portada" data-dtf-abrir aria-label="Ver ejemplos de diseños DTF">
            <span class="badge-destacado">Venta por metro</span>
            <img src="${DTF_RUTA_PIXBEN}portada.webp" alt="Ejemplos de láminas para impresión textil DTF" loading="lazy" decoding="async" width="660" height="420">
            <span class="dtf-portada-texto"><i class="fa-solid fa-images" aria-hidden="true"></i> Ver láminas de ejemplo</span>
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
        seleccion.map(([archivo, nombre, imagen]) => `• ${nombre} (DTF-${archivo.toUpperCase()})\n${imagen || `https://pixben.netlify.app/assets/dtf/${archivo}.webp`}`).join("\n\n") +
        "\n\n¿Me pueden indicar el precio, metraje necesario y opciones de impresión?";
}

async function abrirGaleriaDtfPixBen(origen) {
    let dialogo = document.getElementById("galeriaDtfPixBen");
    if (dialogo?.open || origen.disabled) return;
    if (!dialogo) {
        dialogo = document.createElement("dialog");
        dialogo.id = "galeriaDtfPixBen";
        dialogo.className = "dtf-dialogo";
        dialogo.setAttribute("aria-labelledby", "dtfTituloPixBen");
        dialogo.innerHTML = `<div class="dtf-dialogo-cabecera"><h2 id="dtfTituloPixBen">Film DTF Premium</h2><button type="button" class="dtf-cerrar" aria-label="Cerrar">✕</button></div><p role="status">Cargando láminas…</p>`;
        document.body.appendChild(dialogo);
        dialogo.querySelector("button").onclick = () => dialogo.close();
        dialogo.addEventListener("close", () => {dialogo.remove(); if (origen?.isConnected) origen.focus();}, {once:true});
        dialogo.showModal();
        let laminas = [], errorCarga = false;
        try { laminas = await cargarLaminasDtfPixBen(); } catch { errorCarga = true; }
        if (!dialogo.open || !dialogo.isConnected) return;
        dialogo.innerHTML = `<div class="dtf-dialogo-cabecera">
            <div><span class="dtf-eyebrow">IMPRESIÓN TEXTIL · POR METRO</span><h2 id="dtfTituloPixBen">Film DTF Premium</h2></div>
            <button type="button" class="dtf-cerrar" aria-label="Cerrar galería" autofocus>✕</button>
        </div>
        <p class="dtf-intro">Selecciona las láminas que te gustan para solicitar una cotización. Puedes ampliar cada imagen y comentar por WhatsApp qué diseños específicos deseas imprimir.</p>
        <div class="dtf-cuadricula">${laminas.map(([archivo, nombre, imagen, miniatura]) => `<article class="dtf-lamina">
            <a class="dtf-ampliar" href="${escaparHtmlSeguro(imagen)}" target="_blank" rel="noopener noreferrer" aria-label="Ampliar ${escaparHtmlSeguro(nombre)} (nueva pestaña)">
                <img src="${escaparHtmlSeguro(miniatura)}" alt="Lámina de ejemplo: ${escaparHtmlSeguro(nombre)}" loading="lazy" decoding="async">
                <span>${escaparHtmlSeguro(nombre)} <i class="fa-solid fa-expand" aria-hidden="true"></i></span>
            </a>
            <label class="dtf-elegir"><input type="checkbox" data-dtf-elegir value="${escaparHtmlSeguro(archivo)}"><span>Seleccionar lámina</span></label>
        </article>`).join("")}${laminas.length ? "" : `<p role="status">${errorCarga ? "No pudimos cargar las láminas. Cierra y vuelve a abrir la galería, o cotiza con tu propio diseño." : "No hay láminas visibles por ahora. Puedes cotizar con tu propio diseño."}</p>`}</div>
        <div class="dtf-dialogo-pie">
            <div class="dtf-seleccion-info"><strong data-dtf-contador role="status" aria-live="polite">0 láminas seleccionadas</strong><button type="button" class="dtf-limpiar" data-dtf-limpiar disabled>Limpiar selección</button></div>
            <div class="dtf-acciones"><button type="button" class="btn-cotizar-servicio dtf-cotizar" data-dtf-enviar disabled><i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Cotizar selección</button>
            <button type="button" class="dtf-propio" data-dtf-propio>Tengo mi propio diseño</button></div>
        </div>`;
        const opciones = [...dialogo.querySelectorAll("[data-dtf-elegir]")];
        const enviar = dialogo.querySelector("[data-dtf-enviar]");
        const limpiar = dialogo.querySelector("[data-dtf-limpiar]");
        const obtenerSeleccion = () => {
            const elegidas = new Set(opciones.filter(opcion => opcion.checked).map(opcion => opcion.value));
            return laminas.filter(([archivo]) => elegidas.has(archivo));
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
    dialogo.querySelector(".dtf-cerrar")?.focus();
}

function configurarTarjetaDtfPixBen(tarjeta) {
    tarjeta.querySelectorAll("[data-dtf-abrir], [data-dtf-cotizar]").forEach(boton => boton.addEventListener("click", () => abrirGaleriaDtfPixBen(boton)));
}
