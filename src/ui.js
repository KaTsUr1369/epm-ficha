/** Barra lateral: Fichas, Chat, Combate, Conteúdo e Mesa. */
import { mundo, Hooks } from "./docs.js";
import { escapar, limparHTML, normal } from "./util.js";
import { DialogV2, instancias, TextEditor, fecharDoTopo } from "./apps.js";
import { importarArquivos, copiaDeSeguranca, baixarFicha } from "./importar.js";
import { ligarToken, desligarToken, selecionados, agendarBarras } from "./tokens.js";
import { Nuvem } from "./nuvem.js";
import { NS } from "./chaves.js";

const $ = (s, r = document) => r.querySelector(s);
const i = n => `<i class="fa-solid ${n}" aria-hidden="true"></i>`;
const api = () => game.modules.get("epm-ficha").api;
const mod = arq => import(new URL(`modules/epm-ficha/scripts/${arq}`, document.baseURI).href);
let aba = "fichas", busca = "", pacoteAberto = "", naoLidas = 0;
const pastas = new Set();
const ABAS = [["fichas", "fa-users", "Fichas"], ["chat", "fa-comments", "Chat"], ["combate", "fa-swords fa-shield-halved", "Combate"], ["conteudo", "fa-book-atlas", "Conteúdo"], ["mesa", "fa-gear", "Mesa"]];

/* ---------- Avisos ---------- */
export const notifications = {
  mostrar(texto, tipo, { permanent = false } = {}) {
    const el = document.createElement("div");
    el.className = `epm-aviso ${tipo}`; el.setAttribute("role", tipo === "error" ? "alert" : "status");
    el.innerHTML = `<span></span><button type="button" aria-label="Fechar aviso">${i("fa-xmark")}</button>`;
    el.firstChild.textContent = String(texto).replace(/<[^>]+>/g, "");
    const sair = () => el.remove();
    el.lastChild.addEventListener("click", sair);
    $("#epm-avisos").append(el);
    if (!permanent) setTimeout(sair, tipo === "error" ? 9000 : tipo === "warn" ? 6500 : 4200);
    return el;
  },
  info(t, o) { return this.mostrar(t, "info", o); }, warn(t, o) { return this.mostrar(t, "warn", o); }, error(t, o) { return this.mostrar(t, "error", o); }, success(t, o) { return this.mostrar(t, "info", o); }, notify(t, tipo = "info", o) { return this.mostrar(t, tipo, o); }, remove(e) { e?.remove?.(); }
};

/* ---------- Estrutura ---------- */
export function montarTela() {
  $("#epm-lateral").innerHTML = `<nav class="lat-abas" role="tablist">${ABAS.map(([id, ic, t]) => `<button type="button" role="tab" data-lat="${id}" title="${t}" aria-label="${t}">${i(ic)}<b hidden></b></button>`).join("")}
    <button type="button" class="lat-recolher" data-lat-recolher title="Recolher a barra" aria-label="Recolher a barra">${i("fa-angles-right")}</button></nav>
    <div class="lat-corpo" id="lat-corpo"></div><div class="lat-alvos" id="lat-alvos"></div>`;
  $("#epm-lateral").addEventListener("click", clicar);
  $("#epm-lateral").addEventListener("input", digitar);
  $("#epm-lateral").addEventListener("change", mudar);
  $("#epm-lateral").addEventListener("submit", ev => { ev.preventDefault(); enviarChat(); });
  $("#epm-lateral").addEventListener("dragstart", ev => {
    const el = ev.target.closest?.("[data-arrastar]");
    if (el) { ev.dataTransfer.setData("text/plain", JSON.stringify({ type: el.dataset.arrastar, uuid: el.dataset.uuid })); ev.dataTransfer.effectAllowed = "copyMove"; }
  });
  document.addEventListener("click", ev => {
    const a = ev.target.closest?.("a.content-link[data-uuid]");
    if (a) { ev.preventDefault(); const d = fromUuidSync(a.dataset.uuid); d?.sheet ? d.sheet.render(true) : ui.notifications.warn("Este link aponta para algo que não está nesta mesa."); return; }
    const r = ev.target.closest?.("a.inline-roll[data-formula]");
    if (r) { ev.preventDefault(); new Roll(r.dataset.formula).toMessage({ speaker: ChatMessage.getSpeaker() }).catch(e => ui.notifications.error(e.message)); return; }
    const u = ev.target.closest?.('a[href^="http"]');
    if (u && !u.target) u.target = "_blank";
  });
  document.addEventListener("dragstart", ev => { const a = ev.target.closest?.("a.content-link[data-uuid]"); if (a) ev.dataTransfer.setData("text/plain", JSON.stringify({ type: fromUuidSync(a.dataset.uuid)?.documentName, uuid: a.dataset.uuid })); });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !ev.defaultPrevented && fecharDoTopo()) ev.stopPropagation(); });
  addEventListener("resize", () => { for (const a of instancias.values()) if (!a.cheia) a.setPosition(); });
  // Arquivos soltos em qualquer lugar da janela
  addEventListener("dragover", ev => { if (ev.dataTransfer?.types.includes("Files")) ev.preventDefault(); });
  addEventListener("drop", ev => { const f = [...(ev.dataTransfer?.files ?? [])].filter(x => /\.json$/i.test(x.name)); if (f.length) { ev.preventDefault(); importar(f); } });

  Hooks.on("epmMudou", coll => {
    if (coll === "actors" || coll === "users") { if (aba === "fichas") agendar(); desenharAlvos(); }
    if (coll === "combats" || (coll === "actors" && aba === "combate")) { if (aba === "combate") agendar(); marcarCombate(); }
    if (coll === "journal" || coll === "items") { if (aba === "conteudo") agendar(); }
  });
  for (const h of ["epmPresenca", "epmNuvem"]) Hooks.on(h, () => { if (aba === "mesa" || aba === "fichas") agendar(); });
  Hooks.on("epmTokens", () => { desenharAlvos(); if (aba === "fichas") agendar(); });
  Hooks.on("createChatMessage", m => { if (!m.visible) return; if (aba === "chat" && !recolhida()) porMensagem(m, true); else { naoLidas++; contar(); } avisarMapa(m); });
  Hooks.on("updateChatMessage", m => { const v = $(`#lat-chat [data-message-id="${m.id}"]`); if (v) htmlMensagem(m).then(n => v.replaceWith(n)); });
  Hooks.on("deleteChatMessage", m => $(`#lat-chat [data-message-id="${m.id}"]`)?.remove());
  Hooks.on("epmChatPodado", id => $(`#lat-chat [data-message-id="${id}"]`)?.remove());
  Hooks.on("epmAbrirPacote", p => { pacoteAberto = p.collection; pastas.clear(); busca = ""; irPara("conteudo"); });
  for (const h of ["epmJanelaFechou", "renderApplicationV2"]) Hooks.on(h, () => $("#epm-vazio")?.toggleAttribute("hidden", instancias.size > 0));
  try { if (localStorage.getItem("epm-recolhida") === "1") recolher(true); } catch { /* sem armazenamento */ }
  irPara("fichas"); desenharAlvos(); marcarCombate();
}
const recolhida = () => document.body.classList.contains("lat-fechada");
function recolher(v) { document.body.classList.toggle("lat-fechada", v); try { localStorage.setItem("epm-recolhida", v ? "1" : "0"); } catch { /* sem armazenamento */ } $(".lat-recolher").innerHTML = i(v ? "fa-angles-left" : "fa-angles-right"); for (const a of instancias.values()) a.setPosition?.(); }
export function irPara(a) { aba = a; if (recolhida()) recolher(false); if (a === "chat") { naoLidas = 0; contar(); } for (const b of document.querySelectorAll("[data-lat]")) { b.classList.toggle("ativa", b.dataset.lat === a); b.setAttribute("aria-selected", b.dataset.lat === a); } desenhar(); }
function contar() { const b = $('[data-lat="chat"] b'); b.hidden = !naoLidas; b.textContent = naoLidas > 99 ? "99+" : naoLidas; }
function marcarCombate() { const b = $('[data-lat="combate"] b'); b.hidden = !game.combat; b.textContent = game.combat?.started ? game.combat.round : "•"; }
let t = null;
const agendar = () => { clearTimeout(t); t = setTimeout(desenhar, 80); };
function desenhar() {
  const c = $("#lat-corpo");
  const y = $(".lat-rolar", c)?.scrollTop ?? 0;
  const foco = document.activeElement?.matches?.("#lat-corpo [data-busca]") ? document.activeElement.selectionStart : null;
  c.innerHTML = { fichas: telaFichas, chat: telaChat, combate: telaCombate, conteudo: telaConteudo, mesa: telaMesa }[aba]();
  if (aba === "chat") return encherChat();
  const r = $(".lat-rolar", c); if (r) r.scrollTop = y;
  if (foco !== null) { const b = $("[data-busca]", c); b?.focus(); b?.setSelectionRange(foco, foco); }
}
const caixaBusca = (dica, extra = "") => `<div class="lat-topo"><input type="search" data-busca placeholder="${dica}" aria-label="${dica}" value="${escapar(busca)}">${extra}</div>`;
const bate = n => !busca || normal(n).includes(normal(busca));

/* ---------- Fichas ---------- */
function telaFichas() {
  const vis = game.actors.filter(a => a.visible && bate(a.name)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const linha = a => {
    const hp = mundo.vida(a), donos = game.users.filter(u => !u.isGM && a.testUserPermission(u, "OWNER"));
    const noMapa = [...mundo.tokens.values()].some(k => k.actorId === a.id);
    return `<li class="lat-linha" draggable="true" data-arrastar="Actor" data-uuid="${a.uuid}"><button type="button" class="lat-nome" data-faz="abrir" data-uuid="${a.uuid}"><img src="${escapar(a.img)}" alt="" loading="lazy"><span><strong>${escapar(a.name)}</strong><small>${a.testUserPermission(game.user, "OBSERVER") && hp.max ? `PV ${Number(hp.value)}/${Number(hp.max)}` : ""}${game.user.isGM && donos.length ? ` · ${escapar(donos.map(u => u.name).join(", "))}` : ""}${noMapa ? ` ${i("fa-location-dot")}` : ""}</small></span></button>
      ${a.isOwner ? `<button type="button" class="lat-ic" data-faz="menuFicha" data-id="${a.id}" title="Opções" aria-label="Opções de ${escapar(a.name)}">${i("fa-ellipsis-vertical")}</button>` : ""}</li>`;
  };
  const grupo = (titulo, l, id) => (l.length ? `<details ${busca || !pastas.has(`f:${id}`) ? "open" : ""} data-pasta="f:${id}" data-inverso><summary>${titulo} <em>${l.length}</em></summary><ul>${l.map(linha).join("")}</ul></details>` : "");
  const meus = vis.filter(a => !game.user.isGM && a.isOwner), pers = vis.filter(a => a.type === "character" && !meus.includes(a)), npcs = vis.filter(a => a.type === "npc" && !meus.includes(a));
  const nada = game.actors.size ? '<p class="lat-vazio">Nenhuma ficha com esse nome.</p>' : `<div class="lat-vazio"><p>Ainda não há fichas nesta mesa.</p><p>Crie uma ou traga do Foundry com <strong>Importar</strong>.</p></div>`;
  return `${caixaBusca("Buscar ficha")}<div class="lat-acoes"><button type="button" data-faz="novaFicha">${i("fa-plus")} Criar</button><button type="button" data-faz="importar">${i("fa-file-import")} Importar</button></div>
    <div class="lat-rolar">${vis.length ? grupo("Minhas fichas", meus, "meus") + grupo("Personagens", pers, "pers") + grupo("NPCs e criaturas", npcs, "npc") : nada}</div>`;
}
async function importar(arquivos) {
  if (!arquivos) {
    const inp = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json", multiple: true });
    arquivos = await new Promise(ok => { inp.addEventListener("change", () => ok([...inp.files])); inp.addEventListener("cancel", () => ok([])); inp.click(); });
  }
  if (!arquivos.length) return;
  ui.notifications.info("Lendo o arquivo…");
  await importarArquivos(arquivos);
  irPara("fichas");
}
async function novaFicha() {
  const r = await DialogV2.wait({ window: { title: "Criar ficha" }, classes: ["epm-dialogo"], modal: true,
    content: `<label class="epm-campo"><span>Nome</span><input type="text" name="nome" autofocus></label>${game.user.isGM ? '<label class="epm-campo"><span>Tipo</span><select name="tipo"><option value="character">Personagem</option><option value="npc">NPC ou criatura</option></select></label>' : ""}`,
    buttons: [{ action: "ok", label: "Criar", icon: "fa-solid fa-plus", default: true, callback: (e, b) => ({ name: b.form.elements.nome.value.trim() || "Personagem novo", type: b.form.elements.tipo?.value ?? "character" }) }, { action: "nao", label: "Cancelar" }] });
  if (!r?.name) return;
  const a = await Actor.create(r);
  if (!game.user.isGM && !game.user._source.character) await game.user.update({ character: a.id });
  a.sheet.render(true);
}
async function menuFicha(id) {
  const a = game.actors.get(id);
  const sel = selecionadosSemFicha();
  const op = [];
  if (mundo.obr && sel.length) op.push({ action: "ligar", label: `Ligar ao${sel.length > 1 ? `s ${sel.length}` : ""} token${sel.length > 1 ? "s" : ""} selecionado${sel.length > 1 ? "s" : ""}`, icon: "fa-solid fa-link" });
  if (game.user.isGM) op.push({ action: "perm", label: "Permissões dos jogadores", icon: "fa-solid fa-user-lock" });
  else op.push({ action: "meu", label: game.user._source.character === id ? "Já é o meu personagem" : "É o meu personagem", icon: "fa-solid fa-star", disabled: game.user._source.character === id });
  op.push({ action: "copiar", label: "Duplicar", icon: "fa-solid fa-copy" }, { action: "baixar", label: "Baixar (volta para o Foundry)", icon: "fa-solid fa-file-export" }, { action: "apagar", label: "Apagar da mesa", icon: "fa-solid fa-trash" });
  const r = await DialogV2.wait({ window: { title: a.name }, classes: ["epm-dialogo", "epm-menu"], modal: true, content: "", position: { width: 340 }, buttons: op });
  if (r === "ligar") await ligarToken(sel, a);
  if (r === "perm") await permissoes(a);
  if (r === "meu") { await game.user.update({ character: id }); ui.notifications.info(`${a.name} é o seu personagem nesta mesa.`); }
  if (r === "copiar") { const d = a.toObject(); delete d._id; d.name += " (cópia)"; await Actor.create(d); }
  if (r === "baixar") baixarFicha(a);
  if (r === "apagar" && await DialogV2.confirm({ window: { title: "Apagar ficha" }, classes: ["epm-dialogo"], modal: true, content: `<p>Apagar <strong>${escapar(a.name)}</strong> desta mesa, para todos? Não dá para desfazer.</p>`, no: { default: true } })) await a.delete();
}
async function permissoes(a) {
  const js = game.users.filter(u => !u.isGM);
  const op = v => [[0, "Não vê"], [1, "Vê o básico"], [2, "Vê tudo"], [3, "É dono (edita)"]].map(([n, l]) => `<option value="${n}" ${Number(v) === n ? "selected" : ""}>${l}</option>`).join("");
  const own = a._source.ownership ?? {};
  const r = await DialogV2.wait({ window: { title: `Permissões: ${a.name}` }, classes: ["epm-dialogo"], modal: true,
    content: `<label class="epm-campo"><span>Todos os jogadores</span><select name="default">${op(own.default ?? 0)}</select></label>${js.map(u => `<label class="epm-campo"><span>${escapar(u.name)}${u.active ? "" : " (fora da sala)"}</span><select name="${escapar(u.id)}">${op(own[u.id] ?? 0)}</select></label>`).join("")}${js.length ? "" : "<p>Os jogadores aparecem aqui depois de abrirem o EPM nesta sala uma vez.</p>"}`,
    buttons: [{ action: "ok", label: "Salvar", icon: "fa-solid fa-check", default: true, callback: (e, b) => Object.fromEntries([...b.form.querySelectorAll("select")].map(s => [s.name, Number(s.value)])) }, { action: "nao", label: "Cancelar" }] });
  if (!r || typeof r !== "object") return;
  await a.update({ ownership: r });
  // Jogador que virou dono e ainda não tem personagem recebe este
  for (const [id, n] of Object.entries(r)) { const u = game.users.get(id); if (n === 3 && u && !u._source.character && a.type === "character") await u.update({ character: a.id }); }
}

/* ---------- Tokens e alvos ---------- */
const selecionadosSemFicha = () => [...mundo.selecao].filter(id => !mundo.tokens.has(id));
function desenharAlvos() {
  const el = $("#lat-alvos");
  if (!el) return;
  const l = [...mundo.alvosAtuais()].filter(x => x.actor);
  el.innerHTML = `<button type="button" class="lat-ic" data-faz="escolherAlvos" title="Escolher alvos" aria-label="Escolher alvos">${i("fa-crosshairs")}</button><span class="lat-rotulo">Alvos</span>${l.map(x => `<button type="button" class="lat-alvo" data-faz="tirarAlvo" data-id="${x.actor.id}" title="Tirar ${escapar(x.name)} dos alvos"><img src="${escapar(x.actor.img)}" alt=""><span>${escapar(x.actor.name)}</span></button>`).join("") || '<span class="lat-dica">nenhum</span>'}`;
}
async function escolherAlvos() {
  const noMapa = new Set([...mundo.tokens.values()].filter(k => !k.hidden || game.user.isGM).map(k => k.actorId));
  const noCombate = new Set(game.combat?.combatants.filter(c => !c.hidden || game.user.isGM).map(c => c.actorId) ?? []);
  const l = game.actors.filter(a => noMapa.has(a.id) || noCombate.has(a.id) || a.type === "character" || a.visible).sort((a, b) => noMapa.has(b.id) - noMapa.has(a.id) || a.name.localeCompare(b.name, "pt-BR"));
  const r = await DialogV2.wait({ window: { title: "Alvos" }, classes: ["epm-dialogo", "epm-dialogo-atores"], modal: true,
    content: `<p class="epm-dica">Tokens selecionados no mapa também contam como alvos.</p><div class="epm-lista-atores">${l.map(a => `<label class="epm-escolha-ator"><input type="checkbox" name="a" value="${a.id}" ${mundo.alvos.has(a.id) ? "checked" : ""}><img src="${escapar(a.img)}" alt=""><span>${escapar(a.name)}</span><em>${noMapa.has(a.id) ? "no mapa" : ""}</em></label>`).join("") || "<p>Nenhuma ficha para mirar.</p>"}</div>`,
    buttons: [{ action: "ok", label: "Marcar", icon: "fa-solid fa-crosshairs", default: true, callback: (e, b) => [...b.form.querySelectorAll(":checked")].map(x => x.value) }, { action: "limpar", label: "Limpar", callback: () => [] }] });
  if (Array.isArray(r)) { mundo.alvos = new Set(r); desenharAlvos(); }
}
export async function atenderPedido(p) {
  if (!p || Date.now() - p.quando > 30000) return;
  try { localStorage.removeItem("epm-pedido"); } catch { /* sem armazenamento */ }
  const toks = p.itens.map(id => mundo.tokens.get(id)).filter(k => k?.actor);
  if (p.acao === "abrir") return toks[0]?.actor.sheet.render(true) ?? ui.notifications.warn("A ficha ligada a este token não está mais na mesa.");
  if (p.acao === "alvo") { for (const k of toks) mundo.alvos.has(k.actorId) ? mundo.alvos.delete(k.actorId) : mundo.alvos.add(k.actorId); return desenharAlvos(); }
  if (p.acao === "combate") { for (const k of toks) await entrarNoCombate(k.actor, k); return irPara("combate"); }
  if (p.acao === "ligar" || p.acao === "trocar") {
    const l = game.actors.filter(a => a.isOwner).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const r = await DialogV2.wait({ window: { title: "Ligar token a uma ficha" }, classes: ["epm-dialogo", "epm-dialogo-atores"], modal: true,
      content: `<div class="epm-lista-atores">${l.map((a, n) => `<label class="epm-escolha-ator"><input type="radio" name="a" value="${a.id}" ${n ? "" : "checked"}><img src="${escapar(a.img)}" alt=""><span>${escapar(a.name)}</span><em>${a.type === "npc" ? "NPC" : ""}</em></label>`).join("") || "<p>Crie ou importe uma ficha primeiro.</p>"}</div>`,
      buttons: [{ action: "ok", label: "Ligar", icon: "fa-solid fa-link", default: true, disabled: !l.length, callback: (e, b) => ({ id: b.form.querySelector(":checked")?.value }) }, ...(p.acao === "trocar" ? [{ action: "soltar", label: "Soltar a ficha", icon: "fa-solid fa-link-slash" }] : []), { action: "nao", label: "Cancelar" }] });
    if (r === "soltar") return desligarToken(p.itens);
    if (r?.id) await ligarToken(p.itens, game.actors.get(r.id));
  }
}

/* ---------- Chat ---------- */
function telaChat() {
  return `<ol id="lat-chat" class="lat-rolar epm-chat-log" aria-live="polite"></ol><form class="lat-escrever"><select data-modo title="Quem vê" aria-label="Quem vê">${[["publicroll", "Todos"], ["gmroll", "Só o Mestre"], ["selfroll", "Só eu"]].map(([v, l]) => `<option value="${v}" ${game.settings.get("core", "rollMode") === v ? "selected" : ""}>${l}</option>`).join("")}</select>
    <textarea id="lat-texto" rows="2" placeholder="Mensagem ou /r 2d6+3" aria-label="Mensagem ou rolagem"></textarea><button type="submit" title="Enviar" aria-label="Enviar">${i("fa-paper-plane")}</button></form>`;
}
async function encherChat() {
  const ms = game.messages.filter(m => m.visible).sort((a, b) => a.timestamp - b.timestamp).slice(-60);
  const nos = await Promise.all(ms.map(htmlMensagem));
  const log = $("#lat-chat");
  if (!log) return;
  log.replaceChildren(...nos); log.scrollTop = log.scrollHeight;
  $("#lat-texto")?.addEventListener("keydown", ev => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); enviarChat(); } });
}
async function htmlMensagem(m) {
  const li = document.createElement("li");
  li.className = `chat-message message${m.whisper.length ? " whisper" : ""}`;
  li.dataset.messageId = m.id;
  const a = game.actors.get(m.speaker.actor);
  li.innerHTML = `<header class="message-header"><img src="${escapar(a?.img ?? "assets-epm/pessoa.svg")}" alt=""><h4 class="message-sender">${escapar(m.alias)}</h4><span class="message-metadata"><time>${new Date(m.timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</time>${m.isOwner ? `<button type="button" data-faz="apagarMsg" data-id="${m.id}" title="Apagar" aria-label="Apagar mensagem">${i("fa-trash")}</button>` : ""}</span>${m.flavor ? `<span class="flavor-text">${limparHTML(m.flavor)}</span>` : ""}${m.whisper.length ? '<span class="whisper-to">Mensagem reservada</span>' : ""}</header>
    <div class="message-content">${await TextEditor.enrichHTML(m.content, { secrets: m.isOwner })}${m.rolls.map(r => r.html()).join("")}</div>`;
  Hooks.callAll("renderChatMessageHTML", m, li, {});
  return li;
}
async function porMensagem(m, rolar) {
  const n = await htmlMensagem(m);
  const log = $("#lat-chat");
  if (!log || $(`[data-message-id="${m.id}"]`, log)) return;
  const perto = log.scrollHeight - log.scrollTop - log.clientHeight < 160;
  log.append(n);
  if (rolar && (perto || m.isAuthor)) log.scrollTop = log.scrollHeight;
}
async function enviarChat() {
  const ta = $("#lat-texto");
  const texto = ta.value.trim();
  if (!texto) return;
  const a = game.user.character;
  const speaker = ChatMessage.getSpeaker({ actor: a ?? undefined });
  const r = /^\/(r|roll|gmr|gmroll|sr|selfroll)\s+([^#]+)(?:#\s*(.*))?$/i.exec(texto);
  if (r) {
    const modo = /^g/i.test(r[1]) ? "gmroll" : /^s/i.test(r[1]) ? "selfroll" : game.settings.get("core", "rollMode");
    const M = await mod("mecanicas.mjs");
    try { await new Roll(r[2].trim(), a ? M.dadosRolagem(a) : {}).toMessage({ speaker, flavor: r[3] ? escapar(r[3]) : "" }, { rollMode: modo }); } catch (err) { return ui.notifications.error(`Não entendi a rolagem: ${err.message}.`); }
  } else {
    const d = ChatMessage.applyRollMode({ speaker, content: `<p>${escapar(texto).replace(/\n/g, "<br>")}</p>` }, game.settings.get("core", "rollMode"));
    await ChatMessage.create(d);
  }
  ta.value = "";
}
/** Janela do EPM fechada: a rolagem aparece como aviso no mapa. */
async function avisarMapa(m) {
  if (!mundo.obr || !m.rolls.length || Date.now() - m.timestamp > 20000) return;
  try { if (await mundo.obr.action.isOpen()) return; } catch { return; }
  const f = document.createElement("div"); f.innerHTML = limparHTML(m.flavor);
  mundo.obr.notification.show(`${m.alias}: ${(f.querySelector("strong")?.textContent || f.textContent || "Rolagem").slice(0, 80)} → ${m.rolls.map(r => r.total).join(" / ")}`, "INFO").catch(() => null);
}

/* ---------- Combate ---------- */
async function entrarNoCombate(ator, token = null) {
  let c = game.combat;
  if (!c) { if (!game.user.isGM) return ui.notifications.warn("O Mestre precisa criar o combate."); c = await Combat.create({}); }
  if (c.combatants.some(x => (token ? x.tokenId === token.id : x.actorId === ator.id))) return ui.notifications.info(`${ator.name} já está no combate.`);
  await c.createEmbeddedDocuments("Combatant", [{ actorId: ator.id, tokenId: token?.id ?? null, name: ator.name, img: ator.img, hidden: !!token?.hidden, initiative: null }]);
}
function telaCombate() {
  const c = game.combat, gm = game.user.isGM;
  if (!c) return `<div class="lat-vazio"><p>Nenhum combate agora.</p>${gm ? `<p><button type="button" class="lat-botao" data-faz="addCombate">${i("fa-plus")} Montar combate</button></p><p class="lat-dica">No mapa, também dá para clicar no token e escolher "Entrar no combate EPM".</p>` : ""}</div>`;
  const vez = c.combatant;
  const li = x => {
    if (x.hidden && !gm) return "";
    const a = x.actor, hp = a ? mundo.vida(a) : null, ve = a?.testUserPermission(game.user, "OBSERVER");
    return `<li class="lat-linha lat-combatente${x === vez ? " vez" : ""}${x.isDefeated ? " derrotado" : ""}${x.hidden ? " oculto" : ""}"><button type="button" class="lat-nome" data-faz="abrir" data-uuid="${a?.uuid ?? ""}"><img src="${escapar(x.img)}" alt=""><span><strong>${escapar(x.name)}</strong><small>${ve && hp?.max ? `PV ${Number(hp.value)}/${Number(hp.max)}` : ""}</small></span></button>
      ${x.initiative === null && x.isOwner ? `<button type="button" class="lat-ic" data-faz="iniciativa" data-id="${x.id}" title="Rolar iniciativa" aria-label="Rolar iniciativa de ${escapar(x.name)}">${i("fa-dice-d20")}</button>` : gm ? `<input class="lat-ini" type="number" data-ini="${x.id}" value="${x.initiative ?? ""}" aria-label="Iniciativa de ${escapar(x.name)}">` : `<b class="lat-ini">${x.initiative ?? "–"}</b>`}
      ${gm ? `<button type="button" class="lat-ic" data-faz="derrotado" data-id="${x.id}" title="Marcar ou desmarcar derrotado" aria-label="Derrotado">${i("fa-skull")}</button><button type="button" class="lat-ic" data-faz="sairCombate" data-id="${x.id}" title="Tirar do combate" aria-label="Tirar do combate">${i("fa-xmark")}</button>` : ""}</li>`;
  };
  return `<div class="lat-combate-topo"><strong>${c.started ? `Rodada ${c.round}` : "Preparando"}</strong>${vez && !(vez.hidden && !gm) ? `<span>Vez de ${escapar(vez.name)}</span>` : ""}</div>
    ${gm ? `<div class="lat-acoes"><button type="button" data-faz="addCombate">${i("fa-plus")} Adicionar</button><button type="button" data-faz="iniTodos">${i("fa-dice-d20")} Rolar faltando</button></div>` : ""}
    <div class="lat-rolar"><ul>${c.turns.map(li).join("") || '<p class="lat-vazio">Ninguém no combate ainda.</p>'}</ul></div>
    <div class="lat-rodape">${!c.started ? (gm ? `<button type="button" class="lat-botao" data-faz="comecar">${i("fa-play")} Começar</button><button type="button" data-faz="encerrar">Desfazer</button>` : "")
      : gm ? `<button type="button" data-faz="voltar" title="Turno anterior" aria-label="Turno anterior">${i("fa-backward-step")}</button><button type="button" class="lat-botao" data-faz="passar">Próximo turno ${i("fa-forward-step")}</button><button type="button" data-faz="encerrar">Encerrar</button>`
      : vez?.isOwner ? `<button type="button" class="lat-botao" data-faz="passar">Terminar meu turno ${i("fa-forward-step")}</button>` : ""}</div>`;
}
async function addCombate() {
  const toks = [...mundo.tokens.values()].filter(k => k.actor);
  const l = [...toks.map(k => ({ v: `t:${k.id}`, a: k.actor, m: "no mapa", s: mundo.selecao.has(k.id) })), ...game.actors.filter(a => !toks.some(k => k.actorId === a.id)).map(a => ({ v: `a:${a.id}`, a, m: "" }))]
    .filter(x => !game.combat?.combatants.some(c => (x.v[0] === "t" ? c.tokenId === x.v.slice(2) : c.actorId === x.a.id))).sort((a, b) => !!b.m - !!a.m || a.a.name.localeCompare(b.a.name, "pt-BR"));
  const r = await DialogV2.wait({ window: { title: "Adicionar ao combate" }, classes: ["epm-dialogo", "epm-dialogo-atores"], modal: true,
    content: `<div class="epm-lista-atores">${l.map(x => `<label class="epm-escolha-ator"><input type="checkbox" name="a" value="${x.v}" ${x.s ? "checked" : ""}><img src="${escapar(x.a.img)}" alt=""><span>${escapar(x.a.name)}</span><em>${x.m}</em></label>`).join("") || "<p>Todas as fichas já estão no combate.</p>"}</div>`,
    buttons: [{ action: "ok", label: "Adicionar", icon: "fa-solid fa-plus", default: true, callback: (e, b) => [...b.form.querySelectorAll(":checked")].map(x => x.value) }, { action: "nao", label: "Cancelar" }] });
  if (!Array.isArray(r)) return;
  for (const v of r) { const id = v.slice(2), k = v[0] === "t" ? mundo.tokens.get(id) : null; await entrarNoCombate(k?.actor ?? game.actors.get(id), k); }
}

/* ---------- Conteúdo (compêndios) ---------- */
function telaConteudo() {
  const p = mundo.pacotes.get(pacoteAberto);
  if (!p) {
    const doMundo = game.items.filter(x => x.visible);
    return `<div class="lat-topo"><strong>Conteúdo do EPM</strong></div><div class="lat-rolar"><ul class="lat-pacotes">${[...mundo.pacotes.values()].map(x => `<li><button type="button" data-faz="pacote" data-id="${x.collection}">${i({ Actor: "fa-dragon", Item: "fa-suitcase", JournalEntry: "fa-book-open", RollTable: "fa-table-list" }[x.documentName])}<span>${escapar(x.title.replace("EPM · ", ""))}</span><em>${x.size}</em></button></li>`).join("")}
      ${doMundo.length ? `<li><button type="button" data-faz="pacote" data-id="mundo">${i("fa-box-open")}<span>Itens da mesa</span><em>${doMundo.length}</em></button></li>` : ""}</ul>
      <p class="lat-dica">Abra uma lista e arraste para a ficha, ou clique para ver.</p></div>`;
  }
  const docs = p.docs.filter(d => bate(d.name)).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "pt-BR"));
  const li = d => `<li class="lat-linha" ${["Item", "Actor"].includes(d.documentName) ? `draggable="true" data-arrastar="${d.documentName}" data-uuid="${d.uuid}"` : ""}><button type="button" class="lat-nome" data-faz="abrirConteudo" data-uuid="${d.uuid}">${d.img ? `<img src="${escapar(d.img)}" alt="" loading="lazy">` : ""}<span><strong>${escapar(d.name)}</strong></span></button></li>`;
  const pasta = f => {
    const dentro = p.pastas.filter(x => x.folder === f._id).map(pasta).join(""), seus = docs.filter(d => d._source.folder === f._id);
    if (!dentro && !seus.length) return "";
    const ab = busca || pastas.has(f._id);
    return `<details ${ab ? "open" : ""} data-pasta="${f._id}"><summary>${escapar(f.name)} ${seus.length ? `<em>${seus.length}</em>` : ""}</summary>${ab ? `${dentro}<ul>${seus.map(li).join("")}</ul>` : ""}</details>`;
  };
  const raiz = docs.filter(d => !p.pastas.some(f => f._id === d._source.folder));
  return `${caixaBusca("Buscar aqui", `<button type="button" class="lat-ic" data-faz="pacote" data-id="" title="Voltar" aria-label="Voltar">${i("fa-arrow-left")}</button>`)}<div class="lat-titulo">${escapar(p.title.replace("EPM · ", ""))}</div>
    <div class="lat-rolar">${p.pastas.filter(f => !f.folder).map(pasta).join("")}<ul>${raiz.slice(0, 300).map(li).join("")}</ul>${docs.length ? "" : '<p class="lat-vazio">Nada com esse nome.</p>'}</div>`;
}
async function abrirConteudo(uuid) {
  const d = fromUuidSync(uuid);
  if (!d) return;
  if (d.documentName === "JournalEntry") return d.sheet.render(true);
  if (d.documentName === "RollTable") {
    const total = (await new Roll(d.formula).evaluate()).total;
    const r = d.results.find(x => total >= x.range[0] && total <= x.range[1]);
    return ChatMessage.create(ChatMessage.applyRollMode({ content: `<p><strong>${escapar(d.name)}</strong></p><p>${r?.documentUuid ? `@UUID[${r.documentUuid}]{${escapar(r.name)}}` : escapar(r?.name ?? "Nada")}</p>` }, "gmroll")).then(() => irPara("chat"));
  }
  const eAtor = d.documentName === "Actor";
  const alvo = game.user.character ?? game.actors.find(a => a.isOwner && a.sheet?.rendered);
  const r = await DialogV2.wait({ window: { title: d.name }, classes: ["epm-dialogo"], position: { width: 480 },
    content: `<div class="lat-previa">${d.img ? `<img src="${escapar(d.img)}" alt="">` : ""}<div>${await TextEditor.enrichHTML(eAtor ? d.flags["epm-ficha"]?.sobre?.outros ?? "" : d.system.description?.value ?? "") || "<p>Sem descrição.</p>"}</div></div>`,
    buttons: [...(eAtor && game.user.isGM ? [{ action: "mesa", label: "Colocar na mesa", icon: "fa-solid fa-plus", default: true }] : []), ...(!eAtor && alvo?.isOwner ? [{ action: "dar", label: `Pôr em ${alvo.name}`, icon: "fa-solid fa-user-plus", default: true }] : []), { action: "nao", label: "Fechar" }] });
  if (r === "mesa") { const o = d.toObject(); delete o._id; o.folder = null; const a = await Actor.create(o); irPara("fichas"); a.sheet.render(true); }
  if (r === "dar") { const f = alvo.sheet; if (!f.rendered) await f.render(true); await f._soltarItem({ type: "Item", uuid: d.uuid }); }
}

/* ---------- Mesa ---------- */
const FERRAMENTAS = [["escudo", "fa-shield", "Escudo do Mestre", true], ["grupo", "fa-people-group", "Painel do grupo", true], ["npc", "fa-user-plus", "NPC rápido", true], ["bestiario", "fa-dragon", "Bestiário", true], ["tempo", "fa-hourglass-half", "Pular tempo (grupo)", true], ["grimorio", "fa-hat-wizard", "Grimório de Magias"], ["site", "fa-book-skull", "Grimório do Multiverso"], ["catalogo", "fa-store", "Catálogo de itens"], ["manual", "fa-book-open", "Manual"]];
function telaMesa() {
  const gm = game.user.isGM, n = mundo.nuvem;
  const estado = n ? { ligada: "Salvando também na nuvem", ligando: "Conectando à nuvem…", erro: `Erro na nuvem: ${n.erro}` }[n.estado] : "Guardada nos navegadores de quem joga";
  return `<div class="lat-rolar lat-mesa"><h3>Ferramentas</h3><div class="lat-grade">${FERRAMENTAS.filter(f => gm || !f[3]).map(([id, ic, l]) => `<button type="button" data-faz="ferramenta" data-id="${id}">${i(ic)}<span>${l}</span></button>`).join("")}</div>
    <h3>Dados da mesa</h3><p class="${n?.estado === "erro" ? "erro" : ""}">${escapar(estado)}.</p>${mundo.mesa.semBanco ? '<p class="erro">Este navegador bloqueou o armazenamento. As fichas somem daqui ao fechar a página.</p>' : ""}
    <div class="lat-coluna"><button type="button" data-faz="copia">${i("fa-download")} Baixar cópia de segurança</button><button type="button" data-faz="importar">${i("fa-file-import")} Importar fichas ou cópia</button>${gm ? `<button type="button" data-faz="nuvem">${i("fa-cloud")} ${n ? "Configurar" : "Ligar"} a nuvem (opcional)</button>` : ""}</div>
    <h3>Na sala</h3><ul class="lat-gente">${game.users.map(u => u).sort((a, b) => b.active - a.active).map(u => `<li class="${u.active ? "" : "fora"}"><span style="background:${/^#[0-9a-f]{6}$/i.test(u.color) ? u.color : "#888"}"></span>${escapar(u.name)} <em>${u.isGM ? "Mestre" : u.character ? escapar(u.character.name) : ""}</em></li>`).join("")}</ul>
    <h3>Opções</h3><div class="lat-coluna"><button type="button" data-faz="opcoes">${i("fa-sliders")} Opções do EPM</button>${mundo.obr ? `<button type="button" data-faz="tamanho">${i("fa-up-right-and-down-left-from-center")} Tamanho da janela</button>` : ""}</div>
    <p class="lat-dica">Regras da Ficha EPM ${escapar(game.modules.get("epm-ficha").version)} · extensão ${escapar(mundo.versao)}</p></div>`;
}
async function ferramenta(id) {
  const a = selecionados()[0]?.actor ?? game.user.character ?? null;
  if (id === "escudo") return api().escudoMestre();
  if (id === "grupo") return api().painelGrupo();
  if (id === "npc") return (await mod("criar-npc.mjs")).criarNpcRapido();
  if (id === "bestiario") return api().bestiario();
  if (id === "tempo") return (await mod("pular-tempo.mjs")).pularTempoGrupo();
  if (id === "grimorio") return api().grimorio({ actor: a });
  if (id === "site") return api().grimorioSite({ actor: a });
  if (id === "catalogo") return (await mod("catalogo-app.mjs")).abrirCatalogo({ actor: a });
  if (id === "manual") return (await mod("conteudo-epm.mjs")).abrirManual();
}
const OCULTAS = /condicoesHud|avisoFichaPadrao|barraToken|itemPiles|marcadorTurno/;
async function opcoes() {
  const gm = game.user.isGM;
  const l = [...game.settings.settings.values()].filter(s => s.config && (gm || s.scope !== "world") && !OCULTAS.test(s.key));
  const campo = s => {
    const v = game.settings.get(s.ns, s.key), id = `${s.ns}.${s.key}`;
    const c = s.choices ? `<select name="${id}">${Object.entries(s.choices).map(([k, t]) => `<option value="${escapar(k)}" ${String(v) === k ? "selected" : ""}>${escapar(t)}</option>`).join("")}</select>` : s.type === Boolean ? `<input type="checkbox" name="${id}" ${v ? "checked" : ""}>` : `<input type="${s.type === Number ? "number" : "text"}" name="${id}" value="${escapar(v)}" ${s.range ? `min="${s.range.min}" max="${s.range.max}" step="${s.range.step}"` : ""}>`;
    return `<label class="lat-opcao"><span><strong>${escapar(s.name)}</strong><small>${escapar(s.hint ?? "")}</small></span>${c}</label>`;
  };
  const r = await DialogV2.wait({ window: { title: "Opções do EPM" }, classes: ["epm-dialogo"], modal: true, position: { width: 620 }, content: `<div class="lat-opcoes">${l.map(campo).join("")}</div>`,
    buttons: [{ action: "ok", label: "Salvar", icon: "fa-solid fa-check", default: true, callback: (e, b) => l.map(s => { const el = b.form.elements[`${s.ns}.${s.key}`]; return [s, s.type === Boolean ? el.checked : s.type === Number ? Number(el.value) : el.value]; }) }, ...(gm ? [{ action: "num", label: "Números dos estilos e treinos", icon: "fa-solid fa-calculator" }] : []), { action: "nao", label: "Cancelar" }] });
  if (r === "num") { const M = game.settings.menus.get("epm-ficha.numerosBonusMenu"); return new M.type().render(true); }
  if (Array.isArray(r)) for (const [s, v] of r) if (v !== game.settings.get(s.ns, s.key)) await game.settings.set(s.ns, s.key, v);
}
async function configurarNuvem() {
  const at = mundo.nuvem?.cfg ?? {};
  const r = await DialogV2.wait({ window: { title: "Nuvem (Supabase)" }, classes: ["epm-dialogo"], modal: true, position: { width: 520 },
    content: `<p>Guarda uma cópia das fichas num banco gratuito seu, para nada depender dos navegadores. O passo a passo está no LEIA-ME da extensão.</p>
      <label class="epm-campo"><span>Endereço do projeto (Project URL)</span><input type="url" name="url" value="${escapar(at.url ?? "")}" placeholder="https://xxxx.supabase.co"></label>
      <label class="epm-campo"><span>Chave pública (anon ou publishable)</span><input type="text" name="chave" value="${escapar(at.chave ?? "")}"></label>
      <p class="epm-dica">Use só a chave pública. A chave "service_role" ou "secret" dá acesso total ao banco e não deve ser colada aqui.</p>`,
    buttons: [{ action: "ok", label: "Ligar", icon: "fa-solid fa-cloud", default: true, callback: (e, b) => ({ url: b.form.elements.url.value.trim(), chave: b.form.elements.chave.value.trim() }) }, ...(mundo.nuvem ? [{ action: "off", label: "Desligar", icon: "fa-solid fa-cloud-slash" }] : []), { action: "nao", label: "Cancelar" }] });
  if (r === "off") return salvarNuvem(null);
  if (!r?.url || !r.chave) return;
  if (!/^https:\/\//.test(r.url)) return ui.notifications.warn("O endereço precisa começar com https://");
  let papel = ""; try { papel = JSON.parse(atob(r.chave.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role; } catch { /* chave no formato novo */ }
  if (papel === "service_role" || /^sb_secret_/.test(r.chave)) return ui.notifications.error("Essa é a chave secreta do banco. Use a chave pública (anon ou publishable).");
  const cfg = { ...r, mesa: at.mesa ?? foundry.utils.randomID(32) };
  const teste = new Nuvem(cfg);
  if ((await teste.sincronizar()) === "erro") return ui.notifications.error(`Não conectou. ${teste.erro}`);
  await salvarNuvem(cfg);
  ui.notifications.info("Nuvem ligada. Os jogadores conectam sozinhos.");
}
async function salvarNuvem(cfg) {
  if (mundo.obr) await mundo.obr.room.setMetadata({ [`${NS}/nuvem`]: cfg ?? null });
  else localStorage.setItem(`epm-nuvem-${mundo.sala}`, JSON.stringify(cfg));
  usarNuvem(cfg);
}
export function usarNuvem(cfg) {
  if (JSON.stringify(cfg ?? null) === JSON.stringify(mundo.nuvem?.cfg ?? null)) return;
  mundo.nuvem = cfg ? new Nuvem(cfg) : null;
  mundo.mesa.aoGravar = cfg ? ch => mundo.nuvem.gravar(ch) : null;
  Hooks.callAll("epmNuvem");
  return mundo.nuvem?.sincronizar().then(() => Hooks.callAll("epmNuvem"));
}
async function tamanho() {
  const r = await DialogV2.wait({ window: { title: "Tamanho da janela" }, classes: ["epm-dialogo", "epm-menu"], modal: true, position: { width: 320 }, content: "", buttons: [["Pequena", 760, 640], ["Média", 1000, 760], ["Grande", 1240, 900], ["Máxima", 1900, 1200]].map(([l, w, h]) => ({ action: `${w}x${h}`, label: l })) });
  if (!/x/.test(r ?? "")) return;
  localStorage.setItem("epm-tamanho", r);
  aplicarTamanho();
}
export async function aplicarTamanho() {
  const m = /^(\d+)x(\d+)$/.exec(localStorage.getItem("epm-tamanho") ?? "");
  if (m && mundo.obr) { await mundo.obr.action.setWidth(Number(m[1])); await mundo.obr.action.setHeight(Number(m[2])); }
}

/* ---------- Eventos ---------- */
const FAZ = {
  abrir: d => fromUuidSync(d.uuid)?.sheet?.render(true),
  novaFicha, importar: () => importar(), menuFicha: d => menuFicha(d.id), escolherAlvos,
  tirarAlvo: async d => { mundo.alvos.delete(d.id); const k = selecionados().filter(x => x.actorId === d.id).map(x => x.id); if (k.length) await mundo.obr.player.deselect(k); desenharAlvos(); },
  apagarMsg: d => game.messages.get(d.id)?.delete(),
  addCombate, comecar: () => game.combat.startCombat(), passar: () => game.combat.nextTurn(), voltar: () => game.combat.previousTurn(), encerrar: () => game.combat.endCombat(),
  iniciativa: d => game.combat.rollInitiative([d.id]), iniTodos: () => game.combat.rollAll(),
  derrotado: d => { const c = game.combat.combatants.get(d.id); return c.update({ defeated: !c.defeated }); }, sairCombate: d => game.combat.deleteEmbeddedDocuments("Combatant", [d.id]),
  pacote: d => { pacoteAberto = d.id; busca = ""; pastas.clear(); if (d.id === "mundo") return itensDaMesa(); desenhar(); }, abrirConteudo: d => abrirConteudo(d.uuid),
  ferramenta: d => ferramenta(d.id), copia: () => copiaDeSeguranca(), nuvem: configurarNuvem, opcoes, tamanho
};
function itensDaMesa() {
  pacoteAberto = "";
  const l = game.items.filter(x => x.visible).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  $("#lat-corpo").innerHTML = `<div class="lat-topo"><button type="button" class="lat-ic" data-faz="pacote" data-id="" aria-label="Voltar">${i("fa-arrow-left")}</button><strong>Itens da mesa</strong></div><div class="lat-rolar"><ul>${l.map(d => `<li class="lat-linha" draggable="true" data-arrastar="Item" data-uuid="${d.uuid}"><button type="button" class="lat-nome" data-faz="abrir" data-uuid="${d.uuid}"><img src="${escapar(d.img)}" alt=""><span><strong>${escapar(d.name)}</strong></span></button></li>`).join("")}</ul></div>`;
}
async function clicar(ev) {
  const a = ev.target.closest("[data-lat]");
  if (a) return a.dataset.lat === aba && !recolhida() ? null : irPara(a.dataset.lat);
  if (ev.target.closest("[data-lat-recolher]")) return recolher(!recolhida());
  const s = ev.target.closest("summary");
  if (s) {
    const d = s.parentElement;
    if (!d.dataset.pasta) return;
    const id = d.dataset.pasta, inv = "inverso" in d.dataset;
    d.open === inv ? pastas.add(id) : pastas.delete(id);
    if (!inv) { ev.preventDefault(); d.open ? pastas.delete(id) : pastas.add(id); desenhar(); }
    return;
  }
  const b = ev.target.closest("[data-faz]");
  if (!b) return;
  try { await FAZ[b.dataset.faz]?.(b.dataset); } catch (err) { console.error("EPM |", err); ui.notifications.error(err.message); }
}
function digitar(ev) { if (ev.target.matches("[data-busca]")) { busca = ev.target.value; agendar(); } }
function mudar(ev) {
  if (ev.target.matches("[data-modo]")) game.settings.set("core", "rollMode", ev.target.value);
  if (ev.target.dataset.ini) game.combat.setInitiative(ev.target.dataset.ini, ev.target.value === "" ? null : Number(ev.target.value));
}
export { agendarBarras };
