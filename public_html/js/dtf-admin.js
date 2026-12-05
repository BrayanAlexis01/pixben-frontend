"use strict";
(() => {
    const $ = id => document.getElementById(id);
    const panel = $("gestionDtfAdmin");
    const normal = $("formProducto");
    const form = $("formDtfAdmin");
    const estado = $("dtfEstado");
    const lista = $("dtfListaAdmin");
    const archivo = $("dtfArchivo");
    const vista = $("dtfVista");
    const guardar = $("dtfGuardar");
    let datos = [], editando = null, ocupado = false, cargando = false, cargado = false, preview = null;
    const base = API_URL + "/dtf/laminas/admin";
    const seguro = v => {
        try {
            const u = new URL(v);
            return u.protocol === "https:" && !u.username && !u.password &&
                (u.hostname === "res.cloudinary.com" && u.pathname.includes("/image/upload/") ||
                 u.hostname === "pixben.netlify.app" && u.pathname.startsWith("/assets/dtf/")) &&
                u.pathname.endsWith(".webp");
        } catch { return false; }
    };
    function mostrarEstado(mensaje, error = false) {
        estado.textContent = mensaje;
        estado.classList.toggle("dtf-error", error);
    }
    function mostrarVista(url) {
        if (preview) URL.revokeObjectURL(preview);
        preview = null;
        if (url instanceof Blob) { preview = URL.createObjectURL(url); url = preview; }
        vista.hidden = !url;
        if (url) vista.src = url; else vista.removeAttribute("src");
    }
    function limpiar() {
        editando = null;
        form.reset();
        archivo.required = true;
        guardar.textContent = "Guardar lámina";
        $("dtfCancelar").textContent = "Limpiar";
        mostrarVista(null);
    }
    async function peticion(url, opciones = {}) {
        const respuesta = await fetchConSesion(url, {...opciones, cache:"no-store"});
        if (!respuesta.ok) throw new Error(await obtenerMensajeRespuesta(respuesta, "No se pudo completar la operación (" + respuesta.status + ")"));
        return respuesta.status === 204 ? null : respuesta.json();
    }
    function renderizar() {
        lista.replaceChildren();
        if (!datos.length) { lista.textContent = "No hay láminas registradas."; return; }
        for (const d of datos) {
            const card = document.createElement("article");
            card.className = "dtf-admin-card";
            const img = document.createElement("img");
            if (seguro(d.miniatura)) img.src = d.miniatura;
            img.alt = d.nombre; img.loading = "lazy";
            const titulo = document.createElement("strong"); titulo.textContent = d.nombre;
            const info = document.createElement("small"); info.textContent = "DTF-" + d.id.toUpperCase() + " · " + (d.visible ? "Visible" : "Oculta");
            const acciones = document.createElement("div"); acciones.className = "dtf-admin-acciones";
            for (const [label, accion] of [["Editar", () => editar(d)], ["Eliminar", () => eliminar(d)]]) {
                const b = document.createElement("button"); b.type = "button"; b.className = "btn-secundario"; b.textContent = label;
                b.onclick = accion; acciones.append(b);
            }
            card.append(img,titulo,info,acciones); lista.append(card);
        }
    }
    async function cargar() {
        if (cargando || ocupado) return;
        cargando = true;
        $("dtfRecargar").disabled = true;
        mostrarEstado("Consultando láminas…");
        try {
            const respuesta = await peticion(base);
            if (!Array.isArray(respuesta)) throw new Error("Respuesta inválida");
            datos = respuesta; cargado = true; renderizar();
            mostrarEstado(datos.length + " láminas registradas.");
        } catch (e) { mostrarEstado(e.message, true); }
        finally { cargando = false; $("dtfRecargar").disabled = false; }
    }
    function editar(d) {
        if (ocupado) return;
        editando = d.id;
        $("dtfNombre").value = d.nombre;
        $("dtfVisible").checked = d.visible;
        archivo.value = ""; archivo.required = false;
        guardar.textContent = "Guardar cambios";
        $("dtfCancelar").textContent = "Cancelar edición";
        mostrarVista(seguro(d.imagen) ? d.imagen : null);
        form.scrollIntoView({behavior:"smooth",block:"center"}); $("dtfNombre").focus();
    }
    async function convertir(file) {
        if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 20*1024*1024) throw new Error("Selecciona una imagen PNG, JPG o WebP de hasta 20 MB.");
        const bitmap = await createImageBitmap(file);
        try {
            const escala = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(bitmap.width * escala));
            canvas.height = Math.max(1, Math.round(bitmap.height * escala));
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("No se pudo optimizar la imagen");
            ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
            const blob = await new Promise(resolve => canvas.toBlob(resolve,"image/webp",0.86));
            if (!blob || blob.type !== "image/webp" || blob.size > 8*1024*1024) throw new Error("No se pudo generar un WebP válido de hasta 8 MB.");
            return blob;
        } finally { bitmap.close(); }
    }
    archivo.addEventListener("change", () => {
        const f = archivo.files[0];
        if (f) mostrarVista(f);
        else { const d = datos.find(x => x.id === editando); mostrarVista(d && seguro(d.imagen) ? d.imagen : null); }
    });
    form.addEventListener("submit", async e => {
        e.preventDefault();
        if (ocupado || cargando) return;
        ocupado = true; guardar.disabled = true; $("dtfCancelar").disabled = true; $("dtfVolverProductos").disabled = true;
        const id = editando;
        try {
            mostrarEstado("Optimizando y guardando lámina…");
            const body = new FormData();
            body.append("nombre", $("dtfNombre").value.trim());
            body.append("visible", String($("dtfVisible").checked));
            if (archivo.files[0]) body.append("archivo", await convertir(archivo.files[0]), "lamina.webp");
            const d = await peticion(id ? base + "/" + encodeURIComponent(id) : base, {method:id?"PUT":"POST",body});
            if (id) datos = datos.map(x => x.id === id ? d : x); else datos.push(d);
            limpiar(); renderizar(); mostrarEstado("Lámina guardada correctamente.");
        } catch (e) { mostrarEstado(e.message,true); }
        finally { ocupado = false; guardar.disabled = false; $("dtfCancelar").disabled = false; $("dtfVolverProductos").disabled = false; }
    });
    async function eliminar(d) {
        if (ocupado || cargando || !confirm("¿Eliminar la lámina «" + d.nombre + "» de la galería?")) return;
        ocupado = true; guardar.disabled = true;
        try {
            await peticion(base + "/" + encodeURIComponent(d.id), {method:"DELETE"});
            datos = datos.filter(x => x.id !== d.id);
            if (editando === d.id) limpiar();
            renderizar(); mostrarEstado("Lámina eliminada de la galería.");
        } catch (e) { mostrarEstado(e.message,true); }
        finally { ocupado = false; guardar.disabled = false; }
    }
    $("dtfCancelar").onclick = limpiar;
    $("dtfRecargar").onclick = cargar;
    $("dtfVolverProductos").onclick = () => {
        if (ocupado) return;
        limpiar();
        const select = $("categoria");
        const opcion = [...select.options].find(o => o.value !== "Film DTF Premium");
        if (opcion) select.value = opcion.value;
        select.dispatchEvent(new Event("change",{bubbles:true}));
        select.focus();
    };
    window.activarGestionDtfAdmin = categoria => {
        const activo = categoria === "Film DTF Premium" && !$("productoId").value;
        panel.hidden = !activo;
        normal.hidden = activo;
        if (activo && !cargado) cargar();
    };
    $("categoria").addEventListener("change", () => activarGestionDtfAdmin($("categoria").value));
    activarGestionDtfAdmin($("categoria").value);
})();
