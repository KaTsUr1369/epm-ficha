/** Mensagens entre os jogadores. No Owlbear, pelo canal da sala; fora dele (teste), por BroadcastChannel. */
import { randomID } from "./util.js";

const CANAL = "io.github.katsur1369.epm/rede";
const PEDACO = 11000; // o Owlbear limita cada mensagem a 16 kB

const paraB64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function compactar(texto) {
  const fluxo = new Blob([texto]).stream().pipeThrough(new CompressionStream("gzip"));
  return paraB64(new Uint8Array(await new Response(fluxo).arrayBuffer()));
}
async function abrir(b64) {
  const fluxo = new Blob([deB64(b64)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(fluxo).text();
}

export class Rede {
  constructor({ obr = null, sala = "" }) {
    this.ouvintes = new Set();
    this.partes = new Map();
    this.vistas = new Set();
    this.ultimoPedaco = 0;
    this.aoPerder = null; // uma mensagem não saiu ou não chegou inteira
    this.fila = Promise.resolve();
    this.chegada = Promise.resolve();
    if (obr) {
      this.enviarCru = m => obr.broadcast.sendMessage(CANAL, m, { destination: "REMOTE" });
      obr.broadcast.onMessage(CANAL, ev => this.receber(ev.data));
    } else {
      const bc = new BroadcastChannel(`${CANAL}/${sala}`);
      this.enviarCru = async m => bc.postMessage(m);
      bc.onmessage = ev => this.receber(ev.data);
    }
  }
  ouvir(fn) { this.ouvintes.add(fn); }

  /** Envia em ordem; o que é grande vai compactado e em pedaços. */
  enviar(msg) {
    this.fila = this.fila.then(async () => {
      const texto = JSON.stringify(msg);
      const id = randomID(8);
      // Mede já embrulhada: cada aspas do texto vira duas letras
      const curta = { m: texto, k: id };
      if (new Blob([JSON.stringify(curta)]).size < PEDACO) return this.tentar(curta);
      const b64 = await compactar(texto);
      const n = Math.ceil(b64.length / PEDACO);
      for (let i = 0; i < n; i++) {
        await this.tentar({ id, i, n, p: b64.slice(i * PEDACO, (i + 1) * PEDACO) });
        if (i < n - 1) await new Promise(r => setTimeout(r, 70));
      }
    }).catch(err => { console.warn("EPM | rede", err); this.aoPerder?.(); });
    return this.fila;
  }
  async tentar(m) {
    for (let t = 0; ; t++) {
      try { return await this.enviarCru(m); } catch (err) {
        if (t >= 4) throw err;
        await new Promise(r => setTimeout(r, 400 * 2 ** t));
      }
    }
  }
  receber(d) {
    if (d?.id) this.ultimoPedaco = Date.now();
    // Uma de cada vez: descompactar demora e não pode trocar a ordem das mudanças
    this.chegada = this.chegada.then(async () => {
      if (!d) return;
      let texto = d.m;
      // Sem resposta em 5 s o envio é repetido, mas a primeira pode ter chegado: cada mensagem vale uma vez
      const k = d.k ?? d.id;
      if (k && this.vistas.has(k)) return;
      if (d.id) {
        const g = this.partes.get(d.id) ?? { n: d.n, p: [] };
        clearTimeout(g.t);
        g.t = setTimeout(() => { if (this.partes.delete(d.id)) this.aoPerder?.(); }, 20000);
        g.p[d.i] = d.p;
        this.partes.set(d.id, g);
        if (this.partes.size > 60) this.partes.delete(this.partes.keys().next().value);
        if (g.p.filter(Boolean).length < g.n) return;
        this.partes.delete(d.id);
        clearTimeout(g.t);
        texto = await abrir(g.p.join(""));
      }
      if (k) { this.vistas.add(k); if (this.vistas.size > 500) this.vistas.delete(this.vistas.values().next().value); }
      const msg = JSON.parse(texto);
      for (const fn of this.ouvintes) await fn(msg);
    }).catch(err => console.warn("EPM | mensagem recebida", err));
  }
}
