/** Funções puras: caminhos, mesclagem no estilo do Foundry (com "-=") e limpeza de HTML. */

export const eObj = v => !!v && typeof v === "object" && Object.getPrototypeOf(v) !== null && !Array.isArray(v) && (v.constructor === Object || v.constructor?.name === "Object");
export const clonar = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);

export function randomID(n = 16) {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => abc[b % abc.length]).join("");
}
export function getProperty(obj, caminho) {
  if (!caminho || obj === undefined || obj === null) return undefined;
  if (caminho in Object(obj)) return obj[caminho];
  let o = obj;
  for (const p of String(caminho).split(".")) { if (o === undefined || o === null) return undefined; o = o[p]; }
  return o;
}
export function hasProperty(obj, caminho) {
  if (!obj || !caminho) return false;
  if (caminho in obj) return true;
  let o = obj;
  for (const p of String(caminho).split(".")) { if (o === null || typeof o !== "object" || !(p in o)) return false; o = o[p]; }
  return true;
}
export function setProperty(obj, caminho, valor) {
  const partes = String(caminho).split(".");
  if (partes.some(p => PROIBIDAS.has(p))) return false;
  let o = obj;
  for (const p of partes.slice(0, -1)) { if (o[p] === null || typeof o[p] !== "object") o[p] = {}; o = o[p]; }
  const mudou = o[partes.at(-1)] !== valor;
  o[partes.at(-1)] = valor;
  return mudou;
}
export function expandObject(obj) {
  if (!eObj(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (PROIBIDAS.has(k)) continue;
    const valor = eObj(v) ? expandObject(v) : v;
    if (eObj(valor) && eObj(getProperty(out, k))) juntar(getProperty(out, k), valor);
    else setProperty(out, k, valor);
  }
  return out;
}
function juntar(a, b) { for (const [k, v] of Object.entries(b)) { if (eObj(v) && eObj(a[k])) juntar(a[k], v); else a[k] = v; } }

export function flattenObject(obj, prefixo = "", out = {}) {
  for (const [k, v] of Object.entries(obj ?? {})) {
    if (eObj(v) && Object.keys(v).length) flattenObject(v, `${prefixo}${k}.`, out);
    else out[`${prefixo}${k}`] = v;
  }
  return out;
}
/** Tira as chaves "-=" de um objeto que está entrando inteiro. */
function semApagar(v) {
  if (!eObj(v)) return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) if (!k.startsWith("-=") && !PROIBIDAS.has(k)) o[k.startsWith("==") ? k.slice(2) : k] = semApagar(x);
  return o;
}
/** Aplica uma atualização já expandida sobre os dados (muda `alvo`). */
export function aplicarMudanca(alvo, mud) {
  for (const [k, v] of Object.entries(mud)) {
    if (PROIBIDAS.has(k)) continue;
    if (k.startsWith("-=")) { delete alvo[k.slice(2)]; continue; }
    if (k.startsWith("==")) { alvo[k.slice(2)] = semApagar(v); continue; }
    if (eObj(v) && eObj(alvo[k])) aplicarMudanca(alvo[k], v);
    else alvo[k] = semApagar(v);
  }
  return alvo;
}
export const iguais = (a, b) => a === b || (a !== null && b !== null && typeof a === "object" && typeof b === "object" && JSON.stringify(a) === JSON.stringify(b));
/** Só o que muda de verdade numa atualização expandida. */
export function soMudancas(atual, mud) {
  const out = {};
  for (const [k, v] of Object.entries(mud)) {
    if (v === undefined) continue;
    if (k.startsWith("-=")) { if (atual && k.slice(2) in atual) out[k] = null; continue; }
    if (k.startsWith("==")) { out[k] = v; continue; }
    if (eObj(v) && eObj(atual?.[k])) { const d = soMudancas(atual[k], v); if (Object.keys(d).length) out[k] = d; }
    else if (!iguais(atual?.[k], v)) out[k] = v;
  }
  return out;
}
/** Diferença entre dois documentos inteiros (o que sumiu vira "-="). */
export function diferenca(antes, depois) {
  const out = soMudancas(antes, depois);
  const sumiu = (a, b, o) => {
    for (const k of Object.keys(a ?? {})) {
      if (!(k in (b ?? {}))) o[`-=${k}`] = null;
      else if (eObj(a[k]) && eObj(b[k])) { const d = {}; sumiu(a[k], b[k], d); if (Object.keys(d).length) o[k] = Object.assign(eObj(o[k]) ? o[k] : {}, d); }
    }
  };
  sumiu(antes, depois, out);
  return out;
}
export function mergeObject(a, b, { inplace = true } = {}) {
  const alvo = inplace ? a : clonar(a);
  return aplicarMudanca(alvo, expandObject(b ?? {}));
}
export const escapar = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/* ---------- Limpeza ---------- */
const TAGS_FORA = "script,iframe,object,embed,link,meta,base,style,form[action],svg script,foreignObject,animate,set";
/** Tira código executável de HTML que veio de outra pessoa ou de um arquivo. */
export function limparHTML(html) {
  const s = String(html ?? "");
  if (!/[<&]/.test(s) || typeof DOMParser === "undefined") return s;
  const doc = new DOMParser().parseFromString(`<body>${s}</body>`, "text/html");
  for (const el of doc.body.querySelectorAll(TAGS_FORA)) el.remove();
  for (const el of doc.body.querySelectorAll("*")) for (const at of [...el.attributes]) {
    const n = at.name.toLowerCase();
    if (n.startsWith("on") || n === "srcdoc" || n === "formaction") el.removeAttribute(at.name);
    else if (["href", "src", "action", "xlink:href"].includes(n) && /^\s*(javascript|vbscript|data:text)/i.test(at.value.replace(/[\u0000-\u0020]/g, ""))) el.removeAttribute(at.name);
  }
  return doc.body.innerHTML;
}
/** Limpa todos os textos de um documento recebido (rede, arquivo importado). */
export function limparDados(v) {
  if (typeof v === "string") return /<[a-z!/]/i.test(v) ? limparHTML(v) : v;
  if (Array.isArray(v)) return v.map(limparDados);
  if (v && typeof v === "object") {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (!PROIBIDAS.has(k)) o[k] = limparDados(x);
    return o;
  }
  return v;
}
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const normal = t => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
