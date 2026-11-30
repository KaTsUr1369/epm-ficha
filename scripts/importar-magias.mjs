/**
 * Botão "Colar texto / Códex": cola um ou vários registros copiados do site (botão "Copiar registro" do
 * Grimório do Multiverso ou do antigo Códex do Vazio) e cria as magias na ficha.
 * (0.9.3: o leitor antigo das páginas do PF2 SRD saiu; ninguém mais o usava.)
 */
import { FLAG } from "./config.mjs";
import { formulario } from "./mundo.mjs";

/** Diálogo do botão "Códex do Vazio": cola um ou vários registros (botão "Copiar registro" do site). */
export async function importarMagias(actor) {
  const C = await import("./codex.mjs");
  const r = await formulario("Importar magias do Códex do Vazio", `
    <p class="epm-dica">Abra o <a href="${C.CODEX_URL}" target="_blank" rel="noopener">Códex do Vazio</a>, clique em <strong>Copiar registro</strong> nas magias que quiser e cole tudo aqui (uma ou várias, uma embaixo da outra). Cada registro vira uma magia no círculo certo; as que a ficha já tem ficam de fora.</p>
    <label class="epm-campo"><span>Registros copiados</span><textarea name="texto" rows="12" placeholder="Bolha Ácida&#10;Nível 0 · Abjuração&#10;Custo: 0 PM · 1 Ação&#10;Alcance: Pessoal · Duração: Instantânea&#10;…"></textarea></label>`, { botao: "Importar", largura: 620 });
  if (!r || !String(r.texto ?? "").trim()) return;
  if (!C.eRegistroCodex(r.texto)) return ui.notifications.warn("Não reconheci o texto. Use o botão \"Copiar registro\" de cada magia no Códex do Vazio.");
  const tem = new Set(actor.items.map(i => i.flags?.[FLAG]?.codex).filter(Boolean));
  const lidas = C.lerRegistrosCodex(r.texto).map(x => C.dadosMagiaCodex(x));
  const novas = lidas.filter(d => !tem.has(d.flags[FLAG].codex));
  const criadas = novas.length ? await actor.createEmbeddedDocuments("Item", novas) : [];
  ui.notifications.info(`Códex do Vazio: ${criadas.length} magia(s) importada(s)${lidas.length > novas.length ? `, ${lidas.length - novas.length} já estavam na ficha` : ""}.`);
}
