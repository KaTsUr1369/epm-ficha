/**
 * Simulador de combate do EPM (0.9.3) para recalibrar a tabela de inimigos 1–50.
 * Usa os dados do módulo: tabela atual, Potência das raridades de habilidade, círculos liberados por nível,
 * Ataque Extra, Maestrias, Fôlego, Utensílios, limite de perícia e Teto de Bônus.
 * Grupo padrão de 4: Combatente (Força, corpo a corpo), Combatente (Destreza, distância), Conjurador, Artífice.
 */
const MOD = new URL("../../scripts/", import.meta.url).href;
const I = await import(MOD + "inimigos-nivel.mjs");
const S = await import(MOD + "habilidades-sistema.mjs");
const A = await import(MOD + "arquetipos.mjs");
const { tetoDeBonus } = await import(MOD + "data.mjs");

let semente = 12345;
const rnd = () => ((semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648);
const d = n => 1 + Math.floor(rnd() * n);
const media = f => { // "3d8 + 10" → média
  let t = 0; String(f).replace(/(\d+)d(\d+)/g, (_, q, l) => { t += q * (+l + 1) / 2; return ""; });
  const fixo = String(f).replace(/\d+d\d+/g, "").match(/[+-]\s*\d+/g); if (fixo) t += fixo.reduce((s, x) => s + +x.replace(/\s/g, ""), 0);
  if (!/d/.test(f)) t = +f || 0; return t;
};
const ORDEM = S.ORDEM_RARIDADES;
/** Raridade máxima de habilidade no nível: o mesmo degrau dos círculos de magia (Rara = 2º círculo…). */
const raridadeNoNivel = n => { let c = 0; for (let i = 0; i <= 6; i++) if (A.circuloLiberado(i, n)) c = i; return ORDEM[c]; };
const estagioHui = n => n >= 50 ? 6 : n >= 40 ? 5 : n >= 30 ? 4 : n >= 20 ? 3 : n >= 10 ? 2 : 1;

/** Ficha média de um personagem do nível. variante: "normal" (treinamentos comuns, itens com metade do Teto). */
export let MODELO = "novo"; // "antigo": regras da calibragem de 25/11 (talentos); "novo": regras atuais
export const usarModelo = m => { MODELO = m; };
const INICIAL = { combF: 26, combD: 26, conj: 12, art: 12 };
export function personagem(tipo, n) {
  const antigo = MODELO === "antigo";
  const principal = Math.min(15, 4 + Math.floor(n / 2));
  const con = Math.min(15, 1 + Math.max(0, Math.floor((n - 22) / 2)) + (tipo === "combF" ? 1 : 0));
  const destreza = tipo === "combD" ? principal : 1 + Math.max(0, Math.floor((n - 22) / 3));
  const limite = 5 + (n >= 15 ? 5 : 0) + (n >= 35 ? 5 : 0);
  const teto = tetoDeBonus(n), item = Math.floor(teto / 2);
  const arqPv = tipo.startsWith("comb") ? 6 : 4;
  // Robusto: talento antigo ≈ +4,5 PV por nível (todos pegavam); hoje é treinamento: 3 PV por nível
  const robusto = (antigo ? 4.5 : 3) * n;
  const pv = Math.round(10 + INICIAL[tipo] + con + (n - 1) * (arqPv + con) + robusto);
  const armadura = tipo === "combF" ? (n <= 10 ? 5 : n <= 30 ? 7 : 9) : tipo === "combD" ? (n <= 10 ? 3 : n <= 30 ? 5 : 6) : (n <= 10 ? 2 : n <= 30 ? 4 : 5);
  const protetora = tipo === "combF" ? [1, 1, 2, 2, 3][A.etapaMaestria?.(n) - 1 ?? 0] ?? 1 : 0;
  const ca = 10 + destreza + armadura + item + protetora + (tipo === "combF" ? 1 : 0); // + Combate Defensivo
  const acerto = limite + principal + item + (tipo.startsWith("comb") && n >= 4 ? 2 : 0) + (antigo ? 1 : 0); // estilo; talento de acerto (antigo)
  const reflexo = Math.floor(limite / 2) + destreza + item + (tipo.startsWith("comb") ? (n >= 17 ? 5 : n >= 7 ? 3 : 0) : 0);
  const rar = raridadeNoNivel(n), R = S.RARIDADES_HAB[rar];
  const dadoArma = n <= 24 ? 5.5 : 11; // 1 dado (d10) até o 24; 2 depois
  const ataqueExtra = A.degrau(A.ARQUETIPOS.combatente.ataqueExtra, n)?.ataques ?? 0;
  const etapa = n >= 41 ? 5 : n >= 31 ? 4 : n >= 21 ? 3 : n >= 11 ? 2 : 1;
  const destrutivo = A.ARQUETIPOS.combatente.maestrias.destrutivo.dano[etapa - 1];
  const golpe = R.golpeFixo, proprio = media(R.proprio);
  const hui = S.RARIDADES_HAB[S.raridadeHui("suprema", estagioHui(n)).raridade ?? S.raridadeHui("suprema", estagioHui(n))]?.golpeFixo ?? golpe * 1.5;
  const base = { tipo, n, pv, pvMax: pv, ca, acerto, reflexo, huiUsada: antigo, golpes: antigo ? 0 : 3, folego: A.degrau(A.ARQUETIPOS.combatente.folego, n) };
  if (tipo === "conj") return { ...base, cd: 10 + limite + principal + item, magia: proprio + principal, area: proprio * 0.7 + principal, hui };
  if (tipo === "art") {
    const ut = media(A.dadoUtensilios(n) ?? "0");
    return { ...base, ataques: 1, dano: dadoArma + principal + ut, extra: golpe * 0.8, hui };
  }
  return { ...base, ataques: 1 + ataqueExtra, dano: dadoArma + principal, destrutivo, golpe, hui };
}

function inimigo(n, tipo, mult) {
  const v = I.inimigoPorNivel(n, tipo);
  const pv = Math.round(v.pv * mult), dano = v.dano * mult;
  return { tipo, pv, pvMax: pv, ca: v.ca, acerto: v.acerto, cd: v.cd, resist: v.acerto - 2, ataques: I.ATAQUES_POR_TIPO[tipo], danoAtaque: dano / I.ATAQUES_POR_TIPO[tipo], area: v.area ? dano * 0.6 : 0 };
}

const acerta = (bonus, ca) => { const r = d(20); return r === 20 ? 2 : r === 1 ? 0 : (r + bonus >= ca ? 1 : 0); };

function turnoJogador(p, inimigos) {
  const vivos = inimigos.filter(x => x.pv > 0); if (!vivos.length) return;
  const alvo = vivos.reduce((a, b) => (a.pv < b.pv ? a : b));
  if (p.tipo === "conj") {
    if (vivos.length >= 2) { for (const x of vivos.slice(0, 3)) { const passou = d(20) + x.resist >= p.cd; x.pv -= passou ? p.area / 2 : p.area; } return; }
    const h = acerta(p.acerto, alvo.ca); let dano = h ? p.magia * h : 0;
    if (!p.huiUsada && h) { dano += p.hui; p.huiUsada = true; }
    alvo.pv -= dano; return;
  }
  if (p.folego && p.pv < p.pvMax * 0.4 && p.folego.usos-- > 0) { p.pv = Math.min(p.pvMax, p.pv + media(p.folego.dado)); }
  for (let i = 0; i < p.ataques; i++) {
    const v2 = inimigos.filter(x => x.pv > 0); if (!v2.length) return;
    const t = v2.reduce((a, b) => (a.pv < b.pv ? a : b));
    const h = acerta(p.acerto, t.ca); if (!h) continue;
    let dano = p.dano * h + (p.destrutivo ?? 0);
    if (i === 0 && p.golpes > 0 && p.golpe) { dano += p.golpe; p.golpes--; }
    if (i === 0 && !p.huiUsada) { dano += p.hui; p.huiUsada = true; }
    t.pv -= dano;
  }
  if (p.extra) { const v3 = inimigos.filter(x => x.pv > 0); if (v3.length) { const t = v3[0]; if (acerta(p.acerto, t.ca)) t.pv -= p.extra; } }
}

function turnoInimigo(e, grupo) {
  const vivos = grupo.filter(p => p.pv > 0); if (!vivos.length) return;
  if (e.area && d(6) >= 5) {
    for (const p of vivos.slice().sort(() => rnd() - 0.5).slice(0, 3)) p.pv -= d(20) + p.reflexo >= e.cd ? e.area / 2 : e.area;
    return;
  }
  for (let i = 0; i < e.ataques; i++) {
    const v2 = grupo.filter(p => p.pv > 0); if (!v2.length) return;
    const p = v2[Math.floor(rnd() * v2.length)];
    const h = acerta(e.acerto, p.ca); if (h) p.pv -= e.danoAtaque * h;
  }
}

/** Uma luta: true se o grupo vence. Também devolve a fração de Vida perdida. */
function luta(n, encontro, mult) {
  const grupo = ["combF", "combD", "conj", "art"].map(t => personagem(t, n));
  for (const p of grupo) if (p.folego) p.folego = { ...p.folego };
  const inimigos = encontro.flatMap(([tipo, q]) => Array.from({ length: q }, () => inimigo(n, tipo, mult)));
  for (let r = 0; r < 20; r++) {
    const ordem = rnd() < 0.5;
    if (ordem) { for (const p of grupo) if (p.pv > 0) turnoJogador(p, inimigos); }
    for (const e of inimigos) if (e.pv > 0) turnoInimigo(e, grupo);
    if (!ordem) { for (const p of grupo) if (p.pv > 0) turnoJogador(p, inimigos); }
    if (inimigos.every(e => e.pv <= 0)) return { vence: true, perda: 1 - grupo.reduce((s, p) => s + Math.max(0, p.pv), 0) / grupo.reduce((s, p) => s + p.pvMax, 0) };
    if (grupo.every(p => p.pv <= 0)) return { vence: false, perda: 1 };
  }
  return { vence: false, perda: 1 };
}

export const ENCONTROS = [[["monstro", 4]], [["forte", 2]], [["chefe", 1]], [["forte", 1], ["monstro", 1], ["lacaio", 4]]];
export function taxa(n, mult, lutas = 400) {
  let v = 0, perda = 0;
  for (const e of ENCONTROS) for (let i = 0; i < lutas; i++) { const r = luta(n, e, mult); v += r.vence; perda += r.perda; }
  const tot = ENCONTROS.length * lutas; return { vitoria: v / tot, perda: perda / tot };
}
/** Multiplicador de PV e dano que deixa o encontro de custo 4 com `alvo` de vitória. */
export function calibrar(n, alvo = 0.8) {
  let lo = 0.2, hi = 4;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; semente = 1000 + n; if (taxa(n, m).vitoria > alvo) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
