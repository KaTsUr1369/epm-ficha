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
    // A mesma conta pode estar em dois aparelhos: cada janela tem o seu código
    this.cx = randomID(8);
    this.docs = new Map();
    this.ouvintes = new Set();
    this.aoGravar = null;
    this.aoFalhar = null;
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
      const tx = this.db.transaction("docs", "readwrite"), st = tx.objectStore("docs");
      tx.onabort = () => this.falhouGravar(tx.error);
      for (const ch of chaves) { const r = this.docs.get(ch); if (r) st.put(clonar(r), `${this.sala}|${ch}`); else st.delete(`${this.sala}|${ch}`); }
    } catch (err) { this.falhouGravar(err); }
  }
  /** Disco cheio ou banco fechado pelo navegador: a pessoa precisa saber que não ficou guardado. */
  falhouGravar(err) {
    console.warn("EPM | gravar", err);
    if (this.semBanco) return;
    this.semBanco = true;
    this.aoFalhar?.(err);
  }
  /** Grava já o que está na fila (a página vai fechar). */
  despejar() { this.gravarJa([...this.gravando.keys()]); }
  esquecer(ch) { this.docs.delete(ch); this.salvar(ch); }

  avisar(ev) { for (const fn of this.ouvintes) { try { fn(ev); } catch (err) { console.error("EPM | mudança", err); } } }

  /** Mudança feita aqui: aplica, guarda, manda para a mesa. */
  fazer(op, { opcoes = {} } = {}) {
    const ch = chaveDe(op.coll, op.id);
    const antes = this.docs.get(ch);
    // Mudar o que não existe aqui viraria um "apagado" para a mesa toda
    if (op.tipo !== "criar" && op.tipo !== "apagar" && (!antes || antes.morto)) return;
    // Conversa: sempre depois da última mensagem, senão quem tem o relógio atrasado perde o que escreveu na poda
    const rev = this.novaRev(antes?.rev ?? (op.coll === "messages" ? this.revsChat().at(-1) : ""));
    this.guardar(ch, rev, aplicarOp(antes?.morto ? null : antes?.dados ?? null, op));
    let limpas = {};
    try { limpas = clonar(opcoes) ?? {}; } catch { /* opções que não viram texto ficam só aqui */ }
    this.mandar({ t: "op", op, antes: antes?.rev ?? "", rev, opcoes: limpas });
    this.avisar({ tipo: "op", op, opcoes, de: this.eu, remoto: false });
    this.aoGravar?.(ch);
    if (op.coll === "messages" && op.tipo === "criar") this.podarChat();
  }
  mandar(m) { return this.rede.enviar({ ...m, de: this.eu, cx: this.cx }); }
  /** Documento provisório: aparece aqui já, mas perde para qualquer versão que a mesa tenha. */
  semear(coll, id, dados) {
    this.guardar(chaveDe(coll, id), `${"1".padStart(9, "0")}-${this.eu.slice(0, 6)}`, dados);
    this.avisar({ tipo: "op", op: { tipo: "criar", coll, id, dados }, opcoes: {}, de: this.eu, remoto: false });
  }
  revsChat() { return [...this.docs].filter(([ch]) => ch.startsWith("messages/")).map(([, r]) => r.rev).sort(); }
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
  oi() { return this.mandar({ t: "oi", idx: this.indice() }); }
  /** Alguma mensagem se perdeu (rede caiu, pedaço que não chegou): compara tudo de novo daqui a pouco. */
  reconferir() { clearTimeout(this.tConferir); this.tConferir = setTimeout(async () => { if (!this.livre || (await this.livre())) this.oi(); }, 5000); }

  enviarDocs(chaves, para) {
    const docs = chaves.map(ch => [ch, this.docs.get(ch)]).filter(([, r]) => r);
    for (let i = 0; i < docs.length; i += 4) this.mandar({ t: "docs", para, docs: docs.slice(i, i + 4) });
  }

  async receber(m) {
    if (!m || (m.cx ? m.cx === this.cx : m.de === this.eu)) return;
    const quem = m.cx ?? m.de;
    if (m.t === "op") return this.receberOp(m);
    if (m.t === "oi") {
      const meu = this.indice();
      const mandar = Object.keys(meu).filter(ch => !(m.idx[ch] >= meu[ch]));
      const chat = this.revsChat(), piso = chat.length >= MAX_CHAT ? chat[0] : "";
      const quero = Object.keys(m.idx).filter(ch => !(ch.startsWith("messages/") && m.idx[ch] < piso) && !(this.docs.get(ch)?.rev >= m.idx[ch]) && !(ch.startsWith("messages/") && !this.docs.has(ch) && Object.keys(meu).length > 400));
      const p = { jaFoi: new Set(), quando: 0 };
      this.pedidos.set(quem, p);
      // O Mestre responde antes; os outros só mandam o que ninguém mandou, aos poucos, e esperam quem já está mandando
      const mestre = this.souMestre();
      const mandarFalta = () => {
        const falta = mandar.filter(ch => !p.jaFoi.has(ch));
        if (!falta.length || this.pedidos.get(quem) !== p) return;
        if (mestre) return this.enviarDocs(falta, quem);
        if (Date.now() - p.quando < 5000 || Date.now() - (this.rede.ultimoPedaco ?? 0) < 1500) return setTimeout(mandarFalta, 1000 + Math.random() * 1000);
        const lote = falta.slice(0, 4);
        for (const ch of lote) p.jaFoi.add(ch);
        this.enviarDocs(lote, quem);
        setTimeout(mandarFalta, 300);
      };
      setTimeout(mandarFalta, mestre ? 50 : 900 + Math.random() * 900);
      if (quero.length) this.mandar({ t: "quero", para: quem, chaves: quero });
      return;
    }
    if (m.t === "quero" && m.para === this.cx) return this.enviarDocs(m.chaves, quem);
    if (m.t === "docs") {
      const p = this.pedidos.get(m.para);
      if (p) p.quando = Date.now();
      // Só conta como mandado se for tão novo quanto o que tenho
      for (const [ch, r] of m.docs) if (p && r?.rev >= (this.docs.get(ch)?.rev ?? "")) p.jaFoi.add(ch);
      for (const [ch, r] of m.docs) this.receberDoc(ch, r, this.autor(m));
      if (m.docs.some(([ch]) => ch.startsWith("messages/"))) this.podarChat();
    }
    if (m.t === "socket") this.avisar({ tipo: "socket", canal: m.canal, dados: limparDados(m.dados), de: m.de });
  }

  /** Quem mudou, para os ganchos do módulo. Outra janela da minha conta não sou eu: lá os ganchos já rodaram. */
  autor(m) { return m.de === this.eu ? `${m.de}*` : m.de; }

  receberOp(m) {
    const op = limparDados(m.op);
    const ch = chaveDe(op.coll, op.id);
    const atual = this.docs.get(ch), antes = m.antes ?? "", parcial = op.tipo !== "criar" && op.tipo !== "apagar";
    if (atual?.rev === m.rev) return;
    const pedir = () => this.mandar({ t: "quero", para: m.cx ?? m.de, chaves: [ch] });
    if (parcial && (!atual || atual.morto)) {
      // Quem mudou ainda não sabia que foi apagado: continua apagado, e o aviso vai de novo para todos
      if (atual && atual.rev > antes) this.reenviarFinal(ch);
      else pedir();
      return;
    }
    if (atual && atual.rev >= m.rev && (op.tipo === "criar" || op.tipo === "apagar")) return;
    const divergiu = (atual?.rev ?? "") !== antes;
    // Perdi uma mudança anterior: aplico esta, mas fico com a versão velha e peço a ficha inteira
    const perdi = parcial && antes > atual.rev;
    this.guardar(ch, perdi || (atual && atual.rev > m.rev) ? atual.rev : m.rev, aplicarOp(atual?.morto ? null : atual?.dados ?? null, op));
    this.avisar({ tipo: "op", op, opcoes: m.opcoes ?? {}, de: this.autor(m), remoto: true });
    if (op.coll === "messages" && op.tipo === "criar") this.podarChat();
    if (perdi) return void pedir();
    // Duas pessoas mudaram a mesma ficha ao mesmo tempo: o Mestre reenvia a versão final para todos ficarem iguais
    if (divergiu && op.tipo !== "criar") this.reenviarFinal(ch);
  }
  /** Sem resposta do Mestre (ausente, ou foi ele quem não recebeu), outra pessoa reenvia. */
  reenviarFinal(ch) {
    clearTimeout(this.finais?.get(ch));
    (this.finais ??= new Map()).set(ch, setTimeout(async () => {
      this.finais.delete(ch);
      if (this.livre && !(await this.livre())) return;
      const r = this.docs.get(ch);
      if (!r) return;
      r.rev = this.novaRev(r.rev);
      this.salvar(ch);
      this.enviarDocs([ch], "*");
      this.aoGravar?.(ch);
    }, this.souMestre() ? 1500 : 6000 + Math.random() * 4000));
  }

  /** Documento inteiro vindo de outra pessoa ou da nuvem. */
  receberDoc(ch, r, de = "nuvem") {
    const atual = this.docs.get(ch);
    if (!r?.rev || (atual && atual.rev >= r.rev)) return false;
    clearTimeout(this.finais?.get(ch));
    const antes = atual?.morto ? null : atual?.dados ?? null;
    const dados = r.morto ? null : limparDados(r.dados);
    this.guardar(ch, r.rev, dados);
    const [coll, id] = partir(ch);
    this.avisar({ tipo: "cheio", coll, id, antes, dados, de, remoto: true });
    return true;
  }
  novoId() { return randomID(); }
}
