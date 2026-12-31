/** Cópia na nuvem (opcional): um projeto gratuito do Supabase com a tabela e as funções de banco.sql. */
import { mundo } from "./docs.js";

const FORA = c => c.startsWith("messages/");
export class Nuvem {
  constructor(cfg) { this.cfg = cfg; this.pendentes = new Set(); this.estado = "ligando"; }
  async chamar(fn, corpo) {
    const r = await fetch(`${this.cfg.url.replace(/\/+$/, "")}/rest/v1/rpc/${fn}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: this.cfg.chave, Authorization: `Bearer ${this.cfg.chave}` }, body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}: ${(await r.text()).slice(0, 160)}`);
    return r.status === 204 ? null : r.json();
  }
  /** Traz o que é mais novo lá e manda o que é mais novo aqui. */
  async sincronizar() {
    try {
      const la = new Map(((await this.chamar("epm_indice", { p_mesa: this.cfg.mesa })) ?? []).map(x => [x.chave, x.rev]));
      const { mesa } = mundo;
      const trazer = [...la].filter(([ch, rev]) => !(mesa.docs.get(ch)?.rev >= rev)).map(([ch]) => ch);
      for (let i = 0; i < trazer.length; i += 20) for (const x of (await this.chamar("epm_ler", { p_mesa: this.cfg.mesa, p_chaves: trazer.slice(i, i + 20) })) ?? []) mesa.receberDoc(x.chave, { rev: x.rev, dados: x.dados, morto: x.morto });
      for (const [ch, r] of mesa.docs) if (!FORA(ch) && !(la.get(ch) >= r.rev)) this.pendentes.add(ch);
      await this.mandar();
      this.estado = "ligada"; this.erro = "";
    } catch (err) { this.estado = "erro"; this.erro = err.message; console.warn("EPM | nuvem", err); }
    return this.estado;
  }
  gravar(ch) { if (FORA(ch)) return; this.pendentes.add(ch); this.agendar(2500); }
  /** Falhou: tenta de novo em 30 s, mesmo que ninguém mude mais nada. */
  agendar(ms) { clearTimeout(this.t); this.t = setTimeout(() => { if (mundo.nuvem === this) this.mandar().catch(err => { this.estado = "erro"; this.erro = err.message; console.warn("EPM | nuvem", err); this.agendar(30000); }); }, ms); }
  async mandar() {
    const lista = [...this.pendentes];
    const lotes = [];
    // Até 10 por vez e 3 MB: o banco recusa pedidos grandes demais
    for (let i = 0, tam = Infinity; i < lista.length; i++) {
      const t = JSON.stringify(mundo.mesa.docs.get(lista[i]) ?? "").length;
      if (tam + t > 3e6 || lotes.at(-1).length >= 10) { lotes.push([]); tam = 0; }
      lotes.at(-1).push(lista[i]); tam += t;
    }
    for (const lote of lotes) {
      const docs = lote.map(ch => ({ ch, r: mundo.mesa.docs.get(ch) })).filter(x => x.r).map(({ ch, r }) => ({ chave: ch, rev: r.rev, dados: r.morto ? null : r.dados, morto: !!r.morto }));
      await this.chamar("epm_gravar", { p_mesa: this.cfg.mesa, p_docs: docs });
      for (const { chave, rev } of docs) if (mundo.mesa.docs.get(chave)?.rev === rev) this.pendentes.delete(chave);
    }
    this.estado = "ligada"; this.erro = "";
  }
}
