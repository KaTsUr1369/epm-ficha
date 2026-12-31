/** Importar fichas do Foundry (macro ou "Exportar dados") e cópias de segurança da própria extensão. */
import { mundo } from "./docs.js";
import { limparDados, randomID, escapar, clonar } from "./util.js";
import { DialogV2 } from "./apps.js";

const FLAG = "epm-ficha";
const lista = v => (Array.isArray(v) ? v : []);
const eId = s => /^[A-Za-z0-9]{16}$/.test(s ?? "");
const idDaOrigem = a => { const u = a._stats?.exportSource?.uuid ?? a.flags?.exportSource?.uuid ?? ""; const m = /(?:^|\.)(?:Actor|Item)\.([A-Za-z0-9]{16})$/.exec(u); return m?.[1]; };

function trocarImagens(v, mapa) {
  if (typeof v === "string") {
    if (mapa[v]) return mapa[v];
    return v.includes('src="') ? v.replace(/src="([^"]+)"/g, (t, s) => (mapa[s] ? `src="${mapa[s]}"` : t)) : v;
  }
  if (Array.isArray(v)) return v.map(x => trocarImagens(x, mapa));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trocarImagens(x, mapa)]));
  return v;
}
function limparItem(i) {
  const s = { ...(i.system ?? {}) };
  delete s.activities; delete s.advancement;
  return { _id: eId(i._id) ? i._id : randomID(), name: i.name, type: i.type, img: i.img, sort: i.sort ?? 0, system: s, flags: i.flags?.[FLAG] ? { [FLAG]: i.flags[FLAG] } : {}, effects: [] };
}
export function prepararAtor(a, imagens = {}) {
  const base = clonar(a);
  const hp = base.system?.attributes?.hp ?? {};
  const d = {
    _id: eId(base._id) ? base._id : idDaOrigem(base) ?? randomID(),
    name: base.name, type: base.type === "npc" ? "npc" : "character", img: base.img,
    system: {
      attributes: { hp: { value: Number(hp.value) || 0, max: Number(hp.max) || 0, temp: Number(hp.temp) || 0, tempmax: Number(hp.tempmax) || 0 } },
      traits: { languages: { value: lista(base.system?.traits?.languages?.value), custom: base.system?.traits?.languages?.custom ?? "" } },
      currency: base.system?.currency ?? {}, details: {}
    },
    flags: { [FLAG]: base.flags?.[FLAG] ?? {} },
    items: lista(base.items).map(limparItem),
    effects: lista(base.effects).filter(e => e.statuses?.length).map(e => ({ _id: eId(e._id) ? e._id : randomID(), name: e.name, img: e.img, statuses: e.statuses, disabled: !!e.disabled, flags: {} })),
    prototypeToken: { name: base.prototypeToken?.name ?? base.name, actorLink: base.prototypeToken?.actorLink ?? base.type !== "npc", disposition: base.prototypeToken?.disposition ?? (base.type === "npc" ? -1 : 1), texture: { src: base.prototypeToken?.texture?.src ?? base.img } }
  };
  return limparDados(trocarImagens(d, imagens));
}

export async function importarArquivos(arquivos) {
  const atores = [], itens = [], avisos = [];
  let ajustes = {};
  for (const f of arquivos) {
    let j;
    try { j = JSON.parse(await f.text()); } catch { avisos.push(`${f.name}: não é um arquivo JSON válido.`); continue; }
    if (j.epmMesa) { await restaurar(j); continue; }
    if (j.epmOwlbear) {
      for (const a of j.atores ?? []) atores.push(prepararAtor(a, j.imagens ?? {}));
      for (const i of j.itens ?? []) itens.push(limparDados(trocarImagens(limparItem(i), j.imagens ?? {})));
      ajustes = { ...ajustes, ...(j.ajustes ?? {}) };
      continue;
    }
    for (const a of Array.isArray(j) ? j : [j]) {
      if (!a?.name || !["character", "npc"].includes(a.type)) { avisos.push(`${f.name}: não é uma ficha de personagem ou NPC.`); continue; }
      if (!a.flags?.[FLAG]) avisos.push(`${a.name}: não tem dados do EPM (parece uma ficha comum de D&D). Entrou só com nome, Vida e itens.`);
      atores.push(prepararAtor(a));
    }
  }
  if (!atores.length && !itens.length && !Object.keys(ajustes).length) { if (avisos.length) ui.notifications.warn(avisos.join(" ")); return 0; }

  const repetidos = atores.filter(a => game.actors.get(a._id));
  let modo = "novo";
  if (repetidos.length) {
    modo = await DialogV2.wait({ window: { title: "Fichas que já estão na mesa" }, classes: ["epm-dialogo"], modal: true,
      content: `<p>${repetidos.map(a => `<strong>${escapar(a.name)}</strong>`).join(", ")} já ${repetidos.length > 1 ? "estão" : "está"} nesta mesa.</p><p>Trocar apaga o que mudou aqui e deixa como no arquivo.</p>`,
      buttons: [{ action: "trocar", label: "Trocar pelas do arquivo", icon: "fa-solid fa-rotate" }, { action: "copiar", label: "Importar como cópia", icon: "fa-solid fa-copy" }, { action: "pular", label: "Manter as da mesa", icon: "fa-solid fa-shield", default: true }] });
    if (!modo) return 0;
  }
  let n = 0;
  for (const a of atores) {
    const ja = game.actors.get(a._id);
    if (ja && modo === "pular") continue;
    if (ja && modo === "trocar") {
      if (!ja.isOwner) { avisos.push(`${a.name}: você não pode trocar esta ficha.`); continue; }
      a.ownership = ja.toObject().ownership;
    } else if (ja) a._id = randomID();
    await Actor.createDocuments([a], { keepId: true });
    n++;
  }
  if (game.user.isGM) {
    const novos = itens.filter(i => !game.items.get(i._id));
    if (novos.length) await Item.createDocuments(novos, { keepId: true });
    for (const [k, v] of Object.entries(ajustes)) if (game.settings.settings.has(`${FLAG}.${k}`)) await game.settings.set(FLAG, k, limparDados(v)).catch(() => null);
  }
  if (avisos.length) ui.notifications.warn(avisos.join(" "), { permanent: true });
  if (n) ui.notifications.info(`${n} ficha${n > 1 ? "s" : ""} na mesa.${game.user.isGM ? " Para dar uma a um jogador, use o botão de permissões ao lado do nome." : ""}`);
  return n;
}

export function baixar(texto, nome) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function copiaDeSeguranca() {
  const docs = {};
  for (const [ch, r] of mundo.mesa.docs) if (!r.morto && !ch.startsWith("messages/") && !ch.startsWith("users/")) docs[ch] = r.dados;
  baixar(JSON.stringify({ epmMesa: 1, quando: new Date().toISOString(), docs }), `epm-mesa-${new Date().toISOString().slice(0, 10)}.json`);
}
async function restaurar(j) {
  if (!game.user.isGM) return ui.notifications.warn("Só o Mestre restaura uma cópia da mesa.");
  const ok = await DialogV2.confirm({ window: { title: "Restaurar cópia da mesa" }, classes: ["epm-dialogo"], modal: true, content: `<p>A cópia é de ${escapar(new Date(j.quando).toLocaleString("pt-BR"))}. As fichas dela substituem as que estão na mesa; fichas criadas depois continuam.</p>` });
  if (!ok) return;
  for (const [ch, dados] of Object.entries(j.docs ?? {})) {
    const i = ch.indexOf("/");
    mundo.mesa.fazer({ tipo: "criar", coll: ch.slice(0, i), id: ch.slice(i + 1), dados: limparDados(dados) });
  }
  ui.notifications.info("Cópia restaurada.");
}
/** Ficha no formato do Foundry (importar no Foundry: botão direito > Importar dados). */
export function baixarFicha(ator) {
  const d = ator.toObject();
  delete d.ownership;
  baixar(JSON.stringify(d, null, 2), `${ator.name.normalize("NFD").replace(/[^\w -]/g, "").trim() || "ficha"}.json`);
}
