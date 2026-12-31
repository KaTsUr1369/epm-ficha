/** Tokens do Owlbear ligados às fichas: seleção, alvos, barra de Vida e condições. */
import { mundo, Hooks } from "./docs.js";
import { META, META_BARRA } from "./chaves.js";
import { getProperty, expandObject, aplicarMudanca, debounce } from "./util.js";


class TokenDoc {
  constructor(item) { this.item = item; }
  get id() { return this.item.id; }
  get actorId() { return this.item.metadata[META]?.ator; }
  get actor() { return game.actors.get(this.actorId) ?? null; }
  get name() { return this.item.text?.plainText || this.item.name; }
  get document() { return this; }
  get object() { return { control: () => mundo.obr.player.select([this.id]), center: this.item.position, document: this }; }
  get x() { return this.item.position.x; }
  get y() { return this.item.position.y; }
  get hidden() { return !this.item.visible; }
  get isOwner() { return game.user.isGM || this.item.createdUserId === mundo.eu; }
  get disposition() { return this.actor?.prototypeToken?.disposition ?? 0; }
  get texture() { return { src: this.item.image?.url ?? "" }; }
  get sight() { return { range: Infinity }; }
  get flags() { return this.item.metadata[META]?.flags ?? {}; }
  getFlag(e, k) { return getProperty(this.flags[e], k); }
  async update(mud) {
    const m = expandObject(mud);
    const src = m.texture?.src;
    await mundo.obr.scene.items.updateItems([this.id], itens => { for (const i of itens) {
      if (src && /^https:/.test(src) && i.image) i.image.url = src;
      if (m.flags) { const f = { ...i.metadata[META], flags: { ...i.metadata[META]?.flags } }; f.flags = aplicarMudanca(JSON.parse(JSON.stringify(f.flags)), m.flags); i.metadata[META] = f; }
    } });
    return this;
  }
}

mundo.tokens = new Map();
mundo.selecao = new Set();
let itensCena = [];

const alvoFicha = a => ({ id: a.id, actor: a, name: a.name, get document() { return this; }, get isOwner() { return a.isOwner; }, disposition: a.prototypeToken.disposition, texture: { src: a.img }, object: null });
/** Alvos = fichas marcadas no painel de alvos + tokens selecionados no mapa. */
mundo.alvosAtuais = () => {
  const m = new Map();
  for (const id of mundo.selecao) { const t = mundo.tokens.get(id); if (t?.actor) m.set(t.actor.id, t); }
  for (const id of mundo.alvos) { const a = game.actors.get(id); if (a && !m.has(id)) m.set(id, alvoFicha(a)); }
  return new Set(m.values());
};
export const selecionados = () => [...mundo.selecao].map(id => mundo.tokens.get(id)).filter(t => t?.actor);

export async function ligarToken(itemIds, ator) {
  const lista = [itemIds].flat();
  for (let i = 0; i < lista.length; i++) {
    let a = ator;
    // Criatura em mais de um token: cada token ganha a sua cópia, com a própria Vida
    const usada = [...mundo.tokens.values()].some(t => t.actorId === a.id && !lista.includes(t.id)) || i > 0;
    if (a.type === "npc" && !a.prototypeToken.actorLink && usada) a = await copiarNpc(a);
    await mundo.obr.scene.items.updateItems([lista[i]], itens => { for (const x of itens) x.metadata[META] = { ator: a.id, token: x.id }; });
  }
}
async function copiarNpc(a) {
  const base = a.name.replace(/ \d+$/, "");
  const n = game.actors.filter(x => x.name.replace(/ \d+$/, "") === base).length + 1;
  const d = a.toObject();
  delete d._id;
  d.name = `${base} ${n}`;
  d.system.attributes.hp.value = d.system.attributes.hp.max;
  d.effects = [];
  return Actor.create(d);
}
export const desligarToken = ids => mundo.obr.scene.items.updateItems([ids].flat(), itens => { for (const x of itens) delete x.metadata[META]; });

/* ---------- Barras ---------- */
const NEGATIVAS_FORA = new Set(["dead"]);
function desejo(t) {
  const a = t.actor;
  if (!a || t.item.layer === "ATTACHMENT") return null;
  const modo = game.settings.get("epm-owlbear", a.type === "npc" ? "barraNpc" : "barraPersonagem");
  if (modo === "nao") return null;
  const hp = mundo.vida(a);
  const max = Number(hp.max) || 0;
  const conds = a.effects.filter(e => !e.disabled && !NEGATIVAS_FORA.has([...e.statuses][0])).map(e => e.name);
  return { pct: max ? Math.max(0, Math.min(1, (Number(hp.value) || 0) / max)) : null, conds: conds.slice(0, 3).join(" · ") + (conds.length > 3 ? ` +${conds.length - 3}` : ""), visivel: modo === "todos" && t.item.visible };
}
const corVida = p => (p > 0.5 ? "#6CC08B" : p > 0.25 ? "#E3A13A" : "#E05A4E");

let ocupado = false, denovo = false;
async function atualizarBarras() {
  if (!mundo.obr || !game.users?.activeGM?.isSelf) return;
  if (ocupado) { denovo = true; return; }
  ocupado = true;
  try {
    const { obr, sdk } = mundo;
    if (!(await obr.scene.isReady())) return;
    const barras = new Map(), apagar = [];
    for (const i of itensCena) {
      const m = i.metadata[META_BARRA];
      if (!m) continue;
      const ch = `${i.attachedTo}|${m.parte}`;
      if (m.de !== i.attachedTo || barras.has(ch) || !desejo(mundo.tokens.get(i.attachedTo) ?? { item: {} })) apagar.push(i.id); else barras.set(ch, i);
    }
    const novos = [], mudar = new Map();
    for (const t of mundo.tokens.values()) {
      const d = desejo(t);
      if (!d) continue;
      const v = barras.get(`${t.id}|vida`), f = barras.get(`${t.id}|fundo`), c = barras.get(`${t.id}|cond`);
      if (d.pct !== null && (!v || !f)) {
        if (v) apagar.push(v.id);
        if (f) apagar.push(f.id);
        const b = await obr.scene.items.getItemBounds([t.id]);
        const w = b.width * 0.86, h = Math.max(6, b.width * 0.075), x = b.min.x + b.width * 0.07, y = b.max.y - h * 1.6;
        const forma = (parte, larg, cor, op, z) => sdk.buildShape().shapeType("RECTANGLE").width(larg).height(h).position({ x, y }).fillColor(cor).fillOpacity(op).strokeWidth(parte === "fundo" ? h * 0.16 : 0).strokeColor("#0C1124").strokeOpacity(1)
          .attachedTo(t.id).layer("ATTACHMENT").locked(true).disableHit(true).visible(d.visivel).zIndex(z).disableAutoZIndex(true).disableAttachmentBehavior(["ROTATION", "VISIBLE"]).name("Vida (EPM)").metadata({ [META_BARRA]: { de: t.id, parte, w } }).build();
        novos.push(forma("fundo", w, "#0C1124", 0.85, 1), forma("vida", Math.max(0.5, w * d.pct), corVida(d.pct), 1, 2));
      } else if (d.pct !== null) {
        const larg = Math.max(0.5, v.metadata[META_BARRA].w * d.pct), cor = corVida(d.pct);
        if (Math.abs(v.width - larg) > 0.4 || v.style.fillColor !== cor || v.visible !== d.visivel) mudar.set(v.id, { larg, cor, vis: d.visivel });
        if (f.visible !== d.visivel) mudar.set(f.id, { vis: d.visivel });
      }
      if (d.conds && !c) {
        const b = await obr.scene.items.getItemBounds([t.id]);
        novos.push(sdk.buildLabel().plainText(d.conds).fontSize(18).fontWeight(600).padding(5).fillColor("#EDE6D3").backgroundColor("#10162B").backgroundOpacity(0.88).cornerRadius(6).pointerHeight(0).pointerWidth(0).maxViewScale(1.2).minViewScale(0.4)
          .position({ x: b.center.x, y: b.min.y }).attachedTo(t.id).layer("ATTACHMENT").locked(true).disableHit(true).visible(d.visivel).disableAttachmentBehavior(["ROTATION", "VISIBLE", "SCALE"]).name("Condições (EPM)").metadata({ [META_BARRA]: { de: t.id, parte: "cond" } }).build());
      } else if (c && !d.conds) apagar.push(c.id);
      else if (c && (c.text.plainText !== d.conds || c.visible !== d.visivel)) mudar.set(c.id, { texto: d.conds, vis: d.visivel });
    }
    if (apagar.length) await obr.scene.items.deleteItems(apagar);
    if (mudar.size) await obr.scene.items.updateItems([...mudar.keys()], itens => { for (const i of itens) {
      const m = mudar.get(i.id);
      if (!m) continue;
      i.visible = m.vis;
      if (m.larg !== undefined) { i.width = m.larg; i.style.fillColor = m.cor; }
      if (m.texto !== undefined) i.text.plainText = m.texto;
    } });
    if (novos.length) await obr.scene.items.addItems(novos);
  } catch (err) { console.warn("EPM | barras dos tokens", err); }
  finally { ocupado = false; if (denovo) { denovo = false; agendarBarras(); } }
}
export const agendarBarras = debounce(atualizarBarras, 350);

/** Token copiado no mapa (Ctrl+C / Ctrl+V): criatura ganha ficha própria. */
let copiando = false;
async function tratarCopias() {
  if (copiando || !game.users.activeGM?.isSelf) return;
  copiando = true;
  try {
    for (const t of [...mundo.tokens.values()]) {
      const m = t.item.metadata[META];
      if (!t.actor || !m.token || m.token === t.id) continue;
      if (t.actor.type === "npc" && !t.actor.prototypeToken.actorLink && mundo.tokens.has(m.token)) await ligarToken(t.id, t.actor);
      else await mundo.obr.scene.items.updateItems([t.id], l => { for (const x of l) x.metadata[META] = { ...x.metadata[META], token: x.id }; });
    }
  } catch (err) { console.warn("EPM | cópia de token", err); }
  copiando = false;
}

function lerCena(itens) {
  itensCena = itens;
  mundo.tokens = new Map(itens.filter(i => i.metadata?.[META]?.ator).map(i => [i.id, new TokenDoc(i)]));
  Hooks.callAll("epmTokens");
  tratarCopias();
  agendarBarras();
}
export async function ligarCena() {
  const { obr } = mundo;
  if (!obr) return;
  const ler = async () => lerCena((await obr.scene.isReady()) ? await obr.scene.items.getItems() : []);
  obr.scene.onReadyChange(ler);
  obr.scene.items.onChange(lerCena);
  await ler();
  mundo.selecao = new Set((await obr.player.getSelection()) ?? []);
  obr.player.onChange(p => { mundo.selecao = new Set(p.selection ?? []); Hooks.callAll("epmTokens"); });
  for (const g of ["updateActor", "createActiveEffect", "deleteActiveEffect", "deleteActor", "epmAjuste", "epmPresenca"]) Hooks.on(g, agendarBarras);
}
