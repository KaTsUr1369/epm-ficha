/** Entrada: conecta no Owlbear, monta o que o módulo espera do Foundry e liga o módulo epm-ficha original. */
import OBR, * as sdk from "@owlbear-rodeo/sdk";
import * as U from "./util.js";
import { Rede } from "./rede.js";
import { Mesa } from "./mesa.js";
import { Roll } from "./roll.js";
import * as D from "./docs.js";
import * as A from "./apps.js";
import * as Tk from "./tokens.js";
import * as Tela from "./ui.js";
import { NS } from "./chaves.js";
import { SCRIPTS, VERSAO_MODULO, VERSAO } from "virtual:lista";

const { mundo, Hooks, Collection } = D;
const MODULO = "epm-ficha";
const etapa = t => { const e = document.getElementById("epm-carregando-texto"); if (e) e.textContent = t; };

/* ---------- Quem sou e em que sala ---------- */
async function conectar() {
  const q = new URLSearchParams(location.search);
  if (OBR.isAvailable) {
    await new Promise(ok => OBR.onReady(ok));
    const [nome, cor, papel] = await Promise.all([OBR.player.getName(), OBR.player.getColor(), OBR.player.getRole()]);
    mundo.obr = OBR; mundo.sdk = sdk; A.FilePicker.obr = OBR;
    return { id: OBR.player.id, nome, cor, papel, sala: OBR.room.id };
  }
  // Fora do Owlbear: mesa local, para experimentar (?sala=x&papel=PLAYER&nome=Ana)
  let id = q.get("id") ?? sessionStorage.getItem("epm-id");
  if (!id) { id = U.randomID(); sessionStorage.setItem("epm-id", id); }
  return { id, nome: q.get("nome") ?? "Mestre", cor: "#9C8CF0", papel: q.get("papel") === "PLAYER" ? "PLAYER" : "GM", sala: q.get("sala") ?? "teste" };
}

/* ---------- Configurações ---------- */
const ajustes = {
  settings: new Map(), menus: new Map(),
  register(ns, key, d) { this.settings.set(`${ns}.${key}`, { scope: "client", ...d, ns, key }); },
  registerMenu(ns, key, d) { this.menus.set(`${ns}.${key}`, d); },
  get(ns, key) {
    const s = this.settings.get(`${ns}.${key}`);
    if (!s) { if (ns === "core") return undefined; throw new Error(`Configuração ${ns}.${key} não registrada`); }
    let v;
    if (s.scope === "world") v = mundo.mesa.ler("settings", `${ns}.${key}`)?.valor;
    else { try { const t = localStorage.getItem(`epm:${ns}.${key}`); v = t === null ? undefined : JSON.parse(t); } catch { v = undefined; } }
    if (v === undefined || v === null) v = s.default;
    return v && typeof v === "object" ? U.clonar(v) : v;
  },
  async set(ns, key, valor) {
    const s = this.settings.get(`${ns}.${key}`);
    if (!s) throw new Error(`Configuração ${ns}.${key} não registrada`);
    if (s.scope === "world") {
      if (!game.user.isGM) throw new Error("Só o Mestre muda essa opção.");
      const id = `${ns}.${key}`;
      mundo.mesa.fazer({ tipo: "criar", coll: "settings", id, dados: { _id: id, valor: U.clonar(valor) } });
    } else { try { localStorage.setItem(`epm:${ns}.${key}`, JSON.stringify(valor)); } catch { /* sem armazenamento */ } s.onChange?.(valor); }
    return valor;
  }
};
Hooks.on("epmAjuste", id => { const s = ajustes.settings.get(id); if (s) s.onChange?.(ajustes.get(s.ns, s.key)); Hooks.callAll("updateSetting", { key: id }); });

/* ---------- O "Foundry" ---------- */
let modelosProntos = Promise.resolve();
function montarFoundry(eu) {
  const utils = {
    randomID: U.randomID, getProperty: U.getProperty, setProperty: U.setProperty, hasProperty: U.hasProperty, deepClone: v => (v && typeof v === "object" ? structuredCloneSeguro(v) : v), duplicate: U.clonar,
    expandObject: U.expandObject, flattenObject: U.flattenObject, mergeObject: U.mergeObject, diffObject: U.soMudancas, escapeHTML: U.escapar, debounce: U.debounce, fromUuid: D.fromUuid, fromUuidSync: D.fromUuidSync,
    isEmpty: v => v === undefined || v === null || (typeof v === "object" && !Object.keys(v).length), objectsEqual: U.iguais, getType: v => (v === null ? "null" : Array.isArray(v) ? "Array" : typeof v), Collection,
    isNewerVersion: (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; }
  };
  const colecoes = { actors: D.colecao("actors"), items: D.colecao("items"), users: D.colecao("users"), messages: D.colecao("messages"), folders: D.colecao("folders"), macros: D.colecao("macros"), journal: D.colecao("journal"), tables: D.colecao("tables"), combats: D.colecao("combats") };
  Object.defineProperty(colecoes.users, "activeGM", { get() { const janela = u => u.isSelf || !!mundo.comJanela?.has(u.id);
    return this.filter(u => u.active && u.isGM).sort((a, b) => janela(b) - janela(a) || (a.id < b.id ? -1 : 1))[0] ?? null; } });
  Object.defineProperty(colecoes.users, "current", { get() { return this.get(eu.id); } });
  mundo.pacotes = new Collection();

  const ouvintes = new Map();
  const game = {
    ...colecoes, settings: ajustes, packs: mundo.pacotes, scenes: new Collection(), userId: eu.id, ready: false, version: "13.351", release: { generation: 13 },
    system: { id: "dnd5e", version: "5.0.0" }, world: { id: mundo.sala, title: "Mesa EPM" },
    modules: new Collection([[MODULO, { id: MODULO, active: true, version: VERSAO_MODULO, title: "Ficha EPM" }]]),
    i18n: { lang: "pt-BR", localize: t => t, format: t => t, has: () => false },
    keyboard: { downKeys: new Set(), isModifierActive: () => false },
    get user() { return colecoes.users.get(eu.id); },
    get combat() { return colecoes.combats.contents[0] ?? null; },
    time: {
      get worldTime() { return Number(ajustes.get("epm-owlbear", "tempo")) || 0; },
      async advance(s) { await ajustes.set("epm-owlbear", "tempo", this.worldTime + s); return this.worldTime; }
    },
    socket: {
      on: (c, fn) => { if (!ouvintes.has(c)) ouvintes.set(c, new Set()); ouvintes.get(c).add(fn); },
      off: (c, fn) => ouvintes.get(c)?.delete(fn),
      emit: (c, d) => mundo.rede.enviar({ t: "socket", de: eu.id, canal: c, dados: d })
    }
  };
  Hooks.on("epmSocket", ev => { for (const fn of ouvintes.get(ev.canal) ?? []) { try { fn(ev.dados, ev.de); } catch (err) { console.error("EPM | socket", err); } } });
  Object.defineProperty(colecoes.combats, "active", { get() { return game.combat; } });

  const CONFIG = {
    Actor: { documentClass: D.Actor, sheetClasses: {} }, Item: { documentClass: D.Item, sheetClasses: {} }, ActiveEffect: { documentClass: D.ActiveEffect }, ChatMessage: { documentClass: D.ChatMessage }, Combat: { documentClass: D.Combat }, Combatant: { documentClass: D.Combatant },
    statusEffects: [{ id: "dead", name: "Morto", img: "assets-epm/caveira.svg" }], specialStatusEffects: { DEFEATED: "dead" }, sounds: { dice: "" }, Dice: { rolls: [Roll] }, ui: {}, queries: {}
  };
  const DocumentSheetConfig = { registerSheet(C, _ns, classe, { types, makeDefault = true } = {}) { D.fichas[C.documentName]?.push({ classe, types }); }, unregisterSheet() {} };
  const foundry = {
    utils, documents: { Actor: D.Actor, Item: D.Item, Folder: D.Folder, collections: {} }, dice: { Roll }, CONST: {},
    applications: {
      instances: A.instancias,
      api: { ApplicationV2: A.ApplicationV2, DialogV2: A.DialogV2, DocumentSheetV2: A.DocumentSheetV2, HandlebarsApplicationMixin: A.HandlebarsApplicationMixin },
      sheets: { ActorSheetV2: A.ActorSheetV2, ItemSheetV2: A.ItemSheetV2 },
      apps: { DocumentSheetConfig, FilePicker: A.FilePicker, ImagePopout: A.ImagePopout },
      handlebars: { renderTemplate: A.renderTemplate, loadTemplates: a => (modelosProntos = A.loadTemplates(a)) },
      ux: { TextEditor: A.TextEditor, FormDataExtended: A.FormDataExtended }, elements: { HTMLProseMirrorElement: A.TextoRico }
    }
  };
  Object.assign(globalThis, {
    game, foundry, CONFIG, Hooks, Handlebars: A.Handlebars, Roll, Actor: D.Actor, Item: D.Item, ActiveEffect: D.ActiveEffect, ChatMessage: D.ChatMessage, Folder: D.Folder, Macro: D.Macro, JournalEntry: D.JournalEntry, Combat: D.Combat, Combatant: D.Combatant,
    fromUuid: D.fromUuid, fromUuidSync: D.fromUuidSync, TextEditor: A.TextEditor, FilePicker: A.FilePicker, FormDataExtended: A.FormDataExtended,
    CONST: { TOKEN_DISPLAY_MODES: { NONE: 0, CONTROL: 10, OWNER_HOVER: 20, HOVER: 30, OWNER: 40, ALWAYS: 50 }, TOKEN_DISPOSITIONS: { HOSTILE: -1, NEUTRAL: 0, FRIENDLY: 1 }, DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 } },
    getDocumentClass: n => CONFIG[n]?.documentClass ?? Object.values(D.CLASSES).find(c => c.documentName === n),
    ui: { notifications: Tela.notifications, windows: {}, activeWindow: null },
    canvas: { get tokens() { const controlled = Tk.selecionados(); return { controlled, placeables: [...mundo.tokens.values()], get: id => mundo.tokens.get(id) }; }, scene: null, ready: false, animatePan: () => null }
  });
  D.Actor.prototype.applyActiveEffects ??= () => {};
  class Diario extends A.DocumentSheetV2 {
    static DEFAULT_OPTIONS = { classes: ["epm-diario"], tag: "div", window: { resizable: true }, position: { width: 860, height: 760 } };
    async _renderHTML(_c, op) {
      const p = this.document.pages; this.pg = op.pageId ?? this.pg ?? p[0]?._id;
      const at = p.find(x => x._id === this.pg) ?? p[0];
      return `<nav>${p.map(x => `<button type="button" data-pg="${x._id}" class="${x === at ? "ativa" : ""}">${U.escapar(x.name)}</button>`).join("")}</nav><article>${await A.TextEditor.enrichHTML(at?.text?.content ?? "")}</article>`;
    }
    async _onFirstRender(c, o) { await super._onFirstRender(c, o); this.element.addEventListener("click", ev => { const b = ev.target.closest("[data-pg]"); if (b) { this.pg = b.dataset.pg; this.render(true); } }); }
  }
  D.fichas.JournalEntry.push({ classe: Diario });
}
function structuredCloneSeguro(v) { try { return structuredClone(v); } catch { return U.clonar(v); } }

/* ---------- Compêndios ---------- */
const importar = arq => import(new URL(`modules/${MODULO}/scripts/${arq}`, document.baseURI).href);
async function montarPacotes() {
  const [C, I, E] = await Promise.all([importar("compendio-classes.mjs"), importar("compendio-itens.mjs"), importar("conteudo-epm.mjs")]);
  const por = (id, titulo, tipo, { pastas = [], docs = [], itens }) => {
    const p = new D.Pacote({ id, titulo, tipo }), Classe = { Item: D.Item, Actor: D.Actor, JournalEntry: D.JournalEntry, RollTable: D.RollTable }[tipo];
    p.pastas = pastas;
    for (const d of itens ?? docs) p.por(new Classe(d, { pack: id }));
    mundo.pacotes.set(id, p);
  };
  por(C.ID_PACOTE, "EPM · Arquétipos e Classes", "Item", C.documentosDoCompendio());
  por(I.ID_PACOTE_ITENS, "EPM · Itens", "Item", I.documentosItens({}));
  return async () => {
    const leia = await fetch(`modules/${MODULO}/README.md`).then(r => (r.ok ? r.text() : "")).catch(() => "");
    const partes = [["habilidades", E.documentosHabilidades], ["melhorias", E.documentosMelhorias], ["receitas", E.documentosReceitas], ["manual", () => E.documentosManual(leia)], ...(game.user.isGM ? [["npcs", E.documentosNpcs], ["loot", E.documentosLoot]] : [])];
    for (const [k, fn] of partes) {
      try { const r = await fn(); por(`world.${E.PACOTES[k].nome}`, E.PACOTES[k].rotulo, E.PACOTES[k].tipo, r); } catch (err) { console.warn("EPM | conteúdo", k, err); }
      await new Promise(r => setTimeout(r, 10));
    }
  };
}

/* ---------- Imagens que só existem no Foundry ---------- */
const TROCAS = [[/mystery-man|statue|portrait|creature/, "pessoa"], [/sword|weapon|combat|dagger|axe/, "arma"], [/shield|armor|equipment/, "escudo"], [/book|scroll|document/, "livro"], [/clockwork|cog|tool|gear/, "engrenagem"], [/explosion|fire|bomb/, "explosao"], [/bag|container|chest/, "bolsa"], [/potion|consumable|tankard/, "pocao"], [/skull|dead/, "caveira"], [/magic|aura|daze|upgrade|spell|star/, "magia"]];
addEventListener("error", ev => {
  const im = ev.target;
  if (!(im instanceof HTMLImageElement) || im.dataset.epmTrocada) return;
  im.dataset.epmTrocada = "1";
  const pessoa = /retrato/i.test(im.alt + im.className) || im.closest('[data-arrastar="Actor"],.lat-combatente,.message-header,.lat-alvo,.epm-escolha-ator');
  im.src = pessoa ? "assets-epm/pessoa.svg" : `assets-epm/${TROCAS.find(([re]) => re.test(im.getAttribute("src") ?? ""))?.[1] ?? "item"}.svg`;
}, true);

/* ---------- Ligar tudo ---------- */
async function iniciar() {
  etapa("Conectando à sala…");
  const eu = await conectar();
  mundo.eu = eu.id; mundo.sala = eu.sala; mundo.versao = VERSAO; mundo.presentes = new Set([eu.id]);
  navigator.locks?.request(`epm-janela-${eu.sala}`, { mode: "shared" }, () => new Promise(() => {}));

  mundo.rede = new Rede({ obr: mundo.obr, sala: eu.sala });
  mundo.mesa = new Mesa({ sala: eu.sala, rede: mundo.rede, eu: eu.id, souMestre: () => papel() === "GM" });
  let papelAtual = eu.papel;
  const papel = () => papelAtual;
  await mundo.mesa.abrir();
  addEventListener("pagehide", () => { mundo.mesa.despejar(); new BroadcastChannel("epm-pedido").postMessage({ acao: "saiu", sala: eu.sala }); });
  mundo.rede.aoPerder = () => mundo.mesa.reconferir();
  addEventListener("online", () => mundo.mesa.reconferir());
  mundo.mesa.aoFalhar = () => Tela.notifications.error("O navegador não conseguiu guardar as fichas (sem espaço?). Baixe uma cópia de segurança na aba Mesa antes de fechar.", { permanent: true });

  montarFoundry(eu);
  ajustes.register("epm-owlbear", "tempo", { scope: "world", type: Number, default: 0, onChange: () => Hooks.callAll("updateWorldTime", game.time.worldTime, 0) });
  ajustes.register("core", "rollMode", { scope: "client", type: String, default: "publicroll" });
  const barra = { todos: "Todos veem", mestre: "Só o Mestre vê", nao: "Não mostrar" };
  ajustes.register("epm-owlbear", "barraPersonagem", { name: "Barra de Vida e condições nos tokens de personagens", hint: "Aparece no mapa, em volta do token ligado a uma ficha.", scope: "world", config: true, type: String, choices: barra, default: "todos" });
  ajustes.register("epm-owlbear", "barraNpc", { name: "Barra de Vida e condições nos tokens de NPCs", hint: "", scope: "world", config: true, type: String, choices: barra, default: "mestre" });

  // Presença e cadastro de quem joga
  const cadastrar = () => {
    const velho = mundo.mesa.ler("users", eu.id), novo = { name: eu.nome, papel: papelAtual, color: eu.cor };
    // Navegador novo: a mesa pode já conhecer esta pessoa (com o personagem dela); o cadastro daqui não passa por cima
    if (!velho) mundo.mesa.semear("users", eu.id, { _id: eu.id, flags: {}, ...novo });
    else { const m = U.soMudancas(velho, novo); if (Object.keys(m).length) mundo.mesa.fazer({ tipo: "mudar", coll: "users", id: eu.id, mud: m }); }
  };
  D.carregarColecoes();
  mundo.mesa.ouvintes.add(D.aoMudarMesa);
  cadastrar();
  mundo.mesa.ouvintes.add(ev => { if (ev.tipo === "cheio" && ev.coll === "users" && ev.id === eu.id) cadastrar(); });
  if (mundo.obr) {
    const gente = l => { mundo.presentes = new Set([eu.id, ...l.map(p => p.id)]); mundo.comJanela = new Set(l.filter(p => p.metadata?.[`${NS}/janela`]).map(p => p.id)); Hooks.callAll("epmPresenca"); };
    // Conta para os outros que a janela está carregada: com dois Mestres, quem está só com a sala aberta não cuida das automações
    // (quem desmarca é a página de fundo: uma janela que está fechando não consegue mais falar com o Owlbear)
    OBR.player.setMetadata({ [`${NS}/janela`]: true }).catch(() => null);
    gente(await OBR.party.getPlayers());
    OBR.party.onChange(gente);
    OBR.player.onChange(p => { if (p.role !== papelAtual) { papelAtual = p.role; cadastrar(); setTimeout(() => location.reload(), 400); } else if (p.name !== eu.nome || p.color !== eu.cor) { eu.nome = p.name; eu.cor = p.color; cadastrar(); } });
    const lerNuvem = m => Tela.usarNuvem(m[`${NS}/nuvem`]);
    etapa("Buscando as fichas da mesa…");
    await Promise.race([lerNuvem(await OBR.room.getMetadata()), new Promise(r => setTimeout(r, 8000))]);
    OBR.room.onMetadataChange(lerNuvem);
  } else {
    const bc = new BroadcastChannel(`epm-presenca-${eu.sala}`);
    const vistos = new Map();
    bc.onmessage = ev => { const novo = !vistos.has(ev.data); vistos.set(ev.data, Date.now()); if (novo) bc.postMessage(eu.id); contar(); };
    const contar = () => { mundo.presentes = new Set([eu.id, ...[...vistos].filter(([, q]) => Date.now() - q < 7000).map(([i]) => i)]); Hooks.callAll("epmPresenca"); };
    bc.postMessage(eu.id); setInterval(() => { bc.postMessage(eu.id); contar(); }, 2500);
    const n = localStorage.getItem(`epm-nuvem-${eu.sala}`); if (n) await Tela.usarNuvem(JSON.parse(n));
  }
  mundo.mesa.oi();
  await new Promise(r => setTimeout(r, mundo.presentes.size > 1 ? (mundo.mesa.docs.size > 3 ? 700 : 2500) : 150));

  etapa("Carregando as regras do EPM…");
  await importar("main.mjs");
  await Promise.all(SCRIPTS.map(s => importar(s).catch(err => console.warn("EPM | arquivo", s, err))));
  await new Promise(r => setTimeout(r));
  Hooks.callAll("init");
  await new Promise(r => setTimeout(r, 20));
  await modelosProntos;
  Hooks.callAll("setup");
  const { estadoAtor } = await importar("mecanicas.mjs");
  // Vida com os bônus do EPM (o máximo da ficha, não só o campo cru)
  mundo.vida = a => { try { const r = a.flags?.[MODULO]?.pericias || a.flags?.[MODULO]?.atributos ? estadoAtor(a).ficha.recursos.pv : null; if (r) return { value: Number(r.value) || 0, max: Number(r.max) || 0 }; } catch (err) { console.warn("EPM | Vida", err); } const h = a.system.attributes.hp; return { value: Number(h.value) || 0, max: Number(h.max) || 0 }; };
  etapa("Montando o conteúdo…");
  const resto = await montarPacotes();
  Tela.montarTela();
  game.ready = true;
  Hooks.callAll("ready");
  document.getElementById("epm-carregando").remove();
  document.body.classList.add("epm-pronto");

  if (mundo.obr) { Tela.aplicarTamanho().catch(() => null); await Tk.ligarCena().catch(err => console.warn("EPM | cena", err)); }
  const canal = new BroadcastChannel("epm-pedido");
  canal.onmessage = ev => { if (ev.data?.itens) Tela.atenderPedido(ev.data).catch(err => ui.notifications.error(err.message)); };
  let p = null; try { p = JSON.parse(localStorage.getItem("epm-pedido")); } catch { /* nenhum */ }
  if (p) await Tela.atenderPedido(p).catch(err => ui.notifications.error(err.message));
  else if (game.user.character?.isOwner) game.user.character.sheet.render(true);
  resto().then(() => { Hooks.callAll("epmMudou", "journal"); globalThis.epmPronto = true; });
}
iniciar().catch(err => {
  console.error("EPM | não abriu", err);
  const e = document.getElementById("epm-carregando");
  if (e) { e.classList.add("erro"); etapa(`Não consegui abrir: ${err.message}. Recarregue a página; se repetir, copie esta mensagem.`); }
});
