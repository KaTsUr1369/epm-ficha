/*
 * MACRO DO FOUNDRY: exporta as fichas EPM para o Owlbear Rodeo.
 * No Foundry: barra de macros > clique num espaço vazio > Tipo "Script" > cole tudo > Salvar > clique na macro.
 * Só lê os dados: nada muda no Foundry.
 */
const FLAG = "epm-ficha";
const temFicha = a => a.flags?.[FLAG];
const todas = game.actors.filter(a => temFicha(a) && a.isOwner);
if (!todas.length) return ui.notifications.warn("Não encontrei fichas EPM que você possa exportar.");

const linhas = todas.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, "pt-BR")).map(a =>
  `<label style="display:flex;gap:8px;align-items:center;margin:2px 0"><input type="checkbox" name="f" value="${a.id}" ${a.type === "character" ? "checked" : ""}> ${foundry.utils.escapeHTML(a.name)} <small>(${a.type === "npc" ? "NPC" : "personagem"})</small></label>`).join("");
const escolha = await foundry.applications.api.DialogV2.wait({
  window: { title: "Exportar fichas EPM para o Owlbear" }, position: { width: 460 }, rejectClose: false,
  content: `<div style="max-height:50vh;overflow:auto">${linhas}</div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" name="imagens" checked> Levar as imagens junto (reduzidas)</label>
    ${game.user.isGM ? '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="mundo" checked> Levar também as regras do mundo e os itens EPM da aba Itens</label>' : ""}`,
  buttons: [
    { action: "ok", label: "Exportar", icon: "fa-solid fa-file-export", default: true, callback: (ev, b) => ({
      ids: [...b.form.querySelectorAll("[name=f]:checked")].map(i => i.value), imagens: b.form.elements.imagens.checked, mundo: !!b.form.elements.mundo?.checked }) },
    { action: "nao", label: "Cancelar" }
  ]
});
if (!escolha?.ids?.length) return;
ui.notifications.info("Exportando… pode levar um minuto por causa das imagens.");

const pacote = { epmOwlbear: 1, de: game.world.title, quando: new Date().toISOString(), atores: [], itens: [], ajustes: {}, imagens: {} };
pacote.atores = escolha.ids.map(id => game.actors.get(id).toObject());
if (escolha.mundo) {
  pacote.itens = game.items.filter(temFicha).map(i => i.toObject());
  for (const [chave, cfg] of game.settings.settings) {
    if (!chave.startsWith(`${FLAG}.`) || cfg.scope !== "world" || /assinatura|artes|discord|migracao|dockConfigurado|grimorioSite|polyglot|ultimaVersao/i.test(chave)) continue;
    try { pacote.ajustes[chave.slice(FLAG.length + 1)] = game.settings.get(FLAG, chave.slice(FLAG.length + 1)); } catch { /* sem valor */ }
  }
}

if (escolha.imagens) {
  // Junta os caminhos de imagem usados nas fichas; retratos maiores, ícones de itens menores
  const lados = new Map();
  const ver = (v, lado) => {
    if (typeof v === "string") {
      const tem = v.match(/^(?!data:|https?:|modules\/epm-ficha\/).+\.(webp|png|jpe?g|gif|svg|avif)(\?[^\s<>]*)?$/i);
      if (tem) lados.set(v, Math.max(lados.get(v) ?? 0, lado));
      for (const m of v.matchAll(/src="([^"]+\.(?:webp|png|jpe?g|gif|avif)(?:\?[^\"]*)?)"/gi)) if (!/^(data:|https?:)/.test(m[1])) lados.set(m[1], Math.max(lados.get(m[1]) ?? 0, 480));
    } else if (v && typeof v === "object") for (const x of Object.values(v)) ver(x, lado);
  };
  for (const a of pacote.atores) { const { items, ...resto } = a; ver(resto, 420); ver(items, 64); }
  ver(pacote.itens, 64);
  let feitas = 0;
  for (const [src, lado] of lados) {
    try {
      const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
      const w0 = img.naturalWidth || lado, h0 = img.naturalHeight || lado, k = Math.min(1, lado / Math.max(w0, h0));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      pacote.imagens[src] = c.toDataURL("image/webp", lado > 100 ? 0.8 : 0.7);
    } catch { console.warn("EPM | imagem não exportada", src); }
    if (++feitas % 40 === 0) ui.notifications.info(`Imagens: ${feitas} de ${lados.size}`);
  }
}
const salvar = foundry.utils.saveDataToFile ?? saveDataToFile;
salvar(JSON.stringify(pacote), "application/json", "fichas-epm-owlbear.json");
ui.notifications.info(`${pacote.atores.length} ficha(s) exportada(s). No Owlbear: aba Fichas > Importar.`);
