/**
 * Inimigos por nível (0.9.0; recalibrada na 0.9.3 sem talentos, com treinamentos, habilidades e HUI): uma linha por nível de 1 a 100
 * (51–100 são projeção, até o multiarquétipo ter regras). Lacaio usa a CA, o acerto e a CD do Monstro.
 * Ordem das contas: tabela → raridade → poder do grupo; PV e dano arredondados no fim (dano do Lacaio com 1 casa).
 * A primeira parte é pura (testável fora do Foundry).
 */
import { FLAG } from "./config.mjs";
import { int } from "./data.mjs";
import { escapar } from "./helpers.mjs";

const P = `flags.${FLAG}`;

/** [nível, Monstro [CA, acerto, CD, PV, dano], Forte [...], Chefe [...], Lacaio [PV, dano]] */
export const TABELA_INIMIGOS = [
  [1, [18,14,20,61,23], [19,15,22,119,23], [20,16,24,233,27], [15,5.6]],
  [2, [19,14,20,61,26], [20,15,22,120,26], [21,16,24,234,31], [15,6.4]],
  [3, [19,14,20,70,31], [20,15,22,136,31], [21,16,24,266,38], [17,7.8]],
  [4, [20,14,20,81,37], [21,15,22,157,37], [22,16,24,306,46], [20,9.4]],
  [5, [20,14,20,89,43], [21,15,22,174,43], [22,16,24,338,51], [22,10.7]],
  [6, [21,14,20,98,50], [22,15,22,192,50], [23,16,24,375,58], [25,12.3]],
  [7, [21,14,20,110,56], [22,15,22,215,56], [23,16,24,418,67], [28,14]],
  [8, [22,14,20,120,62], [23,15,22,234,62], [24,16,24,456,75], [30,15.6]],
  [9, [22,14,20,130,69], [23,15,22,253,69], [24,16,24,493,82], [33,17.2]],
  [10, [24,14,20,143,77], [25,15,22,279,77], [26,16,24,543,92], [35,19.2]],
  [11, [24,14,20,156,85], [25,15,22,305,85], [26,16,24,593,102], [39,21.6]],
  [12, [24,15,20,172,95], [25,16,22,334,95], [26,17,24,652,113], [42,23.7]],
  [13, [24,15,20,188,105], [25,16,22,367,105], [26,17,24,715,126], [47,25.7]],
  [14, [26,15,20,200,112], [27,16,22,389,112], [28,17,24,758,135], [50,27.6]],
  [15, [30,15,25,211,120], [31,16,27,412,120], [32,17,29,802,144], [53,30.4]],
  [16, [32,15,25,225,129], [33,16,27,439,129], [34,17,29,857,155], [56,32.4]],
  [17, [32,15,25,240,138], [33,16,27,466,138], [34,17,29,909,166], [60,34.4]],
  [18, [32,15,25,251,146], [33,16,27,489,146], [34,17,29,954,176], [63,36.5]],
  [19, [32,15,25,273,159], [33,16,27,531,159], [34,17,29,1034,192], [68,39.5]],
  [20, [34,15,25,293,173], [35,16,27,571,173], [36,17,29,1113,207], [73,43.5]],
  [21, [34,15,25,312,186], [35,16,27,609,186], [36,17,29,1187,222], [78,46.6]],
  [22, [34,15,25,331,197], [35,16,27,644,197], [36,17,29,1256,237], [83,49.8]],
  [23, [34,15,25,352,211], [35,16,27,686,211], [36,17,29,1338,254], [88,52.9]],
  [24, [34,18,26,366,221], [35,19,28,714,221], [36,20,30,1393,266], [92,55.7]],
  [25, [34,18,26,384,233], [35,19,28,749,233], [36,20,30,1460,279], [96,57.9]],
  [26, [34,20,27,405,247], [35,21,29,789,247], [36,22,31,1538,296], [101,61.9]],
  [27, [34,20,27,432,265], [35,21,29,843,265], [36,22,31,1642,317], [108,66.5]],
  [28, [34,22,28,453,278], [35,23,30,882,278], [36,24,32,1720,334], [113,69.6]],
  [29, [34,22,28,487,300], [35,23,30,949,300], [36,24,32,1849,360], [121,75.3]],
  [30, [34,24,29,513,318], [35,25,31,999,318], [36,26,33,1947,381], [128,79.9]],
  [31, [34,24,29,536,334], [35,25,31,1044,334], [36,26,33,2036,400], [134,83.8]],
  [32, [34,26,30,563,351], [35,27,32,1096,351], [36,28,34,2136,422], [141,88.1]],
  [33, [34,26,30,593,371], [35,27,32,1155,371], [36,28,34,2253,446], [148,92.6]],
  [34, [34,28,31,615,387], [35,29,33,1200,387], [36,30,35,2339,465], [154,96.8]],
  [35, [40,28,36,653,413], [41,29,38,1274,413], [42,30,40,2482,495], [164,103.4]],
  [36, [40,31,37,694,439], [41,32,39,1352,439], [42,33,41,2635,527], [174,110.1]],
  [37, [40,31,37,719,456], [41,32,39,1401,456], [42,33,41,2731,549], [180,114.4]],
  [38, [40,32,38,752,480], [41,33,40,1467,480], [42,34,42,2859,576], [188,120.2]],
  [39, [40,32,38,790,506], [41,33,40,1541,506], [42,34,42,3004,606], [198,126.1]],
  [40, [40,33,39,826,530], [41,34,41,1608,530], [42,35,43,3136,635], [206,132.4]],
  [41, [40,33,39,858,552], [41,34,41,1673,552], [42,35,43,3260,662], [214,138.5]],
  [42, [40,34,40,906,584], [41,35,42,1766,584], [42,36,44,3441,701], [226,145.5]],
  [43, [40,34,40,942,610], [41,35,42,1836,610], [42,36,44,3579,731], [235,152.2]],
  [44, [40,35,41,991,643], [41,36,43,1933,643], [42,37,45,3767,771], [247,160.7]],
  [45, [40,35,41,1026,666], [41,36,43,2000,666], [42,37,45,3897,800], [256,166.3]],
  [46, [40,36,42,1065,695], [41,37,44,2078,695], [42,38,46,4048,834], [266,173.4]],
  [47, [40,36,42,1099,718], [41,37,44,2144,718], [42,38,46,4177,861], [275,179]],
  [48, [40,36,42,1148,751], [41,37,44,2237,751], [42,38,46,4359,901], [287,187.2]],
  [49, [40,36,42,1173,770], [41,37,44,2288,770], [42,38,46,4458,925], [293,192.2]],
  [50, [40,36,42,1214,798], [41,37,44,2368,798], [42,38,46,4614,958], [303,199.3]],
  [51, [43,39,45,1254,827], [44,40,47,2445,827], [45,41,49,4764,992], [313,207]],
  [52, [43,40,46,1293,854], [44,41,48,2523,854], [45,42,50,4915,1025], [323,213.5]],
  [53, [43,40,46,1334,883], [44,41,48,2601,883], [45,42,50,5069,1060], [334,221.2]],
  [54, [44,40,46,1374,912], [45,41,48,2681,912], [46,42,50,5223,1094], [344,227.8]],
  [55, [44,40,46,1416,941], [45,41,48,2760,941], [46,42,50,5380,1129], [354,235.4]],
  [56, [44,40,46,1457,971], [45,41,48,2842,971], [46,42,50,5539,1165], [365,243.1]],
  [57, [44,41,47,1499,1001], [45,42,49,2924,1001], [46,43,51,5698,1201], [374,249.7]],
  [58, [44,41,47,1542,1031], [45,42,49,3007,1031], [46,43,51,5860,1237], [385,257.3]],
  [59, [45,41,47,1586,1062], [46,42,49,3091,1062], [47,43,51,6024,1275], [396,265]],
  [60, [45,42,48,1628,1093], [46,43,50,3176,1093], [47,44,52,6189,1312], [407,273.8]],
  [61, [45,42,48,1672,1125], [46,43,50,3261,1125], [47,44,52,6355,1349], [418,281.4]],
  [62, [46,42,48,1717,1156], [47,43,50,3347,1156], [48,44,52,6524,1387], [429,289.1]],
  [63, [46,42,48,1762,1189], [47,43,50,3435,1189], [48,44,52,6694,1427], [440,296.7]],
  [64, [46,42,48,1807,1221], [47,43,50,3524,1221], [48,44,52,6866,1466], [452,305.5]],
  [65, [46,43,49,1853,1255], [47,44,51,3612,1255], [48,45,53,7040,1506], [463,313.2]],
  [66, [46,43,49,1899,1288], [47,44,51,3702,1288], [48,45,53,7215,1545], [474,321.9]],
  [67, [47,43,49,1945,1322], [48,44,51,3793,1322], [49,45,53,7391,1586], [486,330.7]],
  [68, [47,44,50,1992,1356], [48,45,52,3885,1356], [49,46,54,7570,1627], [498,339.5]],
  [69, [47,44,50,2040,1391], [48,45,52,3977,1391], [49,46,54,7750,1668], [510,347.1]],
  [70, [48,44,50,2087,1425], [49,45,52,4070,1425], [50,46,54,7931,1710], [522,355.9]],
  [71, [48,44,50,2135,1460], [49,45,52,4164,1460], [50,46,54,8115,1752], [534,364.6]],
  [72, [48,44,50,2185,1496], [49,45,52,4258,1496], [50,46,54,8299,1795], [546,373.4]],
  [73, [48,45,51,2233,1532], [49,46,53,4355,1532], [50,47,55,8486,1837], [558,383.3]],
  [74, [48,45,51,2283,1568], [49,46,53,4451,1568], [50,47,55,8673,1881], [570,392]],
  [75, [49,45,51,2332,1604], [50,46,53,4549,1604], [51,47,55,8863,1925], [584,400.8]],
  [76, [49,46,52,2383,1641], [50,47,54,4646,1641], [51,48,56,9055,1970], [596,410.6]],
  [77, [49,46,52,2433,1679], [50,47,54,4745,1679], [51,48,56,9246,2015], [609,419.4]],
  [78, [50,46,52,2485,1717], [51,47,54,4844,1717], [52,48,56,9441,2060], [621,429.2]],
  [79, [50,46,52,2536,1754], [51,47,54,4945,1754], [52,48,56,9636,2106], [634,439.1]],
  [80, [50,46,52,2587,1793], [51,47,54,5046,1793], [52,48,56,9833,2152], [647,447.9]],
  [81, [50,47,53,2640,1832], [51,48,55,5148,1832], [52,49,57,10032,2198], [660,457.7]],
  [82, [50,47,53,2693,1870], [51,48,55,5251,1870], [52,49,57,10232,2245], [673,467.6]],
  [83, [51,47,53,2746,1910], [52,48,55,5355,1910], [53,49,57,10434,2292], [687,477.4]],
  [84, [51,48,54,2799,1950], [52,49,56,5459,1950], [53,50,58,10637,2340], [700,487.3]],
  [85, [51,48,54,2852,1990], [52,49,56,5564,1990], [53,50,58,10842,2388], [713,497.1]],
  [86, [52,48,54,2907,2030], [53,49,56,5669,2030], [54,50,58,11047,2436], [727,508.1]],
  [87, [52,48,54,2962,2072], [53,49,56,5776,2072], [54,50,58,11256,2486], [740,517.9]],
  [88, [52,48,54,3017,2112], [53,49,56,5882,2112], [54,50,58,11464,2535], [754,527.8]],
  [89, [52,49,55,3073,2154], [53,50,57,5991,2154], [54,51,59,11675,2584], [768,538.7]],
  [90, [52,49,55,3128,2195], [53,50,57,6099,2195], [54,51,59,11886,2635], [782,548.6]],
  [91, [53,49,55,3184,2238], [54,50,57,6209,2238], [55,51,59,12100,2685], [796,559.5]],
  [92, [53,50,56,3240,2280], [54,51,58,6319,2280], [55,52,60,12314,2736], [810,570.5]],
  [93, [53,50,56,3297,2322], [54,51,58,6430,2322], [55,52,60,12530,2788], [825,580.4]],
  [94, [54,50,56,3355,2366], [55,51,58,6542,2366], [56,52,60,12748,2839], [839,591.3]],
  [95, [54,50,56,3412,2410], [55,51,58,6654,2410], [56,52,60,12967,2892], [853,602.3]],
  [96, [54,50,56,3470,2454], [55,51,58,6767,2454], [56,52,60,13187,2944], [867,613.2]],
  [97, [54,51,57,3529,2498], [55,52,59,6881,2498], [56,53,61,13409,2997], [883,624.2]],
  [98, [54,51,57,3587,2541], [55,52,59,6996,2541], [56,53,61,13633,3051], [897,635.1]],
  [99, [55,51,57,3646,2586], [56,52,59,7111,2586], [57,53,61,13857,3104], [912,647.1]],
  [100, [55,52,58,3707,2632], [56,53,60,7227,2632], [57,54,62,14083,3158], [926,658.1]]
];
export const NIVEL_MAX_INIMIGO = 100;
export const NIVEL_CALIBRADO = 50;
export const TIPOS_INIMIGO = { lacaio: "Lacaio", monstro: "Monstro", forte: "Monstro Forte", chefe: "Chefe" };
/** Ataques por rodada (o Chefe: 2 no turno e 2 Lendárias). */
export const ATAQUES_POR_TIPO = { lacaio: 1, monstro: 2, forte: 3, chefe: 4 };
/** Custo no orçamento do encontro (cada jogador vale 1). */
export const CUSTO_TIPO = { lacaio: 0.25, monstro: 1, forte: 2, chefe: 4 };
export const RARIDADES_INIMIGO = {
  comum: { label: "Comum", bonus: 0, mult: 1, custo: 1, exemplo: "Orc" },
  raro: { label: "Raro", bonus: 1, mult: 1.3, custo: 1.5, exemplo: "Líder orc, alfa da matilha" },
  epico: { label: "Épico", bonus: 2, mult: 1.6, custo: 2, exemplo: "Campeão orc" },
  lendario: { label: "Lendário", bonus: 3, mult: 2, custo: 3, exemplo: "Rei orc, criatura única" }
};
/** Poder do grupo: multiplica PV e dano (nível 1–30 / 31+). */
export const PODERES_GRUPO = {
  fraco: { label: "Fraco", dica: "sem talentos nem treinamentos", baixo: 0.7, alto: 0.7 },
  normal: { label: "Normal", dica: "talentos e treinamentos comuns", baixo: 1, alto: 1 },
  equipado: { label: "Equipado", dica: "arma e armadura com Modificações e Encantamento", baixo: 1.2, alto: 1.1 },
  lendario: { label: "Lendário", dica: "Maldição ou Bênção de item, atributos no máximo", baixo: 1.45, alto: 1.25 }
};
/** Tipo de ficha do NPC → coluna da tabela. */
export const TIPO_DA_FICHA = { monstro: "monstro", forte: "forte", chefe: "chefe", comum: "lacaio", importante: "monstro" };

const COLUNA = { monstro: 1, forte: 2, chefe: 3 };

/** Custo de um inimigo no orçamento (tipo × raridade). */
export function custoInimigo(tipo = "monstro", raridade = "comum") {
  const t = CUSTO_TIPO[tipo] ?? CUSTO_TIPO[TIPO_DA_FICHA[tipo]] ?? 1;
  return Math.round(t * (RARIDADES_INIMIGO[raridade]?.custo ?? 1) * 1000) / 1000;
}

/** Dano médio → dados: ~60% em d8 e o resto fixo (25 → 2d8 + 16). */
export function formulaD8(media) {
  const m = Math.max(1, Math.round(Number(media) || 1));
  // 60% do dano no máximo dos dados (o exemplo do patch: 25 → 2d8 + 16)
  const qtd = Math.max(1, Math.round((m * 0.6) / 8));
  const fixo = Math.round(m - qtd * 4.5);
  return fixo > 0 ? `${qtd}d8 + ${fixo}` : fixo < 0 ? `${qtd}d8 - ${-fixo}` : `${qtd}d8`;
}

/** Divide o dano por turno em N partes inteiras (a sobra vai para os primeiros). */
export function dividirDano(total, n) {
  const t = Math.max(n, Math.round(Number(total) || 0));
  const base = Math.floor(t / n);
  return Array.from({ length: n }, (_, i) => base + (i < t - base * n ? 1 : 0));
}

/**
 * Valores do inimigo: tabela → raridade (+CA/acerto/CD, ×PV/dano) → poder do grupo (×PV/dano).
 * Devolve também os ataques prontos (dano em dados), o ataque em área (Forte e Chefe) e o custo no orçamento.
 */
export function inimigoPorNivel(nivel, tipo = "monstro", { raridade = "comum", poder = "normal" } = {}) {
  const n = Math.max(1, Math.min(NIVEL_MAX_INIMIGO, int(nivel, 1)));
  const t = TIPOS_INIMIGO[tipo] ? tipo : "monstro";
  const rar = RARIDADES_INIMIGO[raridade] ? raridade : "comum";
  const pod = PODERES_GRUPO[poder] ? poder : "normal";
  const linha = TABELA_INIMIGOS[n - 1];
  const def = linha[COLUNA[t] ?? 1];
  const r = RARIDADES_INIMIGO[rar];
  const multPoder = n <= 30 ? PODERES_GRUPO[pod].baixo : PODERES_GRUPO[pod].alto;
  const pvBase = t === "lacaio" ? linha[4][0] : def[3];
  const danoBase = t === "lacaio" ? linha[4][1] : def[4];
  const mult = r.mult * multPoder;
  const pv = Math.max(1, Math.round(pvBase * mult));
  const dano = t === "lacaio" ? Math.max(1, Math.round(danoBase * mult * 10) / 10) : Math.max(1, Math.round(danoBase * mult));
  const qtd = ATAQUES_POR_TIPO[t];
  const ataques = dividirDano(dano, qtd).map((media, i) => ({
    media, dano: formulaD8(media), lendaria: t === "chefe" && i >= 2
  }));
  const cd = def[2] + r.bonus;
  const area = t === "forte" || t === "chefe" ? { media: Math.round(dano * 0.6), dano: formulaD8(dano * 0.6), alvos: 3, cd, resistencia: "Reflexo", recarga: 5 } : null;
  return {
    nivel: n, tipo: t, tipoLabel: TIPOS_INIMIGO[t], raridade: rar, raridadeLabel: r.label, poder: pod, poderLabel: PODERES_GRUPO[pod].label,
    projecao: n > NIVEL_CALIBRADO,
    ca: def[0] + r.bonus, acerto: def[1] + r.bonus, cd, pv, dano, ataques, area, custo: custoInimigo(t, rar)
  };
}

/** Etiqueta do orçamento do encontro: custo dos NPCs contra o número de jogadores. */
export function orcamentoEncontro(custos = [], jogadores = 0) {
  const custo = Math.round(custos.reduce((s, c) => s + (Number(c) || 0), 0) * 100) / 100;
  const orc = Math.max(0, int(jogadores));
  const pct = orc ? Math.round((custo / orc) * 100) : 0;
  const etiqueta = !orc || !custo ? "" : pct <= 60 ? "Fácil" : pct <= 120 ? "Justo" : "Difícil";
  return { custo, orcamento: orc, pct, etiqueta, cls: { "Fácil": "ok", "Justo": "aviso", "Difícil": "perigo" }[etiqueta] ?? "" };
}

/** Custo guardado na ficha do NPC (ou calculado pelo tipo e pela raridade). */
export function custoDoNpc(npc = {}) {
  const v = Number(npc.custo);
  if (npc.custo !== undefined && npc.custo !== "" && Number.isFinite(v)) return v;
  return custoInimigo(npc.referencia?.tipo || TIPO_DA_FICHA[npc.tipo] || "monstro", npc.raridade || "comum");
}

/* ---------------- Foundry ---------------- */

/** Poder do grupo salvo no mundo (padrão Normal). */
export function poderDoMundo() {
  try { const v = game.settings.get(FLAG, "poderGrupo"); return PODERES_GRUPO[v] ? v : "normal"; } catch { return "normal"; }
}

/** Botão "Preencher pelo nível" (aba Mestre): CA, acerto, CD, Vida, ataques prontos, raridade e custo. */
export async function preencherPeloNivel(actor) {
  if (!game.user?.isGM) return;
  const { formulario, opcoes } = await import("./mundo.mjs");
  const atual = actor.flags?.[FLAG]?.npc ?? {};
  const ref = atual.referencia ?? {};
  const tipoPadrao = ref.tipo || TIPO_DA_FICHA[atual.tipo] || "monstro";
  const r = await formulario("Preencher pelo nível", `
    <p class="epm-dica">CA, acerto, CD, Vida e dano por turno pela tabela de inimigos (uma linha por nível). Dá para editar tudo depois.</p>
    <div class="epm-dialogo-linha">
      <label class="epm-campo"><span>Nível (1–${NIVEL_MAX_INIMIGO})</span><input type="number" name="nivel" min="1" max="${NIVEL_MAX_INIMIGO}" value="${int(ref.nivel, 1)}"></label>
      <label class="epm-campo"><span>Tipo</span><select name="tipo">${opcoes(Object.entries(TIPOS_INIMIGO), tipoPadrao)}</select></label>
    </div>
    <div class="epm-dialogo-linha">
      <label class="epm-campo" title="${Object.values(RARIDADES_INIMIGO).map(x => `${x.label}: ${x.exemplo}`).join(" · ")}"><span>Raridade</span><select name="raridade">${opcoes(Object.entries(RARIDADES_INIMIGO).map(([id, x]) => [id, x.label]), atual.raridade || "comum")}</select></label>
      <label class="epm-campo" title="${Object.values(PODERES_GRUPO).map(x => `${x.label}: ${x.dica}`).join(" · ")}"><span>Poder do grupo</span><select name="poder">${opcoes(Object.entries(PODERES_GRUPO).map(([id, x]) => [id, x.label]), poderDoMundo())}</select></label>
    </div>
    <p class="epm-dica epm-aviso-projecao" hidden>Acima do nível ${NIVEL_CALIBRADO} os números são uma projeção (o multiarquétipo ainda não tem regras).</p>
    <label class="epm-check"><input type="checkbox" name="vida" checked> Trocar a Vida também</label>
    <label class="epm-check"><input type="checkbox" name="ataques" checked> Criar os ataques prontos (troca os criados antes por este botão)</label>
    <label class="epm-check"><input type="checkbox" name="salvarPoder"> Guardar este poder do grupo como padrão do mundo</label>`, {
    botao: "Preencher",
    render: (ev, dlg) => {
      const raiz = dlg?.element ?? ev?.target?.element ?? document;
      const campo = raiz.querySelector?.("[name=nivel]"), aviso = raiz.querySelector?.(".epm-aviso-projecao");
      const ver = () => { if (aviso) aviso.hidden = int(campo?.value, 1) <= NIVEL_CALIBRADO; };
      campo?.addEventListener?.("input", ver); ver();
    }
  });
  if (!r) return;
  if (r.salvarPoder && PODERES_GRUPO[r.poder]) { try { await game.settings.set(FLAG, "poderGrupo", r.poder); } catch (err) { console.warn("EPM |", err); } }
  const v = inimigoPorNivel(r.nivel, r.tipo, { raridade: r.raridade, poder: r.poder });
  return aplicarInimigo(actor, v, { vida: r.vida !== false, ataques: r.ataques !== false });
}

/** Ataques prontos do inimigo (marcados para serem trocados na próxima vez). */
export function ataquesDoInimigo(v, { nome = "Ataque", tipoDano = "Contundente", pericia = "luta" } = {}) {
  const out = {};
  const agora = Date.now();
  v.ataques.forEach((a, i) => {
    out[`epmini${i}`] = { nome: v.ataques.length > 1 ? `${nome} ${i + 1}${a.lendaria ? " (Lendária)" : ""}` : nome, pericia, bonusAcerto: 0, dano: a.dano,
      tipoDano, critMargem: 20, critMult: 2, notas: `${v.tipoLabel} nível ${v.nivel}: ~${a.media} de dano${a.lendaria ? ". Ação Lendária (fora do turno)." : "."}`, gerado: true, criado: agora + i };
  });
  if (v.area) out.epminiArea = { nome: "Ataque em área", pericia, bonusAcerto: 0, dano: v.area.dano, tipoDano, critMargem: 20, critMult: 2, gerado: true, criado: agora + 9,
    notas: `Até ${v.area.alvos} alvos; ${v.area.resistencia} CD ${v.area.cd} para metade. Recarga ${v.area.recarga}–6.` };
  return out;
}

export async function aplicarInimigo(actor, v, { vida = true, ataques = false, chat = true } = {}) {
  const { estadoAtor } = await import("./mecanicas.mjs");
  const { ficha } = estadoAtor(actor);
  const d = actor.flags?.[FLAG] ?? {};
  const upd = {};
  // CA: o que falta vai para "outros" da CA
  upd[`${P}.ca.bonus`] = int(d.ca?.bonus) + int(d.ca?.armadura) + (v.ca - ficha.ca.total);
  if (d.ca?.armadura !== undefined) upd[`${P}.ca.armadura`] = 0;
  // Acerto: Luta e Pontaria chegam ao valor (no "outros" da perícia)
  for (const id of ["luta", "pontaria"]) {
    const per = ficha.periciaPorId?.[id];
    if (per) upd[`${P}.pericias.${id}.outros`] = int(d.pericias?.[id]?.outros) + (v.acerto - per.total);
  }
  // CD: a perícia da DT (Arcanismo) chega ao valor
  const perCd = ficha.cd?.pericia;
  if (perCd && d.pericias?.[perCd]) upd[`${P}.pericias.${perCd}.outros`] = int(upd[`${P}.pericias.${perCd}.outros`] ?? d.pericias[perCd].outros) + (v.cd - ficha.cd.valor);
  if (vida) { upd["system.attributes.hp.max"] = v.pv; upd["system.attributes.hp.value"] = v.pv; }
  const { ataques: _a, area: _ar, ...ref } = v;
  upd[`${P}.npc.referencia`] = ref;
  upd[`${P}.npc.nd`] = v.nivel;
  upd[`${P}.npc.raridade`] = v.raridade ?? "comum";
  upd[`${P}.npc.custo`] = v.custo ?? custoInimigo(v.tipo, v.raridade);
  if (ataques && v.ataques?.length) {
    const velhos = Object.entries(d.ataques ?? {}).filter(([, a]) => a?.gerado).map(([id]) => id);
    for (const id of velhos) upd[`${P}.ataques.-=${id}`] = null;
    const modelo = Object.values(d.ataques ?? {}).find(a => a && !a.gerado);
    const novos = ataquesDoInimigo(v, { nome: modelo?.nome || "Ataque", tipoDano: modelo?.tipoDano || "Contundente", pericia: modelo?.pericia || "luta" });
    for (const [id, a] of Object.entries(novos)) upd[`${P}.ataques.${id}`] = a;
    if (v.area) {
      const rec = Object.entries(d.npc?.recargas ?? {}).find(([, x]) => x?.nome === "Ataque em área");
      upd[`${P}.npc.recargas.${rec?.[0] ?? "epminiArea"}`] = { nome: "Ataque em área", min: v.area.recarga, pronta: true };
    }
  }
  // Limpar os ataques gerados antes de gravar os novos (as chaves "-=" e os novos com o mesmo id não podem ir juntos)
  const apagar = Object.fromEntries(Object.entries(upd).filter(([k]) => k.includes(".ataques.-=")));
  if (Object.keys(apagar).length) { await actor.update(apagar); for (const k of Object.keys(apagar)) delete upd[k]; }
  await actor.update(upd);
  if (chat) await ChatMessage.create({
    whisper: [...(game.users ?? [])].filter(u => u.isGM).map(u => u.id),
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="epm-chat epm-chat-nota" style="--epm-cor-cartao:#C9A35A"><p><strong>${escapar(actor.name)}: ${escapar(v.tipoLabel)}${v.raridade && v.raridade !== "comum" ? ` ${escapar(v.raridadeLabel)}` : ""} de nível ${v.nivel}</strong>${v.projecao ? " <em>(projeção)</em>" : ""}</p>
      <p>CA ${v.ca} · Acerto +${v.acerto} · CD ${v.cd} · Vida ${v.pv} · Dano por turno ~${v.dano}${v.ataques?.length ? ` em ${v.ataques.length} ataque(s)` : ""}${v.poder && v.poder !== "normal" ? ` · grupo ${escapar(v.poderLabel)}` : ""} · custo ${v.custo}</p></div>`
  });
  return v;
}
