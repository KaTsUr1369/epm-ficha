/** Janelas no formato da ApplicationV2 do Foundry: ficha, editores, diálogos e painéis do módulo. */
import Handlebars from "handlebars";
import { eObj, expandObject, clonar, aplicarMudanca, escapar, limparHTML, getProperty } from "./util.js";

const instancias = new Map();
let contador = 0, zTopo = 100;
const area = () => document.getElementById("epm-area") ?? document.body;

function juntarOpcoes(classe, dadas) {
  const cadeia = [];
  for (let c = classe; c && c !== Function.prototype; c = Object.getPrototypeOf(c)) if (Object.hasOwn(c, "DEFAULT_OPTIONS")) cadeia.unshift(c.DEFAULT_OPTIONS);
  const out = {};
  const por = o => {
    for (const [k, v] of Object.entries(o ?? {})) {
      if (k === "classes") out.classes = [...new Set([...(out.classes ?? []), ...v])];
      else if (eObj(v) && eObj(out[k])) out[k] = { ...out[k], ...v };
      else out[k] = eObj(v) ? { ...v } : v;
    }
  };
  cadeia.forEach(por); por(dadas);
  return out;
}

/* ---------- Formulário ---------- */
export class FormDataExtended {
  constructor(form) {
    this.object = {};
    const grupos = new Map();
    for (const el of form.querySelectorAll("input[name],select[name],textarea[name],prose-mirror[name]")) {
      if (el.disabled || el.closest("fieldset[disabled]") || ["submit", "button", "file"].includes(el.type)) continue;
      const n = el.getAttribute("name");
      if (!grupos.has(n)) grupos.set(n, []);
      grupos.get(n).push(el);
    }
    const valor = el => {
      if (el.type === "checkbox") return el.checked;
      if (el.multiple) return [...el.selectedOptions].map(o => o.value);
      const v = el.value;
      if (el.type === "number" || el.type === "range" || el.dataset.dtype === "Number") return v === "" ? null : Number(v);
      if (el.dataset.dtype === "Boolean") return v === "true";
      return v;
    };
    for (const [n, els] of grupos) {
      if (els[0].type === "radio") { this.object[n] = els.find(e => e.checked)?.value ?? null; continue; }
      if (els.length === 1) { this.object[n] = valor(els[0]); continue; }
      this.object[n] = els.map(valor);
    }
  }
}

/* ---------- ApplicationV2 ---------- */
export class ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "app-{id}", tag: "div", classes: [], window: { frame: true, positioned: true, title: "", icon: "", resizable: false }, position: { width: "auto", height: "auto" }, actions: {}, form: {} };
  constructor(opcoes = {}) {
    this.options = juntarOpcoes(this.constructor, opcoes);
    this._n = ++contador;
    this.id = String(this.options.id).replace("{id}", this._n);
    this.position = { ...this.options.position };
    this.element = null; this.rendered = false; this.minimized = false; this._fila = Promise.resolve();
    this._ouvintes = new Map(); this.tabGroups = {};
  }
  get title() { return this.options.window.title ?? ""; }
  get form() { return this.element?.matches("form") ? this.element : this.element?.querySelector("form") ?? null; }
  get window() { return { content: this.element?.querySelector(":scope > .window-content"), header: this.element?.querySelector(":scope > .window-header"), title: this.element?.querySelector(".window-title") }; }
  addEventListener(t, fn, o = {}) { if (!this._ouvintes.has(t)) this._ouvintes.set(t, []); this._ouvintes.get(t).push({ fn, once: o.once }); }
  removeEventListener(t, fn) { this._ouvintes.set(t, (this._ouvintes.get(t) ?? []).filter(o => o.fn !== fn)); }
  _emitir(type) { const ev = { type, target: this }; for (const o of [...(this._ouvintes.get(type) ?? [])]) { if (o.once) this.removeEventListener(type, o.fn); o.fn(ev); } return ev; }

  render(op = {}, extra = {}) {
    if (typeof op === "boolean") op = { ...extra, force: op };
    op = { ...op };
    // Várias mudanças seguidas no mesmo documento viram um redesenho só
    if (op.renderContext && !op.parts) { if (this._esperando) { this._esperando.renderData = undefined; this._esperando.renderContext = "varios"; return this._fila.then(() => this); } this._esperando = op; }
    const p = this._fila.then(() => { if (this._esperando === op) this._esperando = null; return this._render(op); });
    this._fila = p.catch(() => null);
    return p.catch(err => { console.error("EPM | janela", err); ui.notifications.error(`Não consegui abrir esta janela: ${err.message}`); }).then(() => this);
  }
  async _render(op) {
    if (!this.rendered && !op.force) return this;
    op.isFirstRender = !this.rendered;
    this._configureRenderOptions(op);
    if (op.window) Object.assign(this.options.window, op.window);
    const ctx = await this._prepareContext(op);
    if (op.isFirstRender) await this._preFirstRender(ctx, op);
    await this._preRender(ctx, op);
    if (op.isFirstRender) { this.element = await this._renderFrame(op); (this.options.window.pai ?? area()).append(this.element); instancias.set(this.id, this); }
    const res = await this._renderHTML(ctx, op);
    this._replaceHTML(res, this.window.content ?? this.element, op);
    this.rendered = true;
    if (this.window.title) this.window.title.textContent = this.title;
    if (op.isFirstRender) { this.setPosition(); this.bringToFront(); await this._onFirstRender(ctx, op); }
    await this._onRender(ctx, op);
    if (op.position) this.setPosition(op.position);
    if (op.force && !op.isFirstRender) this.bringToFront();
    this._emitir("render");
    for (let c = this.constructor; c && c.name; c = Object.getPrototypeOf(c)) Hooks.callAll(`render${c.name}`, this, this.element, ctx, op);
    return this;
  }
  _configureRenderOptions() {}
  async _prepareContext() { return {}; }
  async _preFirstRender() {}
  async _preRender() {}
  async _renderHTML() { return ""; }
  _replaceHTML(r, c) { if (r instanceof Node) c.replaceChildren(r); else if (typeof r === "string") c.innerHTML = r; }
  async _onFirstRender() {}
  _onRender() {}
  _onClose() {}
  async _preClose() {}

  async _renderFrame() {
    const w = this.options.window;
    const el = document.createElement(this.options.tag);
    el.id = this.id;
    el.className = ["application", ...this.options.classes].join(" ");
    if (el.matches("form")) { el.autocomplete = "off"; el.noValidate = true; }
    if (el.matches("dialog")) el.setAttribute("open", "");
    if (w.frame === false) return this._ligarFrame(el), el;
    el.innerHTML = `<header class="window-header">${w.icon ? `<i class="window-icon ${escapar(w.icon)}"></i>` : ""}<h1 class="window-title"></h1>
      ${w.resizable ? '<button type="button" class="header-control" data-janela="tela" title="Encaixar ou soltar" aria-label="Encaixar ou soltar"><i class="fa-solid fa-expand"></i></button>' : ""}
      <button type="button" class="header-control" data-janela="fechar" title="Fechar" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button></header>
      <section class="window-content ${(w.contentClasses ?? []).join(" ")}"></section>${w.resizable ? '<div class="window-resize-handle"></div>' : ""}`;
    this._ligarFrame(el);
    return el;
  }
  _ligarFrame(el) {
    el.addEventListener("pointerdown", () => this.bringToFront(), { capture: true });
    el.addEventListener("click", ev => this._clicar(ev));
    if (this.options.form?.handler || this.options.tag === "form") {
      const f = el.matches("form") ? el : null;
      const enviar = ev => this._onSubmitForm(this.options.form, ev);
      (f ?? el).addEventListener("submit", ev => { ev.preventDefault(); enviar(ev); });
      if (this.options.form.submitOnChange) (f ?? el).addEventListener("change", ev => { if (ev.target.closest?.("[name]") || ev.target.name) enviar(ev); });
    }
    const cab = el.querySelector(":scope > .window-header");
    cab?.addEventListener("pointerdown", ev => { if (!ev.target.closest("button")) this._arrastar(ev, "mover"); });
    cab?.addEventListener("dblclick", ev => { if (!ev.target.closest("button") && this.options.window.resizable) this.telaCheia(); });
    el.querySelector(":scope > .window-resize-handle")?.addEventListener("pointerdown", ev => this._arrastar(ev, "medir"));
  }
  _arrastar(ev, modo) {
    if (this.cheia) return;
    const a = this.element.getBoundingClientRect(), base = area().getBoundingClientRect();
    const { clientX: x0, clientY: y0 } = ev;
    const mover = e => {
      if (modo === "mover") this.setPosition({ left: a.left - base.left + e.clientX - x0, top: a.top - base.top + e.clientY - y0 });
      else this.setPosition({ width: a.width + e.clientX - x0, height: a.height + e.clientY - y0 });
    };
    const fim = () => { removeEventListener("pointermove", mover); removeEventListener("pointerup", fim); document.body.classList.remove("epm-arrastando"); };
    document.body.classList.add("epm-arrastando");
    addEventListener("pointermove", mover); addEventListener("pointerup", fim);
    ev.preventDefault();
  }
  telaCheia(ligar = !this.cheia) { this.cheia = ligar; this.element?.classList.toggle("epm-cheia", ligar); if (!ligar) this.setPosition(); }
  async _clicar(ev) {
    const jan = ev.target.closest?.("[data-janela]");
    if (jan && this.element.contains(jan)) return jan.dataset.janela === "fechar" ? this.close() : this.telaCheia();
    const alvo = ev.target.closest?.("[data-action]");
    if (!alvo || !this.element.contains(alvo) || alvo.disabled) return;
    const a = alvo.dataset.action;
    const fn = this.options.actions[a]?.handler ?? this.options.actions[a];
    try {
      if (typeof fn === "function") { if (alvo.matches("a,button")) ev.preventDefault(); await fn.call(this, ev, alvo); }
      else await this._onClickAction(ev, alvo);
    } catch (err) { console.error("EPM | ação", a, err); ui.notifications.error(err?.message ?? String(err)); }
  }
  _onClickAction() {}
  setPosition(p = {}) {
    if (!this.element || this.options.window.frame === false) return this.position;
    Object.assign(this.position, p);
    const b = area(), W = b.clientWidth, H = b.clientHeight, s = this.element.style, q = this.position;
    const lw = typeof q.width === "number" ? Math.max(240, Math.min(q.width, W - 8)) : null;
    const lh = typeof q.height === "number" ? Math.max(120, Math.min(q.height, H - 8)) : null;
    s.width = lw ? `${lw}px` : ""; s.height = lh ? `${lh}px` : ""; s.maxHeight = `${H - 8}px`; s.maxWidth = `${W - 8}px`;
    const w = this.element.offsetWidth, h = this.element.offsetHeight;
    q.left = Math.max(4 - w + 80, Math.min(q.left ?? Math.max(4, (W - w) / 2), W - 80));
    q.top = Math.max(0, Math.min(q.top ?? Math.max(4, (H - h) / 2), Math.max(0, H - 34)));
    s.left = `${q.left}px`; s.top = `${q.top}px`;
    return q;
  }
  bringToFront() { if (this.element) { this.element.style.zIndex = ++zTopo; ui.activeWindow = this; } }
  bringToTop() { this.bringToFront(); }
  minimize() {} maximize() {}
  async close(op = {}) {
    await this._fila;
    if (!this.rendered) return this;
    if (this.options.form?.submitOnChange) document.activeElement?.closest?.(`#${CSS.escape(this.id)}`) && document.activeElement.blur?.();
    await this._preClose(op);
    this.rendered = false;
    instancias.delete(this.id);
    this.element.remove();
    await this._onClose(op);
    this._emitir("close");
    // `element` continua apontando para a janela já fora da página: a ficha ainda mexe nela no quadro seguinte
    Hooks.callAll("epmJanelaFechou", this);
    return this;
  }
  async submit(o = {}) { return this._onSubmitForm(this.options.form, { ...o, target: this.form, preventDefault() {}, type: "submit" }); }
  async _onSubmitForm(cfg, ev) {
    const form = this.form;
    if (!form) return;
    const fd = new FormDataExtended(form);
    try {
      await cfg.handler?.call(this, ev, form, fd);
      if (cfg.closeOnSubmit && ev.type === "submit") await this.close();
    } catch (err) { console.error("EPM | formulário", err); ui.notifications.error(err?.message ?? String(err)); }
  }
}

/* ---------- Handlebars ---------- */
const modelos = new Map();
export async function buscarModelo(caminho) {
  if (!modelos.has(caminho)) modelos.set(caminho, fetch(caminho).then(r => { if (!r.ok) throw new Error(`Não achei ${caminho}`); return r.text(); }).then(t => Handlebars.compile(t)));
  return modelos.get(caminho);
}
const OP_HB = { allowProtoMethodsByDefault: true, allowProtoPropertiesByDefault: true };
export async function renderTemplate(caminho, dados) { return (await buscarModelo(caminho))(dados ?? {}, OP_HB); }
export async function loadTemplates(arg) {
  const pares = Array.isArray(arg) ? arg.map(c => [c, c]) : Object.entries(arg);
  await Promise.all(pares.map(async ([n, c]) => { const r = await fetch(c); if (r.ok) Handlebars.registerPartial(n, await r.text()); else console.warn("EPM | modelo", c); }));
}

export function HandlebarsApplicationMixin(Base) {
  return class extends Base {
    static PARTS = {};
    get parts() { return Object.fromEntries([...(this.element?.querySelectorAll("[data-application-part]") ?? [])].map(e => [e.dataset.applicationPart, e])); }
    _configureRenderOptions(op) { super._configureRenderOptions(op); op.parts ??= Object.keys(this.constructor.PARTS); }
    async _preparePartContext(_id, ctx) { return ctx; }
    async _renderHTML(ctx, op) {
      const out = {};
      for (const id of op.parts) {
        const def = this.constructor.PARTS[id];
        if (!def) continue;
        const t = document.createElement("template");
        t.innerHTML = await renderTemplate(def.template, await this._preparePartContext(id, ctx, op));
        let el = t.content.children.length === 1 ? t.content.firstElementChild : null;
        if (!el) { el = document.createElement("div"); if (t.content.children.length) el.append(t.content); else el.hidden = true; }
        el.dataset.applicationPart = id;
        out[id] = el;
      }
      return out;
    }
    _replaceHTML(res, conteudo) {
      const ordem = Object.keys(this.constructor.PARTS);
      for (const [id, novo] of Object.entries(res)) {
        const velho = conteudo.querySelector(`:scope > [data-application-part="${id}"]`);
        if (velho) {
          const foco = this._guardarFoco(velho);
          const rol = (this.constructor.PARTS[id].scrollable ?? []).map(s => { const e = s ? velho.querySelector(s) : velho; return [s, e?.scrollTop ?? 0]; });
          velho.replaceWith(novo);
          for (const [s, y] of rol) { const e = s ? novo.querySelector(s) : novo; if (e) e.scrollTop = y; }
          foco?.(novo);
        } else {
          const depois = ordem.slice(ordem.indexOf(id) + 1).map(x => conteudo.querySelector(`:scope > [data-application-part="${x}"]`)).find(Boolean);
          conteudo.insertBefore(novo, depois ?? null);
        }
      }
    }
    _guardarFoco(velho) {
      const f = document.activeElement;
      if (!f || !velho.contains(f)) return null;
      const attr = ["name", "id", "data-recurso-valor", "data-busca", "placeholder"].find(a => f.getAttribute(a));
      const sel = attr ? `${f.localName}[${attr}="${CSS.escape(f.getAttribute(attr))}"]` : f.dataset.action ? `${f.localName}${[...f.attributes].filter(a => a.name.startsWith("data-")).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join("")}` : null;
      if (!sel) return null;
      let s = null; try { s = [f.selectionStart, f.selectionEnd]; } catch { /* sem cursor */ }
      return novo => { const n = novo.querySelector(sel); if (!n) return; n.focus({ preventScroll: true }); try { if (s?.[0] !== null) n.setSelectionRange(...s); } catch { /* campo sem cursor */ } };
    }
  };
}

/* ---------- Janelas de documentos ---------- */
export class DocumentSheetV2 extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "{id}", tag: "form", classes: ["sheet"], form: { handler: enviarFicha, submitOnChange: false, closeOnSubmit: false } };
  constructor(op = {}) {
    super(op);
    this.document = op.document;
    this.id = `${this.constructor.name}-${this.document.uuid.replaceAll(".", "-")}`;
    this.document.apps[this.id] = this;
  }
  get title() { return this.document.name; }
  get isVisible() { return this.document.testUserPermission(game.user, "LIMITED"); }
  get isEditable() { return !this.document.pack && this.document.isOwner; }
  async _prepareContext() { const d = this.document; return { document: d, source: d._source, editable: this.isEditable, user: game.user, rootId: this.id }; }
  async _render(op) {
    if (!this.rendered && op.force && !this.isVisible) { ui.notifications.warn("Você não tem permissão para ver esta ficha."); return this; }
    // O Mestre tirou a permissão com a ficha aberta (sem esperar: fechar espera a fila deste desenho)
    if (this.rendered && !this.isVisible) { this.close(); return this; }
    return super._render(op);
  }
  _processFormData(_ev, _form, fd) { return expandObject(fd.object); }
  _prepareSubmitData(ev, form, fd, extra) { const d = this._processFormData(ev, form, fd); return extra ? aplicarMudanca(d, expandObject(extra)) : d; }
  async _processSubmitData(_ev, _form, dados, op) { await this.document.update(dados, op); }
}
async function enviarFicha(ev, form, fd) {
  if (!this.isEditable) return;
  const dados = this._prepareSubmitData(ev, form, fd);
  await this._processSubmitData(ev, form, dados);
}
export class ActorSheetV2 extends DocumentSheetV2 {
  static DEFAULT_OPTIONS = { classes: ["actor"] };
  get actor() { return this.document; }
  async _prepareContext(o) { return Object.assign(await super._prepareContext(o), { actor: this.document }); }
  async _onFirstRender(c, o) {
    await super._onFirstRender(c, o);
    this.element.addEventListener("dragover", ev => ev.preventDefault());
    this.element.addEventListener("drop", ev => { this._onDrop(ev)?.catch?.(err => { console.error(err); ui.notifications.error(err.message); }); });
  }
  async _onDrop() {}
}
export class ItemSheetV2 extends DocumentSheetV2 {
  static DEFAULT_OPTIONS = { classes: ["item"] };
  get item() { return this.document; }
  get actor() { return this.document.actor; }
  async _prepareContext(o) { return Object.assign(await super._prepareContext(o), { item: this.document }); }
}

/* ---------- Diálogos ---------- */
export class DialogV2 extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "dialogo-{id}", tag: "dialog", classes: ["dialog"], window: { minimizable: false }, position: { width: 420 }, modal: false };
  async _renderHTML() {
    const f = document.createElement("form");
    f.className = "dialog-form standard-form"; f.autocomplete = "off";
    const c = document.createElement("div");
    c.className = "dialog-content standard-form";
    if (this.options.content instanceof Node) c.append(this.options.content); else c.innerHTML = this.options.content ?? "";
    const r = document.createElement("footer");
    r.className = "form-footer";
    for (const b of this.options.buttons ?? []) {
      const e = document.createElement("button");
      e.type = "submit"; e.dataset.action = b.action; e.className = `${b.class ?? ""}${b.default ? " default" : ""}`.trim();
      if (b.default) e.setAttribute("data-padrao", "");
      if (b.disabled) e.disabled = true;
      e.innerHTML = `${b.icon ? `<i class="${escapar(b.icon)}"></i> ` : ""}<span>${b.label ?? b.action}</span>`;
      r.append(e);
    }
    f.append(c, r);
    f.addEventListener("submit", ev => { ev.preventDefault(); const b = ev.submitter?.dataset.action ? ev.submitter : f.querySelector("[data-padrao]") ?? r.querySelector("button"); this._enviar(b, ev); });
    f.addEventListener("keydown", ev => {
      if (ev.key !== "Enter" || ev.target.matches("textarea,button,prose-mirror,[contenteditable]")) return;
      ev.preventDefault(); this._enviar(r.querySelector("[data-padrao]") ?? r.querySelector("button"), ev);
    });
    return f;
  }
  async _clicar(ev) {
    const b = ev.target.closest?.("footer.form-footer > button[data-action]");
    if (b && this.element.contains(b)) { ev.preventDefault(); return this._enviar(b, ev); }
    return super._clicar(ev);
  }
  async _enviar(botao, ev) {
    if (!botao || botao.disabled || this._enviado) return;
    this._enviado = true;
    const def = this.options.buttons.find(b => b.action === botao.dataset.action);
    try {
      const r = await def?.callback?.(ev, botao, this);
      await this.options.submit?.(r ?? botao.dataset.action, this);
      this._pronto = true;
      await this.close();
    } catch (err) { this._enviado = false; console.error("EPM | diálogo", err); ui.notifications.error(err.message); }
  }
  async _onFirstRender(c, o) {
    await super._onFirstRender(c, o);
    if (this.options.modal) {
      this._veu = document.createElement("div");
      this._veu.className = "epm-veu"; this._veu.style.zIndex = ++zTopo;
      this.element.before(this._veu); this.bringToFront();
    }
    (this.element.querySelector("[autofocus]") ?? this.element.querySelector("[data-padrao]"))?.focus();
  }
  _onClose(o) { this._veu?.remove(); return super._onClose(o); }
  static wait(cfg = {}) {
    return new Promise((ok, erro) => {
      const { render, close, rejectClose = false, submit, ...resto } = cfg;
      let feito = false;
      const d = new this({ ...resto, submit: async (r, dlg) => { feito = true; await submit?.(r, dlg); ok(r); } });
      if (render) d.addEventListener("render", ev => render(ev, d), { once: true });
      d.addEventListener("close", ev => { if (feito) return; const r = close?.(ev, d); if (r !== undefined) ok(r); else if (rejectClose) erro(new Error("Diálogo fechado")); else ok(null); }, { once: true });
      d.render({ force: true }).catch(erro);
    });
  }
  static confirm({ yes = {}, no = {}, buttons = [], ...cfg } = {}) {
    return this.wait({ ...cfg, buttons: [{ action: "yes", label: "Sim", icon: "fa-solid fa-check", default: !no.default, ...yes, callback: (e, b, d) => ({ v: yes.callback ? yes.callback(e, b, d) : true }) },
      { action: "no", label: "Não", icon: "fa-solid fa-xmark", ...no, callback: (e, b, d) => ({ v: no.callback ? no.callback(e, b, d) : false }) }, ...buttons] }).then(r => (r && typeof r === "object" && "v" in r ? r.v : r));
  }
  static prompt({ ok = {}, buttons = [], ...cfg } = {}) { return this.wait({ ...cfg, buttons: [{ action: "ok", label: "Confirmar", icon: "fa-solid fa-check", default: true, ...ok }, ...buttons] }); }
}
export function fecharDoTopo() {
  const t = [...instancias.values()].filter(a => a.element && a.options.window.frame !== false).sort((a, b) => b.element.style.zIndex - a.element.style.zIndex)[0];
  if (t) { t.close(); return true; }
  return false;
}

/* ---------- Texto rico ---------- */
const BOTOES = [["bold", "fa-bold", "Negrito"], ["italic", "fa-italic", "Itálico"], ["underline", "fa-underline", "Sublinhado"], ["insertUnorderedList", "fa-list-ul", "Lista"], ["insertOrderedList", "fa-list-ol", "Lista numerada"], ["h3", "fa-heading", "Título"], ["removeFormat", "fa-eraser", "Limpar formatação"]];
export class TextoRico extends HTMLElement {
  static create({ name, value = "", compact = false, height }) {
    const el = document.createElement("prose-mirror");
    el.setAttribute("name", name); el.setAttribute("value", value);
    if (compact) el.setAttribute("compact", "");
    if (height) el.style.minHeight = `${height}px`;
    return el;
  }
  get name() { return this.getAttribute("name"); }
  get value() { return this._ed ? (this._ed.textContent.trim() || this._ed.querySelector("img,hr,table") ? limparHTML(this._ed.innerHTML) : "") : this.getAttribute("value") ?? ""; }
  set value(v) { this.setAttribute("value", v); if (this._ed) this._ed.innerHTML = limparHTML(v); }
  get disabled() { return this.hasAttribute("disabled"); }
  connectedCallback() {
    if (this._ed) return;
    this.innerHTML = `<div class="epm-rico-barra" role="toolbar">${BOTOES.map(([c, i, t]) => `<button type="button" data-cmd="${c}" title="${t}" aria-label="${t}"><i class="fa-solid ${i}"></i></button>`).join("")}</div>`;
    const ed = document.createElement("div");
    ed.className = "editor-content"; ed.contentEditable = "true"; ed.setAttribute("role", "textbox"); ed.setAttribute("aria-multiline", "true");
    ed.innerHTML = limparHTML(this.getAttribute("value") ?? "");
    this.append(ed); this._ed = ed;
    let antes = ed.innerHTML;
    this.querySelector(".epm-rico-barra").addEventListener("mousedown", ev => {
      const b = ev.target.closest("[data-cmd]"); if (!b) return;
      ev.preventDefault(); ed.focus();
      if (b.dataset.cmd === "h3") document.execCommand("formatBlock", false, getSelection().anchorNode?.parentElement?.closest("h3") ? "p" : "h3"); else document.execCommand(b.dataset.cmd);
    });
    ed.addEventListener("paste", ev => { const h = ev.clipboardData.getData("text/html"); if (!h) return; ev.preventDefault(); document.execCommand("insertHTML", false, limparHTML(h)); });
    ed.addEventListener("blur", () => { if (ed.innerHTML === antes) return; antes = ed.innerHTML; this.dispatchEvent(new Event("change", { bubbles: true })); });
  }
}
if (!customElements.get("prose-mirror")) customElements.define("prose-mirror", TextoRico);

/* ---------- Imagens ---------- */
export class ImagePopout extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "imagem-{id}", classes: ["epm-imagem"], window: { resizable: true }, position: { width: 560, height: 620 } };
  constructor(op) { super(op); this.src = op.src; }
  async _renderHTML() { const i = new Image(); i.src = this.src; i.alt = this.title; return i; }
}
export async function reduzirImagem(origem, lado = 640, q = 0.82) {
  const img = await new Promise((ok, erro) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => erro(new Error("Não consegui abrir a imagem.")); i.src = origem instanceof Blob ? URL.createObjectURL(origem) : origem; });
  const k = Math.min(1, lado / Math.max(img.naturalWidth || lado, img.naturalHeight || lado));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round((img.naturalWidth || lado) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || lado) * k));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  if (origem instanceof Blob) URL.revokeObjectURL(img.src);
  return c.toDataURL("image/webp", q);
}
export class FilePicker {
  constructor(op = {}) { this.op = op; }
  static get implementation() { return FilePicker; }
  static async createDirectory() { return true; }
  static async browse() { return { files: [], dirs: [] }; }
  /** A imagem fica dentro da ficha (reduzida), então todos veem sem precisar de servidor. */
  static async upload(_f, _p, arquivo) { return { path: await reduzirImagem(arquivo, 480) }; }
  async render() {
    const obr = FilePicker.obr;
    const r = await DialogV2.wait({
      window: { title: "Escolher imagem" }, classes: ["epm-dialogo"], modal: true,
      content: '<label class="epm-campo"><span>Endereço (link) da imagem</span><input type="url" name="url" placeholder="https://…" autofocus></label>',
      buttons: [{ action: "url", label: "Usar o link", icon: "fa-solid fa-link", default: true, callback: (e, b) => ({ url: b.form.elements.url.value.trim() }) },
        ...(obr ? [{ action: "obr", label: "Biblioteca do Owlbear", icon: "fa-solid fa-images", callback: () => "obr" }] : []), { action: "nao", label: "Cancelar" }]
    });
    if (r === "obr") { const [i] = await obr.assets.downloadImages(false); return this.op.callback?.(i?.image?.url ?? null); }
    const url = r?.url;
    if (url && !/^https:\/\//i.test(url)) { ui.notifications.warn("O link precisa começar com https://"); return this.op.callback?.(null); }
    this.op.callback?.(url || null);
  }
}

/* ---------- Texto com links @UUID e rolagens [[/r]] ---------- */
export const TextEditor = {
  async enrichHTML(html, { secrets = false, rollData = {} } = {}) {
    let t = limparHTML(html);
    t = t.replace(/@UUID\[([^\]]+)\](?:\{([^}]*)\})?/g, (_, u, r) => { const d = fromUuidSync(u); return `<a class="content-link" data-uuid="${escapar(u)}" draggable="true"><i class="fa-solid fa-link"></i>${r ?? escapar(d?.name ?? "link")}</a>`; });
    t = t.replace(/\[\[\/r(?:oll)?\s+([^\]]+)\]\](?:\{([^}]*)\})?/g, (_, f, r) => `<a class="inline-roll" data-formula="${escapar(Roll.replaceFormulaData(f, rollData, { missing: "0" }))}"><i class="fa-solid fa-dice-d20"></i>${r ?? f}</a>`);
    if (!secrets && t.includes("secret")) { const d = document.createElement("div"); d.innerHTML = t; d.querySelectorAll("section.secret:not(.revealed)").forEach(s => s.remove()); t = d.innerHTML; }
    return t;
  },
  getDragEventData(ev) { try { return JSON.parse(ev.dataTransfer.getData("text/plain") || "{}"); } catch { return {}; } },
  get implementation() { return TextEditor; }
};
export { instancias, Handlebars, clonar, getProperty };
