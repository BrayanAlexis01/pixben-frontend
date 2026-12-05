const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ctx = vm.createContext({});
new vm.Script(fs.readFileSync("public_html/js/dtf-galeria.js", "utf8")).runInContext(ctx);
const mensaje = vm.runInContext('mensajeCotizacionDtfPixBen([["stitch", "Stitch y Angel"], ["kitty", "Hello Kitty"]])', ctx);
assert.match(mensaje, /DTF-STITCH/);
assert.match(mensaje, /DTF-KITTY/);
assert.ok(mensaje.includes("https://pixben.netlify.app/assets/dtf/stitch.webp"));
assert.ok(mensaje.includes("https://pixben.netlify.app/assets/dtf/kitty.webp"));
assert.ok(!mensaje.includes("propio diseño"));
assert.match(vm.runInContext("mensajeCotizacionDtfPixBen([])", ctx), /propio diseño/);
console.log("PASS: cotización DTF personalizada y diseño propio");

(async () => {
    let consultas = 0;
    const base = "https://res.cloudinary.com/pixben/image/upload/";
    const ctx2 = vm.createContext({
        URL, AbortController, setTimeout, clearTimeout, API_URL:"http://localhost:8080",
        fetch: async () => {
            consultas++;
            return {ok:true, status:200, json:async()=>[
                {id:"nueva", nombre:"Navidad", imagen:base+"nueva.webp", miniatura:base+"w_420/nueva.webp", visible:true},
                {id:"oculta", nombre:"Oculta", imagen:base+"oculta.webp", miniatura:base+"oculta.webp", visible:false},
                {id:"invalida", nombre:"Invalida", imagen:"javascript:alert(1)", miniatura:base+"ok.webp", visible:true}
            ]};
        }
    });
    new vm.Script(fs.readFileSync("public_html/js/dtf-galeria.js","utf8")).runInContext(ctx2);
    const a = await vm.runInContext("Promise.all([cargarLaminasDtfPixBen(), cargarLaminasDtfPixBen()])",ctx2);
    assert.equal(a[0].length,1);
    assert.equal(a[0][0][0],"nueva");
    assert.equal(consultas,1);
    const b = await vm.runInContext("cargarLaminasDtfPixBen()",ctx2);
    assert.equal(b.length,1);
    assert.equal(consultas,1);
    assert.match(vm.runInContext("mensajeCotizacionDtfPixBen(dtfCatalogoCache)",ctx2), /res.cloudinary.com\/pixben\/image\/upload\/nueva.webp/);
    console.log("PASS: catálogo dinámico, filtrado de URLs, ocultación y caché");
})().catch(error=>{ console.error(error);process.exitCode=1; });
