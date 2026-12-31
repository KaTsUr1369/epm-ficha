/**
 * Monta o site da extensão em ./docs a partir do módulo do Foundry.
 *   node build.mjs <pasta do epm-ficha> <endereço do site>
 */
import fs from "fs"; import path from "path"; import { build } from "esbuild";
const MOD = process.argv[2] ?? "../epm-ficha";
const URL_SITE = (process.argv[3] ?? "https://katsur1369.github.io/epm-owlbear/").replace(/\/*$/, "/");
const FORA = "docs";
const versao = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
const versaoModulo = JSON.parse(fs.readFileSync(path.join(MOD, "module.json"), "utf8")).version;
fs.rmSync(FORA, { recursive: true, force: true });
fs.cpSync("site", FORA, { recursive: true });
const dest = `${FORA}/modules/epm-ficha`;
for (const p of ["scripts", "templates", "styles", "fonts", "assets", "README.md", "CREDITOS.md"]) fs.cpSync(path.join(MOD, p), `${dest}/${p}`, { recursive: true });

/* Ajustes no módulo: o que só faz sentido dentro do Foundry. Cada um precisa ser encontrado, senão o build para. */
const trocar = (arq, pares) => {
  const f = `${dest}/${arq}`; let t = fs.readFileSync(f, "utf8");
  for (const [de, para] of pares) { if (!t.includes(de)) throw new Error(`${arq}: não achei "${de.slice(0, 70)}". O módulo mudou; ajuste o build.mjs.`); t = t.replaceAll(de, para); }
  fs.writeFileSync(f, t);
};
const semSync = fn => [`export async function ${fn} {`, `export async function ${fn} { return null;`];
fs.rmSync(`${dest}/scripts/quench.mjs`);
trocar("scripts/main.mjs", [['import("./quench.mjs").then(m => m.registrarQuench())', "Promise.resolve()"]]);
trocar("scripts/compendio-classes.mjs", [semSync("sincronizarCompendio({ forcar = false } = {})")]);
trocar("scripts/compendio-itens.mjs", [semSync("sincronizarCompendioItens({ forcar = false } = {})")]);
trocar("scripts/conteudo-epm.mjs", [semSync("sincronizarConteudo()"), semSync("organizarCompendios()")]);
trocar("scripts/imagens.mjs", [["Dos arquivos do Foundry", "Link ou biblioteca do Owlbear"]]);
trocar("scripts/actor-sheet.mjs", [["O dono do módulo", "O dono do módulo"]].filter(() => false));
trocar("scripts/grimorio-site.mjs", [["Veja o aviso no Foundry.", "Veja o aviso na janela do EPM."]]);
trocar("templates/escudo.hbs", [["Crie itens na aba Itens do Foundry.", "Traga itens do Foundry em Fichas → Importar."], ["na aba Itens do Foundry", "nos itens da mesa"], ["dentro do Foundry", "numa janela"]]);

const scripts = fs.readdirSync(`${dest}/scripts`).filter(f => f.endsWith(".mjs") && f !== "main.mjs");
const lista = { name: "lista", setup(b) {
  b.onResolve({ filter: /^virtual:lista$/ }, a => ({ path: a.path, namespace: "lista" }));
  b.onLoad({ filter: /.*/, namespace: "lista" }, () => ({ contents: `export const SCRIPTS=${JSON.stringify(scripts)};export const VERSAO_MODULO=${JSON.stringify(versaoModulo)};export const VERSAO=${JSON.stringify(versao)};` }));
} };
await build({ entryPoints: { app: "src/main.js", fundo: "src/fundo.js" }, bundle: true, minify: true, keepNames: true, format: "esm", target: "es2022", outdir: FORA, plugins: [lista], alias: { handlebars: "handlebars/dist/cjs/handlebars.js" }, legalComments: "linked", define: { global: "globalThis" } });

const fa = "node_modules/@fortawesome/fontawesome-free";
fs.mkdirSync(`${FORA}/fa/css`, { recursive: true }); fs.mkdirSync(`${FORA}/fa/webfonts`, { recursive: true });
fs.copyFileSync(`${fa}/css/all.min.css`, `${FORA}/fa/css/all.min.css`); fs.copyFileSync(`${fa}/LICENSE.txt`, `${FORA}/fa/LICENSE.txt`);
for (const f of fs.readdirSync(`${fa}/webfonts`).filter(f => f.endsWith(".woff2"))) fs.copyFileSync(`${fa}/webfonts/${f}`, `${FORA}/fa/webfonts/${f}`);

fs.mkdirSync(`${FORA}/fontes`, { recursive: true });
const sg = "node_modules/@fontsource-variable/signika";
fs.copyFileSync(`${sg}/files/signika-latin-wght-normal.woff2`, `${FORA}/fontes/signika.woff2`); fs.copyFileSync(`${sg}/LICENSE`, `${FORA}/fontes/signika-LICENSE.txt`);

const u = p => URL_SITE + p;
fs.writeFileSync(`${FORA}/manifest.json`, JSON.stringify({
  name: "Ficha EPM (Escolhidos pelo Multiverso)", version: versao, manifest_version: 1,
  description: "Ficha, rolagens, combate e Escudo do Mestre do RPG Escolhidos pelo Multiverso, ligados aos tokens.",
  author: "KaTsUr1369", homepage_url: URL_SITE, icon: u("assets-epm/icone.svg"), background_url: u("fundo.html"),
  action: { title: "Ficha EPM", icon: u("assets-epm/ficha.svg"), popover: u("index.html"), width: 1240, height: 900 }
}, null, 2));
fs.writeFileSync(`${FORA}/.nojekyll`, "");
console.log(`ok: extensão ${versao} com as regras da ${versaoModulo} em ${FORA}/ (${URL_SITE}manifest.json)`);
