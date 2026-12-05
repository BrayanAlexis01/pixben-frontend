const PRODUCTOS_POR_PAGINA = 16;

const SERVICIOS_COTIZABLES = [
    {
        id: "servicio-dtf-premium",
        nombre: "Film DTF Premium por metro",
        categoria: "Film DTF Premium",
        descripcion: "No hay un diseño fijo: tú envías tu diseño y lo acomodamos dentro del metro para aprovechar mejor el área de impresión. Se cotiza según el metraje necesario.",
        esServicioCotizable: true,
        tipoServicio: "dtf",
        destacado: true,
        stock: 1,
        precio: null
    },
    {
        id: "servicio-bolsos-tocuyo",
        nombre: "Bolsos de Tocuyo",
        categoria: "Bolsos de Tocuyo",
        descripcion: "Consulta modelos, medidas, personalización y precios por mayor para bolsos de tocuyo.",
        esServicioCotizable: true,
        tipoServicio: "tocuyo",
        destacado: true,
        stock: 1,
        precio: null
    }
];

const estadoCatalogo = {
    productos: [],
    filtrados: [],
    pagina: 1,
    categoria: "todos",
    colores: new Set(),
    tallas: new Set(),
    precioMin: 0,
    precioMax: Number.POSITIVE_INFINITY,
    busqueda: "",
    orden: "popular",
    soloStock: false,
    usandoPrecarga: false,
    servidorPaginado: false,
    totalServidor: 0,
    versionConsulta: 0,
    temporizadorBuscar: null,
    categoriasServidor: []
};

const elementosCatalogo = {};

/* Colecciones que enlazan desde la portada.
   Se resuelven con los nombres reales devueltos por el catálogo. */
function categoriaPublicaPixBen(categoria) {
    const valor = String(categoria || "").trim();
    const normalizada = normalizarTexto(valor).replace(/\s*\/\s*/g, " / ");
    return normalizada === "bolsos / totebags" || normalizada === "bolsos de tocuyo"
            ? "Bolsos de Tocuyo" : valor;
}

const ALIAS_COLECCIONES_PIXBEN = {
    polos: ["Polos", "Polos personalizados", "Polo", "Camisetas"],
    poleras: ["Hoodies / Poleras", "Hoodies/Poleras", "Hoodies y Poleras", "Poleras", "Hoodies", "Sudaderas"],
    bolsos: ["Bolsos de Tocuyo", "Bolsos / Totebags", "Bolsos", "Totebags"],
    dtf: ["Film DTF Premium", "Film DTF", "DTF"]
};

function seleccionarCategoriaDesdeURL() {
    const parametros = new URLSearchParams(window.location.search);
    const coleccion = String(parametros.get("coleccion") || "").toLowerCase().trim();
    const categoriaDirecta = String(parametros.get("categoria") || "").trim();
    if (!coleccion && !categoriaDirecta) return;

    const categoriasDisponibles = [...new Set([
        ...estadoCatalogo.categoriasServidor,
        ...estadoCatalogo.productos.map(item => item.categoria),
        ...SERVICIOS_COTIZABLES.map(item => item.categoria)
    ].filter(valor => typeof valor === "string" && valor.trim()).map(categoriaPublicaPixBen))];

    const alias = Object.prototype.hasOwnProperty.call(ALIAS_COLECCIONES_PIXBEN, coleccion)
        ? ALIAS_COLECCIONES_PIXBEN[coleccion]
        : (categoriaDirecta ? [categoriaPublicaPixBen(categoriaDirecta)] : []);

    // Primero coincidencias exactas; luego variantes con nombres más descriptivos.
    let encontrada = null;
    for (const nombre of alias) {
        encontrada = categoriasDisponibles.find(categoria =>
            normalizarTexto(categoria) === normalizarTexto(nombre)
        );
        if (encontrada) break;
    }
    if (!encontrada) {
        for (const nombre of alias) {
            encontrada = categoriasDisponibles.find(categoria =>
                normalizarTexto(categoria).includes(normalizarTexto(nombre))
            );
            if (encontrada) break;
        }
    }
    estadoCatalogo.categoria = categoriaPublicaPixBen(encontrada) || "todos";
}

function actualizarEnlaceCategoria() {
    const url = new URL(window.location.href);
    url.searchParams.delete("coleccion");
    if (estadoCatalogo.categoria === "todos") url.searchParams.delete("categoria");
    else url.searchParams.set("categoria", estadoCatalogo.categoria);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}

function mostrarColeccionSeleccionada() {
    const aviso = document.getElementById("pbCurrentCollection");
    const nombre = document.getElementById("pbCurrentCollectionName");
    const titulo = document.getElementById("pbCatalogTitle");
    const etiqueta = document.getElementById("pbCatalogEyebrow");
    const descripcion = document.getElementById("pbCatalogDescription");
    const hayFiltro = estadoCatalogo.categoria !== "todos";

    if (aviso) aviso.hidden = !hayFiltro;
    if (nombre) nombre.textContent = hayFiltro ? estadoCatalogo.categoria : "";
    if (!titulo || !etiqueta || !descripcion) return;

    if (!hayFiltro) {
        etiqueta.textContent = "COLECCIÓN PIXBEN";
        titulo.innerHTML = "Explora. Elige.<br>Personaliza.";
        descripcion.textContent = "Encuentra prendas, accesorios y opciones de estampado para tus próximas ideas. Filtra por categoría, color y precio.";
        document.title = "Productos personalizados | PixBen";
        return;
    }

    const categoria = estadoCatalogo.categoria;
    const normalizada = normalizarTexto(categoria);
    etiqueta.textContent = "EXPLORA PIXBEN / COLECCIONES";
    titulo.textContent = categoria.split("/").map(parte => parte.trim()).join(" y ");
    descripcion.textContent = normalizada.includes("dtf")
        ? "Dale vida a tus diseños con Film DTF. Consulta metraje, formatos y cotizaciones para tus proyectos."
        : normalizada.includes("bolso") || normalizada.includes("tote")
            ? "Bolsos y totebags para llevar tus ideas a todas partes. Descubre modelos y opciones para personalizar."
            : normalizada.includes("polera") || normalizada.includes("hoodie")
                ? "Encuentra poleras y hoodies para crear looks que te representen. Elige tu favorito y hazlo tuyo."
                : normalizada.includes("polo")
                    ? "Polos con personalidad para todos tus planes. Explora diseños y encuentra tu próximo favorito."
                    : "Descubre los productos de esta colección y encuentra la inspiración para tu próximo diseño.";
    document.title = categoria + " | PixBen";
}

window.addEventListener("DOMContentLoaded", iniciarCatalogo);

async function iniciarCatalogo() {
    elementosCatalogo.grid = document.getElementById("productos-grid");
    elementosCatalogo.paginacion = document.querySelector(".paginacion");
    elementosCatalogo.categorias = document.getElementById("listaCategorias");
    elementosCatalogo.inputBuscar = document.getElementById("inputBuscar");
    elementosCatalogo.precioMin = document.getElementById("precioMin");
    elementosCatalogo.precioMax = document.getElementById("precioMax");
    elementosCatalogo.precioRange = document.getElementById("precioMaxRange");
    elementosCatalogo.valorPrecio = document.getElementById("valorPrecioMax");
    elementosCatalogo.orden = document.getElementById("ordenProductos");
    elementosCatalogo.soloStock = document.getElementById("soloStock");
    elementosCatalogo.contador = document.getElementById("contadorProductos");
    elementosCatalogo.estado = document.getElementById("estadoCatalogo");

    configurarEventosCatalogo();
    await cargarProductosCatalogo();
}

async function cargarProductosCatalogo() {
    mostrarEsqueletoCatalogo();
    mostrarEstado(
        '<span class="spinner-catalogo" aria-hidden="true"></span>' +
        '<span><b>Cargando productos...</b><small> El catálogo se administra directamente desde el panel.</small></span>',
        false,
        true
    );

    try {
        const [filtros, primeraPagina] = await Promise.all([
            fetch(`${API_URL}/productos/filtros`).then(r => {if (!r.ok) throw Error("Filtros"); return r.json();}),
            fetch(`${API_URL}/productos/pagina?pagina=0&limite=${PRODUCTOS_POR_PAGINA}`).then(r => {if (!r.ok) throw Error("Catálogo"); return r.json();})
        ]);
        estadoCatalogo.servidorPaginado = true;
        estadoCatalogo.categoriasServidor = Array.isArray(filtros.categorias) ? filtros.categorias : [];
        estadoCatalogo.precioMaximoServidor = Number(filtros.precioMaximo || 500);
        estadoCatalogo.productos = [...(primeraPagina.content || []), ...SERVICIOS_COTIZABLES];
        estadoCatalogo.totalServidor = Number(primeraPagina.totalElements || 0);
        estadoCatalogo.primeraPagina = primeraPagina;
        estadoCatalogo.usandoPrecarga = false;
        configurarRangoPrecio();
        seleccionarCategoriaDesdeURL();
        crearCategorias();
        // La primera página ya está descargada: no repetir exactamente la misma
        // consulta antes de mostrar el catálogo.
        if (estadoCatalogo.categoria === "todos" && !estadoCatalogo.busqueda &&
                !estadoCatalogo.colores.size && !estadoCatalogo.tallas.size &&
                !elementosCatalogo.soloStock?.checked &&
                estadoCatalogo.orden === "popular" &&
                Number(elementosCatalogo.precioMin?.value || 0) === 0) {
            estadoCatalogo.filtrados = [...(primeraPagina.content || []), ...SERVICIOS_COTIZABLES];
            renderizarCatalogo();
        } else {
            await aplicarFiltros();
        }
        mostrarEstado("");
    } catch (error) {
        console.warn("Catálogo paginado no disponible; se intenta compatibilidad.", error);
        try {
            const response = await fetchConReintentos(`${API_URL}/productos`, {cache:"no-store"}, 2, 1500);
            if (!response.ok) throw Error("Sin catálogo");
            const data = await response.json();
            estadoCatalogo.servidorPaginado = false;
            estadoCatalogo.productos = [...(Array.isArray(data) ? data : []), ...SERVICIOS_COTIZABLES];
            estadoCatalogo.usandoPrecarga = false;
            configurarRangoPrecio(); seleccionarCategoriaDesdeURL();
            crearCategorias(); aplicarFiltros(); mostrarEstado("");
        } catch (fallbackError) {
            estadoCatalogo.servidorPaginado = false;
            estadoCatalogo.productos = [...SERVICIOS_COTIZABLES];
            estadoCatalogo.usandoPrecarga = true;
            configurarRangoPrecio(); seleccionarCategoriaDesdeURL();
            crearCategorias(); aplicarFiltros();
            mostrarEstado("El catálogo no está disponible temporalmente.", true);
        }
    }
}

function mostrarEsqueletoCatalogo() {
    if (!elementosCatalogo.grid) return;
    elementosCatalogo.grid.innerHTML = Array.from({length: 8}, () => `
        <article class="producto producto-esqueleto" aria-hidden="true">
            <div class="producto-imagen-contenedor esqueleto-bloque"></div>
            <div class="producto-info">
                <span class="esqueleto-linea corta"></span>
                <span class="esqueleto-linea"></span>
                <span class="esqueleto-linea precio"></span>
            </div>
        </article>`).join("");
}

function configurarEventosCatalogo() {
    elementosCatalogo.inputBuscar?.addEventListener("input", evento => {
        estadoCatalogo.busqueda = normalizarTexto(evento.target.value);
        clearTimeout(estadoCatalogo.temporizadorBuscar);
        estadoCatalogo.temporizadorBuscar = setTimeout(aplicarFiltros, 300);
    });

    elementosCatalogo.precioRange?.addEventListener("input", evento => {
        elementosCatalogo.precioMax.value = evento.target.value;
        actualizarTextoPrecio();
    });

    elementosCatalogo.precioMax?.addEventListener("input", () => {
        const maximoRange = Number(elementosCatalogo.precioRange.max);
        const valor = Math.min(Number(elementosCatalogo.precioMax.value || maximoRange), maximoRange);
        elementosCatalogo.precioRange.value = valor;
        actualizarTextoPrecio();
    });

    document.getElementById("btnAplicarFiltros")?.addEventListener("click", aplicarFiltros);
    document.getElementById("btnLimpiarFiltros")?.addEventListener("click", limpiarFiltros);
    document.getElementById("pbSeeAllProducts")?.addEventListener("click", limpiarFiltros);

    document.querySelectorAll(".color-filtro").forEach(boton => {
        boton.addEventListener("click", () => {
            alternarSeleccion(estadoCatalogo.colores, boton.dataset.color, boton);
        });
    });

    document.querySelectorAll(".talla-filtro").forEach(boton => {
        boton.addEventListener("click", () => {
            alternarSeleccion(estadoCatalogo.tallas, boton.dataset.talla, boton);
        });
    });

    elementosCatalogo.orden?.addEventListener("change", evento => {
        estadoCatalogo.orden = evento.target.value;
        aplicarFiltros();
    });

    elementosCatalogo.soloStock?.addEventListener("change", evento => {
        estadoCatalogo.soloStock = evento.target.checked;
        aplicarFiltros();
    });

    const buscador = document.getElementById("buscador");
    const iconoBuscar = document.getElementById("iconoBuscar");

    iconoBuscar?.addEventListener("click", evento => {
        evento.stopPropagation();
        buscador?.classList.toggle("activo");
        if (buscador?.classList.contains("activo")) {
            elementosCatalogo.inputBuscar?.focus();
        }
    });

    document.addEventListener("click", evento => {
        if (buscador && !buscador.contains(evento.target)) {
            buscador.classList.remove("activo");
        }
    });
}

function configurarRangoPrecio() {
    const precios = estadoCatalogo.productos
            .filter(producto => !producto.esServicioCotizable)
            .map(producto => Number(producto.precio))
            .filter(Number.isFinite);

    const maximo = estadoCatalogo.servidorPaginado
            ? Math.max(10, Math.ceil(estadoCatalogo.precioMaximoServidor / 10) * 10)
            : (precios.length ? Math.ceil(Math.max(...precios) / 10) * 10 : 500);
    const minimo = precios.length ? Math.floor(Math.min(...precios)) : 0;

    elementosCatalogo.precioMin.min = 0;
    elementosCatalogo.precioMin.max = maximo;
    elementosCatalogo.precioMin.value = 0;

    elementosCatalogo.precioMax.min = 0;
    elementosCatalogo.precioMax.max = maximo;
    elementosCatalogo.precioMax.value = maximo;

    elementosCatalogo.precioRange.min = 0;
    elementosCatalogo.precioRange.max = maximo;
    elementosCatalogo.precioRange.value = maximo;

    estadoCatalogo.precioMin = 0;
    estadoCatalogo.precioMax = maximo;
    actualizarTextoPrecio();
}

function actualizarTextoPrecio() {
    const valor = Number(elementosCatalogo.precioMax?.value || 0);
    if (elementosCatalogo.valorPrecio) {
        elementosCatalogo.valorPrecio.textContent = `Hasta S/ ${valor.toFixed(2)}`;
    }
}

function crearCategorias() {
    const categoriasOrigen = estadoCatalogo.servidorPaginado
            ? [...estadoCatalogo.categoriasServidor, ...SERVICIOS_COTIZABLES.map(s => s.categoria)]
            : estadoCatalogo.productos.map(producto => producto.categoria);
    const categorias = [...new Set(categoriasOrigen
            .map(categoriaPublicaPixBen)
            .filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

    elementosCatalogo.categorias.innerHTML = "";
    elementosCatalogo.categorias.appendChild(crearBotonCategoria("Todos los productos", "todos"));

    categorias.forEach(categoria => {
        elementosCatalogo.categorias.appendChild(crearBotonCategoria(categoria, categoria));
    });
    mostrarColeccionSeleccionada();
}

function crearBotonCategoria(etiqueta, valor) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "categoria-filtro";
    boton.textContent = etiqueta;
    boton.dataset.categoria = valor;
    const seleccionado = normalizarTexto(valor) === normalizarTexto(estadoCatalogo.categoria);
    boton.classList.toggle("seleccionado", seleccionado);
    boton.setAttribute("aria-pressed", String(seleccionado));

    boton.addEventListener("click", () => {
        estadoCatalogo.categoria = valor;
        document.querySelectorAll(".categoria-filtro").forEach(item => {
            const activo = item === boton;
            item.classList.toggle("seleccionado", activo);
            item.setAttribute("aria-pressed", String(activo));
        });
        actualizarEnlaceCategoria();
        mostrarColeccionSeleccionada();
        aplicarFiltros();
    });

    return boton;
}

function alternarSeleccion(conjunto, valor, boton) {
    if (conjunto.has(valor)) {
        conjunto.delete(valor);
        boton.classList.remove("seleccionado");
        boton.setAttribute("aria-pressed", "false");
    } else {
        conjunto.add(valor);
        boton.classList.add("seleccionado");
        boton.setAttribute("aria-pressed", "true");
    }
}

async function aplicarFiltros() {
    if (estadoCatalogo.servidorPaginado) {
        estadoCatalogo.pagina = 1;
        await cargarPaginaServidor();
        return;
    }
    const precioMin = Number(elementosCatalogo.precioMin?.value || 0);
    const precioMax = Number(elementosCatalogo.precioMax?.value || Number.POSITIVE_INFINITY);

    estadoCatalogo.precioMin = Math.min(precioMin, precioMax);
    estadoCatalogo.precioMax = Math.max(precioMin, precioMax);
    estadoCatalogo.soloStock = Boolean(elementosCatalogo.soloStock?.checked);

    const categoriaNormalizada = normalizarTexto(estadoCatalogo.categoria);

    estadoCatalogo.filtrados = estadoCatalogo.productos.filter(producto => {
        const textoProducto = normalizarTexto(
                `${producto.nombre} ${producto.descripcion} ${producto.categoria} ${producto.sku || ""}`
        );
        const precio = Number(producto.precio);
        const esServicio = Boolean(producto.esServicioCotizable);
        const coloresProducto = esServicio ? [] : detectarColoresProducto(producto);

        const coincideBusqueda = !estadoCatalogo.busqueda || textoProducto.includes(estadoCatalogo.busqueda);
        const coincideCategoria = categoriaNormalizada === "todos"
                || normalizarTexto(categoriaPublicaPixBen(producto.categoria)) === categoriaNormalizada;
        const coincidePrecio = esServicio || (Number.isFinite(precio)
                && precio >= estadoCatalogo.precioMin
                && precio <= estadoCatalogo.precioMax);
        const coincideColor = esServicio
                ? estadoCatalogo.colores.size === 0
                : estadoCatalogo.colores.size === 0
                    || [...estadoCatalogo.colores].some(color => coloresProducto.includes(color));
        const tallasProducto = esServicio ? [] : obtenerTallasProducto(producto);
        const coincideTalla = esServicio
                ? estadoCatalogo.tallas.size === 0
                : estadoCatalogo.tallas.size === 0
                    || [...estadoCatalogo.tallas].some(talla => tallasProducto.includes(talla));
        const coincideStock = esServicio || !estadoCatalogo.soloStock || Number(producto.stock) > 0;

        return coincideBusqueda
                && coincideCategoria
                && coincidePrecio
                && coincideColor
                && coincideTalla
                && coincideStock;
    });

    ordenarProductos();
    estadoCatalogo.pagina = 1;
    renderizarCatalogo();
}

async function cargarPaginaServidor() {
    const version = ++estadoCatalogo.versionConsulta;
    const params = new URLSearchParams({
        pagina: String(estadoCatalogo.pagina - 1),
        limite: String(PRODUCTOS_POR_PAGINA),
        buscar: estadoCatalogo.busqueda,
        categoria: estadoCatalogo.categoria === "todos" ? "" : estadoCatalogo.categoria,
        colores: [...estadoCatalogo.colores].join(","),
        tallas: [...estadoCatalogo.tallas].join(","),
        precioMin: String(Number(elementosCatalogo.precioMin?.value || 0)),
        precioMax: String(Number(elementosCatalogo.precioMax?.value || estadoCatalogo.precioMaximoServidor)),
        soloStock: String(Boolean(elementosCatalogo.soloStock?.checked)),
        orden: estadoCatalogo.orden
    });
    try {
        const respuesta = await fetch(`${API_URL}/productos/pagina?${params}`);
        if (!respuesta.ok) throw Error(`Error ${respuesta.status}`);
        const resultado = await respuesta.json();
        if (version !== estadoCatalogo.versionConsulta) return;
        const servicios = estadoCatalogo.pagina === 1 && estadoCatalogo.colores.size === 0 &&
                estadoCatalogo.tallas.size === 0 && !elementosCatalogo.soloStock?.checked
                ? SERVICIOS_COTIZABLES.filter(servicio =>
                    (estadoCatalogo.categoria === "todos" ||
                     normalizarTexto(categoriaPublicaPixBen(servicio.categoria)) === normalizarTexto(estadoCatalogo.categoria)) &&
                    (!estadoCatalogo.busqueda ||
                     normalizarTexto(`${servicio.nombre} ${servicio.descripcion} ${servicio.categoria}`).includes(estadoCatalogo.busqueda)))
                : [];
        estadoCatalogo.filtrados = [...(resultado.content || []), ...servicios];
        estadoCatalogo.totalServidor = Number(resultado.totalElements || 0);
        renderizarCatalogo();
    } catch (error) {
        if (version === estadoCatalogo.versionConsulta) mostrarEstado("No se pudieron actualizar los productos. Intenta nuevamente.", true);
    }
}

function ordenarProductos() {
    estadoCatalogo.filtrados.sort((a, b) => {
        switch (estadoCatalogo.orden) {
            case "precio-asc":
                if (a.esServicioCotizable !== b.esServicioCotizable) return a.esServicioCotizable ? 1 : -1;
                return Number(a.precio) - Number(b.precio);
            case "precio-desc":
                if (a.esServicioCotizable !== b.esServicioCotizable) return a.esServicioCotizable ? 1 : -1;
                return Number(b.precio) - Number(a.precio);
            case "nombre":
                return String(a.nombre).localeCompare(String(b.nombre), "es");
            default:
                if (Boolean(a.destacado) !== Boolean(b.destacado)) {
                    return a.destacado ? -1 : 1;
                }
                return Number(b.id || 0) - Number(a.id || 0);
        }
    });
}

function renderizarCatalogo() {
    const total = estadoCatalogo.servidorPaginado
            ? estadoCatalogo.totalServidor + estadoCatalogo.filtrados.filter(p => p.esServicioCotizable).length
            : estadoCatalogo.filtrados.length;
    const totalPaginas = Math.max(1, Math.ceil((estadoCatalogo.servidorPaginado ? estadoCatalogo.totalServidor : total) / PRODUCTOS_POR_PAGINA));
    estadoCatalogo.pagina = Math.min(estadoCatalogo.pagina, totalPaginas);

    if (elementosCatalogo.contador) {
        elementosCatalogo.contador.textContent = `${total} producto${total === 1 ? "" : "s"} encontrado${total === 1 ? "" : "s"}`;
    }

    if (total === 0) {
        elementosCatalogo.grid.innerHTML = `
            <div class="sin-resultados">
                <i class="fa-solid fa-filter-circle-xmark"></i>
                <h3>No encontramos productos</h3>
                <p>Prueba otra categoría, precio, color o limpia los filtros.</p>
            </div>`;
        elementosCatalogo.paginacion.innerHTML = "";
        mostrarEstado("");
        return;
    }

    const inicio = (estadoCatalogo.pagina - 1) * PRODUCTOS_POR_PAGINA;
    const pagina = estadoCatalogo.servidorPaginado ? estadoCatalogo.filtrados : estadoCatalogo.filtrados.slice(inicio, inicio + PRODUCTOS_POR_PAGINA);

    elementosCatalogo.grid.innerHTML = pagina.map(producto => {
        const categoria = categoriaPublicaPixBen(producto.categoria) || "Sin categoría";

        if (producto.esServicioCotizable) {
            if (producto.tipoServicio === "dtf") return renderizarTarjetaDtfPixBen(producto, categoria);
            const icono = producto.tipoServicio === "dtf" ? "fa-layer-group" : "fa-bag-shopping";
            const etiqueta = producto.tipoServicio === "dtf" ? "Venta por metro" : "Cotización por mayor";
            return `
                <article class="producto producto-servicio" tabindex="0" role="button"
                         data-servicio="${escaparHtmlSeguro(producto.tipoServicio)}"
                         aria-label="Cotizar ${escaparHtmlSeguro(producto.nombre)}">
                    <div class="producto-imagen-contenedor servicio-visual">
                        <span class="badge-destacado">${etiqueta}</span>
                        <i class="fa-solid ${icono}" aria-hidden="true"></i>
                    </div>
                    <div class="producto-info">
                        <span class="producto-categoria">${escaparHtmlSeguro(categoria)}</span>
                        <h3>${escaparHtmlSeguro(producto.nombre)}</h3>
                        <p class="servicio-descripcion">${escaparHtmlSeguro(producto.descripcion)}</p>
                        <p class="precio precio-cotizar">Precio a cotizar</p>
                        <span class="btn-cotizar-servicio"><i class="fa-brands fa-whatsapp"></i> Consultar por WhatsApp</span>
                    </div>
                </article>`;
        }

        const precio = Number(producto.precio || 0).toFixed(2);
        const agotado = Number(producto.stock) <= 0;
        const identificador = producto.id;

        return `
            <article class="producto" tabindex="0" role="link"
                     data-producto-id="${identificador}"
                     aria-label="Ver ${producto.nombre}">
                <div class="producto-imagen-contenedor">
                    ${producto.destacado ? '<span class="badge-destacado">Destacado</span>' : ""}
                    ${agotado ? '<span class="badge-agotado">Agotado</span>' : ""}
                    <img src="${escaparHtmlSeguro(obtenerUrlImagen(producto.imagen))}"
                         alt="${escaparHtmlSeguro(producto.nombre)}"
                         loading="lazy"
                         onerror="manejarErrorImagen(this)">
                </div>
                <div class="producto-info">
                    <span class="producto-categoria">${escaparHtmlSeguro(categoria)}</span>
                    <h3>${escaparHtmlSeguro(producto.nombre)}</h3>
                    <p class="precio">S/ ${precio}</p>
                </div>
            </article>`;
    }).join("");

    elementosCatalogo.grid.querySelectorAll(".producto").forEach(tarjeta => {
        if (tarjeta.classList.contains("producto-dtf")) {
            configurarTarjetaDtfPixBen(tarjeta);
            return;
        }
        const abrir = () => {
            if (tarjeta.dataset.servicio) {
                consultarServicioPixBen(tarjeta.dataset.servicio);
                return;
            }
            window.location.href = `detalles-producto.html?id=${tarjeta.dataset.productoId}`;
        };
        tarjeta.addEventListener("click", abrir);
        tarjeta.addEventListener("keydown", evento => {
            if (evento.key === "Enter" || evento.key === " ") {
                evento.preventDefault();
                abrir();
            }
        });
    });

    crearPaginacion(totalPaginas);
    mostrarEstado("");
}

function crearPaginacion(totalPaginas) {
    elementosCatalogo.paginacion.innerHTML = "";
    if (totalPaginas <= 1) {
        return;
    }

    agregarBotonPagina("«", 1, estadoCatalogo.pagina === 1, "Primera página");
    agregarBotonPagina("‹", estadoCatalogo.pagina - 1, estadoCatalogo.pagina === 1, "Página anterior");

    const paginas = calcularPaginasVisibles(totalPaginas, estadoCatalogo.pagina);
    let anterior = 0;

    paginas.forEach(numero => {
        if (anterior && numero - anterior > 1) {
            const puntos = document.createElement("span");
            puntos.className = "puntos";
            puntos.textContent = "…";
            elementosCatalogo.paginacion.appendChild(puntos);
        }
        agregarBotonPagina(String(numero), numero, false, `Página ${numero}`, numero === estadoCatalogo.pagina);
        anterior = numero;
    });

    agregarBotonPagina("›", estadoCatalogo.pagina + 1, estadoCatalogo.pagina === totalPaginas, "Página siguiente");
    agregarBotonPagina("»", totalPaginas, estadoCatalogo.pagina === totalPaginas, "Última página");
}

function calcularPaginasVisibles(total, actual) {
    const numeros = new Set([1, total, actual - 1, actual, actual + 1]);
    return [...numeros].filter(numero => numero >= 1 && numero <= total).sort((a, b) => a - b);
}

function agregarBotonPagina(texto, pagina, deshabilitado, etiqueta, activo = false) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = texto;
    boton.disabled = deshabilitado;
    boton.classList.toggle("activo", activo);
    boton.setAttribute("aria-label", etiqueta);
    boton.addEventListener("click", () => {
        estadoCatalogo.pagina = pagina;
        if (estadoCatalogo.servidorPaginado) cargarPaginaServidor(); else renderizarCatalogo();
        document.querySelector(".productos-seccion")?.scrollIntoView({behavior: "smooth", block: "start"});
    });
    elementosCatalogo.paginacion.appendChild(boton);
}

function limpiarFiltros() {
    estadoCatalogo.categoria = "todos";
    estadoCatalogo.colores.clear();
    estadoCatalogo.tallas.clear();
    estadoCatalogo.busqueda = "";
    estadoCatalogo.orden = "popular";
    estadoCatalogo.soloStock = false;

    elementosCatalogo.inputBuscar.value = "";
    elementosCatalogo.precioMin.value = 0;
    elementosCatalogo.precioMax.value = elementosCatalogo.precioMax.max;
    elementosCatalogo.precioRange.value = elementosCatalogo.precioRange.max;
    elementosCatalogo.orden.value = "popular";
    elementosCatalogo.soloStock.checked = false;

    document.querySelectorAll(".categoria-filtro").forEach(boton => {
        const activo = boton.dataset.categoria === "todos";
        boton.classList.toggle("seleccionado", activo);
        boton.setAttribute("aria-pressed", String(activo));
    });
    actualizarEnlaceCategoria();
    mostrarColeccionSeleccionada();
    document.querySelectorAll(".color-filtro, .talla-filtro").forEach(boton => {
        boton.classList.remove("seleccionado");
        boton.setAttribute("aria-pressed", "false");
    });

    actualizarTextoPrecio();
    aplicarFiltros();
}

function mostrarEstado(mensaje, esError = false, permitirHtml = false) {
    if (!elementosCatalogo.estado) {
        return;
    }
    if (permitirHtml) elementosCatalogo.estado.innerHTML = mensaje;
    else elementosCatalogo.estado.textContent = mensaje;
    elementosCatalogo.estado.classList.toggle("error", esError);
    elementosCatalogo.estado.classList.toggle("cargando", permitirHtml && Boolean(mensaje));
    elementosCatalogo.estado.hidden = !mensaje;
}
