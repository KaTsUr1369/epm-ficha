/** Rolagens: 2d20kh + 5, (2d6 + 3) * 2, max(1d4, 2), 4d6r1, 1d6x, rótulos [Fogo]… e o visual no chat. */
import { getProperty, escapar } from "./util.js";

const FUNCOES = { max: Math.max, min: Math.min, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs };

function sortear(faces) {
  // Sorteio sem viés com o gerador do navegador
  const limite = Math.floor(0x100000000 / faces) * faces;
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= limite);
  return (b[0] % faces) + 1;
}

class Leitor {
  constructor(formula, fixo) { this.s = formula; this.i = 0; this.dados = []; this.fixo = fixo; }
  espaco() {
    for (;;) {
      while (/\s/.test(this.s[this.i] ?? "")) this.i++;
      if (this.s[this.i] !== "[") return;
      const f = this.s.indexOf("]", this.i);
      if (f < 0) throw new Error("rótulo sem fechar");
      const ultimo = this.dados.at(-1);
      if (ultimo && !ultimo.rotulo && ultimo.fim === this.i) ultimo.rotulo = this.s.slice(this.i + 1, f);
      this.i = f + 1;
    }
  }
  ver(c) { this.espaco(); return this.s[this.i] === c; }
  comer(c) { if (this.ver(c)) { this.i++; return true; } return false; }
  soma() {
    let v = this.produto();
    for (;;) { if (this.comer("+")) v += this.produto(); else if (this.comer("-") || this.comer("−")) v -= this.produto(); else return v; }
  }
  produto() {
    let v = this.unario();
    for (;;) {
      if (this.comer("*")) v *= this.unario();
      else if (this.comer("/")) { const d = this.unario(); v = d ? v / d : 0; }
      else if (this.comer("%")) v %= this.unario();
      else return v;
    }
  }
  unario() { if (this.comer("-") || this.comer("−")) return -this.unario(); if (this.comer("+")) return this.unario(); return this.atomo(); }
  atomo() {
    this.espaco();
    const resto = this.s.slice(this.i);
    let m = /^([a-z]+)\s*\(/i.exec(resto);
    if (m && FUNCOES[m[1].toLowerCase()]) {
      this.i += m[0].length;
      const args = [this.soma()];
      while (this.comer(",")) args.push(this.soma());
      if (!this.comer(")")) throw new Error("falta )");
      return FUNCOES[m[1].toLowerCase()](...args);
    }
    if (this.comer("(")) {
      const v = this.soma();
      if (!this.comer(")")) throw new Error("falta )");
      return /^d(\d|%|\()/i.test(this.s.slice(this.i)) ? this.dado(v) : v;
    }
    if (/^d(\d|%|\()/i.test(resto)) return this.dado(1);
    m = /^\d+(\.\d+)?/.exec(resto);
    if (!m) throw new Error(`não entendi "${resto.slice(0, 12)}"`);
    this.i += m[0].length;
    const v = Number(m[0]);
    return /^d(\d|%|\()/i.test(this.s.slice(this.i)) ? this.dado(v) : v;
  }
  dado(qtd) {
    this.i++;
    let faces;
    if (this.s[this.i] === "%") { faces = 100; this.i++; }
    else if (this.s[this.i] === "(") { this.i++; faces = this.soma(); if (!this.comer(")")) throw new Error("falta )"); }
    else { const m = /^\d+/.exec(this.s.slice(this.i)); faces = Number(m[0]); this.i += m[0].length; }
    qtd = Math.max(0, Math.floor(qtd)); faces = Math.floor(faces);
    if (faces < 1 || qtd > 500) throw new Error("dado inválido");
    const um = () => (this.fixo === "max" ? faces : this.fixo === "min" ? 1 : sortear(faces));
    const r = Array.from({ length: qtd }, () => ({ result: um(), active: true }));
    let mods = "";
    for (;;) {
      const m = /^(kh|kl|k|dh|dl|rr|r|xo|x|min|max)(<=|>=|<|>|=)?(\d+)?/i.exec(this.s.slice(this.i));
      if (!m) break;
      this.i += m[0].length; mods += m[0];
      const op = m[1].toLowerCase(), n = m[3] === undefined ? null : Number(m[3]);
      const bate = v => ({ "<=": v <= n, ">=": v >= n, "<": v < n, ">": v > n }[m[2]] ?? v === n);
      const ativos = () => r.filter(x => x.active).sort((a, b) => a.result - b.result);
      const largar = l => l.forEach(x => { x.active = false; x.discarded = true; });
      if (op === "kh" || op === "k") largar(ativos().slice(0, Math.max(0, ativos().length - (n ?? 1))));
      if (op === "kl") largar(ativos().slice(n ?? 1));
      if (op === "dl") largar(ativos().slice(0, n ?? 1));
      if (op === "dh") { const a = ativos(); largar(a.slice(Math.max(0, a.length - (n ?? 1)))); }
      if (op === "min") r.forEach(x => { x.result = Math.max(x.result, n ?? 1); });
      if (op === "max") r.forEach(x => { x.result = Math.min(x.result, n ?? faces); });
      if (!this.fixo && (op === "r" || op === "rr")) for (const x of [...r]) {
        let y = x;
        for (let g = 0; g < (op === "rr" ? 50 : 1) && (n === null ? y.result === 1 : bate(y.result)); g++) { y.active = false; y.rerolled = true; y = { result: um(), active: true }; r.push(y); }
      }
      if (!this.fixo && (op === "x" || op === "xo") && faces > 1) for (let k = 0, fim = r.length; k < r.length && r.length < 200; k++) {
        if (op === "xo" && k >= fim) break;
        if (n === null ? r[k].result === faces : bate(r[k].result)) { r[k].exploded = true; r.push({ result: um(), active: true }); }
      }
    }
    const total = r.reduce((a, x) => a + (x.active ? x.result : 0), 0);
    this.dados.push({ number: qtd, faces, results: r, total, modifiers: mods, expression: `${qtd}d${faces}${mods}`, fim: this.i });
    return total;
  }
}

export class Roll {
  constructor(formula, data = {}, options = {}) {
    this.data = data ?? {}; this.options = options ?? {};
    this.formula = this._formula = Roll.replaceFormulaData(String(formula ?? "0"), this.data, { missing: "0" }).replace(/\s*\+\s*-\s*/g, " - ").trim() || "0";
    this.dice = []; this.terms = []; this._evaluated = false;
  }
  static replaceFormulaData(formula, data, { missing } = {}) {
    return String(formula ?? "").replace(/@([a-z.0-9_-]+)/gi, (tudo, c) => {
      const v = getProperty(data ?? {}, c);
      if (v === undefined || v === null) return missing === undefined ? tudo : String(missing);
      return typeof v === "object" ? "0" : String(v).trim();
    });
  }
  static validate(f) { try { const l = new Leitor(Roll.replaceFormulaData(f, {}, { missing: "1" }), "min"); l.soma(); l.espaco(); return l.i >= l.s.length; } catch { return false; } }
  static create(...a) { return new Roll(...a); }
  static fromData(d) {
    const o = typeof d === "string" ? JSON.parse(d) : d;
    const r = Object.create(Roll.prototype);
    return Object.assign(r, { data: {}, options: o.options ?? {}, formula: o.formula ?? "", _formula: o.formula ?? "", dice: o.dice ?? [], terms: o.terms ?? [], _total: Number(o.total) || 0, _evaluated: true });
  }
  static fromJSON(t) { return Roll.fromData(t); }
  get total() { return this._total; }
  get result() { return String(this._total); }
  evaluateSync({ maximize = false, minimize = false } = {}) {
    const l = new Leitor(this.formula, maximize ? "max" : minimize ? "min" : null);
    const v = l.soma();
    l.espaco();
    if (l.i < l.s.length) throw new Error(`sobrou "${l.s.slice(l.i, l.i + 12)}" na fórmula`);
    this.dice = l.dados.map(({ fim, ...d }) => d);
    this._total = Math.round(v * 100) / 100;
    this._evaluated = true;
    return this;
  }
  async evaluate(o) { return this.evaluateSync(o); }
  async roll(o) { return this.evaluateSync(o); }
  clone() { return new Roll(this.formula, this.data, this.options); }
  toJSON() { return { class: "Roll", formula: this.formula, total: this._total, dice: this.dice, terms: this.terms, evaluated: true, options: this.options }; }
  async render() { return this.html(); }
  html() {
    const dados = this.dice.map(d => `<div class="epm-dado"><span>${escapar(d.expression)}${d.rotulo ? ` <em>${escapar(d.rotulo)}</em>` : ""}</span><span class="epm-faces">${(d.results ?? []).map(r => `<b class="${r.active === false ? "fora" : r.result === d.faces ? "max" : r.result === 1 ? "min" : ""}">${Number(r.result)}</b>`).join("")}</span></div>`).join("");
    return `<div class="dice-roll"><details><summary><span class="dice-formula">${escapar(this.formula)}</span><h4 class="dice-total">${Number(this._total).toLocaleString("pt-BR")}</h4></summary>${dados || "<p>Sem dados.</p>"}</details></div>`;
  }
  async toMessage(dados = {}, { rollMode } = {}) {
    if (!this._evaluated) this.evaluateSync();
    const m = { ...dados, rolls: [this] };
    if (rollMode) ChatMessage.applyRollMode(m, rollMode);
    return ChatMessage.create(m);
  }
}
