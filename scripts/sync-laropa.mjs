#!/usr/bin/env node
// Trae el catálogo central de laropa.cl y escribe data/catalogo.js (listado) y data/detalle/<n>.json (fichas).
// Uso: node scripts/sync-laropa.mjs      (Node 18 o superior, sin dependencias)
//
// Los productos, fotos, tallas y stock se cargan una sola vez en laropa.cl; aquí solo se leen.
// Nunca trae precios: los de Uniformeweb viven en el cotizador (ventas.uniformeweb.cl).
// Las cantidades exactas no se publican: cada talla queda como D (disponible), U (últimas unidades),
// A (agotado) o "P dd-mm-aaaa" (llega en esa fecha). Con STOCK_URL y STOCK_KEY (secretos de GitHub), las unidades
// exactas se envían al cotizador privado, que solo las muestra a los vendedores con sesión.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';

const FEED = process.env.LAROPA_FEED || 'https://www.laropa.cl/data/catalogo-compartido.json';
const STOCK = process.env.LAROPA_STOCK || 'https://www.laropa.cl/cdn/shop/files/stock-laropa.json';
const VISTAS = process.env.LAROPA_VISTAS || 'https://www.laropa.cl/cdn/shop/files/vistas-laropa.json';
const STOCK_URL = process.env.STOCK_URL || '', STOCK_KEY = process.env.STOCK_KEY || '';
const POR_ARCHIVO = 30;          // fichas por archivo de detalle
const root = new URL('../', import.meta.url);
const leer = async (u) => {
  if (!/^https?:/.test(u)) return JSON.parse(await readFile(u, 'utf8'));
  for (let i = 0; ; i++) {
    try { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    catch (e) { if (i === 3) throw new Error(u + ' -> ' + e.message); await new Promise((r) => setTimeout(r, 2000 * (i + 1))); }
  }
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ===== Página de Uniformeweb y tipos (filtros) de cada producto =====
export function clasifica(p) {
  const n = norm(p.t), tg = p.tg, linea = norm((tg.find((t) => t.startsWith('linea-')) || '').slice(6));
  const cat = (tg.find((t) => t.startsWith('cat-')) || '').slice(4);
  const hv = tg.includes('rubro-alta-visibilidad') || tg.includes('reflectante') || /alta visib|hi.?vis|reflect|fluor|con cinta|c\/cinta/.test(n);
  const tecnica = /ignifug|antiestatic|antiacid|arco electrico/.test(n);
  const con = (pagina, ...subs) => [pagina, [...subs, hv && 'Alta visibilidad', tecnica && 'Ropa técnica'].filter(Boolean)];
  if (cat === 'calzado') {
    if (/^(plantilla|cordon|calcet)/.test(n)) return con('accesorios', 'Calcetines y plantillas');
    const s = tg.some((t) => /^cs-.*-botines$/.test(t)) ? 'Botines' : tg.some((t) => /^cs-.*-(zapatos|zapatillas)$/.test(t)) ? 'Zapatos y zapatillas'
      : tg.some((t) => /^cs-.*-botas$/.test(t)) ? 'Botas' : /botin/.test(n) ? 'Botines' : /bota/.test(n) ? 'Botas' : /zapat/.test(n) ? 'Zapatos y zapatillas' : '';
    return ['zapatos', [/\bbota/.test(n) && /pvc|caucho|poliuretano|\bpu\b|goma|agua/.test(n) ? 'Botas impermeables' : s].filter(Boolean)];
  }
  if (cat === 'epp') {
    const t = norm(p.ty) + ' ' + linea + ' ' + n;
    return ['epp', [/cascos|casco/.test(linea + ' ' + norm(p.ty)) ? 'Cascos' : /visual|lentes|antiparra/.test(t) ? 'Protección visual' : /^guante|^par de guantes/.test(n) ? 'Guantes' : /facial|soldador|soldar/.test(t) ? 'Protección facial'
      : /auditiv|fono|tapon/.test(t) ? 'Protección auditiva' : /respirat|filtro|mascarilla/.test(t) ? 'Protección respiratoria' : /guante/.test(t) ? 'Guantes'
      : /bloqueo|lock ?out|candado/.test(t) ? 'Bloqueo' : /arnes|cabo|linea de vida|caida|amortigua|anclaje|mosqueton|eslinga|carro/.test(t) ? 'Protección contra caídas'
      : /casco|barbiquejo/.test(t) ? 'Cascos' : /emergencia|vialidad|ducha|vial|salud|botiquin|extintor|cono/.test(t) ? 'Emergencia y vialidad' : 'Otros EPP']];
  }
  if (/^(jockey|gorro|bandana|pasamontana|balaclava|cubrenuca|head ?wear|visera|sombrero|cuello)/.test(n))
    return ['jockeys', [/^jockey|^visera/.test(n) ? 'Jockeys' : /^gorro|^sombrero/.test(n) ? 'Gorros' : 'Bandanas y cuellos']];
  if (/^sweater/.test(n)) return con('sweaters');
  if (cat === 'accesorios') return con('accesorios', /calcet|plantilla/.test(n) ? 'Calcetines y plantillas' : /bols[ao]|mochila|banano|estuche/.test(n) ? 'Bolsos y mochilas' : 'Otros accesorios');
  if (!/^(polera|polar)/.test(n) && (/primera capa|conjunto interior|termico interior|calza/.test(n) || (cat !== 'chaquetas' && tg.some((t) => /primera-capa/.test(t)))))
    return con(/pantalon|calza|conjunto/.test(n) ? 'pantalones' : 'poleras', 'Primeras capas');
  if (cat === 'polerones' || /^(polar|micropolar|poleron|chiporro)|micropolar|poleron|hoodie|\bpolar\b(?!.*(parka|pantalon))/.test(n) && cat !== 'pantalones')
    return con(/poleron|hoodie|canguro/.test(n) ? 'polerones' : 'micropolar');
  if (cat === 'chaquetas') {
    if (/^chaleco.*geologo|^geologo/.test(n)) return con('trabajo', 'Chalecos y geólogos');
    if (/chef/.test(n)) return con('trabajo', 'Gastronomía');
    if (/softshell/.test(n)) return con('softshell', /termic/.test(n) && 'Térmicas', /impermeable/.test(n) && 'Impermeables');
    if (/cortaviento|rompeviento/.test(n)) return con('cortavientos');
    return con('parkas', /termic|parka|acolch|pluma|3 en 1|insulad|lofty/.test(n) && 'Térmicas', /3 en 1/.test(n) && '3 en 1', /impermeable|3 en 1|lluvia/.test(n) && 'Impermeables');
  }
  if (cat === 'pantalones') {
    const s = [/cargo/.test(n) && 'Cargo', /jean|mezclilla/.test(n) && 'Jeans', /outdoor|outwork|softshell|termic|ripstop|\bhw\b|sauco|rauli|mollen|manio|tulipero/.test(n) && 'Outdoor',
      (tg.includes('rubro-ejecutivo') || /docker|vestir|ejecutiv|casimir/.test(n)) && 'Ejecutivos'].filter(Boolean);
    return con('pantalones', ...(s.length || hv || tecnica ? s : ['Otros pantalones']));
  }
  if (cat === 'poleras') {
    if (/\bblusa\b/.test(n)) return con('camisas', 'Blusas');
    if (/camisa\b/.test(n)) return con('camisas', 'Camisas');
    return con('poleras', tg.includes('cuello-camisero') || /camisero|pique/.test(n) ? 'Cuello camisero' : 'Cuello redondo');
  }
  return con('trabajo', /overol|buzo|piloto/.test(n) ? 'Overoles' : /geologo|chaleco/.test(n) ? 'Chalecos y geólogos' : /cotona|delantal|pechera|mandil|coleto/.test(n) ? 'Cotonas y delantales'
    : /lluvia|traje|impermeable/.test(n) ? 'Trajes de agua' : 'Otras prendas');
}

// ===== Colores =====
const MAS = { black: 'negro', negra: 'negro', negros: 'negro', blue: 'azul', 'deep blue': 'azul noche', grey: 'gris', 'carbon grey': 'gris oscuro', carbon: 'gris oscuro', 'dark shadow': 'gris oscuro', cafe: 'café', petroleo: 'petróleo', fluor: '', plomo: 'gris', sand: 'beige', camel: 'café claro',
  turquesa: '#22b5b0', roseton: '#d6246e', fucsia: '#d6187a', morado: '#6a3a8c', granate: '#7a1f2e', lima: '#b7d532', ebano: '#3a3a3d', obispo: '#5d2a6b', cereza: '#a3123f', cabernet: '#5e1630', mustard: '#c99a2e', white: 'blanco', red: 'rojo', green: 'verde', orange: 'naranjo', yellow: 'amarillo', pink: 'rosado', rosa: 'rosado', naranja: 'naranjo', roja: 'rojo', blanca: 'blanco', amarilla: 'amarillo', marron: 'brown', gray: 'gris', 'gris-acero': 'gris acero', arena: 'beige', mostaza: '#c99a2e', lila: '#b9a0d6', coral: '#f0705a', aqua: '#69c1b3', grafito: '#3c3f44', terracota: '#a6522f', ocre: '#b8862f', tabaco: '#6b4a2f', denim: 'azul denim', nude: '#d9b99b', sandia: '#e2505a', pistacho: '#a9c27a', crudo: 'beige', dorado: '#c5a24a', plateado: '#b9bdc2' };
export function hexColor(nombre, tabla) {
  const T = {}; for (const k in tabla) T[norm(k)] = tabla[k];
  const uno = (s) => { s = s.trim(); if (!s) return ''; if (T[s]) return T[s]; const m = MAS[s]; return m ? (m[0] === '#' ? m : T[norm(m)] || '') : ''; };
  const partes = norm(nombre).split(/\s*[\/+]\s*| con | y /).map((s) => {
    const w = s.replace(/\bfluor\b/, 'fluor').split(' ');
    for (let k = w.length; k > 0; k--) for (let i = 0; i + k <= w.length; i++) { const h = uno(w.slice(i, i + k).join(' ')); if (h) return h; }
    return '';
  }).filter(Boolean);
  return !partes.length ? '' : partes.length === 1 || partes[0] === partes[1] ? partes[0] : `linear-gradient(135deg,${partes[0]} 50%,${partes[1]} 50%)`;
}

// ===== Stock =====
const num = (v) => (v == null ? null : /^\d+$/.test(v) ? +v : v[0] === '+' || v === 'Disponible' ? 500 : 0);
const llega = (v) => { // "P:2027-01-15" o "P:15-1-2027" -> "P 15-01-2027"; "P:pronto" -> "P"
  const m = /^P:(\d+)-(\d+)-(\d+)/.exec(v); if (!m) return 'P';
  const [d, me, a] = m[1].length === 4 ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
  return `P ${d.padStart(2, '0')}-${me.padStart(2, '0')}-${a}`;
};
const publico = (v) => (/^P:/.test(v || '') ? llega(v) : num(v) >= 50 ? 'D' : num(v) > 0 ? 'U' : 'A'); // sin cantidades exactas
const exacto = (v) => (/^P:/.test(v || '') ? llega(v) : v === 'Disponible' ? '+50' : /^\+/.test(v || '') ? v : num(v) || 0); // solo para el cotizador
const SUCIO = /<(?!\/?(p|ul|ol|li|strong|b|em|h3|br|table|thead|tbody|tr|th|td)>)[^>]*>/gi; // solo etiquetas de texto

// Vista 360 (vistas-laropa.json de laropa.cl): {color: {u: imagen, n: cuadros, cols, w, h, ref}}.
const giros = (v, cols) => { const o = {}; for (const [c, x] of cols) for (const de of x.colores) if (v && v[de] && !o[c]) o[c] = { ...v[de], u: v[de].u.replace(/^.*\/files\//, '') }; return Object.keys(o).length ? { giro: o } : {}; };
// Prendas del simulador de logo: las que en laropa.cl tienen la etiqueta "simulador" (sim-cat-… = filtro, sim-forma-… = silueta).
const etiqueta = (p, x) => (p.tg.find((t) => t.startsWith(x)) || '').slice(x.length);
export const simulador = (lista, feed, fotos) => { const por = new Map(feed.productos.map((p) => [p.h, p])); return lista.filter((x) => x.sim).map((x) => { const p = por.get(x.sim), f = fotos.get(x.id);
  return { id: x.id, k: x.sku, m: x.marca, n: x.nombre, c: etiqueta(p, 'sim-cat-'), s: etiqueta(p, 'sim-forma-') || 'polo', col: x.colores.map(([c, h], i) => [c, f[i][0], h]).filter((c) => c[1]) }; }).filter((x) => x.col.length); };

export function arma(feed, stock, ids, propias = {}, vistas = {}) {
  const lista = [], fichas = [], unidades = {};
  for (const p of feed.productos) {
    const [pagina, sub] = clasifica(p), st = stock.productos[p.h], id = ids[p.c] || p.id;
    // "Azul Talla L" / "Azul talla Talla L" son tallas cargadas como color: se juntan en un solo color.
    const cols = new Map(), ex = {};
    for (const [c, fotos] of p.co) {
      const m = /^(.*?)\s+(?:talla\s+)*talla\s+(\S+)$/i.exec(c), nombre = m ? m[1] : c;
      const x = cols.get(nombre) || cols.set(nombre, { fotos: [], det: {}, colores: [] }).get(nombre);
      for (const f of fotos) if (!x.fotos.includes(f)) x.fotos.push(f);
      x.colores.push(c);
      const s = st && st[c], pone = (t, v) => { x.det[t] = !st ? 'C' : publico(v); if (st) (ex[nombre] ||= {})[t] = exacto(v); };
      if (m) pone(m[2], s && Object.values(s)[0]);
      else for (const t of p.ta) if (t !== 'Default Title') pone(t, s && s[t]);
    }
    const vals = st ? Object.values(st).flatMap((c) => Object.values(c)) : [], total = vals.reduce((a, v) => a + num(v), 0);
    const f = propias[p.c] || {}, cimg = [...cols.values()].map((x) => x.fotos), img = [...new Set(cimg.flat())];
    lista.push({
      id, r: p.r || Infinity, nombre: p.t, sku: p.c, marca: p.v, genero: p.g, pagina, sub, ...(p.tg.includes('simulador') ? { sim: p.h } : {}),
      disp: !st ? 'C' : total >= 50 ? 'D' : total > 0 ? 'U' : vals.some((v) => /^P:/.test(v)) ? 'P' : 'A',
      colores: [...cols.keys()].map((c) => [c, hexColor(c, feed.colores)]),
      f: cimg.some((x) => x.length) ? cimg.map((x) => x[0] || '') : [img[0] || ''],   // foto de cada color; '' = sin foto propia
    });
    fichas.push([id, {
      ...(f.desc ? { desc: f.desc } : {}), ...(f.texto ? { texto: f.texto } : {}), spec: f.spec || {}, atributos: f.atributos || [],
      ...(f.desc ? {} : { html: p.d.replace(SUCIO, '') }),
      ...(p.guia ? { guia: p.guia.tabla ? { tabla: p.guia.tabla.replace(SUCIO, '') } : p.guia } : {}),
      ...giros(vistas[p.h], cols), cimg, det: Object.fromEntries([...cols].map(([c, x]) => [c, x.det])),
    }]);
    if (Object.keys(ex).length) unidades[id] = ex;
  }
  // Del más económico al más costoso (r = puesto por precio que entrega laropa.cl; Uniformeweb cobra esas mismas listas + 1%,
  // así que el orden es el mismo). Sin precio, al final. El puesto no se publica: solo queda el orden.
  const orden = lista.map((p, i) => [p, fichas[i]]).sort(([a], [b]) => (a.r === b.r ? 0 : a.r - b.r));
  orden.forEach(([p], i) => { delete p.r; p.n = Math.floor(i / POR_ARCHIVO); });
  if (new Set(lista.map((x) => x.id)).size !== lista.length) throw new Error('Hay id repetidos');
  return { lista: orden.map((x) => x[0]), fichas: orden.map((x) => x[1]), unidades };
}

// Unidades exactas al cotizador privado (no al sitio público). Si falla, el catálogo igual se actualiza.
async function enviarStock(actualizado, productos) {
  if (!STOCK_URL || !STOCK_KEY) return console.log('Sin STOCK_URL/STOCK_KEY: no se envían unidades al cotizador.');
  try {
    const r = await fetch(STOCK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Clave': STOCK_KEY }, body: JSON.stringify({ actualizado, productos }) });
    if (r.ok) console.log(`Stock enviado al cotizador (${Object.keys(productos).length} productos).`);
    else console.warn('::warning::El cotizador rechazó el stock: HTTP ' + r.status);
  } catch (e) { console.warn('::warning::No se pudo enviar el stock al cotizador: ' + e.message); }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const json = async (f) => JSON.parse(await readFile(new URL(f, import.meta.url), 'utf8'));
  const [feed, stock, ids, propias] = [await leer(FEED), await leer(STOCK), await json('ids-anteriores.json'), await json('fichas-propias.json')];
  // Si las vistas 360 no responden se usa la última copia guardada: el stock no se detiene por eso.
  const vistas = await leer(VISTAS).then(async (v) => { await writeFile(new URL('data/vistas.json', root), JSON.stringify(v)); return v; }, async (e) => { console.warn('::warning::' + e.message); return JSON.parse(await readFile(new URL('data/vistas.json', root), 'utf8').catch(() => '{}')); });
  const { lista, fichas, unidades } = arma(feed, stock, ids, propias, vistas);
  // Seguro: si laropa.cl entrega un archivo incompleto, no se borra el catálogo que ya está publicado.
  const antes = +((await readFile(new URL('data/catalogo.js', root), 'utf8').catch(() => '')).match(/"total":(\d+)/) || [])[1] || 0;
  if (lista.length < 100 || lista.length < antes * 0.8) throw new Error(`Llegaron ${lista.length} productos y había ${antes}: no se actualiza.`);
  await rm(new URL('data/detalle/', root), { recursive: true, force: true });
  await mkdir(new URL('data/detalle/', root), { recursive: true });
  for (let i = 0; i * POR_ARCHIVO < fichas.length; i++) await writeFile(new URL(`data/detalle/${i}.json`, root), JSON.stringify(Object.fromEntries(fichas.slice(i * POR_ARCHIVO, (i + 1) * POR_ARCHIVO))));
  await writeFile(new URL('data/catalogo.js', root), 'window.CATALOGO=' + JSON.stringify({ actualizado: stock.actualizado, total: lista.length, fotos: feed.fotos, productos: lista.map((p) => (p.sim ? { ...p, sim: 1 } : p)) }) + ';\n');
  await writeFile(new URL('data/simulador.js', root), 'window.CATALOGO_FOTOS=' + JSON.stringify(feed.fotos) + ';\nwindow.SIMULADOR=' + JSON.stringify(simulador(lista, feed, new Map(fichas.map(([id, x]) => [id, x.cimg])))) + ';\n');
  const porPagina = {}; for (const p of lista) porPagina[p.pagina] = (porPagina[p.pagina] || 0) + 1;
  console.log(lista.length + ' productos, stock del ' + stock.actualizado, porPagina);
  await enviarStock(stock.actualizado, unidades);
}
