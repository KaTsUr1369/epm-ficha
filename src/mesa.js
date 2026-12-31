/**
 * Dados da mesa: cada navegador guarda uma cópia (IndexedDB) e as mudanças vão para os outros pela rede.
 * Quem entra pergunta o que mudou e recebe só o que falta. Opcional: cópia num banco Supabase (nuvem.js).
 * Um registro = { rev, dados } ou { rev, morto: true }. A `rev` cresce sempre; a maior vence.
 */
import { aplicarMudanca, clonar, limparDados, randomID } from "./util.js";

const MAX_CHAT = 120;
const DIAS_MORTO = 60;

const relogioDe = rev => parseInt(String(rev ?? "").split("-")[0], 36) || 0;
export const chaveDe = (coll, id) => `${coll}/${id}`;
const partir = ch => { const i = ch.indexOf("/"); return [ch.slice(0, i), ch.slice(i + 1)]; };

/* ---------- IndexedDB ---------- */
let banco = null;
function abrirBanco() {
  return (banco ??= new Promise((ok, erro) => {
    const r = indexedDB.open("epm-owlbear", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("docs");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  }));
}
const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

/** Aplica uma operação nos dados crus e devolve os dados novos (null = apagado). */
export function aplicarOp(dados, op) {
  if (op.tipo === "criar") return clonar(op.dados);
  if (op.tipo === "apagar") return null;
  if (!dados) return dados;
  if (op.tipo === "mudar") return aplicarMudanca(dados, clonar(op.mud));
  const lista = (dados[op.emb] ??= []);
  if (op.tipo === "embCriar") for (const d of clonar(op.docs)) { const i = lista.findIndex(x => x._id === d._id); if (i >= 0) lista[i] = d; else lista.push(d); }
  if (op.tipo === "embMudar") for (const { _id, mud } of clonar(op.muds)) { const d = lista.find(x => x._id === _id); if (d) aplicarMudanca(d, mud); }
  if (op.tipo === "embApagar") dados[op.emb] = lista.filter(x => !op.ids.includes(x._id));
  return dados;
}

export class Mesa {
  /** `passiva`: página de fundo, sem cópia na memória (lê do banco a cada mensagem). */
  constructor({ sala, rede, eu, souMestre = () => false }) {
    Object.assign(this, { sala, rede, eu, souMestre });
    this.docs = new Map();
    this.ouvintes = new Set();
    this.aoGravar = null;
    this.gravando = new Map();
    this.pedidos = new Map();
    rede.ouvir(m => this.receber(m));
  }

  async abrir() {
    try {
      const db = (this.db = await abrirBanco());
      const faixa = IDBKeyRange.bound(`${this.sala}|`, `${this.sala}|\uffff`);
      const st = db.transaction("docs").objectStore("docs");
      const [chaves, valores] = await Promise.all([pedido(st.getAllKeys(faixa)), pedido(st.getAll(faixa))]);
      chaves.forEach((k, i) => this.docs.set(k.slice(this.sala.length + 1), valores[i]));
    } catch (err) {
      console.error("EPM | O navegador não deixou guardar os dados", err);
      this.semBanco = true;
    }
    const limite = Date.now() - DIAS_MORTO * 864e5;
    for (const [ch, r] of this.docs) if (r.morto && relogioDe(r.rev) < limite) this.esquecer(ch);
    this.podarChat();
  }

  novaRev(antes) { return `${Math.max(Date.now(), relogioDe(antes) + 1).toString(36).padStart(9, "0")}-${this.eu.slice(0, 6)}`; }
  ler(coll, id) { const r = this.docs.get(chaveDe(coll, id)); return r && !r.morto ? r.dados : null; }
  *todos(coll) { for (const [ch, r] of this.docs) if (!r.morto && ch.startsWith(`${coll}/`)) yield r.dados; }

  salvar(ch) {
    clearTimeout(this.gravando.get(ch));
    this.gravando.set(ch, setTimeout(() => this.gravarJa([ch]), 60));
  }
  gravarJa(chaves) {
    for (const ch of chaves) { clearTimeout(this.gravando.get(ch)); this.gravando.delete(ch); }
    if (!this.db || !chaves.length) return;
    try {
      const st = this.db.transaction("docs", "readwrite").objectStore("docs");
      for (const ch of chaves) { const r = this.docs.get(ch); if (r) st.put(clonar(r), `${this.sala}|${ch}`); else st.delete(`${this.sala}|${ch}`); }
    } catch (err) { console.warn("EPM | gravar", err); }
  }
  /** Grava já o que está na fila (a página vai fechar). */
  despejar() { this.gravarJa([...this.gravando.keys()]); }
  esquecer(ch) { this.docs.delete(ch); this.salvar(ch); }

  avisar(ev) { for (const fn of this.ouvintes) { try { fn(ev); } catch (err) { console.error("EPM | mudança", err); } } }

  /** Mudança feita aqui: aplica, guarda, manda para a mesa. */
  fazer(op, { opcoes = {} } = {}) {
    const ch = chaveDe(op.coll, op.id);
    const antes = this.docs.get(ch);
    const rev = this.novaRev(antes?.rev);
    this.guardar(ch, rev, aplicarOp(antes?.morto ? null : antes?.dados ?? null, op));
    let limpas = {};
    try { limpas = clonar(opcoes) ?? {}; } catch { /* opções que não viram texto ficam só aqui */ }
    this.rede.enviar({ t: "op", op, antes: antes?.rev ?? "", rev, de: this.eu, opcoes: limpas });
    this.avisar({ tipo: "op", op, opcoes, de: this.eu, remoto: false });
    this.aoGravar?.(ch);
    if (op.coll === "messages" && op.tipo === "criar") this.podarChat();
  }
  guardar(ch, rev, dados) {
    if (dados === null) this.docs.set(ch, { rev, morto: true });
    else this.docs.set(ch, { rev, dados });
    this.salvar(ch);
  }
  podarChat() {
    const m = [...this.docs].filter(([ch]) => ch.startsWith("messages/")).sort((a, b) => (a[1].rev < b[1].rev ? -1 : 1));
    for (const [ch] of m.slice(0, Math.max(0, m.length - MAX_CHAT))) { this.esquecer(ch); this.avisar({ tipo: "esqueceu", ch }); }
  }

  /* ---------- Sincronizar ---------- */
  indice() {
    const idx = {};
    const chat = [];
    for (const [ch, r] of this.docs) (ch.startsWith("messages/") ? chat : null)?.push([ch, r.rev]) ?? (idx[ch] = r.rev);
    chat.sort((a, b) => (a[1] < b[1] ? 1 : -1));
    for (const [ch, rev] of chat.slice(0, 60)) idx[ch] = rev;
    return idx;
  }
  /** Ao entrar: conta o que tenho; quem estiver na mesa manda o que falta. */
  oi() { return this.rede.enviar({ t: "oi", de: this.eu, idx: this.indice() }); }

  enviarDocs(chaves, para) {
    const docs = chaves.map(ch => [ch, this.docs.get(ch)]).filter(([, r]) => r);
    for (let i = 0; i < docs.length; i += 4) this.rede.enviar({ t: "docs", de: this.eu, para, docs: docs.slice(i, i + 4) });
  }

  async receber(m) {
    if (!m || m.de === this.eu) return;
    if (m.t === "op") return this.receberOp(m);
    if (m.t === "oi") {
      const meu = this.indice();
      const mandar = Object.keys(meu).filter(ch => !(m.idx[ch] >= meu[ch]));
      const quero = Object.keys(m.idx).filter(ch => !(this.docs.get(ch)?.rev >= m.idx[ch]) && !(ch.startsWith("messages/") && !this.docs.has(ch) && Object.keys(meu).length > 400));
      const jaFoi = new Set();
      this.pedidos.set(m.de, jaFoi);
      // O Mestre responde antes; os outros só mandam o que ninguém mandou
      setTimeout(() => {
        const falta = mandar.filter(ch => !jaFoi.has(ch));
        if (falta.length) this.enviarDocs(falta, m.de);
      }, this.souMestre() ? 50 : 900 + Math.random() * 900);
      if (quero.length) this.rede.enviar({ t: "quero", de: this.eu, para: m.de, chaves: quero });
      return;
    }
    if (m.t === "quero" && m.para === this.eu) return this.enviarDocs(m.chaves, m.de);
    if (m.t === "docs") {
      for (const [ch] of m.docs) this.pedidos.get(m.para)?.add(ch);
      for (const [ch, r] of m.docs) this.receberDoc(ch, r, m.de);
    }
    if (m.t === "socket") this.avisar({ tipo: "socket", canal: m.canal, dados: limparDados(m.dados), de: m.de });
  }

  receberOp(m) {
    const op = limparDados(m.op);
    const ch = chaveDe(op.coll, op.id);
    const atual = this.docs.get(ch);
    if (op.tipo !== "criar" && op.tipo !== "apagar" && (!atual || atual.morto)) {
      if (!atual || atual.rev < m.rev) this.rede.enviar({ t: "quero", de: this.eu, para: m.de, chaves: [ch] });
      return;
    }
    if (atual && atual.rev >= m.rev && (op.tipo === "criar" || op.tipo === "apagar")) return;
    const divergiu = (atual?.rev ?? "") !== (m.antes ?? "");
    this.guardar(ch, atual && atual.rev > m.rev ? atual.rev : m.rev, aplicarOp(atual?.morto ? null : atual?.dados ?? null, op));
    this.avisar({ tipo: "op", op, opcoes: m.opcoes ?? {}, de: m.de, remoto: true });
    if (op.coll === "messages" && op.tipo === "criar") this.podarChat();
    // Duas pessoas mudaram a mesma ficha ao mesmo tempo: o Mestre reenvia a versão final para todos ficarem iguais
    if (divergiu && this.souMestre() && op.tipo !== "criar") this.reenviarFinal(ch);
  }
  reenviarFinal(ch) {
    clearTimeout(this.finais?.get(ch));
    (this.finais ??= new Map()).set(ch, setTimeout(() => {
      const r = this.docs.get(ch);
      if (!r) return;
      r.rev = this.novaRev(r.rev);
      this.salvar(ch);
      this.enviarDocs([ch], "*");
      this.aoGravar?.(ch);
    }, 1500));
  }

  /** Documento inteiro vindo de outra pessoa ou da nuvem. */
  receberDoc(ch, r, de = "nuvem") {
    const atual = this.docs.get(ch);
    if (!r?.rev || (atual && atual.rev >= r.rev)) return false;
    const antes = atual?.morto ? null : atual?.dados ?? null;
    const dados = r.morto ? null : limparDados(r.dados);
    this.guardar(ch, r.rev, dados);
    const [coll, id] = partir(ch);
    this.avisar({ tipo: "cheio", coll, id, antes, dados, de, remoto: true });
    return true;
  }
  novoId() { return randomID(); }
}
