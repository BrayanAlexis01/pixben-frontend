"use strict";

const usuarioAdmin = obtenerUsuarioSesion();
if (!tieneSesionValida(usuarioAdmin) || usuarioAdmin.rol !== "admin") {
    alert("Acceso exclusivo para administradores");
    window.location.replace("login.html");
}

const MAXIMO_IMAGENES = 7;
const MAXIMO_COLORES = 7;
const TALLAS_ORDENADAS = ["XS", "S", "M", "L", "XL", "XXL"];
const formularioProducto = document.getElementById("formProducto");
const inputImagenes = document.getElementById("imagenes");
const botonGuardar = formularioProducto.querySelector(".btn-guardar");
let categoriasDisponibles = [];
let cantidadImagenesActuales = 0;
let datosGaleriaEdicion = {imagenes: [], imagenesPorVariante: {}};
let productosAdmin = [];
let paginaProductosAdmin = 1;
let paginaPedidosAdmin = 0;
const PRODUCTOS_ADMIN_POR_PAGINA = 20;
const productosSeleccionadosAdmin = new Set();
const CLAVE_MANTENER_RENDER = "pixben_admin_mantener_render_activo";
const INTERVALO_MANTENER_RENDER_MS = 9 * 60 * 1000;
let temporizadorMantenerRender = null;
let comprobandoRender = false;
let ultimoReporteDatos = null;

configurarTabs();
configurarNavegacionDirecta();
configurarEventos();
configurarMonitorRender();
Promise.all([cargarCategorias(), cargarProductos(), cargarPersonalizados(), cargarPedidosAdmin(), cargarMensajes(), cargarReclamos(), cargarAnalitica()]);

function configurarTabs() {
    document.querySelectorAll(".admin-tabs button[data-seccion]").forEach(boton => {
        boton.addEventListener("click", () => {
            document.querySelectorAll(".admin-tabs button").forEach(b => b.classList.remove("tab-activo"));
            document.querySelectorAll(".admin-seccion").forEach(s => s.classList.remove("seccion-activa"));
            boton.classList.add("tab-activo");
            document.querySelectorAll(".admin-tabs button[data-seccion]").forEach(tab => {
                tab.setAttribute("aria-selected", String(tab === boton));
            });
            document.getElementById(boton.dataset.seccion).classList.add("seccion-activa");
            if (boton.dataset.seccion === "seccionAnalitica") cargarAnalitica();
            if (boton.dataset.seccion === "seccionReportes") cargarReportes();
            if (boton.dataset.seccion === "seccionMonitoreo") cargarMonitoreo();

        });
    });
}

function configurarNavegacionDirecta() {
    const activarDesdeHash = () => {
        const id = String(window.location.hash || "").replace(/^#/, "");
        if (!id) return;
        const boton = document.querySelector(`.admin-tabs button[data-seccion="${CSS.escape(id)}"]`);
        if (boton) boton.click();
    };
    activarDesdeHash();
    window.addEventListener("hashchange", activarDesdeHash);
}

function configurarEventos() {
    document.getElementById("btnRecargarMonitoreo")
    ?.addEventListener("click", cargarMonitoreo);
    document.getElementById("categoria").addEventListener("change", actualizarAyudaCategoria);
    inputImagenes.addEventListener("change", actualizarPrevisualizacion);
    document.getElementById("btnAgregarColor").addEventListener("click", () => agregarFilaColor());
    document.getElementById("listaColoresAdmin").addEventListener("click", evento => {
        const boton = evento.target.closest("[data-eliminar-color]");
        if (!boton) return;
        boton.closest(".fila-color-admin")?.remove();
        reindexarColoresAdmin();
        actualizarStockColoresAdmin();
    });
    document.getElementById("listaColoresAdmin").addEventListener("input", actualizarStockColoresAdmin);
    document.getElementById("listaColoresAdmin").addEventListener("change", evento => {
        const input = evento.target.closest("[data-color-imagenes]");
        if (input) actualizarPrevisualizacionColor(input.closest(".fila-color-admin"));
    });
    formularioProducto.addEventListener("submit", guardarProducto);
    document.getElementById("btnLimpiarProducto").addEventListener("click", limpiarFormulario);
    document.getElementById("btnRecargarPersonalizados").addEventListener("click", cargarPersonalizados);
    document.getElementById("btnRecargarPedidos").addEventListener("click", cargarPedidosAdmin);
    document.getElementById("btnRecargarMensajes").addEventListener("click", cargarMensajes);
    document.getElementById("btnRecargarReclamos")?.addEventListener("click", cargarReclamos);
    document.getElementById("btnRecargarAnalitica")?.addEventListener("click", cargarAnalitica);
    document.getElementById("btnRecargarReportes")?.addEventListener("click", cargarReportes);
    document.getElementById("periodoReportes")?.addEventListener("change", cargarReportes);
    document.getElementById("btnExportarReportes")?.addEventListener("click", exportarReporteCsv);
    document.getElementById("btnExportarCatalogoExcel")?.addEventListener("click", exportarCatalogoXlsx);
    document.getElementById("btnBorrarAnaliticaAntigua")?.addEventListener("click", () => borrarAnalitica(false));
    document.getElementById("btnBorrarAnalitica")?.addEventListener("click", () => borrarAnalitica(true));
    document.getElementById("btnDescargarRespaldo")?.addEventListener("click", descargarRespaldo);
    document.getElementById("buscarProductoAdmin")?.addEventListener("input", () => {paginaProductosAdmin = 1; renderizarProductosAdmin();});
    document.getElementById("campoBusquedaProductoAdmin")?.addEventListener("change", () => {paginaProductosAdmin = 1; renderizarProductosAdmin();});
    document.getElementById("filtroCategoriaProductoAdmin")?.addEventListener("change", () => {paginaProductosAdmin = 1; renderizarProductosAdmin();});
    document.getElementById("ordenProductoAdmin")?.addEventListener("change", () => {paginaProductosAdmin = 1; renderizarProductosAdmin();});
    document.getElementById("btnLimpiarFiltrosProductos")?.addEventListener("click", limpiarFiltrosProductosAdmin);
    document.getElementById("seleccionarTodosProductos")?.addEventListener("change", alternarSeleccionPaginaProductos);
    document.getElementById("btnEliminarSeleccionados")?.addEventListener("click", eliminarProductosSeleccionados);
    document.getElementById("modalVistaProductoAdmin")?.addEventListener("click", evento => { if (evento.target.closest("[data-cerrar-preview]")) cerrarVistaPreviaProductoAdmin(); });
    document.getElementById("btnEditarDesdePreview")?.addEventListener("click", () => { const id = Number(document.getElementById("modalVistaProductoAdmin")?.dataset.productoId); if (id) { cerrarVistaPreviaProductoAdmin(); editarProducto(id); } });

    document.querySelector("#tablaProductos tbody").addEventListener("click", evento => {
        const boton = evento.target.closest("button[data-accion]");
        if (!boton) return;
        const id = Number(boton.dataset.id);
        if (boton.dataset.accion === "editar") editarProducto(id);
        else if (boton.dataset.accion === "preview") abrirVistaPreviaProductoAdmin(id);
        else if (boton.dataset.accion === "eliminar") eliminarProducto(id);
    });
    document.querySelector("#tablaProductos tbody").addEventListener("change", evento => {
        const check = evento.target.closest("input[data-seleccionar-producto]");
        if (!check) return;
        const id = Number(check.dataset.seleccionarProducto);
        if (check.checked) productosSeleccionadosAdmin.add(id); else productosSeleccionadosAdmin.delete(id);
        actualizarSeleccionProductosAdmin();
    });

    document.getElementById("listaPersonalizados").addEventListener("click", evento => {
        const guardar = evento.target.closest("button[data-guardar-personalizado]");
        const eliminar = evento.target.closest("button[data-eliminar-personalizado]");
        if (guardar) guardarCotizacion(guardar.dataset.guardarPersonalizado);
        if (eliminar) eliminarPersonalizado(eliminar.dataset.eliminarPersonalizado);
    });

    document.getElementById("tablaPedidos").addEventListener("click", evento => {
        const guardar = evento.target.closest("button[data-guardar-pedido]");
        const eliminar = evento.target.closest("button[data-eliminar-pedido]");
        if (guardar) guardarEstadoPedido(guardar.dataset.guardarPedido);
        if (eliminar) eliminarPedido(eliminar.dataset.eliminarPedido);
    });

    document.getElementById("listaMensajes").addEventListener("click", evento => {
        const guardar = evento.target.closest("button[data-guardar-mensaje]");
        const eliminar = evento.target.closest("button[data-eliminar-mensaje]");
        if (guardar) guardarEstadoMensaje(guardar.dataset.guardarMensaje);
        if (eliminar) eliminarMensaje(eliminar.dataset.eliminarMensaje);
    });

    document.getElementById("listaReclamos")?.addEventListener("click", evento => {
        const guardar = evento.target.closest("button[data-guardar-reclamo]");
        if (guardar) guardarEstadoReclamo(guardar.dataset.guardarReclamo);
    });
}

function mantenerRenderActivo() {
    return sessionStorage.getItem(CLAVE_MANTENER_RENDER) === "1";
}

function actualizarEstadoRender(estado, detalle = "") {
    const punto = document.getElementById("puntoEstadoRender");
    const texto = document.getElementById("textoEstadoRender");
    const detalleElemento = document.getElementById("detalleEstadoRender");
    if (!punto || !texto || !detalleElemento) return;

    punto.className = `punto-estado-render ${estado}`;
    const etiquetas = {
        online: "Servidor online",
        comprobando: "Comprobando servidor...",
        iniciando: "Render sin respuesta"
    };
    texto.textContent = etiquetas[estado] || "Estado del servidor";
    if (detalle) detalleElemento.textContent = detalle;
}

function actualizarBotonMantenerRender(activo) {
    const boton = document.getElementById("btnMantenerRender");
    if (!boton) return;
    boton.setAttribute("aria-pressed", activo ? "true" : "false");
    boton.classList.toggle("activo", activo);
    boton.innerHTML = activo
            ? '<i class="fa-solid fa-power-off"></i> Dejar que Render se apague'
            : '<i class="fa-solid fa-bolt"></i> Mantener Render activo';
}

async function comprobarEstadoRender({silencioso = false} = {}) {
    if (comprobandoRender) return;
    comprobandoRender = true;
    if (!silencioso) actualizarEstadoRender("comprobando", "Consultando /api/health...");
    const inicio = performance.now();
    const controlador = new AbortController();
    const limite = setTimeout(() => controlador.abort(), 30000);
    try {
        const respuesta = await fetch(`${API_URL}/api/health`, {
            cache: "no-store",
            signal: controlador.signal
        });
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        const datos = await respuesta.json();
        const ms = Math.max(1, Math.round(performance.now() - inicio));
        const hora = new Date().toLocaleTimeString("es-PE", {hour: "2-digit", minute: "2-digit"});
        actualizarEstadoRender("online", `Última señal: ${hora} · ${ms} ms · ${datos.version || "PixBen"}`);
    } catch (error) {
        const mensaje = error?.name === "AbortError" ? "sin respuesta tras 30 s" : (error?.message || "sin conexión");
        actualizarEstadoRender("iniciando", `Servidor sin respuesta: ${mensaje}.`);
    } finally {
        clearTimeout(limite);
        comprobandoRender = false;
    }
}

function sincronizarMantenerRender() {
    if (temporizadorMantenerRender) clearInterval(temporizadorMantenerRender);
    temporizadorMantenerRender = null;
    const activo = mantenerRenderActivo();
    actualizarBotonMantenerRender(activo);
    if (!activo) return;
    comprobarEstadoRender();
    temporizadorMantenerRender = setInterval(() => comprobarEstadoRender({silencioso: true}), INTERVALO_MANTENER_RENDER_MS);
}

function configurarMonitorRender() {
    window.addEventListener("focus", () => comprobarEstadoRender({silencioso: true}));
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) comprobarEstadoRender({silencioso: true});
    });
    comprobarEstadoRender();
}

function categoriaPublicaAdmin(nombre) {
    const valor = String(nombre || "").trim();
    const normalizada = normalizarTexto(valor).replace(/\s*\/\s*/g, " / ");
    return normalizada === "bolsos / totebags" || normalizada === "bolsos de tocuyo"
            ? "Bolsos de Tocuyo" : valor;
}

async function cargarCategorias() {
    const respaldo = ["Polos", "Hoodies / Poleras", "Gorras", "Tazas", "Mousepads", "Bolsos de Tocuyo", "Film DTF Premium", "Accesorios"];
    try {
        const respuesta = await fetchConSesion(`${API_URL}/categorias`);
        if (!respuesta.ok) throw new Error();
        const categorias = await respuesta.json();
        categoriasDisponibles = [...new Set([...(categorias || []).map(c => c.nombre).filter(Boolean), ...respaldo].map(categoriaPublicaAdmin).filter(Boolean))];
    } catch {
        categoriasDisponibles = respaldo;
    }
    completarSelectCategorias(categoriasDisponibles);
}

function completarSelectCategorias(categorias) {
    const select = document.getElementById("categoria");
    const actual = select.value;
    select.innerHTML = categorias.map(nombre => `<option value="${escaparHtml(nombre)}">${escaparHtml(nombre)}</option>`).join("");
    if (actual && categorias.includes(actual)) select.value = actual;
    actualizarAyudaCategoria();
}

function actualizarAyudaCategoria() {
    const categoria = document.getElementById("categoria").value;
    if (typeof activarGestionDtfAdmin === "function") activarGestionDtfAdmin(categoria);
    const usaTallas = productoUsaTalla(categoria);
    document.getElementById("mensajeTallaCategoria").textContent = usaTallas
            ? "Esta categoría usa tallas. Marca solo las que están disponibles."
            : "Se venderá por unidad y no pedirá talla.";

    const grupo = document.getElementById("grupoTallasDisponibles");
    grupo.hidden = !usaTallas;

    if (!usaTallas) {
        document.querySelectorAll('input[name="tallaDisponible"]').forEach(input => input.checked = false);
    } else if (!obtenerTallasSeleccionadas().length && !document.getElementById("productoId").value) {
        ["S", "M", "L", "XL"].forEach(talla => {
            const input = document.querySelector(`input[name="tallaDisponible"][value="${talla}"]`);
            if (input) input.checked = true;
        });
    }
}

function obtenerTallasSeleccionadas() {
    return Array.from(document.querySelectorAll('input[name="tallaDisponible"]:checked'))
            .map(input => input.value)
            .filter(talla => TALLAS_ORDENADAS.includes(talla));
}

function marcarTallasDisponibles(valor) {
    const recibidas = Array.isArray(valor)
            ? valor
            : String(valor || "").split(",").map(talla => talla.trim().toUpperCase()).filter(Boolean);
    document.querySelectorAll('input[name="tallaDisponible"]').forEach(input => {
        input.checked = recibidas.includes(input.value);
    });
}

function agregarFilaColor(datos = {}) {
    const lista = document.getElementById("listaColoresAdmin");
    if (lista.children.length >= MAXIMO_COLORES) {
        alert("Solo puedes configurar hasta 7 colores por producto.");
        return;
    }
    const fila = document.createElement("div");
    fila.className = "fila-color-admin";
    fila.dataset.imagenesActuales = "0";
    fila.dataset.indiceLegacy = Number.isInteger(Number(datos.imagenIndice)) ? String(Number(datos.imagenIndice)) : String(lista.children.length);
    fila.innerHTML = `
        <input type="hidden" data-color-clave value="${escaparAtributo(datos.clave || "")}">
        <span class="orden-color-admin"></span>
        <label>Nombre<input type="text" data-color-nombre maxlength="60" placeholder="Ej. Negro" value="${escaparAtributo(datos.nombre || "")}"></label>
        <label>Muestra<input type="color" data-color-hex value="${/^#[0-9a-f]{6}$/i.test(String(datos.codigoHex || "")) ? datos.codigoHex : "#808080"}"></label>
        <label>Stock<input type="number" data-color-stock min="0" max="9999" value="${Math.max(0, Number(datos.stock || 0))}"></label>
        <button type="button" class="accion-eliminar" data-eliminar-color aria-label="Eliminar color"><i class="fa-solid fa-trash"></i></button>
        <div class="galeria-variante-admin">
            <div class="galeria-variante-cabecera">
                <div><strong>Fotos de este color</strong><small>Sube entre 1 y 7 fotos: frente, espalda y detalles. Al elegir este color en la tienda, solo se mostrarán estas imágenes.</small></div>
                <span data-color-contador>0 nuevas</span>
            </div>
            <input type="file" data-color-imagenes accept="image/webp,image/jpeg,image/png" multiple>
            <div class="previsualizacion-color-admin" data-color-preview></div>
            <div class="imagenes-color-actuales" data-color-actuales></div>
        </div>`;
    lista.appendChild(fila);
    reindexarColoresAdmin();
    actualizarStockColoresAdmin();
    if (!datos.nombre) fila.querySelector("[data-color-nombre]")?.focus();
}

function reindexarColoresAdmin() {
    document.querySelectorAll("#listaColoresAdmin .fila-color-admin").forEach((fila, indice) => {
        fila.querySelector(".orden-color-admin").textContent = `Color ${indice + 1}`;
    });
}

function obtenerColoresAdmin() {
    const colores = Array.from(document.querySelectorAll("#listaColoresAdmin .fila-color-admin")).map((fila, indice) => ({
        clave: fila.querySelector("[data-color-clave]").value.trim() || null,
        nombre: fila.querySelector("[data-color-nombre]").value.trim(),
        codigoHex: fila.querySelector("[data-color-hex]").value,
        stock: Number(fila.querySelector("[data-color-stock]").value || 0),
        imagenIndice: indice
    }));
    const incompletos = colores.some(color => !color.nombre || !Number.isInteger(color.stock) || color.stock < 0);
    if (incompletos) throw new Error("Completa el nombre y stock de cada color.");
    const unicos = new Set(colores.map(color => normalizarTexto(color.nombre)));
    if (unicos.size !== colores.length) throw new Error("No repitas el mismo color.");
    return colores;
}

function cargarColoresAdmin(colores) {
    const lista = document.getElementById("listaColoresAdmin");
    lista.innerHTML = "";
    (Array.isArray(colores) ? colores : []).slice(0, MAXIMO_COLORES).forEach(color => agregarFilaColor(color));
    actualizarStockColoresAdmin();
}

function actualizarStockColoresAdmin() {
    const filas = Array.from(document.querySelectorAll("#listaColoresAdmin .fila-color-admin"));
    const stock = document.getElementById("stock");
    const ayuda = document.getElementById("ayudaStockColores");
    const galeriaGeneral = document.getElementById("grupoGaleriaGeneral");
    if (!filas.length) {
        stock.readOnly = false;
        ayuda.textContent = "Se usa cuando el producto no tiene variantes de color.";
        if (galeriaGeneral) galeriaGeneral.hidden = false;
        return;
    }
    const total = filas.reduce((suma, fila) => suma + Math.max(0, Number(fila.querySelector("[data-color-stock]").value || 0)), 0);
    stock.value = total;
    stock.readOnly = true;
    ayuda.textContent = `Calculado automáticamente: ${total} unidad(es) sumando todos los colores.`;
    if (galeriaGeneral) galeriaGeneral.hidden = true;
}

function archivosColorFila(fila) {
    return Array.from(fila?.querySelector("[data-color-imagenes]")?.files || []);
}

function validarArchivoImagen(archivo) {
    const tipos = ["image/png", "image/jpeg", "image/webp"];
    if (!tipos.includes(archivo.type)) throw new Error(`El archivo ${archivo.name} no es PNG, JPG o WEBP.`);
    if (archivo.size > 8 * 1024 * 1024) throw new Error(`La imagen ${archivo.name} supera 8 MB.`);
}

function actualizarPrevisualizacionColor(fila) {
    if (!fila) return;
    const archivos = archivosColorFila(fila);
    if (archivos.length > MAXIMO_IMAGENES) {
        fila.querySelector("[data-color-imagenes]").value = "";
        alert("Solo puedes seleccionar hasta 7 imágenes por color.");
        return actualizarPrevisualizacionColor(fila);
    }
    try { archivos.forEach(validarArchivoImagen); }
    catch (error) {
        fila.querySelector("[data-color-imagenes]").value = "";
        alert(error.message);
        return actualizarPrevisualizacionColor(fila);
    }
    fila.querySelector("[data-color-contador]").textContent = archivos.length ? `${archivos.length} nueva${archivos.length === 1 ? "" : "s"}` : "Sin cambios";
    const preview = fila.querySelector("[data-color-preview]");
    preview.innerHTML = "";
    archivos.forEach((archivo, indice) => {
        const figura = document.createElement("figure");
        const imagen = document.createElement("img");
        imagen.src = URL.createObjectURL(archivo);
        imagen.onload = () => URL.revokeObjectURL(imagen.src);
        const pie = document.createElement("figcaption");
        pie.textContent = indice === 0 ? "Portada del color" : `Foto ${indice + 1}`;
        figura.append(imagen, pie);
        preview.appendChild(figura);
    });
}

function validarGaleriasColores() {
    const filas = Array.from(document.querySelectorAll("#listaColoresAdmin .fila-color-admin"));
    filas.forEach(fila => {
        const nombre = fila.querySelector("[data-color-nombre]").value.trim() || "este color";
        const archivos = archivosColorFila(fila);
        if (archivos.length > MAXIMO_IMAGENES) throw new Error(`Solo puedes subir hasta 7 imágenes para ${nombre}.`);
        archivos.forEach(validarArchivoImagen);
        const existentes = Math.max(0, Number(fila.dataset.imagenesActuales || 0));
        if (!archivos.length && existentes === 0) {
            throw new Error(`Agrega al menos una imagen para el color ${nombre}.`);
        }
    });
}

function obtenerArchivosSeleccionados() { return Array.from(inputImagenes.files || []); }

function validarImagenes(archivos, obligatorio) {
    if (archivos.length > MAXIMO_IMAGENES) throw new Error("Solo puedes seleccionar hasta 7 imágenes.");
    if (obligatorio && archivos.length === 0 && cantidadImagenesActuales === 0) throw new Error("Selecciona al menos una imagen para la galería general.");
    archivos.forEach(validarArchivoImagen);
}

function actualizarPrevisualizacion() {
    const archivos = obtenerArchivosSeleccionados();
    document.getElementById("contadorImagenes").textContent = `${archivos.length} de 7 imágenes seleccionadas`;
    const contenedor = document.getElementById("previsualizacionImagenes");
    contenedor.innerHTML = "";
    archivos.slice(0, 7).forEach((archivo, indice) => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "preview-imagen";
        const imagen = document.createElement("img");
        imagen.src = URL.createObjectURL(archivo);
        imagen.onload = () => URL.revokeObjectURL(imagen.src);
        const etiqueta = document.createElement("span");
        etiqueta.textContent = indice === 0 ? "Portada" : `Imagen ${indice + 1}`;
        tarjeta.append(imagen, etiqueta);
        contenedor.appendChild(tarjeta);
    });
}

async function subirGaleria(productoId, archivos) {
    if (!archivos.length) return;
    const formData = new FormData();
    archivos.forEach(archivo => formData.append("archivos", archivo));
    const respuesta = await fetchConSesion(`${API_URL}/imagenes/${productoId}`, {method: "POST", body: formData});
    if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
}

async function subirGaleriaVariante(productoId, claveColor, archivos) {
    if (!archivos.length || !claveColor) return;
    const formData = new FormData();
    archivos.forEach(archivo => formData.append("archivos", archivo));
    const respuesta = await fetchConSesion(`${API_URL}/imagenes/${productoId}/variantes/${encodeURIComponent(claveColor)}`, {method: "POST", body: formData});
    if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
}

async function guardarProducto(evento) {
    evento.preventDefault();
    const id = document.getElementById("productoId").value;
    const archivos = obtenerArchivosSeleccionados();
    try {
        botonGuardar.disabled = true;
        botonGuardar.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';
        const categoriaSeleccionada = document.getElementById("categoria").value;
        const tallasSeleccionadas = obtenerTallasSeleccionadas();
        const colores = obtenerColoresAdmin();
        validarImagenes(archivos, colores.length === 0 && !id);
        if (colores.length) validarGaleriasColores();
        if (productoUsaTalla(categoriaSeleccionada) && tallasSeleccionadas.length === 0) {
            throw new Error("Selecciona al menos una talla disponible.");
        }

        const nombreProducto = document.getElementById("nombre").value.trim();
        const skuProducto = document.getElementById("sku").value.trim().toUpperCase();
        const duplicadoSku = skuProducto && productosAdmin.find(p =>
            normalizarTexto(p.sku) === normalizarTexto(skuProducto) && String(p.id) !== String(id)
        );
        if (duplicadoSku) {
            throw new Error(`El SKU ${skuProducto} ya pertenece a ${duplicadoSku.nombre}.`);
        }
        const duplicadoNombre = productosAdmin.find(p =>
            normalizarTexto(p.nombre) === normalizarTexto(nombreProducto) &&
            normalizarTexto(p.categoria) === normalizarTexto(categoriaSeleccionada) &&
            String(p.id) !== String(id)
        );
        if (duplicadoNombre && !confirm(`Ya existe "${duplicadoNombre.nombre}" en esta categoría (ID ${duplicadoNombre.id}). ¿Deseas guardar otro producto de todas formas?`)) {
            return;
        }

        const producto = {
            nombre: nombreProducto,
            sku: skuProducto || null,
            descripcion: document.getElementById("descripcion").value.trim(),
            precio: Number(document.getElementById("precio").value),
            stock: colores.length ? colores.reduce((suma, color) => suma + color.stock, 0) : Number(document.getElementById("stock").value),
            categoria: categoriaSeleccionada,
            colores,
            tallasDisponibles: tallasSeleccionadas.join(","),
            destacado: document.getElementById("destacado").checked,
            personalizable: document.getElementById("personalizable").checked
        };
        const respuesta = await fetchConSesion(id ? `${API_URL}/productos/${id}` : `${API_URL}/productos`, {
            method: id ? "PUT" : "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(producto)
        });
        if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
        const guardado = await respuesta.json();
        let huboCargaImagenes = false;
        if (colores.length) {
            const filas = Array.from(document.querySelectorAll("#listaColoresAdmin .fila-color-admin"));

            // Las galerías de colores se suben en orden, no en paralelo.
            // Así varias variantes del mismo producto no intentan crear la
            // galería de MongoDB al mismo tiempo.
            for (const colorGuardado of (guardado.colores || [])) {
                const fila = filas.find(item => normalizarTexto(item.querySelector("[data-color-nombre]").value) === normalizarTexto(colorGuardado.nombre));
                if (!fila) continue;
                const archivosColor = archivosColorFila(fila);
                if (archivosColor.length) {
                    huboCargaImagenes = true;
                    await subirGaleriaVariante(guardado.id, colorGuardado.clave, archivosColor);
                }
            }
        } else if (archivos.length) {
            huboCargaImagenes = true;
            await subirGaleria(guardado.id, archivos);
        }

        const indiceGuardado = productosAdmin.findIndex(p => String(p.id) === String(guardado.id));
        if (indiceGuardado >= 0) productosAdmin[indiceGuardado] = guardado;
        else productosAdmin.unshift(guardado);

        alert(colores.length ? "Producto y galerías por color guardados correctamente" : "Producto guardado correctamente");
        limpiarFormulario();

        if (huboCargaImagenes) {
            await cargarProductos();
        } else {
            actualizarFiltroCategoriasAdmin();
            renderizarProductosAdmin();
        }
    } catch (error) {
        console.error(error);
        alert(error.message || "No se pudo guardar el producto");
    } finally {
        botonGuardar.disabled = false;
        botonGuardar.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Guardar producto';
    }
}

async function cargarProductos() {
    const tbody = document.querySelector("#tablaProductos tbody");
    try {
        const respuesta = await fetchConSesion(`${API_URL}/productos`, {cache: "no-store"});
        if (!respuesta.ok) throw new Error("No se pudieron cargar los productos");
        const data = await respuesta.json();
        productosAdmin = Array.isArray(data) ? data : [];
        productosSeleccionadosAdmin.clear();
        paginaProductosAdmin = 1;
        actualizarFiltroCategoriasAdmin();
        renderizarProductosAdmin();
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="12" class="error-admin">${escaparHtml(error.message)}</td></tr>`;
    }
}

function actualizarFiltroCategoriasAdmin() {
    const select = document.getElementById("filtroCategoriaProductoAdmin");
    if (!select) return;
    const actual = select.value;
    const categorias = [...new Set(productosAdmin.map(p => categoriaPublicaAdmin(p.categoria)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
    select.innerHTML = '<option value="">Todas las categorías</option>' + categorias.map(c => `<option value="${escaparAtributo(c)}">${escaparHtml(c)}</option>`).join("");
    if (categorias.includes(actual)) select.value = actual;
}

function obtenerProductosFiltradosAdmin() {
    const texto = normalizarTexto(document.getElementById("buscarProductoAdmin")?.value || "");
    const campo = document.getElementById("campoBusquedaProductoAdmin")?.value || "todo";
    const categoria = normalizarTexto(document.getElementById("filtroCategoriaProductoAdmin")?.value || "");
    const orden = document.getElementById("ordenProductoAdmin")?.value || "id-desc";
    const lista = productosAdmin.filter(p => {
        const valores = {
            nombre: normalizarTexto(p.nombre),
            categoria: normalizarTexto(categoriaPublicaAdmin(p.categoria)),
            sku: normalizarTexto(p.sku),
            id: String(p.id ?? "")
        };
        const base = campo === "todo" ? normalizarTexto(`${p.id} ${p.sku || ""} ${p.nombre} ${p.categoria} ${p.descripcion}`) : valores[campo] || "";
        return (!texto || base.includes(texto)) && (!categoria || valores.categoria === categoria);
    });
    lista.sort((a,b) => {
        if (orden === "id-asc") return Number(a.id)-Number(b.id);
        if (orden === "nombre") return String(a.nombre||"").localeCompare(String(b.nombre||""),"es");
        if (orden === "categoria") return String(a.categoria||"").localeCompare(String(b.categoria||""),"es") || String(a.nombre||"").localeCompare(String(b.nombre||""),"es");
        if (orden === "stock") return Number(a.stock||0)-Number(b.stock||0);
        return Number(b.id)-Number(a.id);
    });
    return lista;
}

function renderizarProductosAdmin() {
    const tbody = document.querySelector("#tablaProductos tbody");
    const lista = obtenerProductosFiltradosAdmin();
    const totalPaginas = Math.max(1, Math.ceil(lista.length / PRODUCTOS_ADMIN_POR_PAGINA));
    paginaProductosAdmin = Math.min(paginaProductosAdmin, totalPaginas);
    const inicio = (paginaProductosAdmin - 1) * PRODUCTOS_ADMIN_POR_PAGINA;
    const pagina = lista.slice(inicio, inicio + PRODUCTOS_ADMIN_POR_PAGINA);
    document.getElementById("contadorProductosAdmin").textContent = `${lista.length} producto${lista.length===1?"":"s"} encontrado${lista.length===1?"":"s"}`;
    if (!pagina.length) {
        tbody.innerHTML = '<tr><td colspan="12" class="estado-carga">No hay productos que coincidan con los filtros.</td></tr>';
    } else {
        tbody.innerHTML = pagina.map(p => {
            const tallas = productoUsaTalla(p.categoria, p.nombre) ? obtenerTallasProducto(p).join(", ") : "Unidad";
            const colores = obtenerVariantesColorProducto(p);
            const detalleColores = colores.length ? colores.map(color => `${color.nombre} (${color.stock})`).join(", ") : "Sin variantes";
            return `<tr>
                <td><input type="checkbox" data-seleccionar-producto="${p.id}" ${productosSeleccionadosAdmin.has(Number(p.id))?"checked":""} aria-label="Seleccionar ${escaparAtributo(p.nombre||"producto")}"></td>
                <td><button type="button" class="thumb-producto-admin" data-accion="preview" data-id="${p.id}" title="Vista previa"><img src="${escaparAtributo(obtenerUrlImagen(p.imagen))}" alt="${escaparAtributo(p.nombre||"Producto")}" onerror="manejarErrorImagen(this)"><span><i class="fa-solid fa-eye"></i></span></button></td>
                <td>${p.id}</td><td>${escaparHtml(p.sku || "—")}</td><td><b>${escaparHtml(p.nombre)}</b></td><td>${escaparHtml(p.categoria || "Sin categoría")}</td><td>S/ ${Number(p.precio || 0).toFixed(2)}</td><td>${Number(p.stock || 0)}</td><td>${escaparHtml(detalleColores)}</td><td>${escaparHtml(tallas)}</td><td>${p.personalizable ? '<span class="chip-si">Sí</span>' : '<span class="chip-no">No</span>'}</td>
                <td class="acciones-producto-admin"><button data-accion="preview" data-id="${p.id}"><i class="fa-solid fa-eye"></i> Ver</button><button data-accion="editar" data-id="${p.id}"><i class="fa-solid fa-pen"></i> Editar</button><button class="accion-eliminar" data-accion="eliminar" data-id="${p.id}"><i class="fa-solid fa-trash"></i></button></td></tr>`;
        }).join("");
    }
    renderizarPaginacionProductosAdmin(totalPaginas);
    actualizarSeleccionProductosAdmin();
}

function renderizarPaginacionProductosAdmin(totalPaginas) {
    const cont = document.getElementById("paginacionProductosAdmin");
    if (!cont) return;
    cont.innerHTML = "";
    if (totalPaginas <= 1) return;
    const crear = (texto,pagina,deshabilitado=false,activo=false) => {
        const b=document.createElement("button");b.type="button";b.textContent=texto;b.disabled=deshabilitado;b.classList.toggle("activo",activo);b.addEventListener("click",()=>{paginaProductosAdmin=pagina;renderizarProductosAdmin();document.querySelector(".card-productos-admin")?.scrollIntoView({behavior:"smooth",block:"start"});});cont.appendChild(b);
    };
    crear("‹",Math.max(1,paginaProductosAdmin-1),paginaProductosAdmin===1);
    const desde=Math.max(1,paginaProductosAdmin-2), hasta=Math.min(totalPaginas,desde+4);
    for(let i=desde;i<=hasta;i++) crear(String(i),i,false,i===paginaProductosAdmin);
    crear("›",Math.min(totalPaginas,paginaProductosAdmin+1),paginaProductosAdmin===totalPaginas);
}

function limpiarFiltrosProductosAdmin() {
    document.getElementById("buscarProductoAdmin").value="";
    document.getElementById("campoBusquedaProductoAdmin").value="todo";
    document.getElementById("filtroCategoriaProductoAdmin").value="";
    document.getElementById("ordenProductoAdmin").value="id-desc";
    paginaProductosAdmin=1;
    renderizarProductosAdmin();
}

function alternarSeleccionPaginaProductos(evento) {
    const checked=evento.target.checked;
    document.querySelectorAll('input[data-seleccionar-producto]').forEach(input=>{input.checked=checked;const id=Number(input.dataset.seleccionarProducto);if(checked)productosSeleccionadosAdmin.add(id);else productosSeleccionadosAdmin.delete(id);});
    actualizarSeleccionProductosAdmin();
}

function actualizarSeleccionProductosAdmin() {
    const cantidad=productosSeleccionadosAdmin.size;
    const boton=document.getElementById("btnEliminarSeleccionados");
    if(boton) boton.disabled=cantidad===0;
    const contador=document.getElementById("contadorSeleccionados"); if(contador) contador.textContent=cantidad;
    const todos=Array.from(document.querySelectorAll('input[data-seleccionar-producto]'));
    const general=document.getElementById("seleccionarTodosProductos");
    if(general){general.checked=todos.length>0&&todos.every(i=>i.checked);general.indeterminate=todos.some(i=>i.checked)&&!todos.every(i=>i.checked);}
}

async function eliminarProductosSeleccionados() {
    const ids=[...productosSeleccionadosAdmin].map(Number).filter(Number.isFinite);
    if(!ids.length) return;
    if(!confirm(`¿Eliminar ${ids.length} producto(s) seleccionados? Esta acción no se puede deshacer.`)) return;

    const boton=document.getElementById("btnEliminarSeleccionados");
    const textoOriginal=boton.innerHTML;
    boton.disabled=true;
    boton.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Eliminando...';

    try {
        const respuesta = await fetchConSesion(`${API_URL}/productos/eliminar-lote`, {
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify(ids)
        });

        if(!respuesta.ok) {
            throw new Error(await obtenerMensajeError(respuesta));
        }

        const resultado = await respuesta.json();
        const eliminados = new Set([
            ...(Array.isArray(resultado.eliminados) ? resultado.eliminados : []),
            ...(Array.isArray(resultado.noEncontrados) ? resultado.noEncontrados : [])
        ].map(Number));

        productosAdmin = productosAdmin.filter(p => !eliminados.has(Number(p.id)));
        eliminados.forEach(id => productosSeleccionadosAdmin.delete(id));
        actualizarFiltroCategoriasAdmin();
        renderizarProductosAdmin();

        await cargarProductos();

        const eliminadosReales = Array.isArray(resultado.eliminados) ? resultado.eliminados.length : 0;
        if (eliminadosReales > 0) {
            alert(`${eliminadosReales} producto(s) eliminado(s) correctamente.`);
        }
    } catch (error) {
        console.error("Error al eliminar productos seleccionados:", error);
        alert(error.message || "No se pudieron eliminar los productos seleccionados");
        actualizarSeleccionProductosAdmin();
    } finally {
        boton.disabled=productosSeleccionadosAdmin.size===0;
        boton.innerHTML=textoOriginal;
        const contador=document.getElementById("contadorSeleccionados");
        if(contador) contador.textContent=productosSeleccionadosAdmin.size;
    }
}

async function abrirVistaPreviaProductoAdmin(id) {
    const p=productosAdmin.find(item=>Number(item.id)===Number(id)); if(!p)return;
    const modal=document.getElementById("modalVistaProductoAdmin"); modal.dataset.productoId=String(id); modal.hidden=false; document.body.classList.add("modal-admin-abierto");
    document.getElementById("categoriaPreviewProducto").textContent=p.categoria||"Sin categoría";
    document.getElementById("tituloPreviewProducto").textContent=p.nombre||"Producto";
    document.getElementById("precioPreviewProducto").textContent=`S/ ${Number(p.precio||0).toFixed(2)}`;
    document.getElementById("descripcionPreviewProducto").textContent=p.descripcion||"Sin descripción";
    const tallas=productoUsaTalla(p.categoria,p.nombre)?obtenerTallasProducto(p).join(", "):"Unidad";
    const colores=obtenerVariantesColorProducto(p).map(c=>`${c.nombre} (${c.stock})`).join(", ")||"Sin variantes";
    document.getElementById("metaPreviewProducto").innerHTML=`<div><dt>ID</dt><dd>${p.id}</dd></div><div><dt>Stock</dt><dd>${Number(p.stock||0)}</dd></div><div><dt>Tallas</dt><dd>${escaparHtml(tallas)}</dd></div><div><dt>Colores</dt><dd>${escaparHtml(colores)}</dd></div><div><dt>Destacado</dt><dd>${p.destacado?"Sí":"No"}</dd></div><div><dt>Personalizable</dt><dd>${p.personalizable?"Sí":"No"}</dd></div>`;
    const urls=[]; if(p.imagen)urls.push(obtenerUrlImagen(p.imagen));
    try{const r=await fetchConSesion(`${API_URL}/imagenes/${id}`);if(r.ok){const g=await r.json();(g.imagenes||[]).forEach(img=>{const u=obtenerUrlImagen(img);if(!urls.includes(u))urls.push(u);});Object.values(g.imagenesPorVariante||{}).flat().forEach(img=>{const u=obtenerUrlImagen(img);if(!urls.includes(u))urls.push(u);});}}catch{}
    const galeria=document.getElementById("galeriaPreviewProductoAdmin");
    galeria.innerHTML=(urls.length?urls:[IMAGEN_FALLBACK]).map((u,i)=>`<img src="${escaparAtributo(u)}" alt="${escaparAtributo(p.nombre||"Producto")} ${i+1}" onerror="manejarErrorImagen(this)">`).join("");
}
function cerrarVistaPreviaProductoAdmin(){const modal=document.getElementById("modalVistaProductoAdmin");if(modal)modal.hidden=true;document.body.classList.remove("modal-admin-abierto");}

async function editarProducto(id) {
    try {
        const respuesta = await fetchConSesion(`${API_URL}/productos/${id}`);
        if (!respuesta.ok) throw new Error("Producto no encontrado");
        const p = await respuesta.json();
        document.getElementById("productoId").value = id;
        document.getElementById("nombre").value = p.nombre || "";
        document.getElementById("sku").value = p.sku || "";
        document.getElementById("descripcion").value = p.descripcion || "";
        document.getElementById("precio").value = p.precio ?? "";
        document.getElementById("stock").value = p.stock ?? "";
        cargarColoresAdmin(p.colores || []);
        const categoriaEdicion = categoriaPublicaAdmin(p.categoria);
        if (categoriaEdicion && !categoriasDisponibles.includes(categoriaEdicion)) {
            categoriasDisponibles.push(categoriaEdicion);
            completarSelectCategorias(categoriasDisponibles);
        }
        document.getElementById("categoria").value = categoriaEdicion || categoriasDisponibles[0];
        marcarTallasDisponibles(obtenerTallasProducto(p));
        actualizarAyudaCategoria();
        document.getElementById("destacado").checked = Boolean(p.destacado);
        document.getElementById("personalizable").checked = Boolean(p.personalizable);
        inputImagenes.value = "";
        actualizarPrevisualizacion();
        await mostrarImagenesActuales(id, p.imagen);
        formularioProducto.scrollIntoView({behavior: "smooth"});
    } catch (error) { alert(error.message); }
}

async function mostrarImagenesActuales(productoId, principal) {
    const urls = principal ? [obtenerUrlImagen(principal)] : [];
    let galeria = {imagenes: [], imagenesPorVariante: {}};
    try {
        const respuesta = await fetchConSesion(`${API_URL}/imagenes/${productoId}`, {cache: "no-store"});
        if (respuesta.ok) {
            galeria = await respuesta.json();
            (galeria.imagenes || []).forEach(i => {
                const url = obtenerUrlImagen(i);
                if (!urls.includes(url)) urls.push(url);
            });
        }
    } catch {}
    datosGaleriaEdicion = {
        imagenes: Array.isArray(galeria.imagenes) ? galeria.imagenes : [],
        imagenesPorVariante: galeria.imagenesPorVariante && typeof galeria.imagenesPorVariante === "object" ? galeria.imagenesPorVariante : {}
    };
    cantidadImagenesActuales = urls.length;
    const contenedor = document.getElementById("imagenesActuales");
    contenedor.innerHTML = urls.map((url, indice) => `<figure><img src="${escaparAtributo(url)}" alt="Imagen general ${indice + 1}"><figcaption>${indice === 0 ? "Portada" : `General ${indice + 1}`}</figcaption></figure>`).join("");

    const filas = Array.from(document.querySelectorAll("#listaColoresAdmin .fila-color-admin"));
    filas.forEach((fila, indiceFila) => {
        const clave = fila.querySelector("[data-color-clave]")?.value.trim().toLowerCase();
        let propias = clave ? datosGaleriaEdicion.imagenesPorVariante[clave] : null;
        propias = Array.isArray(propias) ? propias.map(obtenerUrlImagen) : [];
        // Productos antiguos: hasta que el administrador suba la galería nueva, mostramos la imagen vinculada por índice.
        if (!propias.length && urls.length) {
            const indiceLegacy = Math.max(0, Number(fila.dataset.indiceLegacy ?? indiceFila));
            const heredada = urls[indiceLegacy] || urls[0];
            if (heredada) propias = [heredada];
        }
        fila.dataset.imagenesActuales = String(propias.length);
        const actuales = fila.querySelector("[data-color-actuales]");
        actuales.innerHTML = propias.length
                ? `<p>Galería actual</p><div>${propias.map((url, i) => `<figure><img src="${escaparAtributo(url)}" alt="Foto actual ${i + 1}"><figcaption>${i === 0 ? "Portada" : `Foto ${i + 1}`}</figcaption></figure>`).join("")}</div>`
                : '<p class="sin-galeria-color">Aún no hay fotos para este color.</p>';
        const contador = fila.querySelector("[data-color-contador]");
        if (contador) contador.textContent = propias.length ? `${propias.length} actual${propias.length === 1 ? "" : "es"}` : "Sin fotos";
    });
}

async function eliminarProducto(id) {
    if (!confirm("¿Eliminar este producto?")) return;

    const anterior = productosAdmin;
    productosAdmin = productosAdmin.filter(p => String(p.id) !== String(id));
    productosSeleccionadosAdmin.delete(Number(id));
    actualizarFiltroCategoriasAdmin();
    renderizarProductosAdmin();

    try {
        const respuesta = await fetchConSesion(`${API_URL}/productos/${id}`, {method: "DELETE"});
        if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
    } catch (error) {
        productosAdmin = anterior;
        actualizarFiltroCategoriasAdmin();
        renderizarProductosAdmin();
        alert(error.message || "No se pudo eliminar el producto");
    }
}

function limpiarFormulario() {
    formularioProducto.reset();
    document.getElementById("productoId").value = "";
    inputImagenes.value = "";
    document.getElementById("previsualizacionImagenes").innerHTML = "";
    document.getElementById("imagenesActuales").innerHTML = "";
    cantidadImagenesActuales = 0;
    datosGaleriaEdicion = {imagenes: [], imagenesPorVariante: {}};
    document.getElementById("contadorImagenes").textContent = "0 de 7 imágenes seleccionadas";
    document.getElementById("personalizable").checked = false;
    cargarColoresAdmin([]);
    document.getElementById("stock").readOnly = false;
    marcarTallasDisponibles([]);
    actualizarAyudaCategoria();
}

async function cargarPersonalizados() {
    const contenedor = document.getElementById("listaPersonalizados");
    contenedor.innerHTML = '<p class="estado-carga">Cargando solicitudes...</p>';
    try {
        const respuesta = await fetchConSesion(`${API_URL}/pedidos-personalizados/admin/todos`);
        if (!respuesta.ok) throw new Error("No se pudieron cargar las solicitudes personalizadas");
        const solicitudes = await respuesta.json();
        document.getElementById("contadorPersonalizados").textContent = solicitudes.filter(s => ["PENDIENTE_PAGO_DISENO", "PENDIENTE_COTIZACION", "EN_REVISION"].includes(s.estado)).length;
        if (!solicitudes.length) {
            contenedor.innerHTML = '<p class="estado-carga">No hay solicitudes personalizadas.</p>';
            return;
        }
        contenedor.innerHTML = solicitudes.map(s => tarjetaPersonalizado(s)).join("");
    } catch (error) {
        contenedor.innerHTML = `<p class="error-admin">${escaparHtml(error.message)}</p>`;
    }
}

function tarjetaPersonalizado(s) {
    const id = escaparAtributo(s.id);
    const fecha = formatearFecha(s.fechaCreacion);
    const imagenes = [s.imagenFrente, s.imagenEspalda].filter(Boolean);
    const asistido = String(s.tipoServicio || "").toUpperCase() === "DISENO_ASISTIDO";
    const estadoPagoDiseno = String(s.estadoPagoDiseno || (asistido ? "POR_VERIFICAR" : "NO_APLICA")).toUpperCase();
    const tarifaDiseno = Number(s.tarifaDiseno ?? (asistido ? 15 : 0));
    const pagoDiseno = asistido ? `
        <div class="pago-diseno-admin">
            <span class="chip-servicio-diseno"><i class="fa-solid fa-wand-magic-sparkles"></i> Diseño asistido</span>
            <p><b>Adelanto:</b> S/ ${tarifaDiseno.toFixed(2)} · ${escaparHtml(formatearEstado(estadoPagoDiseno))}</p>
            <p><b>Método:</b> ${escaparHtml(s.metodoPagoDiseno || "Sin método")} · <b>Op.:</b> ${escaparHtml(s.referenciaPagoDiseno || "Sin referencia")}</p>
            <p><b>Revisiones:</b> ${Number(s.revisionesIncluidas || 2)} incluidas</p>
        </div>` : "";
    const galeria = imagenes.length
            ? imagenes.map((url, i) => `<a href="${escaparAtributo(url)}" target="_blank" rel="noopener"><img src="${escaparAtributo(url)}" alt="${i ? "Espalda" : "Frente"}"></a>`).join("")
            : '<div class="sin-preview-diseno"><i class="fa-solid fa-pen-ruler"></i><span>Sin mockup del cliente.<br>El diseñador debe preparar la propuesta.</span></div>';

    return `<article class="tarjeta-personalizado ${asistido ? "es-diseno-asistido" : ""}">
        <div class="personalizado-grid">
            <div class="galeria-solicitud">${galeria}</div>
            <div class="datos-solicitud">
                <span class="estado-chip">${escaparHtml(formatearEstado(s.estado))}</span>
                <h3>${escaparHtml(s.productoNombre || "Producto personalizado")}</h3>
                <p><b>Cliente:</b> ${escaparHtml(s.usuario)} ${s.correo ? `· ${escaparHtml(s.correo)}` : ""}</p>
                <p><b>Variante:</b> ${escaparHtml(s.color || "Sin color")} · ${escaparHtml(s.talla || "Unidad")} · ${Number(s.cantidad || 1)} unidad(es)</p>
                <p><b>Fecha:</b> ${escaparHtml(fecha)}</p>
                <p><b>Indicaciones:</b> ${escaparHtml(s.notas || "Sin indicaciones adicionales")}</p>
                ${pagoDiseno}
            </div>
            <div class="cotizacion-form" data-form-personalizado="${id}">
                ${asistido ? `
                    <label>Pago del diseño</label>
                    <select data-estado-pago-diseno>
                        ${opcionesEstado(["POR_VERIFICAR","VERIFICADO","RECHAZADO","REEMBOLSADO"], estadoPagoDiseno)}
                    </select>
                    <small class="ayuda-cotizacion-admin">No empieces el trabajo del diseñador hasta marcar el adelanto como verificado.</small>
                ` : ""}
                <label>${asistido ? "Saldo restante a cobrar (S/)" : "Precio final (S/)"}</label>
                <input type="number" min="0" step="0.01" data-precio value="${s.precio ?? ""}" placeholder="${asistido ? "Ej. 30.00" : "Ej. 89.90"}">
                ${asistido ? '<small class="ayuda-cotizacion-admin">Ingresa aquí lo que falta cobrar después del adelanto de S/ 15.00.</small>' : ""}
                <label>Estado</label>
                <select data-estado>${opcionesEstadoPersonalizado(s.estado)}</select>
                <label>Mensaje para el cliente</label>
                <textarea data-mensaje maxlength="800">${escaparHtml(s.mensajeAdmin || "")}</textarea>
                <div class="acciones-registro-admin"><button class="accion-guardar" data-guardar-personalizado="${id}">Guardar cotización</button><button class="accion-eliminar" type="button" data-eliminar-personalizado="${id}"><i class="fa-solid fa-trash"></i> Eliminar</button></div>
            </div>
        </div>
    </article>`;
}

function opcionesEstadoPersonalizado(actual) {
    const estados = ["PENDIENTE_PAGO_DISENO", "PENDIENTE_COTIZACION", "EN_REVISION", "COTIZADO", "APROBADO", "EN_PRODUCCION", "LISTO", "ENVIADO", "CANCELADO"];
    return estados.map(e => `<option value="${e}" ${e === actual ? "selected" : ""}>${formatearEstado(e)}</option>`).join("");
}

async function guardarCotizacion(id) {
    const form = document.querySelector(`[data-form-personalizado="${CSS.escape(id)}"]`);
    const precioTexto = form.querySelector("[data-precio]").value;
    const pagoDiseno = form.querySelector("[data-estado-pago-diseno]");
    const datos = {
        precio: precioTexto === "" ? null : Number(precioTexto),
        estado: form.querySelector("[data-estado]").value,
        estadoPagoDiseno: pagoDiseno ? pagoDiseno.value : null,
        mensajeAdmin: form.querySelector("[data-mensaje]").value.trim()
    };
    const respuesta = await fetchConSesion(`${API_URL}/pedidos-personalizados/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify(datos)
    });
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    alert("Solicitud personalizada actualizada");
    cargarPersonalizados();
}

async function cargarPedidosAdmin() {
    const tbody = document.querySelector("#tablaPedidos tbody");
    if (!tbody) return;
    const tabla = tbody.closest("table");
    let control = document.getElementById("paginacionPedidosAdmin");
    if (!control && tabla) {
        control = document.createElement("div");
        control.id = "paginacionPedidosAdmin";
        control.className = "paginacion-admin";
        control.setAttribute("aria-label", "Paginación de pedidos");
        tabla.insertAdjacentElement("afterend", control);
    }
    try {
        const respuesta = await fetchConSesion(`${API_URL}/pedidos/admin/pagina?pagina=${paginaPedidosAdmin}&limite=20`);
        if (!respuesta.ok) throw new Error("No se pudieron cargar los pedidos");
        const resultado = await respuesta.json();
        const pedidos = Array.isArray(resultado.content) ? resultado.content : [];
        const paginas = Math.max(1, Number(resultado.totalPages || 1));
        if (paginaPedidosAdmin >= paginas && paginaPedidosAdmin !== 0) {
            paginaPedidosAdmin = paginas - 1;
            return cargarPedidosAdmin();
        }
        tbody.innerHTML = pedidos.length ? pedidos.map(renderizarPedidoAdmin).join("")
                : '<tr><td colspan="7">No hay pedidos en esta página.</td></tr>';
        if (control) {
            control.innerHTML = `
                <button type="button" data-pedidos-anterior ${paginaPedidosAdmin === 0 ? "disabled" : ""}>‹ Anterior</button>
                <span>Página ${paginaPedidosAdmin + 1} de ${paginas} · ${Number(resultado.totalElements || 0)} pedidos</span>
                <button type="button" data-pedidos-siguiente ${paginaPedidosAdmin >= paginas - 1 ? "disabled" : ""}>Siguiente ›</button>`;
            control.querySelector("[data-pedidos-anterior]")?.addEventListener("click", () => {
                paginaPedidosAdmin = Math.max(0, paginaPedidosAdmin - 1);
                cargarPedidosAdmin();
            });
            control.querySelector("[data-pedidos-siguiente]")?.addEventListener("click", () => {
                paginaPedidosAdmin = Math.min(paginas - 1, paginaPedidosAdmin + 1);
                cargarPedidosAdmin();
            });
        }
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="7" class="error-admin">${escaparHtml(error.message)}</td></tr>`;
        if (control) control.textContent = "";
    }
}

function renderizarPedidoAdmin(p) {
    const id = escaparAtributo(p.id);
    const productos = Array.isArray(p.items) && p.items.length
            ? p.items.map(item => {
                const variante = [
                    item.color && item.color !== "SIN_COLOR" ? `Color: ${escaparHtml(item.color)}` : "",
                    item.talla && item.talla !== "UNIDAD" ? `Talla: ${escaparHtml(item.talla)}` : ""
                ].filter(Boolean).join(" · ");
                return `${Number(item.cantidad || 1)}× ${escaparHtml(item.nombre || "Producto")}${variante ? `<br><small>${variante}</small>` : ""}`;
            }).join("<br>")
            : "Detalle no registrado";
    const subtotal = Number(p.subtotal ?? p.total ?? 0);
    const pago = `${formatearEstado(p.metodoPago || "Sin método")}<br><small>Op.: ${escaparHtml(p.referenciaPago || "Sin referencia")}</small>`;
    const envio = `${formatearEstado(p.metodoEnvio || "Por coordinar")}<br>
        <small>${escaparHtml(p.destinoEnvio || "Sin destino")}</small>
        <span class="envio-pago-directo"><i class="fa-solid fa-hand-holding-dollar"></i> El cliente paga directamente al transportista</span>`;
    return `<tr data-pedido-admin="${id}">
        <td><b>${escaparHtml(p.codigoSeguimiento || `#${(p.id || "").slice(-8).toUpperCase()}`)}</b><br><small>${escaparHtml(formatearFecha(p.fecha))}</small>${p.invitado ? '<br><span class="chip-invitado">Invitado</span>' : ""}</td>
        <td><b>${escaparHtml(p.nombreCliente || p.usuario || "Cliente")}</b><br><small>${escaparHtml(p.correo || "")}${p.telefono ? ` · ${escaparHtml(p.telefono)}` : ""}</small><div class="detalle-items-admin">${productos}</div></td>
        <td>${pago}</td>
        <td>${envio}</td>
        <td><b>S/ ${subtotal.toFixed(2)}</b><br><small>Cobrado por PixBen</small></td>
        <td class="estados-pedido-admin">
            <label>Pedido<select data-estado-pedido>${opcionesEstado(["PENDIENTE","PAGADO","EN_PREPARACION","LISTO_PARA_DESPACHO","ENVIADO","ENTREGADO","CANCELADO"], p.estado)}</select></label>
            <label>Pago<select data-estado-pago>${opcionesEstado(["POR_VERIFICAR","VERIFICADO","RECHAZADO","REEMBOLSADO"], p.estadoPago)}</select></label>
            <label>Envío<select data-estado-envio>${opcionesEstado(["PENDIENTE_COORDINACION","LISTO_PARA_DESPACHO","ENTREGADO_TRANSPORTISTA","EN_CAMINO","ENTREGADO"], p.estadoEnvio)}</select></label>
        </td>
        <td><div class="acciones-registro-admin"><button class="accion-guardar" data-guardar-pedido="${id}">Guardar</button><button class="accion-eliminar" type="button" data-eliminar-pedido="${id}"><i class="fa-solid fa-trash"></i></button></div></td>
    </tr>`;
}

function opcionesEstado(estados, actual) {
    const valorActual = String(actual || estados[0]).toUpperCase();
    return estados.map(e => `<option value="${e}" ${e === valorActual ? "selected" : ""}>${formatearEstado(e)}</option>`).join("");
}

async function guardarEstadoPedido(id) {
    const fila = document.querySelector(`[data-pedido-admin="${CSS.escape(id)}"]`);
    const datos = {
        estado: fila.querySelector("[data-estado-pedido]").value,
        estadoPago: fila.querySelector("[data-estado-pago]").value,
        estadoEnvio: fila.querySelector("[data-estado-envio]").value
    };
    const respuesta = await fetchConSesion(`${API_URL}/pedidos/${encodeURIComponent(id)}/gestion`, {
        method: "PATCH",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(datos)
    });
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    alert("Pedido actualizado");
    cargarPedidosAdmin();
}

async function cargarMensajes() {
    const contenedor = document.getElementById("listaMensajes");
    contenedor.innerHTML = '<p class="estado-carga">Cargando mensajes...</p>';
    try {
        const respuesta = await fetchConSesion(`${API_URL}/contactos/admin/todos`);
        if (!respuesta.ok) throw new Error("No se pudieron cargar los mensajes");
        const mensajes = await respuesta.json();
        document.getElementById("contadorMensajes").textContent = mensajes.filter(m => m.estado === "NUEVO").length;
        contenedor.innerHTML = mensajes.length ? mensajes.map(m => `<article class="tarjeta-mensaje">
            <div class="mensaje-cabecera"><div><h3>${escaparHtml(m.asunto)}</h3><p class="mensaje-meta">${escaparHtml(m.nombre)} · ${escaparHtml(m.correo)} · ${escaparHtml(formatearFecha(m.fecha))}</p></div><span class="estado-chip">${escaparHtml(formatearEstado(m.estado))}</span></div>
            <p class="mensaje-cuerpo">${escaparHtml(m.mensaje)}</p>
            <div class="mensaje-acciones"><select data-estado-mensaje="${escaparAtributo(m.id)}">${["NUEVO","EN_REVISION","RESPONDIDO","CERRADO"].map(e => `<option value="${e}" ${e === m.estado ? "selected" : ""}>${formatearEstado(e)}</option>`).join("")}</select><button class="accion-guardar" data-guardar-mensaje="${escaparAtributo(m.id)}">Guardar estado</button><button class="accion-eliminar" type="button" data-eliminar-mensaje="${escaparAtributo(m.id)}"><i class="fa-solid fa-trash"></i> Eliminar</button></div>
        </article>`).join("") : '<p class="estado-carga">No hay mensajes.</p>';
    } catch (error) { contenedor.innerHTML = `<p class="error-admin">${escaparHtml(error.message)}</p>`; }
}

async function guardarEstadoMensaje(id) {
    const select = document.querySelector(`[data-estado-mensaje="${CSS.escape(id)}"]`);
    const respuesta = await fetchConSesion(`${API_URL}/contactos/${encodeURIComponent(id)}/estado?estado=${encodeURIComponent(select.value)}`, {method: "PATCH"});
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    cargarMensajes();
}

async function cargarReclamos() {
    const contenedor = document.getElementById("listaReclamos");
    if (!contenedor) return;
    contenedor.innerHTML = '<p class="estado-carga">Cargando reclamos...</p>';
    try {
        const respuesta = await fetchConSesion(`${API_URL}/reclamos/admin/todos`);
        if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
        const reclamos = await respuesta.json();
        const pendientes = reclamos.filter(r => !["RESPONDIDO","CERRADO"].includes(String(r.estado || "").toUpperCase())).length;
        const badge = document.getElementById("contadorReclamos");
        if (badge) badge.textContent = pendientes;
        contenedor.innerHTML = reclamos.length ? reclamos.map(r => `<article class="tarjeta-mensaje">
            <div class="mensaje-cabecera"><div><h3>${escaparHtml(r.tipo || "RECLAMO")} · ${escaparHtml(r.pedidoReferencia || "Sin pedido")}</h3><p class="mensaje-meta">${escaparHtml(r.nombre)} · ${escaparHtml(r.documento)} · ${escaparHtml(r.correo)} · ${escaparHtml(r.telefono)} · ${escaparHtml(formatearFecha(r.fecha))}</p></div><span class="estado-chip">${escaparHtml(formatearEstado(r.estado))}</span></div>
            <p class="mensaje-cuerpo"><b>Detalle:</b> ${escaparHtml(r.detalle)}</p>
            <p class="mensaje-cuerpo"><b>Pedido del consumidor:</b> ${escaparHtml(r.pedidoConsumidor)}</p>
            <div class="mensaje-acciones"><select data-estado-reclamo="${escaparAtributo(r.id)}">${["RECIBIDO","EN_PROCESO","RESPONDIDO","CERRADO"].map(e => `<option value="${e}" ${e === r.estado ? "selected" : ""}>${formatearEstado(e)}</option>`).join("")}</select><button class="accion-guardar" data-guardar-reclamo="${escaparAtributo(r.id)}">Guardar estado</button><a class="accion-guardar" href="mailto:${encodeURIComponent(r.correo)}?subject=${encodeURIComponent("Respuesta PixBen - "+(r.tipo || "Reclamo"))}">Responder por correo</a></div>
        </article>`).join("") : '<p class="estado-carga">No hay reclamos ni quejas registrados.</p>';
    } catch (error) {
        contenedor.innerHTML = `<p class="error-admin">${escaparHtml(error.message)}</p>`;
    }
}

async function guardarEstadoReclamo(id) {
    const select = document.querySelector(`[data-estado-reclamo="${CSS.escape(id)}"]`);
    const respuesta = await fetchConSesion(`${API_URL}/reclamos/${encodeURIComponent(id)}/estado?estado=${encodeURIComponent(select.value)}`, {method:"PATCH"});
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    cargarReclamos();
}

async function eliminarPersonalizado(id) {
    if (!confirm("¿Eliminar definitivamente esta solicitud personalizada?")) return;
    const respuesta = await fetchConSesion(`${API_URL}/pedidos-personalizados/${encodeURIComponent(id)}`, {method: "DELETE"});
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    cargarPersonalizados();
}

async function eliminarPedido(id) {
    if (!confirm("¿Eliminar definitivamente este pedido?")) return;
    const respuesta = await fetchConSesion(`${API_URL}/pedidos/${encodeURIComponent(id)}`, {method: "DELETE"});
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    cargarPedidosAdmin();
}

async function eliminarMensaje(id) {
    if (!confirm("¿Eliminar definitivamente este mensaje?")) return;
    const respuesta = await fetchConSesion(`${API_URL}/contactos/${encodeURIComponent(id)}`, {method: "DELETE"});
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    cargarMensajes();
}

async function descargarRespaldo() {
    const boton = document.getElementById("btnDescargarRespaldo");
    try {
        boton.disabled = true;
        boton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparando...';
        const respuesta = await fetchConSesion(`${API_URL}/admin/respaldo`);
        if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
        const blob = await respuesta.blob();
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement("a");
        enlace.href = url;
        enlace.download = `pixben-respaldo-${new Date().toISOString().slice(0, 10)}.zip`;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
    } catch (error) {
        alert(error.message || "No se pudo descargar el respaldo");
    } finally {
        boton.disabled = false;
        boton.innerHTML = '<i class="fa-solid fa-download"></i> Descargar respaldo';
    }
}

function formatearFecha(valor) {
    if (!valor) return "Sin fecha";
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? String(valor) : fecha.toLocaleString("es-PE");
}
function formatearEstado(valor) { return String(valor || "PENDIENTE").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, l => l.toUpperCase()); }
function escaparHtml(valor) { return String(valor ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;"); }
function escaparAtributo(valor) { return escaparHtml(valor); }

async function cargarReportes() {
    const estado = document.getElementById("estadoReportes");
    if (!estado) return;
    estado.textContent = "Calculando reportes...";
    try {
        if (!productosAdmin.length) await cargarProductos();
        const [respuestaPedidos, respuestaPersonalizados] = await Promise.all([
            fetchConSesion(`${API_URL}/pedidos/admin/todos`),
            fetchConSesion(`${API_URL}/pedidos-personalizados/admin/todos`)
        ]);
        if (!respuestaPedidos.ok) throw new Error("No se pudieron cargar los pedidos para los reportes");
        if (!respuestaPersonalizados.ok) throw new Error("No se pudieron cargar las personalizaciones para los reportes");

        const pedidos = await respuestaPedidos.json();
        const personalizados = await respuestaPersonalizados.json();
        const periodo = document.getElementById("periodoReportes")?.value || "30";
        const pedidosPeriodo = filtrarPorPeriodo(pedidos, periodo, "fecha");
        const personalizadosPeriodo = filtrarPorPeriodo(personalizados, periodo, "fechaCreacion");
        const ventasVerificadas = pedidosPeriodo.filter(p =>
            String(p.estadoPago || "").toUpperCase() === "VERIFICADO"
            && String(p.estado || "").toUpperCase() !== "CANCELADO"
        );
        const ventas = ventasVerificadas.reduce((total, p) => total + Number(p.total ?? p.subtotal ?? 0), 0);
        const pendientes = pedidosPeriodo.filter(p => !["CANCELADO", "ENTREGADO"].includes(String(p.estado || "").toUpperCase())).length;
        const stockBajo = productosAdmin
            .map(producto => ({producto, stock: stockDisponibleReporte(producto)}))
            .filter(item => item.stock <= 5)
            .sort((a, b) => a.stock - b.stock);

        document.getElementById("reporteVentas").textContent = `S/ ${ventas.toFixed(2)}`;
        document.getElementById("reportePedidos").textContent = String(pedidosPeriodo.length);
        document.getElementById("reportePendientes").textContent = String(pendientes);
        document.getElementById("reportePersonalizados").textContent = String(personalizadosPeriodo.length);
        document.getElementById("reporteStockBajo").textContent = String(stockBajo.length);

        renderizarProductosVendidos(ventasVerificadas);
        renderizarEstadosPedidos(pedidosPeriodo);
        renderizarStockBajo(stockBajo);

        ultimoReporteDatos = {periodo, pedidos: pedidosPeriodo, personalizados: personalizadosPeriodo};
        const etiqueta = periodo === "all" ? "todo el historial" : `los últimos ${periodo} días`;
        estado.textContent = `Reporte actualizado con ${pedidosPeriodo.length} pedido(s) de ${etiqueta}.`;
    } catch (error) {
        estado.textContent = error.message || "No se pudieron generar los reportes.";
    }
}

function filtrarPorPeriodo(lista, periodo, campoFecha) {
    const datos = Array.isArray(lista) ? lista : [];
    if (periodo === "all") return datos;
    const dias = Number(periodo || 30);
    const limite = Date.now() - dias * 24 * 60 * 60 * 1000;
    return datos.filter(item => {
        const fecha = Date.parse(item?.[campoFecha] || "");
        return Number.isFinite(fecha) && fecha >= limite;
    });
}

function stockDisponibleReporte(producto) {
    const colores = Array.isArray(producto?.colores) ? producto.colores : [];
    if (colores.length) {
        return colores.reduce((total, color) => total + Math.max(0, Number(color?.stock || 0)), 0);
    }
    return Math.max(0, Number(producto?.stock || 0));
}

function renderizarProductosVendidos(pedidos) {
    const tbody = document.getElementById("tablaProductosVendidos");
    if (!tbody) return;
    const acumulado = new Map();
    pedidos.forEach(pedido => (pedido.items || []).forEach(item => {
        const clave = String(item.productoId ?? item.nombre ?? "producto");
        const actual = acumulado.get(clave) || {nombre: item.nombre || "Producto", unidades: 0, ingresos: 0};
        actual.unidades += Number(item.cantidad || 0);
        actual.ingresos += Number(item.subtotal || 0);
        acumulado.set(clave, actual);
    }));
    const filas = [...acumulado.values()].sort((a, b) => b.unidades - a.unidades).slice(0, 8);
    tbody.innerHTML = filas.length
        ? filas.map(item => `<tr><td>${escaparHtml(item.nombre)}</td><td>${item.unidades}</td><td>S/ ${item.ingresos.toFixed(2)}</td></tr>`).join("")
        : '<tr><td colspan="3">Aún no hay ventas verificadas en este periodo.</td></tr>';
}

function renderizarEstadosPedidos(pedidos) {
    const contenedor = document.getElementById("reporteEstadosPedidos");
    if (!contenedor) return;
    const estados = new Map();
    pedidos.forEach(pedido => {
        const estado = String(pedido.estado || "PENDIENTE").toUpperCase();
        estados.set(estado, (estados.get(estado) || 0) + 1);
    });
    const total = Math.max(1, pedidos.length);
    const filas = [...estados.entries()].sort((a, b) => b[1] - a[1]);
    contenedor.innerHTML = filas.length
        ? filas.map(([estado, cantidad]) => {
            const porcentaje = Math.round(cantidad / total * 100);
            return `<div class="estado-reporte">
                <div><strong>${escaparHtml(formatearEstado(estado))}</strong><span>${cantidad} · ${porcentaje}%</span></div>
                <div class="barra-reporte" aria-label="${escaparAtributo(formatearEstado(estado))}: ${porcentaje}%"><span style="width:${porcentaje}%"></span></div>
            </div>`;
        }).join("")
        : "<p>No hay pedidos en este periodo.</p>";
}

function renderizarStockBajo(items) {
    const tbody = document.getElementById("tablaStockBajo");
    if (!tbody) return;
    tbody.innerHTML = items.length
        ? items.slice(0, 12).map(({producto, stock}) => `<tr>
            <td>${escaparHtml(producto.nombre || "Producto")}</td>
            <td>${escaparHtml(categoriaPublicaAdmin(producto.categoria) || "Sin categoría")}</td>
            <td><strong>${stock}</strong></td>
        </tr>`).join("")
        : '<tr><td colspan="3">No hay productos con stock bajo.</td></tr>';
}

function exportarReporteCsv() {
    if (!ultimoReporteDatos) {
        alert("Primero actualiza el reporte.");
        return;
    }
    const filas = [[
        "Pedido", "Fecha", "Cliente", "Estado", "Estado de pago",
        "Método de pago", "Método de envío", "Total"
    ]];
    ultimoReporteDatos.pedidos.forEach(p => filas.push([
        p.codigoSeguimiento || p.id || "",
        p.fecha || "",
        p.nombreCliente || p.usuario || p.correo || "",
        p.estado || "",
        p.estadoPago || "",
        p.metodoPago || "",
        p.metodoEnvio || "",
        Number(p.total ?? p.subtotal ?? 0).toFixed(2)
    ]));
    const csv = "\uFEFF" + filas.map(fila => fila.map(valor => {
        const limpio = String(valor ?? "").replace(/"/g, '""');
        return `"${limpio}"`;
    }).join(",")).join("\r\n");
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `pixben-reporte-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
}

async function obtenerMensajeError(respuesta) { try { const json = await respuesta.json(); return json.message || json.error || "Error"; } catch { return await respuesta.text() || "Error"; } }


async function borrarAnalitica(todo) {
    const mensaje = todo
            ? "¿Borrar toda la analítica? Esta acción no se puede deshacer."
            : "¿Borrar las visitas con más de 30 días?";
    if (!confirm(mensaje)) return;
    const url = todo ? `${API_URL}/visitas/admin/todas` : `${API_URL}/visitas/admin/anteriores?dias=30`;
    const respuesta = await fetchConSesion(url, {method: "DELETE"});
    if (!respuesta.ok) return alert(await obtenerMensajeError(respuesta));
    const resultado = await respuesta.json();
    alert(`Se eliminaron ${Number(resultado.eliminadas || 0)} registros de analítica.`);
    cargarAnalitica();
}

async function cargarAnalitica() {
    const estado = document.getElementById("estadoAnalitica");
    if (!estado) return;
    estado.textContent = "Actualizando métricas...";
    try {
        const respuesta = await fetchConSesion(`${API_URL}/visitas/admin/resumen`);
        if (!respuesta.ok) throw new Error("No se pudo cargar la analítica");
        const datos = await respuesta.json();
        document.getElementById("metricaVistasHoy").textContent = Number(datos.vistasHoy || 0);
        document.getElementById("metricaVistasTotales").textContent = Number(datos.vistasTotales || 0);
        document.getElementById("metricaAnonimos").textContent = Number(datos.visitantesAnonimos || 0);
        document.getElementById("metricaUsuarios").textContent = Number(datos.usuariosAutenticados || 0);
        estado.textContent = datos.privacidad || "No se almacenan IP de visitantes anónimos.";

        const dias = Object.entries(datos.visitasPorDia || {});
        const maximo = Math.max(1, ...dias.map(([, cantidad]) => Number(cantidad)));
        document.getElementById("graficoVisitas").innerHTML = dias.length ? dias.map(([dia, cantidad]) => `
            <div class="barra-dia"><span>${escaparHtml(dia.slice(5))}</span><div><i style="height:${Math.max(8, Number(cantidad) / maximo * 100)}%"></i></div><strong>${Number(cantidad)}</strong></div>`).join("") : '<p class="estado-carga">Todavía no hay suficientes visitas para mostrar el gráfico.</p>';

        const recientes = datos.recientesAutenticadas || [];
        document.getElementById("tablaVisitasAutenticadas").innerHTML = recientes.length ? recientes.map(v => `<tr><td>${escaparHtml(v.correo || "Usuario")}</td><td>${escaparHtml(v.ruta || "/")}</td><td>${escaparHtml(formatearFecha(v.fecha))}</td></tr>`).join("") : '<tr><td colspan="3">Aún no hay visitas autenticadas.</td></tr>';
    } catch (error) {
        estado.textContent = error.message;
        estado.classList.add("error-admin");
    }
}

/**
 * APF3: descarga el catálogo generado con Apache POI en Spring Boot.
 * La comprobación real de rol la hace el backend, no este botón.
 */
async function exportarCatalogoXlsx() {
    const boton = document.getElementById("btnExportarCatalogoExcel");
    if (!boton) return;
    const anterior = boton.innerHTML;
    boton.disabled = true;
    boton.textContent = "Generando Excel...";
    try {
        const respuesta = await fetchConSesion(`${API_URL}/admin/reportes/catalogo.xlsx`);
        if (!respuesta.ok) throw new Error(await obtenerMensajeError(respuesta));
        const archivo = await respuesta.blob();
        const url = URL.createObjectURL(archivo);
        const enlace = document.createElement("a");
        enlace.href = url;
        enlace.download = "pixben-catalogo.xlsx";
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        URL.revokeObjectURL(url);
    } catch (error) {
        alert(error.message || "No se pudo exportar el catálogo a Excel");
    } finally {
        boton.disabled = false;
        boton.innerHTML = anterior;
    }
}



async function cargarMonitoreo() {
    const estado = document.getElementById("estadoMonitoreo");
    const boton = document.getElementById("btnRecargarMonitoreo");

const campos = [
    "monitorBackend", "monitorCpu", "monitorMemoria",
    "monitorUptime", "monitorSolicitudes",
    "monitorErrores", "monitorTiempo",
    "monitorSql", "monitorMongo", "monitorGeneral"
];

    if (boton.disabled) return;

    boton.disabled = true;
    estado.textContent = "Consultando métricas...";

    const mostrar = (id, valor) => {
        document.getElementById(id).textContent = valor;
    };

    const formato = (valor, unidad = "") =>
        valor == null ? "No disponible" : `${valor}${unidad}`;

    try {
        const respuesta = await fetchConSesion(
            `${API_URL}/admin/monitoreo`,
            {cache: "no-store"}
        );

        if (!respuesta.ok) {
            throw new Error(
                `No se pudo consultar el monitoreo (${respuesta.status})`
            );
        }

        const datos = await respuesta.json();
const mostrarEstado = (id, valor) => {
    const elemento = document.getElementById(id);

    const estados = {
        UP: "Operativo",
        DOWN: "Sin conexión",
        DEGRADED: "Degradado",
        OUT_OF_SERVICE: "Fuera de servicio",
        UNKNOWN: "Desconocido"
    };

    elemento.textContent = estados[valor] || "Desconocido";

    elemento.style.color =
        valor === "UP" ? "#15803d" :
        valor === "DOWN" || valor === "OUT_OF_SERVICE"
            ? "#dc2626" : "#b45309";
};

mostrarEstado("monitorSql", datos.estadoSql);
mostrarEstado("monitorMongo", datos.estadoMongoDB);
mostrarEstado("monitorGeneral", datos.estadoGeneral);
mostrarAlertasMonitoreo(datos);
        const segundos = datos.uptimeSegundos;
        const horas = Math.floor(segundos / 3600);
        const minutos = Math.floor((segundos % 3600) / 60);

        mostrar("monitorBackend",
            datos.estadoBackend === "UP" ? "Operativo" : "No disponible");

        mostrar("monitorCpu",
            formato(datos.cpuPorcentaje, " %"));

        mostrar("monitorMemoria",
            formato(datos.memoriaUsadaMB, " MB"));

        mostrar("monitorUptime",
            `${horas}h ${minutos}m`);

        mostrar("monitorSolicitudes",
            formato(datos.solicitudesTotales));

        mostrar("monitorErrores",
            formato(datos.erroresServidor));

        mostrar("monitorTiempo",
            formato(datos.tiempoPromedioMs, " ms"));

        estado.textContent = "Última actualización: "
            + new Date(datos.fecha).toLocaleString("es-PE");

} catch (error) {
    campos.forEach(id => mostrar(id, "--"));
    estado.textContent = error.message;

    document.getElementById("alertasMonitoreo").textContent =
        "No se pudo actualizar el estado del sistema.";

} finally {
    boton.disabled = false;
}
}

function mostrarAlertasMonitoreo(datos) {
    const contenedor = document.getElementById("alertasMonitoreo");

    contenedor.replaceChildren();

    function agregar(mensaje, color, fondo) {
        const alerta = document.createElement("div");

        alerta.textContent = mensaje;
        alerta.style.color = color;
        alerta.style.backgroundColor = fondo;
        alerta.style.padding = "12px 16px";
        alerta.style.borderRadius = "8px";
        alerta.style.marginBottom = "8px";
        alerta.style.fontWeight = "500";

        contenedor.appendChild(alerta);
    }

    if (datos.estadoMongoDB !== "UP") {
        agregar(
            "MongoDB no está operativo. Estado: "
                + (datos.estadoMongoDB || "UNKNOWN"),
            "#b91c1c", "#fef2f2"
        );
    }

    if (datos.estadoSql !== "UP") {
        agregar(
            "La base de datos SQL no está operativa.",
            "#b91c1c", "#fef2f2"
        );
    }

    if (datos.estadoGeneral === "DEGRADED") {
        agregar(
            "Sistema degradado: revisar las dependencias.",
            "#b45309", "#fffbeb"
        );
    }

    const total = datos.solicitudesTotales;
    const errores = datos.erroresServidor;

    if (total >= 20 && errores / total >= 0.10) {
        const porcentaje = (errores / total * 100).toFixed(2);

        agregar(
            "Tasa acumulada de errores HTTP elevada: "
                + porcentaje + "%",
            "#b45309", "#fffbeb"
        );
    }

    if (datos.estadoSql === "UP") {
        agregar(
            "Base de datos SQL operativa.",
            "#15803d", "#f0fdf4"
        );
    }

    if (datos.estadoGeneral === "UP") {
        agregar(
            "Todas las dependencias están operativas.",
            "#15803d", "#f0fdf4"
        );
    }
}
