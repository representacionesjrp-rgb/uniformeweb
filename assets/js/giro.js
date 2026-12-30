/* Vista 360: botón sobre la foto y visor que se arrastra para girar la prenda.
   Los datos (campo "giro" de data/detalle/) y las imágenes vienen de laropa.cl.
   Giro.poner(caja, datos) muestra el botón; con datos vacíos lo quita. */
(function () {
  "use strict";
  var BASE = "https://www.laropa.cl/cdn/shop/files/";
  var css = ".giro-caja{position:relative}.giro-abrir{position:absolute;right:12px;bottom:12px;z-index:2;display:inline-flex;align-items:center;gap:7px;border:0;border-radius:999px;padding:9px 15px;background:var(--giro,#032085);color:#fff;font:600 14px/1.2 inherit;font-family:inherit;cursor:pointer;box-shadow:0 6px 18px rgba(10,20,60,.22)}" +
    ".giro-abrir:hover{filter:brightness(1.15)}.giro{position:absolute;inset:0;z-index:3;background:#fff;border-radius:inherit;overflow:hidden;display:grid;place-items:center}" +
    ".giro-foto{height:100%;max-width:100%;background-repeat:no-repeat;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none}.giro-foto:active{cursor:grabbing}" +
    ".giro button{border:1px solid #d9deea;background:rgba(255,255,255,.94);color:#141a2e;border-radius:50%;width:40px;height:40px;font-size:20px;line-height:1;cursor:pointer;position:absolute;display:grid;place-items:center;padding:0}" +
    ".giro .giro-ant{left:10px;top:50%;margin-top:-20px}.giro .giro-sig{right:10px;top:50%;margin-top:-20px}.giro .giro-x{left:10px;top:10px}" +
    ".giro-nota{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);background:rgba(20,26,46,.8);color:#fff;border-radius:999px;padding:5px 13px;font-size:13px;white-space:nowrap;pointer-events:none}" +
    ".giro-ref{position:absolute;left:60px;top:17px;background:rgba(20,26,46,.8);color:#fff;border-radius:999px;padding:5px 12px;font-size:12px;pointer-events:none}.giro-carga{position:absolute;color:#5d6680;font-size:14px}";
  var listo = false;
  function quitar(caja) {
    Array.prototype.forEach.call(caja.querySelectorAll(".giro,.giro-abrir"), function (x) { if (x._fin) x._fin(); x.remove(); });
  }
  function poner(caja, e) {
    quitar(caja);
    if (!e) return;
    if (!listo) { var s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); listo = true; }
    caja.classList.add("giro-caja");
    var b = document.createElement("button");
    b.type = "button"; b.className = "giro-abrir";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2M19 2v4h-4M5 22v-4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      (e.n >= 8 ? "Ver en 360°" : "Ver todas las vistas");
    b.addEventListener("click", function (ev) { ev.stopPropagation(); abrir(caja, e, b); });
    caja.appendChild(b);
  }
  function cerrar(caja) {
    var v = caja.querySelector(".giro"), b = caja.querySelector(".giro-abrir");
    if (v) { v._fin(); v.remove(); }
    if (b) b.hidden = false;
  }
  function abrir(caja, e, boton) {
    var filas = Math.ceil(e.n / e.cols), gira = e.n >= 8, f = 0, auto = 0, v = document.createElement("div");
    v.className = "giro";
    v.innerHTML = '<div class="giro-foto" role="img" aria-label="Prenda vista por todos sus lados" style="aspect-ratio:' + e.w + "/" + e.h + ";background-size:" + e.cols * 100 + "% " + filas * 100 + '%"></div>' +
      '<span class="giro-carga">Cargando…</span>' + (e.ref ? '<span class="giro-ref">Vista referencial</span>' : "") +
      '<button type="button" class="giro-ant" aria-label="Vista anterior">‹</button><button type="button" class="giro-sig" aria-label="Vista siguiente">›</button>' +
      '<span class="giro-nota">' + (gira ? "Arrastra para girar" : e.n + " vistas") + '</span><button type="button" class="giro-x" aria-label="Volver a la foto">×</button>';
    var foto = v.querySelector(".giro-foto"), carga = v.querySelector(".giro-carga");
    function ver(i) {
      f = (i % e.n + e.n) % e.n;
      var c = f % e.cols, r = Math.floor(f / e.cols);
      foto.style.backgroundPosition = (e.cols > 1 ? c / (e.cols - 1) * 100 : 0) + "% " + (filas > 1 ? r / (filas - 1) * 100 : 0) + "%";
    }
    function parar() { clearInterval(auto); auto = 0; }
    v._fin = parar;
    v.addEventListener("click", function (ev) { ev.stopPropagation(); });
    v.querySelector(".giro-ant").addEventListener("click", function () { parar(); ver(f - 1); });
    v.querySelector(".giro-sig").addEventListener("click", function () { parar(); ver(f + 1); });
    v.querySelector(".giro-x").addEventListener("click", function () { cerrar(caja); boton.focus(); });
    var paso = gira ? Math.max(6, 360 / e.n) : 70, x0 = null, f0 = 0;
    foto.addEventListener("pointerdown", function (ev) { parar(); x0 = ev.clientX; f0 = f; foto.setPointerCapture(ev.pointerId); });
    foto.addEventListener("pointermove", function (ev) { if (x0 !== null) ver(f0 - Math.round((ev.clientX - x0) / paso)); });
    ["pointerup", "pointercancel"].forEach(function (t) { foto.addEventListener(t, function () { x0 = null; }); });
    var im = new Image();
    im.onload = function () {
      if (!v.isConnected) return;
      foto.style.backgroundImage = 'url("' + im.src + '")'; ver(0); carga.remove();
      if (gira && !matchMedia("(prefers-reduced-motion: reduce)").matches) { var k = 0; auto = setInterval(function () { ver(f + 1); if (++k >= e.n) parar(); }, 70); }
    };
    im.onerror = function () { carga.textContent = "No se pudo cargar la vista"; };
    im.src = BASE + e.u;
    boton.hidden = true;
    caja.appendChild(v);
  }
  window.Giro = { poner: poner, cerrar: cerrar };
})();
