/**
 * Página de fundo: fica aberta enquanto a sala estiver aberta. Põe as opções no menu dos tokens e, quando a janela
 * do EPM não está carregada neste navegador, continua guardando e enviando as mudanças da mesa.
 */
import OBR from "@owlbear-rodeo/sdk";
import { Rede } from "./rede.js";
import { Mesa } from "./mesa.js";
import { META, NS } from "./chaves.js";

const icone = n => new URL(`assets-epm/${n}.svg`, location.href).href;
async function pedir(acao, itens) {
  const p = { acao, itens: itens.map(i => i.id), quando: Date.now() };
  localStorage.setItem("epm-pedido", JSON.stringify(p));
  new BroadcastChannel("epm-pedido").postMessage(p);
  if (acao !== "alvo") await OBR.action.open();
}

OBR.onReady(async () => {
  const camada = { key: "layer", value: "CHARACTER" }, montaria = { key: "layer", value: "MOUNT" };
  const ligado = { key: ["metadata", META], value: undefined, operator: "!=" };
  const solto = { key: ["metadata", META], value: undefined };
  const menu = (id, icon, label, filter, acao) => OBR.contextMenu.create({ id: `${NS}/${id}`, icons: [{ icon: icone(icon), label, filter }], onClick: c => pedir(acao, c.items) });
  await menu("abrir", "ficha", "Abrir ficha EPM", { every: [ligado], max: 1 }, "abrir");
  await menu("alvo", "alvo", "Marcar alvo (EPM)", { every: [ligado] }, "alvo");
  await menu("ligar", "ligar", "Ligar a uma ficha EPM", { every: [solto], some: [camada, montaria], permissions: ["UPDATE"] }, "ligar");
  await menu("desligar", "desligar", "Trocar ou soltar a ficha EPM", { every: [ligado], roles: ["GM"] }, "trocar");
  await menu("combate", "combate", "Entrar no combate EPM", { every: [ligado] }, "combate");

  const eu = OBR.player.id;
  const sala = OBR.room.id;
  let mestre = (await OBR.player.getRole()) === "GM";
  OBR.player.onChange(p => { mestre = p.role === "GM"; });
  const rede = new Rede({ obr: OBR, sala });
  const janelaAberta = async () => { const { held = [] } = (await navigator.locks?.query?.()) ?? {}; return held.some(l => l.name === `epm-janela-${sala}`); };
  let dormiu = false, acordando = null;
  /** A janela mudou os dados enquanto esta página descansava: lê tudo de novo do navegador. */
  const acordar = () => {
    if (dormiu) { dormiu = false; acordando = (async () => { mesa.despejar(); mesa.docs.clear(); await mesa.abrir(); })(); }
    return acordando;
  };
  const mesa = new Mesa({ sala, rede: { ouvir: fn => rede.ouvir(async m => {
    // Com a janela do EPM carregada, é ela quem cuida de tudo
    if (await janelaAberta()) { dormiu = true; return; }
    await acordar();
    return fn(m);
  }), enviar: m => rede.enviar(m), get ultimoPedaco() { return rede.ultimoPedaco; } }, eu, souMestre: () => mestre });
  mesa.livre = async () => !(await janelaAberta());
  rede.aoPerder = () => mesa.reconferir();
  const assumir = async () => {
    if (await janelaAberta()) return;
    OBR.player.setMetadata({ [`${NS}/janela`]: false }).catch(() => null);
    await acordar();
    mesa.oi();
  };
  // Ao fechar, a janela pode não ter mandado a última mudança: esta página confere com a mesa
  new BroadcastChannel("epm-pedido").onmessage = ev => { if (ev.data?.acao === "saiu" && ev.data.sala === sala) { dormiu = true; setTimeout(assumir, 1200); } };
  await mesa.abrir();
  setTimeout(assumir, 4000);
  addEventListener("online", () => mesa.reconferir());
});
