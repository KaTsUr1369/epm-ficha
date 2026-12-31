/** Documentos no formato do Foundry (Actor, Item, efeito, chat, combate…) em cima dos dados da mesa. */
import { clonar, eObj, expandObject, soMudancas, diferenca, getProperty, setProperty, randomID, escapar, aplicarMudanca } from "./util.js";
import { Roll } from "./roll.js";

export const mundo = { mesa: null, obr: null, eu: "", alvos: new Set(), pacotes: null };

/* ---------- Hooks ---------- */
const ganchos = new Map();
export const Hooks = {
  on(n, fn, { once = false } = {}) { if (!ganchos.has(n)) ganchos.set(n, []); const id = randomID(6); ganchos.get(n).push({ id, fn, once }); return id; },
  once(n, fn) { return Hooks.on(n, fn, { once: true }); },
  off(n, ref) { ganchos.set(n, (ganchos.get(n) ?? []).filter(g => g.id !== ref && g.fn !== ref)); },
  chamar(n, args, parar) {
    for (const g of [...(ganchos.get(n) ?? [])]) {
      if (g.once) Hooks.off(n, g.id);
      try { if (g.fn(...args) === false && parar) return false; } catch (err) { console.error(`EPM | gancho ${n}`, err); }
    }
    return true;
  },
  callAll(n, ...a) { return Hooks.chamar(n, a, false); },
  call(n, ...a) { return Hooks.chamar(n, a, true); }
};

/* ---------- Coleção (Map que percorre os valores) ---------- */
export class Collection extends Map {
  [Symbol.iterator]() { return this.values(); }
  get contents() { return [...this.values()]; }
  filter(f) { return this.contents.filter(f); }
  find(f) { return this.contents.find(f); }
  map(f) { return this.contents.map(f); }
  some(f) { return this.contents.some(f); }
  every(f) { return this.contents.every(f); }
  reduce(f, i) { return this.contents.reduce(f, i); }
  forEach(f) { this.contents.forEach(f); }
  getName(n) { return this.find(d => d.name === n); }
}

const NIVEIS = { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 };

/* ---------- Base ---------- */
export class Doc {
  static documentName = "Doc";
  static coll = "";
  static embutidos = {};
  constructor(dados = {}, { parent = null, pack = null } = {}) {
    const d = this.constructor.padrao(clonar(dados));
    Object.defineProperties(this, {
      parent: { value: parent, writable: true, enumerable: false },
      pack: { value: pack, writable: true, enumerable: false },
      apps: { value: {}, enumerable: false }
    });
    this.ligar(d);
  }
  static get implementation() { return CONFIG[this.documentName]?.documentClass ?? this; }
  static padrao(d) { d.flags ??= {}; return d; }
  /** Aponta o documento para os dados crus (os mesmos objetos da mesa). */
  ligar(d) {
    Object.defineProperty(this, "_source", { value: d, writable: true, configurable: true, enumerable: false });
    for (const [campo, Classe] of Object.entries(this.constructor.embutidos)) {
      d[campo] ??= [];
      const antiga = this[campo] instanceof Collection ? this[campo] : null;
      const nova = antiga ?? new Collection();
      const ids = new Set(d[campo].map(x => x._id));
      for (const id of [...nova.keys()]) if (!ids.has(id)) nova.delete(id);
      // A ordem segue os dados crus
      const vistos = d[campo].map(x => { const ja = nova.get(x._id); if (ja) { ja.ligar(x); return ja; } const C = Classe(); const n = Object.create(C.prototype); n.nascer(x, this); return n; });
      nova.clear();
      for (const x of vistos) nova.set(x.id, x);
      Object.defineProperty(this, campo, { value: nova, writable: true, configurable: true, enumerable: false });
    }
    this.preparar?.();
  }
  nascer(x, parent) {
    Object.defineProperties(this, { parent: { value: parent, writable: true }, pack: { value: parent?.pack ?? null, writable: true }, apps: { value: {} } });
    this.ligar(this.constructor.padrao(x));
  }
  get documentName() { return this.constructor.documentName; }
  get id() { return this._source._id; }
  get _id() { return this._source._id; }
  get uuid() {
    if (this.parent) return `${this.parent.uuid}.${this.documentName}.${this.id}`;
    return this.pack ? `Compendium.${this.pack}.${this.documentName}.${this.id}` : `${this.documentName}.${this.id}`;
  }
  get name() { return this._source.name ?? ""; }
  get img() { return this._source.img ?? ""; }
  get type() { return this._source.type; }
  get flags() { return this._source.flags; }
  get system() { return this._source.system; }
  get sort() { return this._source.sort ?? 0; }
  get ownership() { return this._source.ownership ?? {}; }
  get folder() { const f = this._source.folder; return f ? (this.pack ? { id: f } : game.folders.get(f) ?? null) : null; }
  get isEmbedded() { return !!this.parent; }
  get limited() { return false; }
  get visible() { return this.testUserPermission(game.user, "LIMITED"); }

  getUserLevel(u) {
    if (this.parent) return this.parent.getUserLevel(u);
    if (u?.isGM) return 3;
    return Math.max(Number(this.ownership.default) || 0, Number(this.ownership[u?.id]) || 0);
  }
  testUserPermission(u, nivel, { exact = false } = {}) {
    const n = typeof nivel === "string" ? NIVEIS[nivel] : nivel;
    return exact ? this.getUserLevel(u) === n : this.getUserLevel(u) >= n;
  }
  canUserModify(u) { return this.testUserPermission(u, "OWNER"); }
  get isOwner() { return !this.pack && this.testUserPermission(game.user, "OWNER"); }
  get hasPlayerOwner() { return !!game.users.some(u => !u.isGM && this.testUserPermission(u, "OWNER")); }

  getFlag(e, k) { return getProperty(this.flags?.[e], k); }
  setFlag(e, k, v) { return this.update({ [`flags.${e}.${k}`]: v }); }
  unsetFlag(e, k) { const p = k.split("."); const u = p.pop(); return this.update({ [["flags", e, ...p, `-=${u}`].join(".")]: null }); }
  toObject() { return clonar(this._source); }
  toJSON() { return this.toObject(); }
  clone(mud = {}, op) { return new this.constructor(aplicarMudanca(this.toObject(), expandObject(mud)), op); }
  updateSource(mud) { aplicarMudanca(this._source, expandObject(mud)); this.ligar(this._source); return mud; }
  /** Dono na mesa: o próprio documento ou o ator que o contém. */
  get raiz() { return this.parent ? this.parent.raiz : this; }
  get campo() { return Object.entries(this.parent?.constructor.embutidos ?? {}).find(([, C]) => C().documentName === this.documentName)?.[0]; }

  async update(mud = {}, opcoes = {}) {
    if (this.parent) { const [r] = await this.parent.updateEmbeddedDocuments(this.documentName, [{ ...mud, _id: this.id }], opcoes); return r ?? this; }
    exigirDono(this);
    const m = expandObject(clonar(mud));
    delete m._id;
    if (this instanceof User) delete m.papel; // o papel vem do Owlbear, não da ficha do usuário
    const N = this.documentName;
    const op = { ...opcoes };
    if (!Hooks.call(`preUpdate${N}`, this, m, op, mundo.eu)) return this;
    const so = soMudancas(this._source, m);
    if (!Object.keys(so).length) return this;
    if (this.pack || !mundo.mesa.ler(this.constructor.coll, this.id)) { aplicarMudanca(this._source, so); this.ligar(this._source); return this; }
    mundo.mesa.fazer({ tipo: "mudar", coll: this.constructor.coll, id: this.id, mud: so }, { opcoes: op });
    return this;
  }
  async delete(opcoes = {}) {
    if (this.parent) { await this.parent.deleteEmbeddedDocuments(this.documentName, [this.id], opcoes); return this; }
    exigirDono(this);
    if (!Hooks.call(`preDelete${this.documentName}`, this, opcoes, mundo.eu)) return this;
    mundo.mesa.fazer({ tipo: "apagar", coll: this.constructor.coll, id: this.id }, { opcoes });
    return this;
  }
  static async create(dados, op = {}) {
    if (Array.isArray(dados)) return this.createDocuments(dados, op);
    if (op.parent) return (await op.parent.createEmbeddedDocuments(this.documentName, [dados], op))[0];
    return (await this.createDocuments([dados], op))[0];
  }
  static async createDocuments(lista, op = {}) {
    if (op.parent) return op.parent.createEmbeddedDocuments(this.documentName, lista, op);
    const out = [];
    for (const x of lista) {
      const d = x instanceof Doc ? x.toObject() : clonar(expandObject(x));
      if (!op.keepId || !d._id) d._id = randomID();
      const C = this.implementation;
      const doc = new C(d, { pack: op.pack ?? null });
      if (op.pack) { mundo.pacotes.get(op.pack)?.por(doc); out.push(doc); continue; }
      this.antesDeCriar?.(doc);
      if (!Hooks.call(`preCreate${this.documentName}`, doc, d, op, mundo.eu)) continue;
      mundo.mesa.fazer({ tipo: "criar", coll: this.coll, id: doc.id, dados: doc._source }, { opcoes: limpaOp(op) });
      out.push(colecao(this.coll).get(doc.id) ?? doc);
    }
    return out;
  }
  static async updateDocuments(lista, op = {}) {
    if (op.parent) return op.parent.updateEmbeddedDocuments(this.documentName, lista, op);
    return Promise.all(lista.map(u => colecao(this.coll).get(u._id)?.update(u, op)));
  }
  static async deleteDocuments(ids, op = {}) {
    if (op.pack) { const p = mundo.pacotes.get(op.pack); for (const id of ids) p?.docs.delete(id); return []; }
    if (op.parent) return op.parent.deleteEmbeddedDocuments(this.documentName, ids, op);
    return Promise.all(ids.map(id => colecao(this.coll).get(id)?.delete(op)));
  }
  static async fromDropData(d) { return d?.uuid ? fromUuid(d.uuid) : d?.data ? new this.implementation(d.data) : null; }

  campoDe(nome) { return Object.entries(this.constructor.embutidos).find(([, C]) => C().documentName === nome)?.[0]; }
  async createEmbeddedDocuments(nome, lista, opcoes = {}) {
    exigirDono(this);
    const emb = this.campoDe(nome);
    const C = this.constructor.embutidos[emb]().implementation;
    const docs = [], novos = [];
    for (const x of lista) {
      const d = x instanceof Doc ? x.toObject() : clonar(expandObject(x));
      if (!opcoes.keepId || !d._id) d._id = randomID();
      const doc = new C(d, { parent: this });
      if (!Hooks.call(`preCreate${nome}`, doc, d, opcoes, mundo.eu)) continue;
      docs.push(doc._source); novos.push(doc);
    }
    if (!docs.length) return [];
    if (!this.naMesa) { this._source[emb].push(...docs); this.ligar(this._source); }
    else mundo.mesa.fazer({ tipo: "embCriar", coll: this.constructor.coll, id: this.id, emb, docs }, { opcoes: limpaOp(opcoes) });
    return docs.map(d => this[emb].get(d._id)).filter(Boolean);
  }
  async updateEmbeddedDocuments(nome, lista, opcoes = {}) {
    exigirDono(this);
    const emb = this.campoDe(nome);
    const muds = [];
    for (const u of lista) {
      const id = u._id ?? u.id, doc = this[emb].get(id);
      if (!doc) continue;
      const m = expandObject(clonar(u));
      delete m._id;
      if (!Hooks.call(`preUpdate${nome}`, doc, m, opcoes, mundo.eu)) continue;
      const so = soMudancas(doc._source, m);
      if (Object.keys(so).length) muds.push({ _id: id, mud: so });
    }
    if (muds.length) {
      if (!this.naMesa) for (const { _id, mud } of muds) aplicarMudanca(this[emb].get(_id)._source, mud);
      else mundo.mesa.fazer({ tipo: "embMudar", coll: this.constructor.coll, id: this.id, emb, muds }, { opcoes: limpaOp(opcoes) });
    }
    return lista.map(u => this[emb].get(u._id ?? u.id)).filter(Boolean);
  }
  async deleteEmbeddedDocuments(nome, ids, opcoes = {}) {
    exigirDono(this);
    const emb = this.campoDe(nome);
    const saem = ids.map(id => this[emb].get(id)).filter(Boolean).filter(d => Hooks.call(`preDelete${nome}`, d, opcoes, mundo.eu));
    if (!saem.length) return [];
    if (!this.naMesa) { this._source[emb] = this._source[emb].filter(x => !ids.includes(x._id)); this.ligar(this._source); }
    else mundo.mesa.fazer({ tipo: "embApagar", coll: this.constructor.coll, id: this.id, emb, ids: saem.map(d => d.id) }, { opcoes: limpaOp(opcoes) });
    return saem;
  }
  get naMesa() { return !this.pack && !!mundo.mesa?.ler(this.constructor.coll, this.id); }

  /* Janelas */
  get sheet() {
    if (this._folha) return this._folha;
    const C = classeDaFicha(this);
    if (!C) return null;
    Object.defineProperty(this, "_folha", { value: new C({ document: this }), writable: true, enumerable: false, configurable: true });
    return this._folha;
  }
  _getSheetClass() { return classeDaFicha(this); }
  render(_f, ctx = {}) { for (const a of Object.values(this.apps)) if (a.rendered) a.render(ctx); }
}
function limpaOp({ parent, pack, ...r }) { return r; }
function exigirDono(doc) {
  if (doc.pack) return;
  const r = doc.raiz;
  if (r instanceof User ? r.id === mundo.eu || game.user.isGM : r.isOwner || r.podeMudar?.()) return;
  throw new Error(`Você não tem permissão para mudar ${doc.name || "isto"}.`);
}
export const fichas = { Actor: [], Item: [], JournalEntry: [] };
function classeDaFicha(doc) {
  const l = (fichas[doc.documentName] ?? []).filter(f => !f.types || f.types.includes(doc.type));
  return l.at(-1)?.classe ?? null;
}

/* ---------- Atores e itens ---------- */
export class ActiveEffect extends Doc {
  static documentName = "ActiveEffect";
  static padrao(d) { d.flags ??= {}; d.statuses = [...(d.statuses ?? [])]; return d; }
  get statuses() { return new Set(this._source.statuses); }
  get disabled() { return !!this._source.disabled; }
  get active() { return !this.disabled; }
  get duration() { return this._source.duration ?? {}; }
  get changes() { return this._source.changes ?? []; }
}

const MOEDA_ITEM = "assets-epm/item.svg";
export class Item extends Doc {
  static documentName = "Item";
  static coll = "items";
  static embutidos = { effects: () => ActiveEffect };
  static padrao(d) {
    d.flags ??= {}; d.name ||= "Item novo"; d.type ||= "loot"; d.img ||= MOEDA_ITEM;
    d.system ??= {}; d.system.description ??= { value: "" };
    if (!["feat", "spell", "class", "subclass", "race", "background"].includes(d.type)) { d.system.quantity ??= 1; d.system.weight ??= { value: 0, units: "kg" }; d.system.container ??= null; }
    if (["weapon", "equipment", "tool"].includes(d.type)) d.system.equipped ??= false;
    if (d.type === "spell") d.system.level ??= 0;
    return d;
  }
  get actor() { return this.parent?.documentName === "Actor" ? this.parent : null; }
  get labels() { return {}; }
  getRollData() { return { ...(this.actor?.getRollData() ?? {}), item: this.system }; }
}

const PADRAO_ATOR = () => ({ attributes: { hp: { value: 0, max: 0, temp: 0, tempmax: 0 } }, traits: { languages: { value: [], custom: "" } }, details: {}, currency: {}, abilities: {} });
export class Actor extends Doc {
  static documentName = "Actor";
  static coll = "actors";
  static embutidos = { items: () => Item, effects: () => ActiveEffect };
  static padrao(d) {
    d.flags ??= {}; d.name ||= "Personagem novo"; d.type ||= "character"; d.img ||= "assets-epm/pessoa.svg";
    d.system = aplicarMudanca(PADRAO_ATOR(), d.system ?? {});
    d.prototypeToken = aplicarMudanca({ name: d.name, actorLink: d.type === "character", disposition: d.type === "character" ? 1 : -1, texture: { src: d.img }, sight: { enabled: false, range: 0 } }, d.prototypeToken ?? {});
    d.ownership ??= { default: 0 };
    return d;
  }
  static antesDeCriar(doc) { if (!game.user.isGM) doc._source.ownership = { ...doc._source.ownership, [mundo.eu]: 3 }; }
  preparar() { Object.defineProperty(this, "statuses", { value: new Set(this.effects.filter(e => !e.disabled).flatMap(e => [...e.statuses])), writable: true, configurable: true, enumerable: false }); }
  get prototypeToken() { return this._source.prototypeToken; }
  get isToken() { return false; }
  get token() { return null; }
  get itemTypes() { return Object.groupBy(this.items.contents, i => i.type); }
  get inCombat() { return !!game.combat?.combatants.some(c => c.actorId === this.id); }
  getRollData() { return { ...this.system, flags: this.flags, name: this.name }; }
  getActiveTokens() { return tokensDe(this); }
  async toggleStatusEffect(id, { active, overlay = false } = {}) {
    const tem = this.effects.filter(e => e.statuses.has(id));
    const ligar = active ?? !tem.length;
    if (!ligar) { if (!tem.length) return undefined; await this.deleteEmbeddedDocuments("ActiveEffect", tem.map(e => e.id)); return false; }
    if (tem.length) return undefined;
    const s = CONFIG.statusEffects.find(x => x.id === id) ?? { id, name: id };
    const [e] = await this.createEmbeddedDocuments("ActiveEffect", [{ name: s.name ?? id, img: s.img ?? "", description: s.description ?? "", statuses: [id], flags: overlay ? { core: { overlay: true } } : {} }]);
    return e;
  }
}

export class Folder extends Doc {
  static documentName = "Folder"; static coll = "folders";
  podeMudar() { return true; }
  get color() { return this._source.color; }
}
export class Macro extends Doc { static documentName = "Macro"; static coll = "macros"; get command() { return this._source.command ?? ""; } podeMudar() { return true; } }
export class JournalEntry extends Doc { static documentName = "JournalEntry"; static coll = "journal"; get pages() { return this._source.pages ?? []; } }
export class RollTable extends Doc { static documentName = "RollTable"; static coll = "tables"; get results() { return this._source.results ?? []; } get formula() { return this._source.formula; } }

export class User extends Doc {
  static documentName = "User"; static coll = "users";
  get isSelf() { return this.id === mundo.eu; }
  get role() { return this._source.papel === "GM" ? 4 : 1; }
  get isGM() { return this._source.papel === "GM"; }
  get active() { return this.isSelf || !!mundo.presentes?.has(this.id); }
  get color() { return this._source.color ?? "#9C8CF0"; }
  get character() { return game.actors.get(this._source.character) ?? null; }
  get targets() { return mundo.alvosAtuais?.() ?? new Set(); }
  getUserLevel(u) { return u?.isGM || u?.id === this.id ? 3 : 1; }
  can() { return true; }
  hasPermission() { return true; }
  async assignHotbarMacro() { return this; }
}

/* ---------- Chat ---------- */
export class ChatMessage extends Doc {
  static documentName = "ChatMessage"; static coll = "messages";
  static padrao(d) { d.flags ??= {}; d.speaker ??= {}; d.rolls = (d.rolls ?? []).map(r => (typeof r === "string" ? r : JSON.stringify(r))); d.whisper = (d.whisper ?? []).map(u => u?.id ?? u); d.timestamp ??= Date.now(); d.author ??= mundo.eu; d.content ??= ""; return d; }
  static antesDeCriar(doc) { doc._source.user = doc._source.author; }
  podeMudar() { return this._source.author === mundo.eu; }
  get content() { return this._source.content; }
  get flavor() { return this._source.flavor ?? ""; }
  get speaker() { return this._source.speaker; }
  get whisper() { return this._source.whisper; }
  get blind() { return !!this._source.blind; }
  get timestamp() { return this._source.timestamp; }
  get rolls() { return this._source.rolls.map(r => Roll.fromData(r)); }
  get isRoll() { return this._source.rolls.length > 0; }
  get author() { return game.users.get(this._source.author) ?? null; }
  get user() { return this.author; }
  get isAuthor() { return this._source.author === mundo.eu; }
  get isOwner() { return this.isAuthor || !!game.user?.isGM; }
  get visible() { return !this.whisper.length || this.isAuthor && !this.blind || this.whisper.includes(mundo.eu); }
  get alias() { return this.speaker.alias || this.author?.name || ""; }
  static getSpeaker({ actor, alias } = {}) { const a = actor ?? null; return { actor: a?.id ?? null, alias: alias ?? a?.name ?? game.user?.name ?? "" }; }
  static getSpeakerActor(s) { return game.actors.get(s?.actor) ?? null; }
  static getWhisperRecipients(n) { return /^(gm|mestre)$/i.test(n) ? game.users.filter(u => u.isGM) : game.users.filter(u => u.name === n); }
  static applyRollMode(d, modo) {
    const gms = game.users.filter(u => u.isGM).map(u => u.id);
    if (modo === "gmroll" || modo === "blindroll") d.whisper = gms;
    if (modo === "selfroll") d.whisper = [mundo.eu];
    if (modo === "blindroll") d.blind = true;
    return d;
  }
}

/* ---------- Combate ---------- */
export class Combatant extends Doc {
  static documentName = "Combatant";
  get actorId() { return this._source.actorId; }
  get tokenId() { return this._source.tokenId ?? null; }
  get actor() { return game.actors.get(this.actorId) ?? null; }
  get name() { return this._source.name || this.actor?.name || "?"; }
  get img() { return this._source.img || this.actor?.img || ""; }
  get token() { const t = mundo.tokens?.get(this.tokenId); return t ?? { object: null, disposition: this.actor?.prototypeToken.disposition, texture: { src: this.img }, name: this.name }; }
  get initiative() { return this._source.initiative ?? null; }
  get defeated() { return !!this._source.defeated; }
  get isDefeated() { return this.defeated; }
  get hidden() { return !!this._source.hidden; }
  get combat() { return this.parent; }
  get isNPC() { return !this.actor?.hasPlayerOwner; }
  get isOwner() { return game.user.isGM || !!this.actor?.isOwner; }
  get players() { return game.users.filter(u => !u.isGM && this.actor?.testUserPermission(u, "OWNER")); }
  getInitiativeRoll(f) { return new Roll(f || "1d20", this.actor?.getRollData() ?? {}); }
}
export class Combat extends Doc {
  static documentName = "Combat"; static coll = "combats";
  static embutidos = { combatants: () => Combatant };
  static padrao(d) { d.flags ??= {}; d.round ??= 0; d.turn ??= null; d.combatants ??= []; return d; }
  podeMudar() { return true; } // jogadores rolam a própria iniciativa e passam o próprio turno
  get round() { return this._source.round; }
  get turn() { return this._source.turn; }
  get started() { return this.round > 0; }
  get active() { return true; }
  get scene() { return null; }
  get turns() { return this.combatants.contents.sort((a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity) || a.name.localeCompare(b.name, "pt-BR") || (a.id < b.id ? -1 : 1)); }
  get combatant() { return this.started ? this.turns[this.turn ?? 0] ?? null : null; }
  get current() { return { round: this.round, turn: this.turn, combatantId: this.combatant?.id ?? null, tokenId: this.combatant?.tokenId ?? null }; }
  async mover(round, turn, direcao) {
    const previous = this.current;
    this.previous = previous;
    return this.update({ round, turn }, { direction: direcao, epmAnterior: previous });
  }
  async startCombat() {
    if (!this.combatants.size) return ui.notifications.warn("Adicione alguém ao combate antes de começar.");
    return this.mover(1, 0, 1); // o gancho combatStart sai em aoMudarMesa, para chegar a todos
  }
  async nextTurn() {
    const t = this.turns;
    if (!this.started) return this.startCombat();
    let i = (this.turn ?? -1) + 1;
    while (i < t.length && t[i].isDefeated) i++;
    if (i >= t.length) return this.nextRound();
    return this.mover(this.round, i, 1);
  }
  async nextRound() { const i = Math.max(0, this.turns.findIndex(c => !c.isDefeated)); return this.mover(this.round + 1, i, 1); }
  async previousTurn() {
    if (!this.started) return this;
    if ((this.turn ?? 0) > 0) return this.mover(this.round, this.turn - 1, -1);
    return this.round > 1 ? this.mover(this.round - 1, Math.max(0, this.turns.length - 1), -1) : this;
  }
  async endCombat() {
    const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Encerrar o combate" }, classes: ["epm-dialogo"], content: "<p>Encerrar o combate e limpar a ordem de turnos?</p>", rejectClose: false });
    return ok ? this.delete() : this;
  }
  async rollInitiative(ids, { formula = null } = {}) {
    const muds = [], rolls = [];
    for (const id of [ids].flat()) {
      const c = this.combatants.get(id);
      if (!c?.isOwner) continue;
      const r = await c.getInitiativeRoll(formula).evaluate();
      muds.push({ _id: id, initiative: r.total });
      rolls.push([c, r]);
    }
    await this.updateEmbeddedDocuments("Combatant", muds, { epmManterVez: true });
    for (const [c, r] of rolls) await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: c.actor }), flavor: `<strong>${escapar(c.name)}: Iniciativa</strong>`, ...(c.hidden ? { whisper: game.users.filter(u => u.isGM).map(u => u.id) } : {}) });
    return this;
  }
  rollNPC() { return this.rollInitiative(this.combatants.filter(c => c.isNPC && c.initiative === null).map(c => c.id)); }
  rollAll() { return this.rollInitiative(this.combatants.filter(c => c.initiative === null).map(c => c.id)); }
  setInitiative(id, v) { return this.updateEmbeddedDocuments("Combatant", [{ _id: id, initiative: v }], { epmManterVez: true }); }
  /** A ordem mudou no meio do combate (iniciativa, alguém entrou ou saiu): a vez continua com a mesma pessoa. */
  async manterVez(fazer, { sempre = true } = {}) {
    const vez = this.combatant, era = this.turn;
    const r = await fazer();
    if (!vez || !this.turns.length) return r;
    const i = this.turns.findIndex(c => c.id === vez.id);
    // Quem estava na vez saiu: assume quem vinha depois (se era o último, começa a rodada seguinte)
    if (i < 0) { if (era >= this.turns.length) await this.nextRound(); return r; }
    // "Atrasar turno" baixa a própria iniciativa: a vez passa para o seguinte, no mesmo lugar da fila
    if (i !== era && (sempre || i < era)) await this.update({ turn: i }, { epmReordem: true });
    return r;
  }
  createEmbeddedDocuments(n, l, op = {}) { return this.manterVez(() => super.createEmbeddedDocuments(n, l, op)); }
  deleteEmbeddedDocuments(n, ids, op = {}) { return this.manterVez(() => super.deleteEmbeddedDocuments(n, ids, op)); }
  updateEmbeddedDocuments(n, l, op = {}) {
    if (!l.some(u => "initiative" in u)) return super.updateEmbeddedDocuments(n, l, op);
    const propria = l.some(u => (u._id ?? u.id) === this.combatant?.id);
    return this.manterVez(() => super.updateEmbeddedDocuments(n, l, op), { sempre: !!op.epmManterVez || !propria });
  }
}

/* ---------- Coleções do mundo ---------- */
export const CLASSES = { actors: Actor, items: Item, messages: ChatMessage, folders: Folder, macros: Macro, journal: JournalEntry, tables: RollTable, users: User, combats: Combat };
const colecoes = Object.fromEntries(Object.keys(CLASSES).map(c => [c, new Collection()]));
export const colecao = c => colecoes[c];

function porNaColecao(coll, dados) {
  const C = CLASSES[coll].implementation;
  const doc = Object.create(C.prototype);
  doc.nascer(dados, null);
  colecoes[coll].set(doc.id, doc);
  return doc;
}
export function carregarColecoes() {
  for (const c of Object.keys(CLASSES)) { colecoes[c].clear(); for (const d of mundo.mesa.todos(c)) { try { porNaColecao(c, d); } catch (err) { console.error("EPM | documento com problema", c, d?._id, err); } } }
}

/** Uma mudança (daqui ou de outra pessoa) virou dado: atualiza os documentos, chama os ganchos e redesenha. */
export function aoMudarMesa(ev) {
  if (ev.tipo === "esqueceu") { const [c, id] = ev.ch.split("/"); colecoes[c]?.delete(id); Hooks.callAll("epmChatPodado", id); return; }
  if (ev.tipo === "socket") return Hooks.callAll("epmSocket", ev);
  const coll = ev.op?.coll ?? ev.coll;
  const id = ev.op?.id ?? ev.id;
  if (coll === "settings") return Hooks.callAll("epmAjuste", id);
  const lista = colecoes[coll];
  if (!lista) return;
  const N = CLASSES[coll].documentName;
  const cru = mundo.mesa.ler(coll, id);
  const op = ev.op ?? { tipo: !ev.antes ? "criar" : !ev.dados ? "apagar" : "cheio" };
  const opcoes = ev.opcoes ?? { epmSincronizar: true };
  let doc = lista.get(id);
  if (op.tipo === "criar") {
    if (doc) { doc.ligar(CLASSES[coll].padrao(cru)); doc.render(false, {}); }
    else { doc = porNaColecao(coll, cru); Hooks.callAll(`create${N}`, doc, opcoes, ev.de); }
    return Hooks.callAll("epmMudou", coll, doc);
  }
  if (!doc) return;
  if (op.tipo === "apagar") {
    lista.delete(id);
    for (const a of Object.values(doc.apps)) a.close?.({ animate: false });
    Hooks.callAll(`delete${N}`, doc, opcoes, ev.de);
    return Hooks.callAll("epmMudou", coll, doc);
  }
  const render = ctx => { if (opcoes.render !== false) doc.render(false, ctx); };
  if (op.tipo === "mudar" || op.tipo === "cheio") {
    const mud = op.tipo === "mudar" ? op.mud : diferenca(ev.antes, ev.dados);
    if (coll === "combats" && opcoes.epmAnterior) doc.previous = opcoes.epmAnterior;
    const comecou = coll === "combats" && op.tipo === "mudar" && !doc.previous?.round && opcoes.epmAnterior && mud.round === 1;
    doc.ligar(CLASSES[coll].padrao(cru));
    // Fila reordenada: ninguém terminou nem começou turno
    Hooks.callAll(`update${N}`, doc, opcoes.epmReordem ? {} : mud, opcoes, ev.de);
    // O Mestre começa o combate, mas quem dispara os gatilhos da ficha é o jogador dono: todos precisam saber
    if (comecou) Hooks.callAll("combatStart", doc, { round: 1, turn: 0 });
    render({ renderContext: `update${N}`, renderData: mud });
    if (op.tipo === "cheio") for (const it of doc.items ?? []) it.render(false, {});
  } else {
    const C = CLASSES[coll].embutidos[op.emb]();
    const E = C.documentName;
    const saem = op.tipo === "embApagar" ? op.ids.map(i => doc[op.emb].get(i)).filter(Boolean) : [];
    doc.ligar(cru);
    if (op.tipo === "embCriar") for (const d of op.docs) Hooks.callAll(`create${E}`, doc[op.emb].get(d._id), opcoes, ev.de);
    if (op.tipo === "embMudar") for (const { _id, mud } of op.muds) { const f = doc[op.emb].get(_id); if (f) { Hooks.callAll(`update${E}`, f, mud, opcoes, ev.de); if (opcoes.render !== false) f.render(false, { renderContext: `update${E}`, renderData: mud }); } }
    for (const f of saem) { for (const a of Object.values(f.apps)) a.close?.({ animate: false }); Hooks.callAll(`delete${E}`, f, opcoes, ev.de); }
    render({ renderContext: `${{ embCriar: "create", embMudar: "update", embApagar: "delete" }[op.tipo]}${E}` });
  }
  Hooks.callAll("epmMudou", coll, doc);
}

/* ---------- Compêndios (montados aqui, a partir das listas do módulo) ---------- */
export class Pacote {
  constructor({ id, titulo, tipo }) { this.collection = id; this.title = titulo; this.documentName = tipo; this.docs = new Collection(); this.pastas = []; this.metadata = { id, name: id.split(".")[1], label: titulo, type: tipo, packageType: "world" }; this.locked = false; this.visible = true; }
  por(doc) { this.docs.set(doc.id, doc); }
  get index() { return this.docs; }
  get size() { return this.docs.size; }
  get folders() { const m = new Map(this.pastas.map(f => [f._id, { id: f._id, name: f.name }])); for (const f of this.pastas) m.get(f._id).folder = m.get(f.folder) ?? null; return [...m.values()]; }
  async getIndex() { return (this._indice ??= new Collection(this.docs.contents.map(d => [d.id, { _id: d.id, uuid: d.uuid, name: d.name, img: d.img, type: d.type, folder: d._source.folder ?? null, flags: d.flags, system: d.system }]))); }
  async getDocuments() { return this.docs.contents; }
  async getDocument(id) { return this.docs.get(id) ?? null; }
  async configure() { return this; }
  async setFolder() { return this; }
  render() { Hooks.callAll("epmAbrirPacote", this); return this; }
}

/* ---------- UUID ---------- */
export function fromUuidSync(uuid) {
  if (typeof uuid !== "string" || !uuid) return null;
  let p = uuid.split(".");
  let doc;
  if (p[0] === "Compendium") {
    const pac = mundo.pacotes?.get(`${p[1]}.${p[2]}`);
    p = p.slice(3);
    doc = pac?.docs.get(p.length > 1 ? p[1] : p[0]) ?? null;
    p = p.slice(p.length > 1 ? 2 : 1);
  } else {
    const C = Object.values(CLASSES).find(c => c.documentName === p[0]);
    if (!C) return null;
    doc = colecoes[C.coll].get(p[1]) ?? null;
    p = p.slice(2);
  }
  while (doc && p.length > 1) { const campo = doc.campoDe(p[0]); doc = campo ? doc[campo].get(p[1]) ?? null : null; p = p.slice(2); }
  return doc;
}
export const fromUuid = async uuid => fromUuidSync(uuid);

const tokensDe = ator => [...(mundo.tokens?.values() ?? [])].filter(t => t.actorId === ator.id);
export { setProperty, eObj };
