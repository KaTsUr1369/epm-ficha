/**
 * Painel do grupo (só o Mestre): Vida, Mana, Estamina, Sanidade, CA, Exaustão e condições de todos
 * numa janela só (com qualquer ator adicionado à mão ou arrastado), e "Dar aos marcados" para entregar PEv, PT e PH de uma vez.
 */
import { FLAG, CAMINHO, RECURSOS } from "./config.mjs";
import * as GS from "./grupos-separados.mjs";
import { int } from "./data.mjs";
import { lerAtor } from "./context.mjs";
import { listaPericias } from "./settings.mjs";
import { escapar } from "./helpers.mjs";

const { HandlebarsApplicationMixin, ApplicationV2 } = foundry.applications.api;
const P = `flags.${FLAG}`;

export class PainelGrupo extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this._marcados = null;
    this._todos = false;
  }

  static DEFAULT_OPTIONS = {
    id: "epm-painel-grupo",
    classes: ["epm", "epm-grupo"],
    window: { title: "Painel do grupo (EPM)", icon: "fa-solid fa-people-group", resizable: true },
    position: { width: 780, height: 640 },
    actions: {
      abrirFicha: function (ev, alvo) { game.actors.get(alvo.dataset.id)?.sheet?.render(true); },
      darPontos: function () { return this._darPontos(); },
      marcarTodos: function () { this._marcados = new Set(this._atores().map(a => a.id)); this.render(); },
      desmarcarTodos: function () { this._marcados = new Set(); this.render(); },
      adicionarAtor: function () { return this._escolherAtor(); },
      tirarAtor: function (ev, alvo) { return this._tirar(alvo.dataset.id); },
      escolherGrupo: function (ev, alvo) { this._grupoAtivo = alvo.dataset.grupo ?? ""; this._marcados = null; this.render(); },
      novoGrupo: async function () { const id = await GS.novoGrupo([...(this._marcados ?? [])]); if (id) { this._grupoAtivo = id; this._marcados = null; this.render(); } },
      renomearGrupo: async function (ev, alvo) { await GS.renomearGrupo(alvo.dataset.grupo); this.render(); },
      apagarGrupo: async function (ev, alvo) { await GS.apagarGrupo(alvo.dataset.grupo); this._grupoAtivo = ""; this.render(); }
    }
  };

  static PARTS = { corpo: { template: `${CAMINHO}/grupo.hbs`, scrollable: [".epm-grupo-lista"] } };

  /** Mesma lista do grupo do Escudo: fichas adicionadas à mão e personagens de jogador tirados. */
  _cfg() {
    const c = game.settings.get(FLAG, "escudoGrupo") ?? {};
    return { ...c, extras: Array.isArray(c.extras) ? [...c.extras] : [], fora: Array.isArray(c.fora) ? [...c.fora] : [] };
  }

  _atores() { return GS.filtrarGrupo(this._atoresTodos(), this._cfg(), this._grupoAtivo ?? ""); }

  _atoresTodos() {
    const { extras, fora } = this._cfg();
    const base = game.actors.filter(a => a.type === "character" && (this._todos || a.hasPlayerOwner) && !fora.includes(a.id));
    const mais = extras.map(id => game.actors.get(id)).filter(a => a && !base.includes(a));
    return [...base, ...mais].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  async _incluir(actor) {
    if (!actor || actor.pack) return ui.notifications.warn("Só fichas do mundo (da aba Atores) entram no grupo.");
    const cfg = this._cfg();
    cfg.fora = cfg.fora.filter(id => id !== actor.id);
    if (!cfg.extras.includes(actor.id)) cfg.extras.push(actor.id);
    const ativo = this._grupoAtivo ?? "";
    if (ativo && ativo !== "-sem") cfg.grupos = GS.lerGrupos(cfg).map(g => ({ ...g, ids: g.id === ativo ? [...new Set([...g.ids, actor.id])] : g.ids.filter(x => x !== actor.id) }));
    await game.settings.set(FLAG, "escudoGrupo", cfg);
    this._marcados?.add(actor.id);
    this.render();
  }

  async _tirar(id) {
    const cfg = this._cfg();
    cfg.extras = cfg.extras.filter(x => x !== id);
    const a = game.actors.get(id);
    if (a?.type === "character" && !cfg.fora.includes(id)) cfg.fora.push(id);
    await game.settings.set(FLAG, "escudoGrupo", cfg);
    this._marcados?.delete(id);
    this.render();
  }

  async _escolherAtor() {
    const dentro = this._atoresTodos().map(a => a.uuid);
    const { escolherAtores } = await import("./escolher-ator.mjs");
    const r = await escolherAtores({ titulo: "Adicionar ao Painel do grupo", multiplos: true, ok: "Adicionar", excluir: dentro, dica: "Também dá para arrastar um ator da aba Atores para o painel." });
    for (const uuid of r?.uuids ?? []) await this._incluir(await fromUuid(uuid));
  }

  async _prepareContext() {
    const atores = this._atores();
    if (!this._marcados) this._marcados = new Set(atores.map(a => a.id));
    const lista = atores.map(a => {
      try {
        const { ficha, dados } = lerAtor(a, listaPericias());
        const t = dados.transformacao?.ativa ? dados.transformacoes?.[dados.transformacao.ativa] : null;
        const jogadores = game.users.filter(u => !u.isGM && a.testUserPermission(u, "OWNER")).map(u => u.name);
        return {
          id: a.id, name: a.name, img: a.img, npc: a.type !== "character", nivel: ficha.nivelTotal, arquetipo: dados.arquetipo || "",
          jogadores: jogadores.join(", "), marcado: this._marcados.has(a.id), transformacao: t ? (t.nome || "Transformado") : "",
          recursos: ["pv", "pm", "pe", "ps"].map(id => {
            const r = ficha.recursos[id];
            return { id, abrev: RECURSOS[id].abrev, label: RECURSOS[id].label, cor: RECURSOS[id].cor, value: r.value, max: r.max, temp: r.temp, pct: r.pct, baixo: r.max > 0 && r.pct <= 0.25 };
          }),
          ca: ficha.ca.total, exaustao: ficha.exaustao.nivel, pontos: ficha.pontos,
          condicoes: ficha.condicoesAtivas.slice(0, 10).map(c => ({ label: c.label, icone: c.icone })),
          maisCondicoes: Math.max(0, ficha.condicoesAtivas.length - 10)
        };
      } catch (err) {
        console.warn("EPM | Painel do grupo:", a.name, err);
        return { id: a.id, name: a.name, img: a.img, erro: true, marcado: this._marcados.has(a.id), recursos: [], condicoes: [] };
      }
    });
    const cfgG = this._cfg();
    for (const a of lista) a.grupoId = GS.grupoDoAtor(cfgG, a.id);
    return { atores: lista, vazio: !lista.length, todos: this._todos, marcados: lista.filter(a => a.marcado).length,
      grupos: GS.contextoGrupos(cfgG, this._grupoAtivo ?? "", this._atoresTodos()) };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const raiz = this.element;
    GS.ligarSeletores(raiz, () => this.render());
    raiz.addEventListener("dragover", ev => ev.preventDefault());
    raiz.addEventListener("drop", async ev => {
      ev.preventDefault();
      let dados;
      try { dados = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
      if (dados?.type !== "Actor") return;
      const actor = await fromUuid(dados.uuid ?? `Actor.${dados.id}`);
      return this._incluir(actor);
    });
    raiz.querySelectorAll("[data-marcar]").forEach(cb => cb.addEventListener("change", () => {
      if (cb.checked) this._marcados.add(cb.dataset.marcar);
      else this._marcados.delete(cb.dataset.marcar);
      const qtd = raiz.querySelector("[data-qtd-marcados]");
      if (qtd) qtd.textContent = String(this._marcados.size);
    }));
    raiz.querySelector("[data-incluir-todos]")?.addEventListener("change", ev => {
      this._todos = ev.target.checked;
      this._marcados = null;
      this.render();
    });
  }

  async _darPontos() {
    const raiz = this.element;
    const valor = nome => int(raiz.querySelector(`[name="${nome}"]`)?.value);
    const ganho = { pev: valor("pev"), pt: valor("pt"), ph: valor("ph") };
    const motivo = String(raiz.querySelector('[name="motivo"]')?.value ?? "").trim();
    if (!ganho.pev && !ganho.pt && !ganho.ph) return ui.notifications.warn("Escreva quantos PEv, PT ou PH dar.");
    const alvos = [...(this._marcados ?? [])].map(id => game.actors.get(id)).filter(Boolean);
    if (!alvos.length) return ui.notifications.warn("Marque pelo menos um personagem.");
    for (const a of alvos) {
      const pontos = a.flags?.[FLAG]?.pontos ?? {};
      const updates = {};
      for (const k of ["pev", "pt", "ph"]) if (ganho[k]) updates[`${P}.pontos.${k}`] = Math.max(0, int(pontos[k]) + ganho[k]);
      await a.update(updates);
    }
    const partes = [["pev", "PEv"], ["pt", "PT"], ["ph", "PH"]].filter(([k]) => ganho[k]).map(([k, r]) => `${ganho[k] > 0 ? "+" : ""}${ganho[k]} ${r}`);
    await ChatMessage.create({
      content: `<div class="epm-chat epm-chat-nota"><p><strong>O Mestre deu</strong> ${escapar(partes.join(", "))} para ${escapar(alvos.map(a => a.name).join(", "))}.${motivo ? `<br><em>${escapar(motivo)}</em>` : ""}</p></div>`
    });
    for (const nome of ["pev", "pt", "ph"]) { const c = raiz.querySelector(`[name="${nome}"]`); if (c) c.value = "0"; }
    ui.notifications.info(`${partes.join(", ")} para ${alvos.length} personagem(ns).`);
  }
}

let painel = null;
let pendente = null;

/** Abre (ou traz para frente) o Painel do grupo. Só o Mestre. */
export function abrirPainelGrupo() {
  if (!game.user.isGM) return ui.notifications.warn("O Painel do grupo é do Mestre.");
  painel ??= new PainelGrupo();
  return painel.render(true);
}

/** Redesenha o painel aberto quando algo muda nos personagens (com um pequeno atraso para juntar mudanças). */
export function atualizarPainelGrupo() {
  if (!painel?.rendered) return;
  clearTimeout(pendente);
  pendente = setTimeout(() => painel?.rendered && painel.render(), 250);
}

/** Botão "Painel do grupo" no topo da aba de Atores (só o Mestre). */
export function botaoNoDiretorio(app, html) {
  if (!game.user.isGM) return;
  const raiz = html instanceof HTMLElement ? html : html?.[0];
  if (!raiz || raiz.querySelector(".epm-botao-grupo")) return;
  const alvo = raiz.querySelector(".header-actions") ?? raiz.querySelector(".directory-header");
  if (!alvo) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "epm-botao-grupo";
  b.innerHTML = '<i class="fa-solid fa-people-group" aria-hidden="true"></i> Painel do grupo';
  b.addEventListener("click", ev => { ev.preventDefault(); abrirPainelGrupo(); });
  alvo.append(b);
  const npc = document.createElement("button");
  npc.type = "button";
  npc.className = "epm-botao-grupo epm-botao-npc-rapido";
  npc.innerHTML = '<i class="fa-solid fa-dragon" aria-hidden="true"></i> NPC rápido';
  npc.title = "Criar uma ficha de NPC pronta: tipo, força, nível, natureza e se é inteligente";
  npc.addEventListener("click", async ev => { ev.preventDefault(); (await import("./criar-npc.mjs")).criarNpcRapido(); });
  alvo.append(npc);
  const bes = document.createElement("button");
  bes.type = "button";
  bes.className = "epm-botao-grupo epm-botao-npc-rapido";
  bes.innerHTML = '<i class="fa-solid fa-book-skull" aria-hidden="true"></i> Bestiário';
  bes.title = "Modelos prontos de NPC e monstro das três eras";
  bes.addEventListener("click", async ev => { ev.preventDefault(); (await import("./bestiario.mjs")).abrirBestiario(); });
  alvo.append(bes);
}
