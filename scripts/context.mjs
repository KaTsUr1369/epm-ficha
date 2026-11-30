/**
 * Monta o contexto dos templates a partir dos dados do ator.
 * Não usa APIs do Foundry diretamente: recebe objetos simples (ou documentos) e devolve dados prontos.
 * O que depende do Foundry (lista de idiomas, outros atores) chega já resolvido pela ficha.
 */
import { contextoHui } from "./habilidades-ui.mjs";
import {
  FLAG, CONDICOES, EXAUSTAO, ATRIBUTOS, ATALHOS_ATRIBUTO, USOS_FORMA, IDIOMAS_EPM, IDIOMAS_PROIBIDOS, NIVEIS_IDIOMA, REGRAS_IDIOMA, RARIDADES_ITEM, RARIDADES_PODER, ORIGENS_HABILIDADE, CIRCULOS,
  ACOES, ACOES_TURNO, CATEGORIAS_ITEM, CATEGORIA_MOCHILAS, itemNaCategoria, eVestimenta, TIPOS_VESTIMENTA, MOEDAS, CAMPOS_SOBRE, TEXTOS_SOBRE, TIPOS_RELACAO,
  AFINIDADE, ABAS, SUGESTOES, GATILHOS_BONUS, ESCOLHAS_BONUS, DURACOES_BONUS, TIPOS_BONUS_SITUACIONAL, ARQUETIPOS_SUGERIDOS, alvosModificador, REQUISITOS,
  PERICIAS_PADRAO, PERICIAS_RESISTENCIA, CUSTO_RECURSOS, TIPOS_TESTE, MELHORIAS, CRITICO_PADRAO, COR_VIDA_TEMP, CORES_TEMP, CD,
  CATEGORIAS_CONDICAO, CATEGORIA_NOTION, TIPOS_EFEITO_ITEM, QUANDO_CURA, RECURSOS, REVELACOES, OPCOES_REVELAR,
  CORES_PRONTAS, COR_PADRAO, BRILHO_PADRAO, SUBABAS_HABILIDADE, TREINO, UNIDADES_TEMPO, ESTADOS_TREINO, MINIJOGOS, EXEMPLOS_TREINAMENTO,
  SUBABAS_ARQCLASSE, ESTILO_RELACAO, ROTULOS_REPUTACAO, TIPOS_COMPANHEIRO, MOLDURAS, FONTES, ESCALA_TEXTO, RECARGAS, TIPOS_ARMA
} from "./config.mjs";
import {
  ARQUETIPOS, arquetiposDoPersonagem, nivelArquetipo, degrau, proximoDegrau, efeitoMaestria, textoMaestria, estilosPermitidos, tipoDaArma, eTipoFavorito,
  estilosEscolhidos, bonusAutomato, valoresDoGrau, grauRomano, modificacoesDe, TIPOS_PROJETO, reservaArcana, custoMagiaCirculo, circuloLiberado, intMin1,
  ataqueExtraDe, recuperarManaDe, valoresAjustaveisArquetipo, cacadorDe, folegoDe, usosFolego,
  acumuloDeMagias, contaNoAcumulo, assinaturaDe, corpoDeManaDe, zonaDeManaDe,
  maestriasEscolhidas, maestriasPermitidas, variasArmasFavoritas, tipoDaMaestria, etapaMaestria
} from "./arquetipos.mjs";
import {
  num, int, limitar, normalizarDados, calcularFicha, lerPoder, avaliarForma, textoCusto, contarRaridades,
  situacaoLimite, raridadeItem, valorEmCobre, formatarMoedas, arredondar, bonusCenaAtivos, entradaPericia, lerCaminho, municaoDaArma,
  efeitosDeItens, lerEfeitosItem, resumoEfeitoItem, itemAtivo, ordenarPorLista, normalizarTexto, melhoriasAtivas
} from "./data.mjs";
import {
  CATALOGO, NATUREZAS, RARIDADES_BENCAO, FREQUENCIAS, REGRAS_BENCAOS, GRUPOS_BENCAO, textoBusca, automacaoDe
} from "./bencaos.mjs";
import { estadoArtificeDe } from "./projetos.mjs";
import { passoDeDado, maisDados, resumoMelhorias, pesoComMelhorias, estadoMelhorias, categoriaAutomatica, CATEGORIAS_MELHORIA } from "./melhorias.mjs";
import { lerFazendo } from "./melhorias-acoes.mjs";
import { membrosDe, contextoCompartilhadas, opcoesMembros } from "./mochila-compartilhada.mjs";
import { estadoMorte as estadoMorteBase } from "./morte.mjs";
const estadoMorteAtor = actor => { try { const e = estadoMorteBase(actor); return e.ativo ? e : null; } catch { return null; } };
import { conteudoNotion } from "./settings.mjs";
import { regrasLigadas, danoAcumulos, regra } from "./opcionais.mjs";
import { contextoNovas } from "./contexto-novas.mjs";
import { contextoNpc, abaOcultaNpc, eAtorNpc, abasDoTipo, visualNpc, corDaFicha, corEscolhida } from "./tipos-npc.mjs";
import { contexto060 } from "./contexto-060.mjs";
import { FAIXAS_IDADE, CLASSES_EPM, classesDoArquetipo, habilidadesDaClasse, RECURSOS_ARQUETIPO, tabelaRecursos, idArquetipo } from "./regras-extras.mjs";
import { CATEGORIAS_ARMA_MAGICA } from "./atirador-arcano.mjs";
import { atiradorDaFicha, idClasse, nivelTecPersonagem, condicoesBonusExtra, condicaoBonusExtra, valoresAjustaveisClasse, escolhasTreinoAtivas, especialDoTreino, armaSintonizada } from "./ficha-extras.mjs";
import { PROPRIEDADES_PROTECAO, ITENS_CATALOGO, MAESTRIAS, REGIOES_CATALOGO } from "./itens-catalogo.mjs";
import { estadoMaestria, aplicarMaestriaNoAtaque, seloMaestria, armasFavoritas, limiteFavoritas } from "./maestria-exotica.mjs";
import { penalidadeTec, NOMES_REGIAO } from "./tecnologia.mjs";
import { ESTADOS_SANIDADE } from "./insanidades.mjs";
import { PROPRIEDADES_ARMA, REGIOES, TIPOS_ARMADURA, CATEGORIAS_TREINO } from "./catalogos.mjs";

/** Propriedades de arma do item (texto editável tem prioridade sobre a lista vinda do catálogo). */
export function listaPropriedades(f = {}) {
  if (typeof f.propriedadesTexto === "string") return f.propriedadesTexto.split(",").map(t => t.trim()).filter(Boolean);
  return Array.isArray(f.propriedades) ? f.propriedades.filter(Boolean) : [];
}
import { contextoProducao } from "./producao.mjs";
import { contextoAlmas } from "./ressonancia.mjs";
import { normalizarHex, posicaoNaRoda, estiloPaleta } from "./cores.mjs";

/** Dados de rolagem do EPM (@atr.forca, @per.luta, @nivel, @cd …). */

/** Conteúdo extra do Notion ligado pelo Mestre (falso fora do Foundry). */
export function lerConteudoNotion(chave) {
  try { return conteudoNotion(chave); } catch { return false; }
}
/** Sugestões de tipo de dano, com os tipos do Notion quando o Mestre liga no Escudo. */
export function sugestoesDano() {
  return lerConteudoNotion("danos") ? [...SUGESTOES.dano, ...SUGESTOES.danoExtra] : SUGESTOES.dano;
}

export function dadosRolagemEPM(ficha) {
  return {
    atr: Object.fromEntries(Object.values(ficha.atributos).map(a => [a.id, a.total])),
    // Atalhos (@for, @des, @con, @apa, @car, @int, @aut, @nuc)
    ...Object.fromEntries(Object.entries(ATALHOS_ATRIBUTO).map(([atalho, id]) => [atalho, ficha.atributos[id]?.total ?? 0])),
    per: Object.fromEntries(ficha.pericias.map(p => [p.id, p.total])),
    nivel: ficha.nivelTotal,
    ca: ficha.ca.total,
    cd: ficha.cd.valor,
    pv: ficha.recursos.pv.value, pm: ficha.recursos.pm.value,
    pe: ficha.recursos.pe.value, ps: ficha.recursos.ps.value
  };
}

/** Dados do ator prontos para o cálculo (usado pela ficha, pelas rolagens e pelo chat). */
export function lerAtor(actor, listaPericias) {
  const bruto = actor?.flags?.[FLAG] ?? {};
  const dados = normalizarDados(bruto, listaPericias);
  const hpDerivado = actor?.system?.attributes?.hp ?? {};
  const hpFonte = actor?._source?.system?.attributes?.hp ?? hpDerivado;
  const hp = { value: num(hpDerivado.value), max: num(hpDerivado.max), maxFonte: hpFonte.max ?? "", temp: num(hpDerivado.temp) };
  const statuses = actor?.statuses ? [...actor.statuses] : [];
  let itens = [];
  try { itens = efeitosDeItens(actor?.items?.contents ?? actor?.items ?? [], { nivelTec: nivelTecPersonagem(bruto) }); } catch { itens = []; }
  const agora = Number(globalThis.game?.time?.worldTime) || 0;
  const ficha = calcularFicha({ dados, hp, statuses, modsAE: bruto.mods, itens, agora, opcoes: { idade: lerConteudoNotion("idade"), regras: regrasLigadas(), danoAcumulos: danoAcumulos() } });
  return { dados, ficha, hp };
}

/** O que cada fonte faz (condição, exaustão, idade, Sanidade): aparece ao passar o mouse. */
let explicacoesCache = null;
export function explicarFonte(nome) {
  if (!explicacoesCache) {
    explicacoesCache = new Map();
    for (const c of CONDICOES) explicacoesCache.set(c.label, c.efeito || c.descricao || "");
    for (const e of EXAUSTAO) explicacoesCache.set(`Exaustão ${e.nivel}`, e.texto ?? "");
    for (const f of FAIXAS_IDADE) explicacoesCache.set(`Idade: ${f.label}`, f.efeitos.join(" "));
    for (const e of ESTADOS_SANIDADE) explicacoesCache.set(`Sanidade: ${e.label}`, e.texto);
  }
  const t = String(nome ?? "");
  return explicacoesCache.get(t) ?? (t.startsWith("Insanidade:") ? "Insanidade ativa (aba Condições → Sanidade)." : t.startsWith("Corrupção") ? "Corrupção acumulada passou de um marco (aba Condições)." : "");
}
const comExplicacao = nome => { const e = explicarFonte(nome); return e ? `${nome} — ${e}` : nome; };
const fontesTexto = fontes => (fontes ?? []).map(f => `${comExplicacao(f.fonte)}: ${f.valor > 0 ? "+" : ""}${f.valor}`).join("\n");

function rotuloAfinidade(v) {
  if (v <= -4) return "Hostil";
  if (v <= -2) return "Antipatia";
  if (v <= 1) return "Neutra";
  if (v <= 3) return "Simpatia";
  return "Leal";
}

function pesoItem(item) {
  const w = item?.system?.weight;
  let peso = num(typeof w === "object" && w !== null ? w.value : w);
  // Melhorias de itens: Leve, Pluma, Mitral, Furtiva… e a mochila onde ele está (Alças Ajustadas, Dimensional)
  const mel = melhoriasAtivas(item);
  if (mel) peso = pesoComMelhorias(peso, mel.efeitos);
  const cont = item?.system?.container ? item.parent?.items?.get?.(item.system.container) : null;
  const melCont = cont ? melhoriasAtivas(cont) : null;
  if (melCont) peso *= melCont.efeitos.pesoDentro;
  return arredondar(peso, 3);
}
/** Capacidade da mochila com as melhorias (Ampliada, Dimensional, Bolsa sem Fundo…). */
function capacidadeMochila(item) {
  const base = num(item?.system?.capacity?.weight?.value ?? item?.system?.capacity?.value, 0);
  const mel = melhoriasAtivas(item);
  return mel ? arredondar(base * mel.efeitos.capacidade, 2) : base;
}

export function danoArma(item) {
  const f = item?.flags?.[FLAG]?.dano;
  if (f) return f;
  const base = item?.system?.damage?.base;
  try { if (base?.formula) return base.formula; } catch { /* getter pode falhar fora do dnd5e */ }
  if (base?.number && base?.denomination) return `${base.number}d${base.denomination}${base.bonus ? ` + ${base.bonus}` : ""}`;
  const partes = item?.system?.damage?.parts;
  if (Array.isArray(partes) && partes[0]?.[0]) return partes[0][0];
  return "";
}

/** Perícia padrão de ataque de uma arma: Pontaria para armas à distância, Luta para o resto. */
export function periciaAtaquePadrao(item) {
  const escolhida = item?.flags?.[FLAG]?.periciaAtaque;
  if (escolhida) return escolhida;
  return /R$/.test(String(item?.system?.type?.value ?? "")) ? "pontaria" : "luta";
}

/* -------------------------------------------- */
/*  Ataques                                     */
/* -------------------------------------------- */

/** Soma o atributo escolhido no editor da arma ("Somar atributo no dano") à fórmula. */
export function comAtributo(formula, atributo) {
  if (!atributo || !ATRIBUTOS[atributo] || !String(formula ?? "").trim()) return formula ?? "";
  const atalho = Object.entries(ATALHOS_ATRIBUTO).find(([, id]) => id === atributo)?.[0];
  if (String(formula).includes(`@atr.${atributo}`) || (atalho && new RegExp(`@${atalho}(?![\\w.])`).test(String(formula)))) return formula;
  return `${formula} + @atr.${atributo}`;
}

/** Modos de ataque extras da arma (ex.: lança: ponta perfurante, cabo contundente). */
export function modosDaArma(item) {
  const f = item?.flags?.[FLAG] ?? {};
  return Object.entries(f.modos ?? {}).filter(([, m]) => m && typeof m === "object")
    .map(([id, m]) => ({
      id, nome: String(m.nome ?? "").trim(), dano: String(m.dano ?? "").trim(), tipoDano: String(m.tipoDano ?? "").trim(),
      pericia: m.pericia ?? "", bonusAcerto: m.bonusAcerto === "" || m.bonusAcerto === undefined || m.bonusAcerto === null ? null : int(m.bonusAcerto),
      critMargem: m.critMargem ? int(m.critMargem) : null, critMult: m.critMult ? int(m.critMult) : null, criado: num(m.criado)
    }))
    .sort((a, b) => a.criado - b.criado);
}

/**
 * Ataque de uma arma. Sem `modoId`, é o modo principal (os campos da arma); com ele, o modo extra
 * substitui dano e tipo (e, se preenchidos, perícia, bônus de acerto e crítico).
 */
export function ataqueDeArma(item, modoId = "") {
  const f = item?.flags?.[FLAG] ?? {};
  const margemNativa = int(item?.system?.critical?.threshold, CRITICO_PADRAO.margem) || CRITICO_PADRAO.margem;
  const efeitos = lerEfeitosItem(item);
  const modos = modosDaArma(item);
  const base = {
    tipo: "arma", id: item.id, ref: item.id, nome: item.name, img: item.img,
    periciaId: periciaAtaquePadrao(item), bonusAcerto: int(f.bonusAcerto), dano: comAtributo(danoArma(item), f.atributoDano), atributoDano: ATRIBUTOS[f.atributoDano] ? f.atributoDano : "", tipoDano: f.tipoDano ?? "", tipoArma: String(f.tipoArma ?? ""), desarmado: !!f.contaDesarmado || armaSintonizada(item.actor?.flags?.[FLAG], item.id), desarmadoAmbos: (!!f.contaDesarmado || armaSintonizada(item.actor?.flags?.[FLAG], item.id)) && f.desarmadoBonus === "ambos",
    alcanceCat: alcanceDaArma(item),
    critMargem: limitar(int(f.critMargem, margemNativa), 2, 20), critMult: Math.max(2, int(f.critMult, CRITICO_PADRAO.mult)),
    equipado: !!item?.system?.equipped,
    danoExtra: efeitos.filter(e => e.tipo === "danoExtra" && e.formula).map(e => ({ formula: e.formula, tipo: e.tipoDano })),
    curas: efeitos.filter(e => e.tipo === "cura" && e.quando === "acerto" && e.formula).map(e => ({ formula: e.formula, recurso: e.recurso })),
    modoNome: String(f.modoNome ?? "").trim(), temModos: modos.length > 0,
    propriedades: Array.isArray(f.propriedades) ? [...f.propriedades] : []
  };
  base.nomeItem = item.name;
  // Melhorias de itens (0.8.21): acerto, dano, margem, multiplicador, passos de dado e o que vai como nota no cartão
  const mel = melhoriasAtivas(item);
  if (mel) {
    const r = mel.efeitos;
    base.bonusAcerto += r.acerto;
    if (r.passo) base.dano = passoDeDado(base.dano, r.passo);
    if (r.dados) base.dano = maisDados(base.dano, r.dados);
    if (r.dano) base.dano = base.dano ? `${base.dano} + ${r.dano}` : String(r.dano);
    base.critMargem = limitar(base.critMargem - r.margem, 2, 20);
    base.critMult = Math.max(2, base.critMult + r.mult);
    for (const pr of r.props) if (!base.propriedades.some(x => normalizarTexto(x) === normalizarTexto(pr))) base.propriedades.push(pr);
    const notas = [...r.notas];
    if (r.ignoraRd) notas.push(`Melhorias: ignora ${r.ignoraRd} de RD.`);
    if (r.alcance) notas.push(`Melhorias: alcance +${r.alcance} passo${r.alcance > 1 ? "s" : ""}.`);
    if (r.danoParado) notas.push(`Estabilizada: +${r.danoParado} de dano se você não se moveu no turno (some no bônus externo).`);
    if (r.categoria) notas.push("Ferro Estelar: o dano sobe uma categoria (Normal → Verdadeiro).");
    if (r.acertoItem) notas.push(`Melhorias: +${r.acertoItem} em todos os testes feitos com o item.`);
    base.melhorias = { resumo: resumoMelhorias(mel), danoCritico: r.danoCritico, massacre: r.massacre, maxNo20: r.maxNo20, maxNoCritico: r.maxNoCritico, notas, custoNotas: r.custoNotas, titulos: mel.titulos };
  }
  // Melhorias da munição ligada (Expansiva, Explosiva, Elemental, Material Especial…) valem nos disparos desse lote
  try {
    const md = municaoDaArma(f);
    const mun = md.usa && md.itemId ? item.parent?.items?.get?.(md.itemId) : null;
    const mm = mun ? melhoriasAtivas(mun) : null;
    if (mm) {
      const r = mm.efeitos;
      base.critMult = Math.max(2, base.critMult + r.mult);
      base.critMargem = limitar(base.critMargem - r.margem, 2, 20);
      if (r.dano) base.dano = base.dano ? `${base.dano} + ${r.dano}` : String(r.dano);
      for (const d of r.danoExtra) base.danoExtra.push({ formula: d.formula, tipo: d.tipo });
      base.melhorias ??= { resumo: "", notas: [], custoNotas: [], titulos: [] };
      base.melhorias.notas.push(`Munição ${mun.name}: ${resumoMelhorias(mm)}.`, ...r.notas);
    }
  } catch (err) { console.warn("EPM | melhorias da munição", err); }
  // Atirador Arcano: a Arma Mágica usa Arcanismo (que já soma o Núcleo) no lugar de Pontaria (Disparo Fortificado)
  if (f.armaMagica) {
    const aa = atiradorDaFicha(item.parent?.flags?.[FLAG] ?? {});
    const cat = CATEGORIAS_ARMA_MAGICA[f.armaMagicaCategoria] ? f.armaMagicaCategoria : "pequena";
    base.armaMagica = { categoria: cat, categoriaLabel: CATEGORIAS_ARMA_MAGICA[cat].label, municaoPm: CATEGORIAS_ARMA_MAGICA[cat].municao, sangue: !!f.armaMagicaSangue, criada: !!f.armaMagicaCriada, ativa: !!aa };
    if (aa && (!base.periciaId || base.periciaId === "pontaria")) base.periciaId = "arcanismo";
  }
  // Maestria das armas Exóticas: efeitos automáticos quando liberada (Katana Leve + Dupla, Rapieira 17–20…)
  const estadoMx = estadoMaestria(item, item.parent?.flags?.[FLAG] ?? {});
  Object.assign(base, aplicarMaestriaNoAtaque(base, estadoMx));
  if (base.temModos) {
    base.modoLabel = base.modoNome || base.tipoDano || "principal";
    base.nome = `${item.name} · ${base.modoLabel}`;
  }
  const m = modoId ? modos.find(x => x.id === modoId) : null;
  if (!m) return base;
  return {
    ...base, ref: `${item.id}:${m.id}`, modo: m.id,
    nome: `${item.name} · ${m.nome || m.tipoDano || "modo"}`, modoLabel: m.nome || m.tipoDano || "modo",
    dano: m.dano ? comAtributo(m.dano, f.atributoDano) : base.dano, tipoDano: m.tipoDano,
    periciaId: m.pericia || base.periciaId,
    bonusAcerto: m.bonusAcerto ?? base.bonusAcerto,
    critMargem: m.critMargem ? limitar(m.critMargem, 2, 20) : base.critMargem,
    critMult: m.critMult ? Math.max(2, m.critMult) : base.critMult
  };
}

/** Todos os ataques de uma arma: o principal e um por modo extra. */
export function ataquesDaArma(item) {
  return [ataqueDeArma(item), ...modosDaArma(item).map(m => ataqueDeArma(item, m.id))];
}

export function ataqueCustom(id, a = {}) {
  return {
    tipo: "custom", id, nome: a.nome || "Ataque", img: "",
    periciaId: a.pericia || "luta", bonusAcerto: int(a.bonusAcerto), dano: a.dano ?? "", tipoDano: a.tipoDano ?? "",
    critMargem: limitar(int(a.critMargem, CRITICO_PADRAO.margem), 2, 20), critMult: Math.max(2, int(a.critMult, CRITICO_PADRAO.mult)),
    notas: a.notas ?? "", criado: num(a.criado), danoExtra: [], curas: []
  };
}

export function textoCritico(margem, mult) {
  return `${margem < 20 ? `${margem}–20` : "20"}/×${mult}`;
}

/** Troca @atr.x, @per.y… pelos valores atuais, só para exibir ("2d8 + @atr.nucleo" → "2d8 + 6"). */
/** DT do teste de resistência de uma forma: a própria (ex.: "10 + @atr.nucleo") ou a CD da ficha. */
export function dtDaForma(fo, ficha) {
  const nd = String(fo?.teste?.nd ?? "").trim();
  if (!nd) return ficha?.cd?.valor ?? 10;
  const t = limparFormulaTexto(resolverReferencias(nd, ficha)).replace(/\bfloor\b/g, "Math.floor").replace(/\bmax\b/g, "Math.max");
  try { const v = /^[\d\s+\-*/().Mathflorceilxn,]+$/.test(t) ? Function(`"use strict"; return (${t});`)() : NaN; return Number.isFinite(v) ? Math.floor(v) : (ficha?.cd?.valor ?? 10); } catch { return ficha?.cd?.valor ?? 10; }
}

export function resolverReferencias(formula, ficha) {
  const dados = dadosRolagemEPM(ficha);
  return String(formula ?? "").replace(/@([\w.]+)/g, (_, caminho) => {
    const v = Number(lerCaminho(dados, caminho));
    return Number.isFinite(v) ? String(v) : "0";
  });
}

/** Categoria de alcance escolhida na arma: corpo a corpo ou à distância ("" = pela perícia). */
export const ALCANCES_ARMA = { "": "Automático", corpo: "Corpo a corpo", distancia: "À distância" };
/** Alcance escolhido no editor da arma ("" = automático). */
export function alcanceEscolhido(item) {
  const a = item?.flags?.[FLAG]?.alcanceCat;
  return a === "corpo" || a === "distancia" ? a : "";
}
/** Alcance que vale no ataque: o escolhido ("" = automático: Pontaria é à distância, o resto corpo a corpo). */
export const alcanceDaArma = alcanceEscolhido;
/** Ataque à distância? Pela categoria escolhida na arma; sem ela, pela perícia (Pontaria). */
export const ataqueADistancia = at => at?.alcanceCat === "distancia" || (at?.alcanceCat !== "corpo" && (at?.periciaId === "pontaria" || !!at?.armaMagica));

/** Modificadores gerais que valem num ataque (condições, bênçãos, itens). */
/** Ataque desarmado (tipo de arma "Desarmado", nome com "desarmad" ou ataque natural marcado). */
export function ataqueDesarmado(at) {
  const t = normalizarTexto(`${at?.tipoArma ?? ""} ${at?.nome ?? ""}`);
  return !!at?.desarmado || t.includes("desarmad");
}

export function modsDoAtaque(at, ficha) {
  const g = ficha.ataquesGerais;
  const distancia = ataqueADistancia(at) ? g.distancia : 0;
  // 0.6.0: Força acima de 4 (corpo a corpo armado / desarmado), Porrada Franca e posições do Lutador
  const ex = ficha.extrasAtaque ?? {};
  const desarmado = ataqueDesarmado(at);
  const cac = !ataqueADistancia(at);
  // Arma que conta como desarmada: só os bônus de desarmado, ou os dois (opção no editor da arma)
  const usaArmado = cac && (!desarmado || !!at?.desarmadoAmbos);
  const extras = [...(usaArmado ? ex.armado ?? [] : []), ...(desarmado ? ex.desarmado ?? [] : []), ...(cac ? ex.corpo ?? [] : ex.distancia ?? []), ...(ex.todos ?? [])];
  // Atirador Arcano: circuitos, Sobrecarga e Disparo Fortificado II (+ Pontaria) nos ataques com a Arma Mágica
  const aa = at?.armaMagica?.ativa ? ficha.extras?.classe?.atirador : null;
  const fontesAa = aa ? [...(aa.acertoFontes ?? [])] : [];
  if (aa?.pontaria) { const pt = int(ficha.periciaPorId?.pontaria?.bonusProprio); if (pt) fontesAa.push({ valor: pt, fonte: "Pontaria (Disparo Fortificado II)" }); }
  const acertoAa = fontesAa.reduce((s, x) => s + int(x.valor), 0);
  return {
    acerto: g.penal + distancia + acertoAa + (cac ? ex.acertoCorpo ?? [] : ex.acertoDist ?? []).reduce((t, x) => t + int(x.valor), 0),
    acertoFontes: [...g.fontes, ...(ataqueADistancia(at) ? g.fontesDistancia : []), ...fontesAa],
    dano: g.dano, danoFontes: g.fontesDano,
    danoExtra: [...g.danoExtra.map(x => x.formula), ...(at.danoExtra ?? []).map(x => x.formula), ...extras.map(x => x.formula)],
    danoExtraFontes: extras.map(x => x.fonte),
    danoMult: g.danoMult.valor
  };
}

/** Texto do dano para mostrar: tira os "+ 0" (atributo zerado, bônus vazio) e arruma os sinais. */
export function limparFormulaTexto(f) {
  let t = String(f ?? "").replace(/−/g, "-");
  // Sinais seguidos ("- -2", "+ -2"): junta num só
  for (let i = 0; i < 3; i++) t = t.replace(/-\s*-/g, "+").replace(/\+\s*-/g, "-").replace(/-\s*\+/g, "-").replace(/\+\s*\+/g, "+");
  t = t.replace(/\s*([+-])\s*0(?![\d.d])(\[[^\]]*\])?(?=\s*[+-]|\s*$)/g, "")
    .replace(/^\s*0\s*\+\s*/, "");
  // Espaço em volta dos operadores (o "-" do começo fica colado no número)
  t = t.replace(/(\S)\s*\+\s*/g, "$1 + ").replace(/([^\s(+*/-])\s*-\s*/g, "$1 − ").replace(/\s+/g, " ").trim();
  return t.replace(/^\+\s*/, "").replace(/^-/, "−");
}

/** Separa uma fórmula nos termos de primeiro nível ("2d10 + @atr.forca - 1" → ["2d10", "+@atr.forca", "-1"]). */
export function termosFormula(formula) {
  const out = [];
  let atual = "", nivel = 0;
  for (const ch of String(formula ?? "")) {
    if ("([{".includes(ch)) nivel++;
    if (")]}".includes(ch)) nivel = Math.max(0, nivel - 1);
    if (nivel === 0 && (ch === "+" || ch === "-") && atual.trim()) { out.push(atual.trim()); atual = ch; continue; }
    atual += ch;
  }
  if (atual.trim()) out.push(atual.trim());
  return out.map(t => t.replace(/^\+\s*/, "").replace(/^-\s*/, "-")).filter(t => t && t !== "-");
}

/** Nome de uma referência (@atr.forca → "Força", @per.luta → "Luta", @nivel → "Nível"). */
function nomeReferencia(caminho, ficha) {
  const [grupo, id] = String(caminho).split(".");
  if (grupo === "atr") return ATRIBUTOS[id]?.label ?? id;
  if (ATALHOS_ATRIBUTO[grupo] && !id) return ATRIBUTOS[ATALHOS_ATRIBUTO[grupo]].label;
  if (grupo === "per") return ficha.periciaPorId?.[id]?.nome ?? id;
  return { nivel: "Nível", ca: "CA", cd: "CD", pv: "PV atuais", pm: "Mana atual", pe: "Estamina atual", ps: "Sanidade atual" }[grupo] ?? caminho;
}

/**
 * Linhas "de onde vem" de uma fórmula: cada termo com o valor já resolvido e a fonte.
 * Termos com @referência levam o nome dela (ex.: "+4 · Força"); termos que dão 0 somem.
 */
export function linhasDaFormula(formula, fonte, ficha, { rotuloRef = n => n } = {}) {
  const linhas = [];
  for (const termo of termosFormula(formula)) {
    const ref = termo.match(/@([\w.]+)/);
    const valor = limparFormulaTexto(resolverReferencias(termo, ficha));
    if (!valor || /^[-−]?0(\[[^\]]*\])?$/.test(valor)) continue;
    linhas.push({ valor: /^−/.test(valor) ? valor : `+${valor}`, fonte: ref ? rotuloRef(nomeReferencia(ref[1], ficha)) : fonte });
  }
  if (linhas[0]) linhas[0].valor = linhas[0].valor.replace(/^\+/, "");
  return linhas;
}

/** Tooltip (HTML) com um título e as linhas valor · fonte. */
export function dicaHtml(titulo, linhas, rodape = "") {
  if (!linhas.length && !rodape) return titulo;
  const esc = t => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const corpo = linhas.map(l => `<tr><td class="v">${esc(l.valor)}</td><td>${esc(l.fonte)}</td></tr>`).join("");
  return `<div class="epm-dica-detalhe"><strong>${esc(titulo)}</strong>${corpo ? `<table>${corpo}</table>` : ""}${rodape ? `<p>${esc(rodape)}</p>` : ""}</div>`;
}

/** De onde vem cada parte do dano de um ataque. */
export function detalharDano(at, ficha, cena) {
  const m = modsDoAtaque(at, ficha);
  const g = ficha.ataquesGerais;
  const ex = ficha.extrasAtaque ?? {};
  const linhas = [];
  const atrSomado = at.atributoDano ? ATRIBUTOS[at.atributoDano]?.label : "";
  linhas.push(...linhasDaFormula(at.dano, at.tipo === "arma" ? `Dano da arma (${at.nome})` : `Dano do ataque (${at.nome})`, ficha,
    { rotuloRef: n => (atrSomado && n === atrSomado ? `${n} (atributo somado no dano)` : n) }));
  const cenaFontes = cena.danoFontes ?? cena.dano.map(f => ({ formula: f, fonte: "Bônus de cena" }));
  for (const c of cenaFontes) linhas.push(...linhasDaFormula(c.formula, `Bônus de cena: ${c.fonte}`, ficha));
  for (const x of g.danoExtra ?? []) linhas.push(...linhasDaFormula(x.formula, x.fonte || "Efeito", ficha));
  for (const x of at.danoExtra ?? []) linhas.push(...linhasDaFormula(`${x.formula}${x.tipo && !/\[/.test(x.formula) ? `[${x.tipo}]` : ""}`, `Efeito de ${at.nome}`, ficha));
  const desarmado = ataqueDesarmado(at);
  const cac = !ataqueADistancia(at);
  const usaArmado = cac && (!desarmado || !!at?.desarmadoAmbos);
  const extras = [...(usaArmado ? ex.armado ?? [] : []), ...(desarmado ? ex.desarmado ?? [] : []), ...(cac ? ex.corpo ?? [] : ex.distancia ?? []), ...(ex.todos ?? [])];
  for (const x of extras) linhas.push(...linhasDaFormula(x.formula, x.fonte || "Bônus", ficha));
  for (const f of m.danoFontes ?? []) if (int(f.valor)) linhas.push({ valor: `${f.valor > 0 ? "+" : "−"}${Math.abs(f.valor)}`, fonte: comExplicacao(f.fonte) });
  if (linhas[0]) linhas[0].valor = linhas[0].valor.replace(/^\+/, "");
  const rodape = m.danoMult > 1 ? `×${m.danoMult} no total (${(g.danoMult.fontes ?? []).join(", ")})` : "";
  return dicaHtml("Dano", linhas, rodape);
}

/** De onde vem o bônus de acerto. */
export function detalharAcerto(at, ficha, cena) {
  const per = ficha.periciaPorId[at.periciaId];
  const m = modsDoAtaque(at, ficha);
  const linhas = [{ valor: sinal(per?.total ?? 0), fonte: `Perícia ${per?.nome ?? "—"}` }];
  if (at.bonusAcerto) linhas.push({ valor: sinal(at.bonusAcerto), fonte: at.tipo === "arma" ? `Bônus da arma (${at.nome})` : "Bônus do ataque" });
  for (const c of cena.acertoFontes ?? []) if (c.valor) linhas.push({ valor: sinal(c.valor), fonte: `Bônus de cena: ${c.fonte}` });
  if (!cena.acertoFontes && cena.acerto) linhas.push({ valor: sinal(cena.acerto), fonte: "Bônus de cena" });
  for (const f of m.acertoFontes ?? []) if (int(f.valor)) linhas.push({ valor: sinal(int(f.valor)), fonte: comExplicacao(f.fonte) });
  return dicaHtml("Acerto", linhas);
}

export function resumoAtaque(at, ficha, cena) {
  const per = ficha.periciaPorId[at.periciaId];
  const m = modsDoAtaque(at, ficha);
  const partesDano = [at.dano, ...cena.dano, ...m.danoExtra].filter(Boolean).map(f => resolverReferencias(f, ficha));
  if (m.dano) partesDano.push(String(m.dano));
  return {
    ...at,
    periciaNome: per?.nome ?? "sem perícia",
    acertoTotal: (per?.total ?? 0) + at.bonusAcerto + cena.acerto + m.acerto,
    acertoMods: m.acerto, acertoModsTexto: fontesTexto(m.acertoFontes),
    danoTexto: limparFormulaTexto(partesDano.join(" + ")),
    danoDica: (() => { try { return detalharDano(at, ficha, cena); } catch (err) { console.warn("EPM |", err); return "Dano"; } })(),
    acertoDica: (() => { try { return detalharAcerto(at, ficha, cena); } catch (err) { console.warn("EPM |", err); return "Bônus de acerto"; } })(),
    danoBase: at.dano ? resolverReferencias(at.dano, ficha).replace(/\+ -/g, "− ") : "",
    danoMult: m.danoMult > 1 ? m.danoMult : 0,
    critTexto: textoCritico(Math.min(20, Math.max(2, at.critMargem - int(cena.margem))), Math.max(2, at.critMult + int(cena.critMult))),
    maestriaSelo: seloMaestria(at.maestriaExotica),
    bloqueado: ficha.ataquesGerais.bloqueados.join(", ")
  };
}

/** Aplica `fn` a cada elemento; se um falhar, ele é pulado e o nome vai para `falhas`. */
function cadaSeguro(lista, fn, falhas) {
  const out = [];
  for (const x of lista) {
    try {
      const r = fn(x);
      if (r) out.push(r);
    } catch (err) {
      let nome = "?";
      try { nome = x?.name ?? x?.nome ?? "?"; } catch { /* nome ilegível */ }
      console.warn(`EPM | Ignorado ao montar a ficha: ${nome}`, err);
      if (!falhas.includes(nome)) falhas.push(nome);
    }
  }
  return out;
}

const sinal = v => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");

/* -------------------------------------------- */
/*  Idiomas                                     */
/* -------------------------------------------- */

/**
 * Idiomas do ator: chaves de system.traits.languages.value (rótulos vindos do Polyglot ou do D&D)
 * e os personalizados (system.traits.languages.custom, separados por ";").
 */
export function idiomasDoAtor(actor, catalogo = []) {
  const langs = actor?.system?.traits?.languages ?? {};
  const rotulo = new Map(catalogo.map(l => [l.key, l.label]));
  const valor = langs.value instanceof Set ? [...langs.value] : (Array.isArray(langs.value) ? langs.value : []);
  const conhecidos = valor.map(key => ({ key, label: rotulo.get(key) ?? key, custom: false }));
  const epm = new Set([...IDIOMAS_EPM, ...IDIOMAS_PROIBIDOS].map(normalizarTexto));
  const custom = String(langs.custom ?? "").split(";").map(t => t.trim()).filter(Boolean).map(label => ({ key: "", label, custom: !epm.has(normalizarTexto(label)) }));
  const niveis = actor?.flags?.[FLAG]?.idiomasNivel ?? {};
  return [...conhecidos, ...custom].map(l => {
    const slugI = normalizarTexto(l.label).replace(/[^a-z0-9]+/g, "-");
    const nivel = NIVEIS_IDIOMA[niveis[slugI]] ? niveis[slugI] : "fluente";
    return { ...l, slug: slugI, nivel, nivelLabel: NIVEIS_IDIOMA[nivel].label, basico: nivel === "basico",
      niveis: Object.entries(NIVEIS_IDIOMA).map(([id, n]) => ({ id, label: n.label, selected: id === nivel })) };
  }).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

/* -------------------------------------------- */
/*  Background revelado nas relações            */
/* -------------------------------------------- */

/** Nível de afinidade que libera cada parte do background de um personagem. */
export function niveisRevelacao(sobre = {}) {
  const salvo = sobre?.revelar ?? {};
  return Object.fromEntries(REVELACOES.map(r => {
    const v = salvo[r.id];
    const valido = v === "sempre" || v === "nunca" || (int(v) >= 1 && int(v) <= AFINIDADE.max);
    return [r.id, valido ? (typeof v === "string" && isNaN(Number(v)) ? v : int(v)) : r.padrao];
  }));
}

export function revelado(nivel, afinidade) {
  if (nivel === "sempre") return true;
  if (nivel === "nunca") return false;
  return afinidade >= int(nivel);
}

const temTexto = html => !!String(html ?? "").replace(/<[^>]*>/g, "").trim();

/**
 * O que cada parte do background de um personagem mostra para quem tem a relação liberada.
 * `enriquecidos` traz o HTML já enriquecido dos textos longos (a ficha faz isso antes).
 */
/** Texto de busca (sem acento, sem HTML, sem caixa) para a barra de pesquisa das listas. */
export function textoDeBusca(...partes) {
  return normalizarTexto(partes.flat().map(p => String(p ?? "")).join(" ").replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ")).replace(/\s+/g, " ").slice(0, 4000);
}

export function conteudoRevelacoes(dadosParceiro = {}, enriquecidos = {}) {
  const sobre = dadosParceiro?.sobre ?? {};
  const out = {};
  const campos = [...CAMPOS_SOBRE.map(c => ({ label: c.label, valor: sobre[c.id] ?? "" })), { label: "Bordão", valor: sobre.bordao ?? "" }]
    .filter(c => String(c.valor).trim());
  out.tracos = { campos, vazio: !campos.length };
  out.aparencia = { imagem: sobre.imagemAparencia ?? "", html: temTexto(sobre.aparencia) ? (enriquecidos.aparencia ?? "") : "" };
  out.aparencia.vazio = !out.aparencia.imagem && !out.aparencia.html;
  out.marca = { imagem: sobre.imagemMarca ?? "", local: sobre.marcaLocal ?? "", texto: sobre.marcaAparencia ?? "" };
  out.marca.vazio = !out.marca.imagem && !String(out.marca.local).trim() && !String(out.marca.texto).trim();
  for (const id of ["personalidade", "objetivos", "medos", "historia", "outros"]) {
    out[id] = { html: temTexto(sobre[id]) ? (enriquecidos[id] ?? "") : "" };
    out[id].vazio = !out[id].html;
  }
  return out;
}

/* -------------------------------------------- */

/* -------------------------------------------- */
/*  Auxiliares das abas novas (0.5.4)           */
/* -------------------------------------------- */

/** Só links http(s) viram botão (nada de javascript: e afins). */
export function linkSeguro(url) {
  const t = String(url ?? "").trim();
  return /^https?:\/\/\S+$/i.test(t) ? t : "";
}

/** "2026-11-11" → "11/11/2026" (texto livre fica como está). */
export function dataBR(iso) {
  const m = String(iso ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso ?? "");
}

function formatarQuando(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Histórico de afinidade ou reputação, do mais novo para o mais velho. */
export function historicoDe(hist = {}) {
  const itens = Object.entries(hist ?? {}).filter(([, h]) => h).map(([id, h]) => {
    const quando = num(h.quando);
    const de = int(h.de), para = int(h.para);
    return {
      id, quando, quandoTexto: quando ? formatarQuando(quando) : "", quem: h.quem ?? "", de, para,
      deTexto: sinal(de), paraTexto: sinal(para), subiu: para > de, motivo: h.motivo ?? "", origem: h.origem ?? ""
    };
  }).sort((a, b) => b.quando - a.quando);
  return { itens, total: itens.length, vazio: !itens.length };
}

/** Visual escolhido em Personalizar: moldura, letra, tamanho e imagem de fundo (classes e variáveis CSS). */
export function visualDaFicha(pers = {}) {
  const moldura = MOLDURAS[pers?.moldura] ? pers.moldura : "astrolabio";
  const fonte = FONTES[pers?.fonte] ? pers.fonte : "classica";
  const passo = ESCALA_TEXTO.passo;
  const escala = limitar(Math.round(num(pers?.escala, ESCALA_TEXTO.padrao) / passo) * passo, ESCALA_TEXTO.min, ESCALA_TEXTO.max);
  const fundo = String(pers?.fundo ?? "").trim();
  const veu = limitar(int(pers?.fundoVeu, 70), 0, 95);
  const f = FONTES[fonte];
  const vars = {};
  if (f.display) vars["--epm-display"] = f.display;
  if (f.ui) vars["--epm-ui"] = f.ui;
  if (escala !== 100) vars["--epm-escala"] = String(escala / 100);
  // O caminho vira endereço completo: dentro de uma variável CSS, o Chrome resolve o caminho a partir da pasta do .css do módulo
  const urlFundo = fundo && typeof document !== "undefined" && !/^(data:|blob:)/.test(fundo) ? (() => { try { return new URL(fundo, document.baseURI).href; } catch { return fundo; } })() : fundo;
  if (fundo) { vars["--epm-fundo-img"] = `url('${urlFundo.replace(/['"\\]/g, "")}')`; vars["--epm-fundo-veu"] = `${veu}%`; }
  const classes = [`epm-moldura-${moldura}`, fundo ? "epm-com-fundo" : "", escala !== 100 ? "epm-escalada" : ""].filter(Boolean);
  return {
    moldura, fonte, escala, fundo, fundoVeu: veu,
    opcoesMoldura: Object.entries(MOLDURAS).map(([id, m]) => ({ id, label: m.label, selected: id === moldura })),
    opcoesFonte: Object.entries(FONTES).map(([id, x]) => ({ id, label: x.label, selected: id === fonte })),
    escalaMin: ESCALA_TEXTO.min, escalaMax: ESCALA_TEXTO.max, escalaPasso: passo,
    visualPadrao: moldura === "astrolabio" && fonte === "classica" && escala === 100 && !fundo,
    classes, classesTexto: classes.join(" "), vars,
    estilo: Object.entries(vars).map(([k, v]) => `${k}: ${v}`).join("; ")
  };
}

/** Painéis dos arquétipos modelo (Combatente, Conjurador, Artífice) na sub-aba Arquétipo. */
/**
 * Escolha e progressão da classe pronta (sub-aba Classe). Só mostra classes do(s) arquétipo(s) do personagem;
 * sem arquétipo, pede para escolher o arquétipo primeiro.
 */
function painelClasse({ dados, poderes, editavel }) {
  const arqs = arquetiposDoPersonagem(dados);
  const opcoes = arqs.flatMap(a => classesDoArquetipo(a.id).map(c => ({
    id: c.id, nome: c.nome, descricao: c.descricao ?? "", arquetipo: ARQUETIPOS[a.id]?.nome ?? a.id, cor: ARQUETIPOS[a.id]?.cor ?? "",
    qtd: habilidadesDaClasse(c.id).length
  })));
  const id = idClasse(dados.classe);
  const def = id ? CLASSES_EPM[id] : null;
  const textoLivre = String(dados.classe ?? "").trim();
  const base = { temArquetipo: arqs.length > 0, opcoes, semOpcoes: arqs.length > 0 && !opcoes.length, editavel };
  if (!def) return { ...base, escolhendo: !textoLivre && !dados.classeLivre, livre: !!(textoLivre || dados.classeLivre), nomeLivre: textoLivre };
  const arqId = def.arquetipo ?? "combatente";
  const nivel = arqs.find(a => a.id === arqId)?.nivel ?? 0;
  const caminhos = Array.isArray(dados.classeEpm?.caminhos) ? dados.classeEpm.caminhos : [];
  const naFicha = new Set(poderes.map(p => p.classeRef).filter(Boolean));
  const habilidades = habilidadesDaClasse(id).map(h => {
    const doCaminho = !h.caminho || caminhos.includes(h.caminho);
    const liberada = doCaminho && nivel >= h.nivel;
    return {
      ...h, caminhoNome: h.caminho ? (def.caminhos?.[h.caminho] ?? h.caminho) : "", foraDoCaminho: !doCaminho,
      liberada, naFicha: naFicha.has(h.ref), podeAdicionar: editavel && liberada && !naFicha.has(h.ref)
    };
  });
  const liberadas = habilidades.filter(h => h.liberada);
  return {
    ...base, escolhida: true, id, nome: def.nome, descricao: def.descricao ?? "", regras: def.regras ?? [], nivel, foraDoArquetipo: !arqs.some(a => a.id === arqId),
    arquetipo: ARQUETIPOS[arqId]?.nome ?? arqId, cor: ARQUETIPOS[arqId]?.cor ?? "",
    caminhos: Object.entries(def.caminhos ?? {}).map(([cid, label]) => ({ id: cid, label, ativo: caminhos.includes(cid) })),
    habilidades: habilidades.filter(h => !h.foraDoCaminho),
    foraDoCaminho: habilidades.filter(h => h.foraDoCaminho),
    proxima: habilidades.find(h => !h.foraDoCaminho && !h.liberada) ?? null,
    faltamAdicionar: liberadas.filter(h => !h.naFicha).length,
    podeAdicionarTodas: editavel && liberadas.some(h => !h.naFicha)
  };
}

function painelArquetipos({ dados, ficha, itens, poderes, tipoDe, edicao, editavel }) {
  const intel = ficha.atributos?.inteligencia?.total ?? 0;
  const naFicha = new Set(poderes.map(p => p.arquetipoRef).filter(Boolean));
  const opcoes = dados.arquetipoOpcoes ?? {};
  return arquetiposDoPersonagem(dados).map(({ id, nivel, posicao }) => {
    const a = ARQUETIPOS[id];
    const marcos = new Set(a.habilidades.map(h => h.nivel));
    const niveis = Array.from({ length: 50 }, (_, i) => {
      const n = i + 1;
      return { n, texto: a.progressao[n] ?? "", alcancado: n <= nivel, atual: n === nivel, marco: marcos.has(n) };
    });
    const habilidades = a.habilidades.map(h => {
      const ref = h.ref;
      return { ...h, ref, liberada: nivel >= h.nivel, naFicha: naFicha.has(ref), podeAdicionar: editavel && nivel >= h.nivel && !naFicha.has(ref) };
    });
    const liberadas = habilidades.filter(h => h.liberada);
    const painel = {
      id, nome: a.nome, icone: a.icone, cor: a.cor, nivel, posicao, funcao: a.funcao, recursos: a.recursos, niveis,
      liberadas, proximas: habilidades.filter(h => !h.liberada).slice(0, 4), proximo: habilidades.find(h => !h.liberada) ?? null,
      faltamAdicionar: liberadas.filter(h => !h.naFicha).length, podeAdicionarTodas: editavel && liberadas.some(h => !h.naFicha),
      eCombatente: id === "combatente", eConjurador: id === "conjurador", eArtifice: id === "artifice"
    };
    if (id === "combatente") {
      const cfg = ARQUETIPOS.combatente;
      const opc = opcoes.combatente ?? {};
      const armas = itens.filter(i => tipoDe(i) === "weapon");
      const doTipo = armas.filter(i => eTipoFavorito(i, dados));
      const tiposInventario = [...new Set(armas.map(tipoDaArma).filter(Boolean))];
      const escolhidas = maestriasEscolhidas(dados, nivel);
      const maxM = maestriasPermitidas(nivel);
      const varias = variasArmasFavoritas();
      const ae = ataqueExtraDe(nivel, dados);
      const prox = proximoDegrau(cfg.ataqueExtra, nivel);
      const permitidos = estilosPermitidos(nivel);
      const escolhidos = estilosEscolhidos(dados, nivel);
      painel.combatente = {
        tipoFavorito: String(opc.tipoFavorito ?? ""),
        sugestoesTipo: [...new Set([...tiposInventario, ...TIPOS_ARMA])],
        armasDoTipo: doTipo.map(i => ({ nome: i.name, img: i.img, equipada: !!i.system?.equipped })),
        semTipoNasArmas: armas.length > 0 && !tiposInventario.length,
        maxMaestrias: maxM, variasArmas: varias, etapa: etapaMaestria(nivel),
        escolhidas: escolhidas.map(mid => { const e = efeitoMaestria(mid, nivel, dados); return { ...e, resumo: textoMaestria(e), tipo: varias ? String(opc.maestriaTipos?.[mid] ?? "") : "" }; }),
        maestrias: Object.entries(cfg.maestrias).map(([mid, m]) => ({ id: mid, nome: m.nome, texto: m.texto, escolhida: escolhidas.includes(mid),
          podeMarcar: editavel && (escolhidas.includes(mid) || escolhidas.length < maxM) })),
        proximaMaestria: proximoDegrau(cfg.maestriasPorNivel, nivel)?.nivel ?? null,
        ataqueExtra: ae ? `Até +${ae.ataques} ataque${ae.ataques > 1 ? "s" : ""}, ${ae.custo} PE cada${ae.desconto ? ` (Gêmea: −${ae.desconto} PE no total, mín. 3)` : ""}; uma vez por turno` : "",
        proximoAtaqueExtra: prox ? `Nv. ${prox.nivel}: até +${prox.ataques}, ${prox.custo} PE cada` : "",
        estilosPermitidos: permitidos,
        estilos: Object.entries(cfg.estilos).map(([eid, e]) => ({
          id: eid, nome: e.nome, texto: e.texto, escolhido: escolhidos.includes(eid),
          podeMarcar: editavel && permitidos > 0 && (escolhidos.includes(eid) || escolhidos.length < permitidos)
        })),
        estilosTexto: escolhidos.map(e => cfg.estilos[e].nome).join(", "),
        cacador: cacadorDe(nivel, dados) ? { presa: dados.usos?.presa ?? "", custo: cacadorDe(nivel, dados).custo } : null,
        folego: folegoDe(nivel, dados) ? { ...folegoDe(nivel, dados), usados: usosFolego(dados) } : null
      };
    }
    if (id === "conjurador") {
      const cfg = ARQUETIPOS.conjurador;
      const rec = recuperarManaDe(nivel, dados);
      const usado = !!dados.usos?.recuperarMana;
      const proxRes = proximoDegrau(cfg.reservaArcana, nivel);
      painel.conjurador = {
        custos: cfg.custosMagia.map((pm, circ) => ({
          circulo: circ, label: circ === 0 ? "Truque" : `${circ}º`, pm, liberado: circuloLiberado(circ, nivel), liberaEm: cfg.circulos[circ]
        })),
        reserva: reservaArcana(nivel, dados), proximaReserva: proxRes ? `Nv. ${proxRes.nivel}: +${proxRes.pm} PM` : "",
        recuperar: rec ? { pe: rec.pe, pm: rec.pm, usado, pode: editavel && !usado && ficha.recursos.pe.value >= rec.pe } : null,
        manipulacao: nivel >= cfg.manipulacao.nivel ? {
          custo: nivel >= cfg.manipulacao.nivelDupla ? "5 PE (uma) ou 10 PE (duas)" : "5 PE",
          exclui: nivel >= cfg.manipulacao.nivelPrecisa ? 4 : 2
        } : null,
        sobrecarga: nivel >= cfg.sobrecarga.nivel,
        acumulo: (() => {
          const ac = acumuloDeMagias(nivel);
          const mags = poderes.filter(p => p.tipo === "magia" && contaNoAcumulo(p));
          const m = mags.filter(p => p.circulo >= 1).length, t = mags.filter(p => p.circulo === 0).length;
          return { ...ac, temMagias: m, temTruques: t, faltamMagias: Math.max(0, ac.magias - m), faltamTruques: Math.max(0, ac.truques - t), excedeu: m > ac.magias || t > ac.truques };
        })(),
        assinatura: (() => {
          const a = assinaturaDe(nivel);
          if (!a) return null;
          const ids = (Array.isArray(opcoes.conjurador?.assinaturas) ? opcoes.conjurador.assinaturas : []).slice(0, a.qtd);
          const mags = poderes.filter(p => p.tipo === "magia" && p.circulo >= 0 && p.circulo <= a.circuloMax);
          return { ...a, opcoes: mags.map(p => ({ id: p.id, nome: p.name, circulo: p.circulo, escolhida: ids.includes(p.id), podeMarcar: editavel && (ids.includes(p.id) || ids.length < a.qtd) })),
            escolhidas: mags.filter(p => ids.includes(p.id)).map(p => p.name).join(", ") };
        })(),
        elemental: nivel >= cfg.maestriaElemental.nivel ? { tipo: String(opcoes.conjurador?.elemento ?? "") } : null,
        dominio: nivel >= cfg.dominioNivel ? Object.entries(cfg.dominios).map(([did, label]) => ({ id: did, label, selected: did === opcoes.conjurador?.dominio })) : null,
        dominioTexto: cfg.dominios[opcoes.conjurador?.dominio] ?? ""
      };
    }
    if (id === "artifice") {
      const cfg = ARQUETIPOS.artifice;
      const est = estadoArtificeDe(dados, ficha, itens);
      const escolhidas = (Array.isArray(opcoes.artifice?.utensilios) ? opcoes.artifice.utensilios : []).filter(p => !cfg.utensilios.exceto.includes(p)).slice(0, cfg.utensilios.qtd);
      const v = est ? valoresDoGrau(est.criacao.grauMax, est.intel) : null;
      const modN = modificacoesDe(nivel);
      const modEsc = opcoes.artifice?.modificacao ?? {};
      const projItem = i => {
        const pj = i.flags?.[FLAG]?.projeto ?? {};
        return { id: i.id, nome: i.name, img: i.img, grau: grauRomano(pj.grau), tipo: TIPOS_PROJETO[pj.tipo]?.label ?? "", qtd: Math.max(1, int(i.system?.quantity, 1)),
          cenas: int(pj.cenas), cenasMax: int(pj.cenasMax), ocupa: int(pj.ocupa, 1), portador: pj.portador ?? "", quebrada: pj.categoria === "engenhoca" && int(pj.cenas) <= 0,
          pips: pj.categoria === "engenhoca" ? Array.from({ length: int(pj.cenasMax) }, (_, k) => k < int(pj.cenas)) : [] };
      };
      painel.artifice = est ? {
        reserva: { max: est.criacao.projetos, ocupados: est.ocupados, gastos: est.gastos, disponivel: est.disponivel, formula: est.criacao.formula,
          pips: Array.from({ length: est.criacao.projetos }, (_, k) => k < est.ocupados ? "ocupado" : k < est.ocupados + est.gastos ? "gasto" : "aberto") },
        grauMax: grauRomano(est.criacao.grauMax), proximo: est.criacao.proximo, cd: est.cd, carregados: est.carregados, carregar: est.criacao.carregar,
        cdDica: `10 + Inteligência ${est.intel} + metade do bônus de ${est.periciaNome} sem o atributo (${est.bonusPericia} → ${Math.floor(est.bonusPericia / 2)})`,
        periciaProjeto: est.periciaProjeto, periciaNome: est.periciaNome,
        periciasProjeto: [["oficio", "Ofício"], ["tecnologia", "Tecnologia"]].map(([id, nome]) => ({ id, nome, selected: id === est.periciaProjeto })),
        enviados: est.enviados.map(e => ({ ...e, grau: grauRomano(e.grau) })),
        valores: v, montagem: est.montagem?.label ?? "", sobrecarga: est.sobrecarga, mente: est.menteInventora,
        livro: est.livro.map(r => ({ chave: r.chave, nome: r.nome, categoria: r.categoria === "engenhoca" ? "Engenhoca" : "Consumível", engenhoca: r.categoria === "engenhoca",
          tipo: TIPOS_PROJETO[r.tipo]?.label ?? r.tipo, uso: r.uso, efeito: r.efeito, valor: r.valores[est.criacao.grauMax - 1] ?? "", temporaria: r.temporaria, propria: r.propria })),
        livroUsado: est.livro.filter(r => !r.temporaria).length, livroMax: est.criacao.livro,
        consumiveis: est.consumiveis.map(projItem), engenhocas: est.engenhocas.map(projItem),
        encantados: est.encantados ? { dano: est.encantados.dano, cura: `+${est.encantados.cura}`, auxilio: `+${est.encantados.auxilio}` } : null,
        utensilios: nivel >= cfg.utensilios.nivel ? {
          qtd: cfg.utensilios.qtd, dado: est.utensilios, faltam: cfg.utensilios.qtd - escolhidas.length,
          escolhidasTexto: escolhidas.map(p => ficha.periciaPorId?.[p]?.nome ?? p).join(", "),
          opcoes: ficha.pericias.filter(p => !cfg.utensilios.exceto.includes(p.id)).map(p => ({
            id: p.id, nome: p.nome, escolhida: escolhidas.includes(p.id), podeMarcar: editavel && (escolhidas.includes(p.id) || escolhidas.length < cfg.utensilios.qtd)
          }))
        } : null,
        modificacao: modN ? {
          ...modN, partes: Object.entries(cfg.partesModificacao).map(([pid, pt]) => ({ id: pid, nome: pt.nome, selected: pid === modEsc.parte,
            opcoes: pt.opcoes.map((o, k) => ({ k, label: `${o[0]} (${o[2] === 18 || o[2] === 1.5 ? (nivel >= 35 ? (o[2] === 18 ? "36 m e +2 Percepção" : "+3 m") : (o[2] === 18 ? "18 m" : "+1,5 m")) : `+${nivel >= 35 ? o[3] : o[2]}`})`, selected: pid === modEsc.parte && k === int(modEsc.opcao) })) })),
          escolhida: cfg.partesModificacao[modEsc.parte] ? `${cfg.partesModificacao[modEsc.parte].nome}: ${cfg.partesModificacao[modEsc.parte].opcoes[int(modEsc.opcao)]?.[0] ?? ""}` : ""
        } : null,
        automato: nivel >= cfg.automato.nivel ? { bonus: bonusAutomato(nivel), podeCriar: editavel } : null,
        subclasses: cfg.subclasses.join(", ")
      } : null;
    }
    return painel;
  });
}

/** Resumo dos arquétipos para o painel da aba Combate (botões rápidos). */
function combateArquetipo({ dados, ficha, itens, tipoDe, editavel }) {
  const lista = [];
  const comb = nivelArquetipo(dados, "combatente");
  if (comb) {
    const cfg = ARQUETIPOS.combatente;
    const opc = dados.arquetipoOpcoes?.combatente ?? {};
    const ae = ataqueExtraDe(comb, dados);
    const efs = maestriasEscolhidas(dados, comb).map(m => efeitoMaestria(m, comb, dados));
    const tipoFav = String(opc.tipoFavorito ?? "").trim();
    const estilos = estilosEscolhidos(dados, comb).map(e => cfg.estilos[e].nome);
    const linhas = [];
    if (ae) linhas.push(`Ataque Extra: até +${ae.ataques}, ${ae.custo} PE cada (uma vez por turno)${dados.usos?.ataqueExtraTurno ? ". Já usado neste turno" : ""}.`);
    if (efs.length && tipoFav) for (const ef of efs) linhas.push(`${ef.nome} (${tipoDaMaestria(dados, ef.id) || tipoFav}): ${textoMaestria(ef)}`);
    else linhas.push("Arsenal de Maestrias: escolha a Arma Favorita e as Maestrias em Arquétipo e Classe → Arquétipo.");
    if (estilos.length) linhas.push(`Estilo: ${estilos.join(", ")}.`);
    const botoes = [];
    const fol = folegoDe(comb, dados);
    if (fol) {
      const usados = usosFolego(dados);
      botoes.push({ acao: "folegoCombate", icone: "fa-solid fa-wind", label: `Fôlego de Combate (${fol.dado} PV)`,
        dica: `Ação Bônus, ${fol.usos}× por cena (${Math.max(0, fol.usos - usados)} sobrando)`, desabilitado: !editavel || usados >= fol.usos });
    }
    const cac = cacadorDe(comb, dados);
    if (cac) {
      const presa = dados.usos?.presa ?? "";
      botoes.push({ acao: "cacadorNatural", icone: "fa-solid fa-crosshairs", label: presa ? `Presa: ${presa}` : `Caçador Natural (${cac.custo} PE)`,
        dica: presa ? `Clique para trocar a Presa (${cac.transferir ? `${cac.transferir} PE` : "grátis"}) ou encerrar` : "Escolha uma Presa até o fim do combate", desabilitado: !editavel });
    }
    lista.push({ id: "combatente", nome: "Combatente", nivel: comb, icone: cfg.icone, cor: cfg.cor, linhas, botoes });
  }
  const conj = nivelArquetipo(dados, "conjurador");
  if (conj) {
    const cfg = ARQUETIPOS.conjurador;
    const rec = recuperarManaDe(conj, dados);
    const res = reservaArcana(conj, dados);
    const linhas = [];
    if (res) linhas.push(`Reserva Arcana: +${res} PM máximo (já somado).`);
    linhas.push(`Custo das magias: ${cfg.custosMagia.map((pm, c) => `${c === 0 ? "Truque" : `${c}º`} ${pm}`).join(" · ")} PM.`);
    if (conj >= cfg.manipulacao.nivel) linhas.push("Manipulação Mágica e outras opções aparecem no cartão da magia, no chat.");
    const ac = acumuloDeMagias(conj);
    linhas.push(`Acúmulo de Magias: ${ac.magias} magias e ${ac.truques} Truques (aba Magias).`);
    const ass = assinaturaDe(conj);
    if (ass) { const ids = dados.arquetipoOpcoes?.conjurador?.assinaturas ?? []; if (ids.length) linhas.push("Magia Assinatura: custa metade dos PM e é sempre conjurada sem movimentos."); }
    if (conj >= cfg.maestriaElemental.nivel && dados.arquetipoOpcoes?.conjurador?.elemento) linhas.push(`Maestria Elemental (${dados.arquetipoOpcoes.conjurador.elemento}): +1 dado de dano e ignora Resistência a ele.`);
    const botoes = [];
    if (conj >= cfg.barreira.nivel) botoes.push({ acao: "barreiraArcana", icone: "fa-solid fa-shield", label: "Barreira Arcana", dica: `Reação: −2 de dano por PM (até ${2 * Math.max(0, Math.floor(Number(ficha.atributos?.nucleo?.total) || 0))} PM)`, desabilitado: !editavel });
    const cm = corpoDeManaDe(conj);
    if (cm) botoes.push({ acao: "corpoDeMana", icone: "fa-solid fa-feather", label: `Corpo de Mana${cm.pm ? ` (${cm.pm} PM/rodada)` : ""}`, dica: cm.vooDobro ? "Grátis; voo com o dobro do deslocamento" : "Flutua e anda em paredes e tetos; paga a cada rodada", desabilitado: !editavel });
    const zm = zonaDeManaDe(conj);
    if (zm) {
      const ativa = !!dados.usos?.zonaDeMana;
      botoes.push({ acao: "zonaDeMana", icone: "fa-solid fa-circle-radiation", label: ativa ? `Manter Zona de Mana (${zm.manterPm} PM + ${zm.manterPe} PE)` : `Zona de Mana (${zm.pm} PM + ${zm.pe} PE)`,
        dica: ativa ? "Paga a manutenção deste turno (ou encerre)" : "1×/cena, sustentada", desabilitado: !editavel });
    }
    if (rec) {
      const usado = !!dados.usos?.recuperarMana;
      botoes.push({ acao: "recuperarMana", icone: "fa-solid fa-droplet", label: `Recuperar Mana (${rec.pe} PE → ${rec.pm} PM)`,
        dica: usado ? "Já usado nesta cena (volta no fim do combate ou no descanso)" : "Uma vez por cena, gasta uma ação", desabilitado: !editavel || usado || ficha.recursos.pe.value < rec.pe });
    }
    lista.push({ id: "conjurador", nome: "Conjurador", nivel: conj, icone: cfg.icone, cor: cfg.cor, linhas, botoes });
  }
  const art = nivelArquetipo(dados, "artifice");
  if (art) {
    const cfg = ARQUETIPOS.artifice;
    const est = estadoArtificeDe(dados, ficha, itens);
    const linhas = [];
    const botoes = [];
    if (est) {
      linhas.push(`Projetos de Criação: ${est.disponivel} de ${est.criacao.projetos} em aberto (Engenhocas ocupam ${est.ocupados}). Grau máximo ${grauRomano(est.criacao.grauMax)}; CD de Projeto ${est.cd}.`);
      if (est.montagem) linhas.push(`Montagem em Campo: ${est.montagem.label}, 1 Projeto em aberto vira um Consumível do Livro.`);
      for (const r of est.livro.filter(r => r.categoria !== "engenhoca")) botoes.push({ acao: "montagemCampo", dataset: { receita: r.chave }, icone: "fa-solid fa-hammer", label: `Montar: ${r.nome}`, dica: r.efeito, desabilitado: !editavel || !est.disponivel });
      for (const i of [...est.consumiveis, ...est.engenhocas]) {
        const pj = i.flags?.[FLAG]?.projeto ?? {};
        const eng = pj.categoria === "engenhoca";
        botoes.push({ acao: "usarProjeto", dataset: { itemId: i.id }, icone: eng ? "fa-solid fa-gears" : "fa-solid fa-flask", label: `${i.name}${eng ? ` (${int(pj.cenas)}/${int(pj.cenasMax)} cenas)` : int(i.system?.quantity, 1) > 1 ? ` ×${int(i.system.quantity)}` : ""}`,
          dica: eng ? "Gasta 1 cena só na primeira ativação da cena" : "Uso único", desabilitado: !editavel || (eng && int(pj.cenas) <= 0) });
      }
      if (est.utensilios) botoes.push({ acao: "usarUtensilios", icone: "fa-solid fa-toolbox", label: `Utensílios (+${est.utensilios}, 4 PE)`, dica: "Num teste com uma das 3 perícias escolhidas", desabilitado: !editavel });
    }
    lista.push({ id: "artifice", nome: "Artífice", nivel: art, icone: cfg.icone, cor: cfg.cor, linhas, botoes });
  }
  return lista;
}

/** Companheiros (pets, montarias, invocações, autômatos) com os bônus do Pequeno Autômato. */
function montarCompanheiros({ dados, edicao, editavel }) {
  const art = nivelArquetipo(dados, "artifice");
  const bonus = bonusAutomato(art);
  const lista = Object.entries(dados.companheiros ?? {}).filter(([, c]) => c).map(([id, c]) => {
    const auto = !!c.automato;
    const bA = auto ? bonus.atributos : 0;
    const bR = auto ? bonus.recursos : 0;
    const recurso = k => {
      const r = c[k] ?? {};
      const max = Math.max(0, int(r.max) + (int(r.max) > 0 || k === "pv" ? bR : 0));
      const value = int(r.value);
      return { value, max, maxBase: int(r.max), pct: max > 0 ? limitar(value / max, 0, 1) : 0, mostrar: edicao || max > 0 };
    };
    const atributos = Object.entries(ATRIBUTOS).map(([aid, a]) => ({ id: aid, abrev: a.abrev, label: a.label, base: int(c.atributos?.[aid]), total: int(c.atributos?.[aid]) + bA }));
    const ataques = Object.entries(c.ataques ?? {}).filter(([, x]) => x).map(([aid, x]) => ({
      id: aid, nome: x.nome || "Ataque", acerto: int(x.acerto), acertoTexto: sinal(int(x.acerto)), dano: x.dano ?? "", tipoDano: x.tipoDano ?? "", criado: num(x.criado)
    })).sort((a, b) => a.criado - b.criado);
    const tipo = TIPOS_COMPANHEIRO[c.tipo] ? c.tipo : "outro";
    return {
      id, nome: c.nome || "Companheiro sem nome", nomeBruto: c.nome ?? "", tipo, tipoLabel: TIPOS_COMPANHEIRO[tipo],
      opcoesTipo: Object.entries(TIPOS_COMPANHEIRO).map(([tid, label]) => ({ id: tid, label, selected: tid === tipo })),
      img: c.img || "icons/svg/mystery-man.svg", uuid: c.uuid ?? "", ligado: !!c.uuid,
      pv: recurso("pv"), pm: recurso("pm"), pe: recurso("pe"), ca: int(c.ca, 10), deslocamento: num(c.deslocamento, 9),
      atributos, atributosVisiveis: atributos.filter(a => a.total), temAtributos: atributos.some(a => a.total),
      ataques, temAtaques: ataques.length > 0, habilidades: c.habilidades ?? "", notas: c.notas ?? "",
      automato: auto, bonusAutomato: auto && (bA || bR) ? `Pequeno Autômato ${art >= 41 ? "3.0" : "2.0"}: +${bA} em todos os atributos, +${bR} PV, PM e PE` : "",
      base: `flags.${FLAG}.companheiros.${id}`, editavel, criado: num(c.criado)
    };
  }).sort((a, b) => a.criado - b.criado);
  return {
    lista, vazio: !lista.length,
    podeAutomato: editavel && art >= ARQUETIPOS.artifice.automato.nivel,
    nivelAutomato: ARQUETIPOS.artifice.automato.nivel
  };
}

export function montarContexto({
  actor, itens = [], ui = {}, ajustes = {}, usuario = {}, enriquecidos = {}, editores = {}, editavel = false,
  idiomas = { catalogo: [], polyglot: false }, atores = {}, mundo060 = {}
}) {
  const { dados, ficha } = lerAtor(actor, ajustes.listaPericias);
  const rolagem = dadosRolagemEPM(ficha);
  const edicao = !!ui.edicao && editavel;
  const isGM = !!usuario.isGM;
  const ordemAbas = ordenarPorLista(ABAS.map(a => a.id), dados.ui?.ordemAbas);
  const abasExtras = dados.personalizacao?.abasExtras ?? {};
  const temConteudo = chave => Object.values(dados[chave] ?? {}).some(Boolean);
  const podeOcultar = a => a.id !== "principal" && !a.soEdicao && !a.opcional && !a.soNpc;
  const brutoFlags = actor?.flags?.[FLAG] ?? {};
  const abaLigada = a => (a.opcional ? !!abasExtras[a.id] : !(podeOcultar(a) && abaOcultaNpc(actor, brutoFlags, a.id)));
  const temAlmas = Object.values(dados.ressonancia?.almas ?? {}).some(x => x && (isGM || x.revelada));
  const abaPermitida = a => (!a.soNpc || (eAtorNpc(actor) && (isGM || !a.soMestre))) && (!a.almas || temAlmas || (isGM && edicao));
  let abasVisiveis = ordemAbas.map(id => ABAS.find(a => a.id === id))
    .filter(a => a && abaPermitida(a) && (!a.soEdicao || edicao) && abaLigada(a) && (!a.seConteudo || edicao || temConteudo(a.seConteudo)))
    .map(a => ({ ...a, soEdicao: a.soEdicao || (!!a.seConteudo && !temConteudo(a.seConteudo)) }));
  // 0.8.11: NPC usa as abas do tipo, na ordem dos modelos; no modo edição as outras aparecem depois (apagadas)
  if (eAtorNpc(actor)) {
    const doTipo = abasDoTipo(actor).filter(id => id !== "npc" || isGM);
    const base = doTipo.map(id => ABAS.find(a => a.id === id)).filter(Boolean).map(a => ({ ...a, soEdicao: false }));
    const extras = edicao ? ABAS.filter(a => !doTipo.includes(a.id) && !a.soNpc).map(a => ({ ...a, soEdicao: true })) : [];
    abasVisiveis = [...base, ...extras];
  }
  let abaAtual = ui.limitado ? "sobre" : (ui.abas?.primary ?? "principal");
  if (!abasVisiveis.some(a => a.id === abaAtual)) abaAtual = ui.limitado ? "sobre" : (abasVisiveis[0]?.id ?? "principal");
  const cls = Object.fromEntries(ABAS.map(a => [a.id, a.id === abaAtual ? "active" : ""]));
  const expandidos = ui.expandidos ?? new Set();
  const filtro = ui.filtroRaridades ?? new Set();
  const selecao = { aba: ui.selecao?.aba ?? null, ids: ui.selecao?.ids ?? new Set() };
  const cena = bonusCenaAtivos(dados);
  const falhas = [];
  const tipoDe = i => { try { return i?.type; } catch { return undefined; } };

  const ctx = {
    actor: { id: actor.id, uuid: actor.uuid, name: actor.name, img: actor.img },
    editavel, edicao, isGM, limitado: !!ui.limitado, tempAberto: !!ui.tempAberto && editavel,
    dados, ficha, cls, abaAtual,
    abas: abasVisiveis.map(a => ({ ...a, ativa: a.id === abaAtual })),
    mostrarAlmas: abasVisiveis.some(a => a.id === "almas" && !a.soEdicao), editarAlmas: edicao && isGM,
    arquetiposSugeridos: ARQUETIPOS_SUGERIDOS
  };

  /* ---------- 0.8.10: tipo de ficha do NPC (aba do Mestre) ---------- */
  try {
    ctx.npcFicha = contextoNpc({ actor, bruto: brutoFlags, isGM, abaOculta: id => abaOcultaNpc(actor, brutoFlags, id) });
    if (ctx.npcFicha) ctx.npcFicha.regraChefes = !!regrasLigadas()?.chefes;
  } catch (err) { console.warn("EPM | ficha do NPC", err); ctx.npcFicha = null; }

  /* ---------- Personalização (cor da ficha) ---------- */
  const cor = normalizarHex(eAtorNpc(actor) ? corDaFicha(actor, brutoFlags) : dados.personalizacao?.cor, COR_PADRAO);
  const brilho = limitar(int(dados.personalizacao?.brilho, BRILHO_PADRAO), 0, 100);
  ctx.estiloFicha = estiloPaleta(eAtorNpc(actor) && !corEscolhida(brutoFlags) ? COR_PADRAO : cor, brilho, eAtorNpc(actor) && !corEscolhida(brutoFlags) ? corDaFicha(actor, brutoFlags) : "");
  const pos = posicaoNaRoda(cor);
  ctx.personalizacao = {
    cor, brilho, padrao: cor === COR_PADRAO && brilho === BRILHO_PADRAO,
    marcadorX: arredondar(50 + Math.cos((pos.angulo - 90) * Math.PI / 180) * pos.raio * 50, 2),
    marcadorY: arredondar(50 + Math.sin((pos.angulo - 90) * Math.PI / 180) * pos.raio * 50, 2),
    prontas: CORES_PRONTAS.map(c => ({ ...c, ativa: normalizarHex(c.cor) === cor })),
    abas: ordemAbas.filter(id => abaPermitida(ABAS.find(x => x.id === id) ?? {})).map((id, i, lista) => {
      const a = ABAS.find(x => x.id === id);
      return { id, label: a.titulo && a.opcional ? a.titulo : a.label, icone: a.icone, primeira: i === 0, ultima: i === lista.length - 1,
        opcional: !!a.opcional, ligada: abaLigada(a), alternavel: !!a.opcional || podeOcultar(a),
        dicaMostrar: a.opcional ? "Aba opcional: mostrar ou esconder" : a.seConteudo ? "Esconder esta aba (fora do modo edição ela já só aparece quando tem algo)" : "Mostrar ou esconder esta aba" };
    }),
    ordemPadrao: !(dados.ui?.ordemAbas ?? []).length,
    ...visualDaFicha(dados.personalizacao)
  };
  ctx.estiloExtra = ctx.personalizacao.estilo;

  /* ---------- Cabeçalho ---------- */
  const raios = { pv: 66, pm: 60, pe: 54, ps: 48 };
  ctx.morte = estadoMorteAtor(actor);
  ctx.recursosLista = ["pv", "pm", "pe", "ps"].map(id => {
    const r = ficha.recursos[id];
    const eVida = id === "pv";
    const avisos = [...r.semRecuperar.map(f => `Não recupera (${f})`), ...r.recuperaMetade.map(f => `Recupera metade (${f})`)];
    return {
      ...r, eVida,
      nomeMax: eVida ? "system.attributes.hp.max" : `flags.${FLAG}.recursos.${id}.max`,
      temTemp: r.temp > 0,
      tempPct: r.max > 0 ? limitar(r.temp / r.max, 0, 1) : 0,
      corTemp: CORES_TEMP[id] ?? COR_VIDA_TEMP,
      tempId: eVida ? "temp" : `temp-${id}`,
      tempAberto: editavel && ui.tempAberto === id,
      tempLabel: `${r.label} temporária`,
      bloqueado: r.semRecuperar.length > 0,
      motivosTexto: [...r.motivos, ...r.fontes.map(f => `${f.fonte}: ${f.valor > 0 ? "+" : ""}${f.valor}`), ...avisos].join("\n")
    };
  });
  const tAtivaId = dados.transformacao?.ativa && dados.transformacoes?.[dados.transformacao.ativa] ? dados.transformacao.ativa : "";
  const tAtiva = tAtivaId ? dados.transformacoes[tAtivaId] : null;
  ctx.retrato = tAtiva?.img || actor.img;
  ctx.transformacaoAtiva = tAtiva ? { id: tAtivaId, nome: tAtiva.nome || "Transformação", turnos: int(dados.transformacao?.turnos) } : null;
  ctx.bordao = String(dados.sobre?.bordao ?? "").trim();
  ctx.musica = linkSeguro(dados.sobre?.musica);
  ctx.musicaNome = String(dados.sobre?.musicaNome ?? "").trim();
  ctx.aneis = ctx.recursosLista.map(r => {
    const raio = raios[r.id];
    const circ = 2 * Math.PI * raio;
    return { id: r.id, r: raio, cor: r.cor, dash: arredondar(circ * r.pct, 2), resto: arredondar(circ * (1 - r.pct), 2) };
  });
  ctx.marcas = Array.from({ length: 36 }, (_, i) => {
    const ang = (i / 36) * 2 * Math.PI;
    const longo = i % 9 === 0;
    const r1 = 69.5, r2 = longo ? 74 : 72;
    return {
      x1: arredondar(75 + r1 * Math.sin(ang), 2), y1: arredondar(75 - r1 * Math.cos(ang), 2),
      x2: arredondar(75 + r2 * Math.sin(ang), 2), y2: arredondar(75 - r2 * Math.cos(ang), 2), longo
    };
  });

  /* ---------- Principal ---------- */
  const estadoPontos = restante => (restante > 0 ? "sobrando" : restante < 0 ? "excedido" : "completo");
  ctx.estadoAtributos = estadoPontos(ficha.pontosAtributo.restante);
  ctx.estadoAumentos = estadoPontos(ficha.pontosAtributo.aumentoDisponivel - ficha.pontosAtributo.aumentoGasto);
  ctx.estadoPericias = estadoPontos(ficha.pontosPericia.restante);
  const badge = (valor, fontes) => (valor ? { valor, texto: sinal(valor), tipo: valor < 0 ? "penal" : "bonus", fontesTexto: fontesTexto(fontes) } : null);
  ctx.gruposAtributo = ficha.gruposAtributo.map(g => ({
    ...g, atributos: g.atributos.map(a => ({
      ...a, fontesTexto: fontesTexto(a.fontes), teste: badge(a.testeMod, a.testeFontes),
      dica: dicaHtml(a.label, [
        { valor: sinal(a.base), fonte: "Base" },
        ...(a.raca ? [{ valor: sinal(a.raca), fonte: "Raça" }] : []), ...(a.aumento ? [{ valor: sinal(a.aumento), fonte: "Aumentos" }] : []),
        ...(a.outros ? [{ valor: sinal(a.outros), fonte: "Outros" }] : []),
        ...(a.fontes ?? []).filter(f => int(f.valor)).map(f => ({ valor: sinal(int(f.valor)), fonte: comExplicacao(f.fonte) }))
      ], a.testeMod ? `Nos testes: ${sinal(a.testeMod)} (${(a.testeFontes ?? []).map(f => f.fonte).join(", ")})` : "")
    }))
  }));
  const favoritasTopo = !!dados.ui?.periciasFavoritasTopo;
  ctx.periciasFavoritasTopo = favoritasTopo;
  ctx.pericias = ficha.pericias.map(p => ({
    ...p,
    favorita: !!dados.pericias?.[p.id]?.favorita,
    fontesTexto: fontesTexto(p.fontes),
    dica: dicaHtml(p.nome, [
      ...p.atributos.map(id => ({ valor: sinal(ficha.atributos[id]?.total ?? 0), fonte: ATRIBUTOS[id]?.label ?? id })),
      ...(p.pontos ? [{ valor: sinal(p.pontos), fonte: "Pontos de perícia" }] : []),
      ...(p.outros ? [{ valor: sinal(p.outros), fonte: "Outros" }] : []),
      ...(p.fontes ?? []).filter(f => int(f.valor)).map(f => ({ valor: sinal(int(f.valor)), fonte: comExplicacao(f.fonte) }))
    ], p.testeMod ? `Nos testes: ${sinal(p.testeMod)} (${(p.testeFontes ?? []).map(f => f.fonte).join(", ")})` : ""),
    teste: badge(p.testeMod, p.testeFontes),
    desvantagemTexto: p.desvantagem.join(", "), vantagemTexto: p.vantagem.join(", "), bloqueadaTexto: p.bloqueada.join(", "),
    chips: Object.entries(ATRIBUTOS).map(([id, a]) => ({
      id, abrev: a.abrev, label: a.label, ativo: p.atributos.includes(id), sugerido: p.sugestoes.includes(id)
    }))
  }));
  const ordemP = Array.isArray(dados.ui?.ordemPericias) ? dados.ui.ordemPericias : [];
  if (ordemP.length) {
    const pos = id => { const i = ordemP.indexOf(id); return i < 0 ? 9999 : i; };
    ctx.pericias = ctx.pericias.map((p, i) => [p, i]).sort((a, b) => pos(a[0].id) - pos(b[0].id) || a[1] - b[1]).map(x => x[0]);
  }
  ctx.periciasOrdemPropria = ordemP.length > 0;
  ctx.pericias.forEach((p, i, l) => { p.primeira = i === 0; p.ultima = i === l.length - 1; });
  if (favoritasTopo && !edicao) ctx.pericias = [...ctx.pericias.filter(p => p.favorita), ...ctx.pericias.filter(p => !p.favorita)];
  ctx.periciasTemFavoritas = ctx.pericias.some(p => p.favorita);
  // Testes de Resistência (Fortitude, Reflexos, Vontade) numa caixa própria
  ctx.resistenciasPericia = ctx.pericias.filter(p => PERICIAS_RESISTENCIA.includes(p.id));
  // Fortitude, Reflexos e Vontade ficam só na caixa de resistências (lá também se editam).
  // Continuam sendo perícias: os pontos contam no total e respeitam o limite por perícia.
  ctx.pericias = ctx.pericias.filter(p => !PERICIAS_RESISTENCIA.includes(p.id));
  for (const p of ctx.pericias) p.editar = !!edicao;
  ctx.resistenciasPericia = ctx.resistenciasPericia.map(p => ({ ...p, editar: !!edicao }));
  for (const l of [ctx.resistenciasPericia, ctx.pericias]) l.forEach((p, i) => { p.primeira = i === 0; p.ultima = i === l.length - 1; });
  ctx.pontosLista = [
    { id: "pev", sigla: "PEv", nome: "Evolução", valor: ficha.pontos.pev, dica: "Pontos de Evolução: combates (5 × ND), encontros e recompensas" },
    { id: "pt", sigla: "PT", nome: "Treinamento", valor: ficha.pontos.pt, dica: "Pontos de Treinamento: 6 horas de treino ou estudo dão 5 PT" },
    { id: "ph", sigla: "PH", nome: "Habilidade", valor: ficha.pontos.ph, dica: "Pontos de Habilidade: criam e ensinam habilidades e magias" }
  ];

  // Avisos de penalidades e bloqueios (caixa de Condições)
  const linhas = [];
  const pen = ficha.penalidades;
  const linhaPen = (rotulo, x) => { if (x.total) linhas.push({ texto: `${sinal(x.total)} ${rotulo}`, fontes: [...new Set(x.fontes.map(f => f.fonte))].join(", "), tipo: x.total < 0 ? "penal" : "bonus" }); };
  linhaPen("em testes", pen.testes);
  linhaPen("em ataques", pen.ataques);
  linhaPen("em ataques à distância", pen.distancia);
  linhaPen("no dano", pen.dano);
  linhaPen("na Defesa", pen.defesa);
  for (const [a, lista] of Object.entries(pen.atributos)) {
    const total = lista.reduce((s, x) => s + x.valor, 0);
    if (total) linhas.push({ texto: `${sinal(total)} em testes de ${ATRIBUTOS[a].label}`, fontes: [...new Set(lista.map(x => x.fonte))].join(", "), tipo: "penal" });
  }
  for (const [p, lista] of Object.entries(pen.pericias)) {
    const total = lista.reduce((s, x) => s + x.valor, 0);
    const nome = ficha.periciaPorId[p]?.nome ?? p;
    if (total) linhas.push({ texto: `${sinal(total)} em ${nome}`, fontes: [...new Set(lista.map(x => x.fonte))].join(", "), tipo: "penal" });
  }
  const linhaLista = (texto, fontes, tipo = "alerta") => { if (fontes?.length) linhas.push({ texto, fontes: [...new Set(fontes)].join(", "), tipo }); };
  linhaLista("Desvantagem em testes", ficha.desvantagens.testes);
  linhaLista("Desvantagem em ataques", ficha.desvantagens.ataques);
  linhaLista("Desvantagem em ataques mágicos", ficha.desvantagens.ataquesMagicos);
  linhaLista("Desvantagem no dano", ficha.desvantagens.dano);
  linhaLista("Desvantagem em resistências", ficha.desvantagens.resistencias);
  const nomesAcoes = Object.entries(ficha.bloqueios.acoes).filter(([, f]) => f.length);
  if (nomesAcoes.length >= 8) linhaLista("Sem ações", nomesAcoes.flatMap(([, f]) => f), "bloqueio");
  else for (const [a, f] of nomesAcoes) linhaLista(`Sem ${ACOES[a]?.label ?? a}`, f, "bloqueio");
  if (ficha.acoes.limite !== null) linhaLista(`No máximo ${ficha.acoes.limite} ação por turno`, ficha.acoes.limiteFontes, "bloqueio");
  for (const [r, f] of Object.entries(ficha.bloqueios.requisitos)) linhaLista(`Bloqueia o que exige ${REQUISITOS[r]?.label ?? r}`, f, "bloqueio");
  linhaLista("Não conjura magias", ficha.bloqueios.magias, "bloqueio");
  linhaLista("Sem poderes que usam mana", ficha.bloqueios.mana, "bloqueio");
  linhaLista("Não pode atacar", ficha.bloqueios.ataques, "bloqueio");
  for (const [o, f] of Object.entries(ficha.bloqueios.origens)) linhaLista(`Sem habilidades de ${ORIGENS_HABILIDADE[o] ?? o}`, f, "bloqueio");
  for (const [r, f] of Object.entries(ficha.recuperacao.sem)) linhaLista(`Não recupera ${RECURSOS[r]?.abrev ?? r}`, f, "bloqueio");
  for (const [r, f] of Object.entries(ficha.recuperacao.metade)) linhaLista(`Recupera só metade de ${RECURSOS[r]?.abrev ?? r}`, f);
  linhaLista("Sem descanso curto", ficha.recuperacao.semDescansoCurto, "bloqueio");
  for (const dot of ficha.dots) linhas.push({ texto: `−${dot.formula} ${RECURSOS[dot.recurso]?.abrev ?? "PV"} no início do turno${dot.opcional ? " (quando valer)" : ""}`, fontes: dot.fonte, tipo: "penal" });
  for (const t of ficha.turnoEfeitos) linhas.push({ texto: "Rola 1d6 no início do turno", fontes: t.fonte, tipo: "alerta" });
  for (const av of ficha.avisos) linhas.push({ texto: av.texto, fontes: av.fonte, tipo: "alerta" });
  for (const l of linhas) l.dica = String(l.fontes ?? "").split(", ").filter(Boolean).map(comExplicacao).join("\n");
  ctx.condicoesBox = {
    condicoes: ficha.condicoesAtivas.map(c => ({ ...c, porQueTexto: c.porQue.join(", ") })),
    combinacoes: ficha.combinacoes,
    linhas
  };
  ctx.condicoesBox.vazio = !ctx.condicoesBox.condicoes.length && !linhas.length;

  const chipTag = (t, extra = {}) => ({ texto: t.tipo, fonte: t.fonte, ...extra });
  const vuln = [
    ...ficha.tags.vulnerabilidades.map(t => chipTag(t)),
    ...ficha.vulneraveis.map(v => ({ texto: v.texto, fonte: v.fontes.join(", "), anulada: v.anulada }))
  ];
  ctx.defesasBox = {
    resistencias: ficha.tags.resistencias.map(t => chipTag(t)),
    imunidades: ficha.tags.imunidades.map(t => chipTag(t)),
    vulnerabilidades: vuln,
    reducoes: ficha.tags.reducoes.map(r => ({ texto: `RD ${r.valor} (${r.tipos})`, fonte: r.fonte }))
  };
  // Caixa de RD na aba Combate: as da ficha (editáveis) e as que vêm de itens
  ctx.rdBox = {
    manuais: Object.entries(dados.rd ?? {}).filter(([, r]) => r && typeof r === "object")
      .sort(([, a], [, b]) => (a.criado ?? 0) - (b.criado ?? 0))
      .map(([id, r]) => ({ id, tipo: r.tipo ?? "", valor: r.valor ?? 0, texto: `RD ${Number(r.valor) || 0} (${String(r.tipo ?? "").trim() || "todos os danos"})`, ativa: Number(r.valor) > 0 })),
    deItens: ficha.tags.reducoes.filter(r => r.fonte !== "Ficha").map(r => ({ texto: `RD ${r.valor} (${r.tipos})`, fonte: r.fonte })),
    sugestoes: ["Todos os danos", ...sugestoesDano()]
  };
  ctx.rdBox.vazio = !ctx.rdBox.manuais.some(r => r.ativa) && !ctx.rdBox.deItens.length;
  ctx.defesasBox.deFora = [...ctx.defesasBox.resistencias, ...ctx.defesasBox.imunidades, ...ctx.defesasBox.vulnerabilidades].some(t => t.fonte);
  ctx.defesasBox.vazio = !ctx.defesasBox.resistencias.length && !ctx.defesasBox.imunidades.length
    && !ctx.defesasBox.vulnerabilidades.length;

  ctx.idiomas = idiomasDoAtor(actor, idiomas.catalogo ?? []);
  ctx.idiomasInfo = {
    polyglot: !!idiomas.polyglot,
    opcoes: (idiomas.catalogo ?? []).filter(l => !ctx.idiomas.some(i => (l.key && i.key === l.key) || normalizarTexto(i.label) === normalizarTexto(l.label))).sort((a, b) => a.label.localeCompare(b.label, "pt-BR")),
    regras: REGRAS_IDIOMA
  };

  /* ---------- Combate ---------- */
  const bloqAcao = id => ficha.bloqueios.acoes[id] ?? [];
  ctx.acoesTurno = [...ACOES_TURNO, "reacao"].map(id => {
    const bloq = bloqAcao(id);
    const limite = id !== "reacao" && !ficha.acoes[id] && ficha.acoes.esgotadas;
    return {
      id, label: ACOES[id].curto, usada: !!ficha.acoes[id],
      bloqueada: bloq.length > 0 || limite,
      motivo: bloq.length ? `Bloqueada: ${bloq.join(", ")}` : limite ? `Limite de ${ficha.acoes.limite} ação por turno (${ficha.acoes.limiteFontes.join(", ")})` : ""
    };
  });
  if (["bonus", "movimento"].includes(dados.acoes?.convertida)) {
    ctx.acoesTurno.splice(ctx.acoesTurno.length - 1, 0, { id: "extra", label: `${ACOES[dados.acoes.convertida].curto} extra`, usada: !!dados.acoes?.extra, bloqueada: false, motivo: "Ação Padrão convertida neste turno" });
  }
  ctx.caPenalTexto = [...new Set(ficha.penalidades.defesa.fontes.map(f => f.fonte))].join(", ");
  ctx.defesasPendentes = Array.from({ length: 3 }, (_, i) => ({ ativa: i < ficha.acoes.defesas }));
  const opcoesPericia = selecionada => ficha.pericias.map(p => ({ id: p.id, nome: p.nome, selected: p.id === selecionada }));
  const armas = cadaSeguro(itens.filter(i => tipoDe(i) === "weapon"), ataquesDaArma, falhas).flat();
  const custom = cadaSeguro(Object.entries(dados.ataques ?? {}).filter(([, a]) => a && typeof a === "object"), ([id, a]) => ataqueCustom(id, a), falhas)
    .sort((a, b) => a.criado - b.criado || a.nome.localeCompare(b.nome, "pt-BR"));
  ctx.ataques = {
    armas: cadaSeguro(armas.filter(a => a.equipado), a => {
      const r = resumoAtaque(a, ficha, cena);
      // Munição e cargas da arma (descontadas no ataque)
      const it = itens.find(i => i.id === a.id);
      const fi = it?.flags?.[FLAG] ?? {};
      const md = municaoDaArma(fi);
      const mun = md.itemId ? itens.find(i => i.id === md.itemId) : null;
      const cMax = Math.max(0, int(fi.cargas?.max));
      r.favoritaCombatente = !!it && nivelArquetipo(dados, "combatente") > 0 && eTipoFavorito(it, dados);
      r.tipoArma = tipoDaArma(it);
      r.municaoTexto = md.usa ? (md.itemId ? (mun ? `${mun.name} ×${num(mun.system?.quantity, 0)}` : "munição não encontrada") : (md.pente ? "" : "escolha a munição")) : "";
      r.semMunicao = md.usa && !md.pente && (!mun || num(mun.system?.quantity, 0) <= 0);
      r.penteTexto = md.pente ? `Pente ${md.pente.atual}/${md.pente.max}` : "";
      r.penteVazio = !!md.pente && md.pente.atual <= 0;
      r.temPente = !!md.pente;
      r.recargaTexto = ACOES[fi.recargaAcao]?.curto ?? "Padrão";
      r.cargasTexto = cMax ? `${limitar(int(fi.cargas?.valor), 0, cMax)}/${cMax} cargas` : "";
      // Formas da arma: só na primeira linha dela (os modos de ataque repetem a arma)
      r.formasQtd = !a.modo && it ? Object.values(fi.formas ?? {}).filter(Boolean).length : 0;
      // 0.8.12: cada forma vira um botão ao lado de "Atacar" (passivas ficam de fora)
      r.formas = [];
      if (r.formasQtd && it) {
        try {
          const p = lerPoder(it);
          r.formas = p.formas.filter(fo => fo.acao !== "passiva").map(fo => {
            const av = avaliarForma(fo, ficha, { raridade: p.raridade, melhorias: p.melhorias, dadosRolagem: rolagem, poder: { tipo: p.tipo, origem: p.origem } });
            const custo = textoCusto(fo, av.custo.extra);
            const usoGasto = !!(fo.uso && fo.uso !== "livre" && dados.usosFormas?.[`${it.id}_${fo.id}`]);
            const partes = [ACOES[fo.acao]?.curto ?? fo.acao, custo && custo !== "Sem custo" ? custo : "", fo.uso && fo.uso !== "livre" ? USOS_FORMA[fo.uso] : ""].filter(Boolean);
            return { id: fo.id, nome: fo.nome || "Forma", detalhe: partes.join(" · "), bloqueada: av.bloqueada, usoGasto,
              dica: [`${fo.nome || "Forma"}: ${partes.join(" · ")}`, av.bloqueada ? `Bloqueada: ${av.motivos.join(", ")}` : "", usoGasto ? "Uso já gasto" : ""].filter(Boolean).join(". ") };
          });
        } catch (err) { console.warn("EPM | formas da arma", err); r.formas = []; }
      }
      r.temPassiva = !a.modo && it ? (Object.keys(fi.efeitos ?? {}).length > 0 || Object.values(fi.formas ?? {}).some(fo => fo && (fo.acao === "passiva" || (fo.bonus?.gatilho && fo.bonus.gatilho !== "uso")))) : false;
      r.passivaLigada = !fi.passivaDesligada;
      return r;
    }, falhas),
    armasGuardadas: new Set(armas.filter(a => !a.equipado).map(a => a.id)).size,
    custom: cadaSeguro(custom, a => ({ ...resumoAtaque(a, ficha, cena), opcoesPericia: opcoesPericia(a.periciaId) }), falhas),
    bloqueados: ficha.ataquesGerais.bloqueados.join(", ")
  };
  ctx.ataques.vazio = !ctx.ataques.armas.length && !ctx.ataques.custom.length;
  ctx.bonusCena = Object.entries(dados.bonusCena ?? {}).filter(([, b]) => b).map(([id, b]) => ({
    id, nome: b.nome ?? "", ativo: !!b.ativo, acerto: int(b.acerto), dano: b.dano ?? "", criado: num(b.criado),
    ca: int(b.ca), rd: int(b.rd), rdTipo: b.rdTipo ?? "", testes: int(b.testes), deslocamento: num(b.deslocamento), cena: !!b.cena && !int(b.turnos), ateDescanso: !!b.ateDescanso, fixo: !!b.fixo, ateTurno: !!b.ateTurno, turnosRestantes: int(b.turnos), umaVez: !!b.umaVez,
    margem: int(b.margem), critMult: int(b.critMult), debuff: !!b.debuff,
    desvantagem: ["ataques", "testes", "ambos"].includes(b.desvantagem) ? b.desvantagem : "",
    desvantagemTexto: { ataques: "desvantagem em ataques", testes: "desvantagem em testes", ambos: "desvantagem em ataques e testes" }[b.desvantagem] ?? "",
    opcoesDesvantagem: [["", "nenhuma"], ["ataques", "ataques"], ["testes", "testes"], ["ambos", "ataques e testes"]].map(([id, label]) => ({ id, label, selected: id === (b.desvantagem ?? "") })),
    opcoesOrigem: [["habilidade", "habilidade (entra no Teto)"], ["item", "item"], ["bencao", "bênção ou maldição"], ["condicao", "condição"], ["outros", "outros"]].map(([id, label]) => ({ id, label, selected: id === (b.origemTipo || "habilidade") }))
  })).map(b => {
    // Etiquetas: no debuff os números aparecem como penalidade
    const n = v => (b.debuff ? -Math.abs(int(v)) : int(v));
    const sinal = v => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : "0");
    return Object.assign(b, {
      tAcerto: b.acerto ? `${sinal(n(b.acerto))} acerto` : "",
      tDano: b.dano ? `${b.debuff ? "−" : "+"}${String(b.dano).replace(/^[+−-]\s*/, "")} dano` : "",
      tCa: b.ca ? `${sinal(n(b.ca))} CA` : "",
      tTestes: b.testes ? `${sinal(n(b.testes))} testes` : "",
      tDesloc: b.deslocamento ? `${sinal(b.debuff ? -Math.abs(b.deslocamento) : b.deslocamento)} m desloc.` : "",
      tMargem: b.margem ? `${n(b.margem) > 0 ? "−" : "+"}${Math.abs(b.margem)} margem` : "",
      tCrit: b.critMult ? `${sinal(n(b.critMult))} ×crítico` : ""
    });
  }).sort((a, b) => a.criado - b.criado);
  /* ---------- CA ---------- */
  const caF = ficha.ca;
  ctx.caAtributos = [...Object.entries(ATRIBUTOS).map(([id, a]) => ({ id, abrev: a.abrev, label: a.label })), { id: "nenhum", abrev: "—", label: "Nenhum" }]
    .map(o => ({ ...o, selected: o.id === caF.atributo }));
  ctx.caArmaduraFontes = caF.armaduraFontes.join(", ");
  ctx.caFormula = [`Base ${caF.base}`, `${caF.atributoLabel} ${sinal(caF.atributoValor)}`, `Armaduras e escudos ${caF.armadura}${caF.armaduraFontes.length ? ` (${caF.armaduraFontes.join(", ")})` : " (nada equipado)"}`, `Outros ${sinal(caF.bonus)}`,
    ...(caF.mod ? [`Efeitos ${sinal(caF.mod)}`] : [])].join(" + ") + ` = ${caF.total - caF.penal}`;

  ctx.cena = cena;
  ctx.efeitosTurno = { dots: ficha.dots.length, insano: ficha.turnoEfeitos.length > 0 };

  /* ---------- Poderes (habilidades e magias) ---------- */
  const poderes = cadaSeguro(itens.filter(i => tipoDe(i) === "feat" || tipoDe(i) === "spell"), item => {
    const p = lerPoder(item);
    const formas = p.formas.map(fo => {
      const av = avaliarForma(fo, ficha, { raridade: p.raridade, melhorias: p.melhorias, dadosRolagem: rolagem, poder: { tipo: p.tipo, origem: p.origem } });
      return {
        id: fo.id, nome: fo.nome, acao: fo.acao, acaoLabel: ACOES[fo.acao]?.curto ?? fo.acao,
        custoTexto: textoCusto(fo, av.custo.extra), bloqueada: av.bloqueada, motivosTexto: av.motivos.join(", "),
        semRecurso: av.semRecurso, excedeDano: av.excedeDano, excedeEfeitos: av.excedeEfeitos,
        usoLabel: fo.uso && fo.uso !== "livre" ? USOS_FORMA[fo.uso] : "",
        duracao: fo.duracao, efeito: fo.efeito ?? "",
        usoGasto: !!(fo.uso && fo.uso !== "livre" && dados.usosFormas?.[`${item.id}_${fo.id}`]),
        dano: fo.dano.formula ? limparFormulaTexto(resolverReferencias(fo.dano.formula, ficha)) : "",
        danoDica: fo.dano.formula ? dicaHtml(`Dano (${fo.dano.formula})`, linhasDaFormula(fo.dano.formula, item.name, ficha)) : "",
        resistencia: fo.teste.tipo === "resistencia", dt: dtDaForma(fo, ficha),
        requisitos: Object.entries(fo.requisitos).filter(([, v]) => v).map(([k]) => REQUISITOS[k]?.label ?? k)
      };
    });
    const r = RARIDADES_PODER[p.raridade];
    const alertas = [];
    if (p.origem !== "treinamento" && formas.some(f => f.excedeDano)) alertas.push(`Dano acima do teto da raridade ${r.label} (${r.danoMax})`);
    if (p.origem !== "treinamento" && formas.some(f => f.excedeEfeitos)) alertas.push(`Mais efeitos adicionais do que a raridade ${r.label} permite (${r.efeitos})`);
    const tVinculo = p.origem === "transformacao" && p.transformacao && dados.transformacoes?.[p.transformacao] ? p.transformacao : "";
    const tNome = tVinculo ? (dados.transformacoes[tVinculo].nome || "Transformação") : "";
    const presaTransf = !!tVinculo && tAtivaId !== tVinculo;
    return {
      id: item.id, uuid: item.uuid, name: item.name, img: item.img, tipo: p.tipo,
      raridade: p.raridade, raridadeLabel: r.label, raridadeCor: r.cor, elemento: item.flags?.[FLAG]?.elemento ?? "",
      passiva: p.passiva, favorito: p.favorito, origem: p.origem, origemLabel: tNome ? `Transformação: ${tNome}` : (ORIGENS_HABILIDADE[p.origem] ?? ""), circulo: p.circulo,
      transformacao: tVinculo, arquetipoRef: p.arquetipoRef, classeRef: p.classeRef,
      nivelHab: int(item.flags?.[FLAG]?.nivelHab, 1) > 1 ? int(item.flags[FLAG].nivelHab) : 0,
      alternavel: p.tipo === "habilidade" && !!item.flags?.[FLAG]?.alternavel,
      tipoHab: p.tipoHab, tema: p.tema, foraDoLimite: p.foraDoLimite, temReceita: !!item.flags?.[FLAG]?.receita, hui: !!item.flags?.[FLAG]?.hui,
      ativa: !!item.flags?.[FLAG]?.ativa || !!dados.sustentadas?.[item.id] || Object.values(dados.bonusCena ?? {}).some(b => b?.ativo && b.origem === item.id),
      gatilho: (() => { const g = p.formas.find(f => f.bonus?.gatilho && f.bonus.gatilho !== "uso" && f.bonus.opcoes?.length)?.bonus.gatilho; return g ? GATILHOS_BONUS[g].replace(/ \(automático\)$/, "") : ""; })(),
      formas, nFormas: formas.length, variasFormas: formas.length > 1,
      bloqueada: presaTransf || (formas.length > 0 && formas.every(f => f.bloqueada)),
      motivosTexto: [...new Set([...(presaTransf ? [`só transformado em ${tNome}`] : []), ...formas.filter(f => f.bloqueada).flatMap(f => f.motivosTexto.split(", "))])].filter(Boolean).join(", "),
      selecionado: selecao.ids.has(item.id),
      alertas, alertasTexto: alertas.join("\n"),
      expandido: expandidos.has(item.id), descricao: enriquecidos.itens?.[item.id] ?? "",
      busca: textoDeBusca(item.name, item.system?.description?.value)
    };
  }, falhas);
  const ordenarPoderes = (a, b) => (b.favorito - a.favorito) || a.name.localeCompare(b.name, "pt-BR");
  for (const p of poderes) p.selecionando = selecao.aba === (p.tipo === "magia" ? "magias" : "habilidades");
  const contagem = contarRaridades(poderes);
  const modo = ajustes.modoLimites ?? "combinados";

  const habilidades = poderes.filter(p => p.tipo === "habilidade");
  const origensEspeciais = SUBABAS_HABILIDADE.filter(s => s.origem).map(s => s.origem);
  const daSubaba = sub => habilidades.filter(h => (sub.origem ? h.origem === sub.origem : !origensEspeciais.includes(h.origem)));
  const passivas = lista => ({ id: "passivas", label: "Passivas", cor: "#93A9A3", limite: null, itens: lista.filter(h => h.passiva).sort(ordenarPoderes) });
  const secoesDe = sub => {
    const lista = daSubaba(sub);
    const porRaridade = id => ({
      id, label: RARIDADES_PODER[id].label, cor: RARIDADES_PODER[id].cor, ...situacaoLimite(contagem, "habilidade", id, modo),
      itens: lista.filter(h => !h.passiva && h.raridade === id).sort(ordenarPoderes)
    });
    // Geral: a Habilidade Única vem primeiro, em destaque (não conta nos espaços); depois Passivas e as raridades
    const secoes = sub.origem
      ? [passivas(lista), { id: "comum", label: "Comum", cor: RARIDADES_PODER.comum.cor, limite: null, itens: lista.filter(h => !h.passiva).sort(ordenarPoderes) }]
      : [{ ...porRaridade("unica"), label: "Habilidade Única", destaque: true, hui: true, dica: "A Habilidade Única Inicial e as Únicas de raça não contam nos espaços; as Únicas criadas contam (limite 2)." },
        passivas(lista), ...["comum", "incomum", "rara", "epica", "lendaria", "mitica"].map(porRaridade)];
    for (const s of secoes) s.vazia = !s.itens.length;
    return { secoes, total: lista.length };
  };
  const subAtual = SUBABAS_HABILIDADE.some(s => s.id === ui.abas?.habilidades) ? ui.abas.habilidades : "geral";
  const subabas = SUBABAS_HABILIDADE.map(sub => ({
    ...sub, ...secoesDe(sub), ativa: sub.id === subAtual, cls: sub.id === subAtual ? "active" : "",
    eTransformacoes: sub.id === "transformacoes", eArquetipo: sub.id === "arquetipo", eClasse: sub.id === "classe"
  }));

  const geral = daSubaba(SUBABAS_HABILIDADE[0]);
  ctx.habilidades = {
    subabas, total: habilidades.length,
    conhecidas: geral.filter(h => h.raridade !== "unica").length,
    espacos: int(dados.espacos?.habilidades, 2)
  };
  // 0.9.0: Habilidade Única Inicial na seção Única
  ctx.hui = contextoHui(brutoFlags, { tipo: actor?.type, isGM, editavel, itens });
  if (ctx.hui) for (const sub of subabas) for (const sec of sub.secoes ?? []) if (sec.hui) sec.vazia = false;
  // Aba opcional Arquétipo e Classe: anotações próprias + as mesmas habilidades das sub-abas
  // Ajustar os bônus do arquétipo e da classe (modo edição)
  const rotuloAjuste = alvo => {
    const [g, id] = String(alvo).split(".");
    if (g === "pericia") return `Perícia ${ficha.periciaPorId?.[id]?.nome ?? id}`;
    if (g === "atributo") return ATRIBUTOS[id]?.label ?? id;
    if (g === "recurso") return `${({ pv: "Vida", pm: "Mana", pe: "Estamina", ps: "Sanidade" })[id] ?? id} máxima`;
    if (g === "rd") return `RD${id ? ` (${id})` : ""}`;
    if (g === "dano") return `Dano extra (${({ todos: "todos os ataques", armado: "armado", desarmado: "desarmado", corpo: "corpo a corpo" })[id] ?? id})`;
    if (g === "defesa") return `Defesa (${id})`;
    return { acerto: "Acerto", ca: "CA", danoAtaque: "Dano dos ataques", deslocamento: "Deslocamento", testes: "Testes", iniciativa: "Iniciativa" }[g] ?? alvo;
  };
  const listaAjustes = origem => (ficha.ajustaveis ?? []).filter(a => a.origem === origem).map(a => ({
    ...a, rotulo: rotuloAjuste(a.alvo), formula: a.campo === "formula",
    atual: dados.ajustesBonus?.[a.chave] ?? ""
  }));
  // Ajustes salvos de bônus que não estão valendo agora (ex.: Fúria desligada) continuam aparecendo para poder limpar
  const salvosForaDaLista = origem => Object.entries(dados.ajustesBonus ?? {})
    .filter(([k, v]) => String(v ?? "").trim() !== "" && !(ficha.ajustaveis ?? []).some(a => a.chave === k) && !/^(arq-|cla-|artifice-projetos-|artifice-livro-)/.test(k))
    .map(([k, v]) => ({ chave: k, atual: v, fonte: k.replace(/-/g, " "), rotulo: "não está valendo agora", padrao: "—", origem }));
  const tabRec = tabelaRecursos(dados.recursosAuto?.tabela);
  const arqsFicha = [...new Set([idArquetipo(dados.arquetipo), idArquetipo(dados.arquetipo2)].filter(a => RECURSOS_ARQUETIPO[a]))];
  const ajustesArq = {
    recursos: arqsFicha.map(arq => ({
      arquetipo: arq, label: `${arq[0].toUpperCase()}${arq.slice(1)}`,
      linhas: ["pv", "pe", "pm"].map(r => {
        const livro = RECURSOS_ARQUETIPO[arq][r], salvo = dados.recursosAuto?.tabela?.[arq]?.[r] ?? {};
        return { id: r, label: { pv: "Vida", pe: "Estamina", pm: "Mana" }[r], livro, inicial: salvo.inicial ?? "", dado: salvo.dado ?? "", media: salvo.media ?? "", atual: tabRec[arq][r] };
      })
    })),
    bonus: listaAjustes("arquetipo"),
    // Números do arquétipo usados na hora (Duelista, Ataque Extra, Maestria, Projetos…), trocados só nesta ficha
    valores: valoresAjustaveisArquetipo(dados)
  };
  const ajustesCla = { bonus: listaAjustes("classe"), salvos: salvosForaDaLista("classe"), valores: valoresAjustaveisClasse(dados) };
  // Bônus extras criados pela mesa (ex.: Duelista também dá CA)
  const alvosExtra = [
    ...alvosModificador(ficha.pericias.map(p => ({ id: p.id, nome: p.nome }))),
    { id: "rd", label: "Redução de dano (RD)", grupo: "Combate" }, { id: "danoExtra", label: "Dano extra (fórmula) em todos os ataques", grupo: "Combate" }
  ];
  const condsExtra = condicoesBonusExtra(dados);
  const extrasDe = origem => Object.entries(dados.bonusExtras ?? {}).filter(([, b]) => (b?.origem ?? "arquetipo") === origem).map(([id, b]) => ({
    id, nome: b.nome ?? "", valor: b.valor ?? 0, formula: b.formula ?? "", rdTipo: b.rdTipo ?? "",
    eRd: b.alvo === "rd", eFormula: b.alvo === "danoExtra", valendo: condicaoBonusExtra(dados, b.condicao),
    opcoesAlvo: alvosExtra.map(a => ({ ...a, selected: a.id === (b.alvo || "ca") })),
    opcoesCondicao: condsExtra.map(c => ({ ...c, selected: c.id === (b.condicao || "sempre") }))
  }));
  ajustesArq.extras = extrasDe("arquetipo");
  ajustesCla.extras = extrasDe("classe");
  ctx.arqclasse = {
    subabas: SUBABAS_HABILIDADE.filter(s => SUBABAS_ARQCLASSE.includes(s.id)).map(sub => {
      const atual = (ui.abas?.arqclasse ?? "arquetipo") === sub.id;
      const nomes = sub.id === "arquetipo" ? [dados.arquetipo, dados.arquetipo2] : [dados.classe];
      const notas = dados.arqclasse?.[sub.id]?.notas ?? "";
      return {
        ...sub, ...secoesDe(sub), ativa: atual, cls: atual ? "active" : "", eArquetipo: sub.id === "arquetipo", eClasse: sub.id === "classe",
        ajustes: sub.id === "arquetipo" ? ajustesArq : sub.id === "classe" ? ajustesCla : null,
        nome: nomes.map(n => String(n ?? "").trim()).filter(Boolean).join(" / "),
        editor: editores.arqclasse?.[sub.id] ?? "", texto: temTexto(notas) ? (enriquecidos.arqclasse?.[sub.id] ?? "") : ""
      };
    })
  };

  ctx.sustentadas = Object.entries(dados.sustentadas ?? {}).filter(([, s]) => s).map(([id, s]) => ({
    id, nome: s.nome || "Sustentada", custoTexto: `${int(s.valor)} ${CUSTO_RECURSOS[s.recurso]?.sigla ?? ""}/turno`.trim(), editavel
  }));
  ctx.temSustentadas = ctx.sustentadas.length > 0;
  ctx.selecao = { ativo: !!selecao.aba, aba: selecao.aba ?? "", qtd: [...selecao.ids].filter(id => poderes.some(p => p.id === id)).length };
  ctx.selecao.habilidades = selecao.aba === "habilidades";
  ctx.selecao.magias = selecao.aba === "magias";
  ctx.opcoesOrigem = [{ id: "", label: "Geral" }, { id: "arquetipo", label: "Arquétipo" }, { id: "classe", label: "Classe" }, { id: "transformacao", label: "Transformação" }, { id: "meme", label: "Meme" }];

  /* ---------- Transformações ---------- */
  {
    const alvosM = alvosModificador(ficha.pericias.map(p => ({ id: p.id, nome: p.nome })));
    const gruposM = [...new Set(alvosM.map(a => a.grupo))];
    const rotuloM = Object.fromEntries(alvosM.map(a => [a.id, a.label]));
    const daTransf = habilidades.filter(h => h.origem === "transformacao");
    const lista = Object.entries(dados.transformacoes ?? {}).filter(([, t]) => t).map(([id, t]) => {
      const custoRec = CUSTO_RECURSOS[t.custo?.recurso] ? t.custo.recurso : "nenhum";
      const custoValor = Math.max(0, int(t.custo?.valor));
      const ativa = id === tAtivaId;
      const mods = Object.entries(t.mods ?? {}).filter(([, m]) => m).map(([mid, m]) => ({
        id: mid, alvo: m.alvo ?? "", valor: num(m.valor), alvoLabel: rotuloM[m.alvo] ?? "", valorTexto: sinal(num(m.valor)),
        grupos: gruposM.map(g => ({ grupo: g, opcoes: alvosM.filter(a => a.grupo === g).map(a => ({ ...a, selected: a.id === m.alvo })) }))
      }));
      const poderesT = daTransf.filter(h => h.transformacao === id).sort(ordenarPoderes);
      return {
        id, nome: t.nome || "Transformação sem nome", nomeBruto: t.nome ?? "", img: t.img || "", descricao: t.descricao ?? "",
        custoRecurso: custoRec, custoValor, custoTexto: custoRec === "nenhum" || !custoValor ? "Sem custo" : `${custoValor} ${CUSTO_RECURSOS[custoRec].sigla}${t.custoPorTurno ? " por turno" : ""}`,
        custoPorTurno: !!t.custoPorTurno, frenesi: !!t.frenesi,
        opcoesCusto: Object.entries(CUSTO_RECURSOS).map(([cid, cr]) => ({ id: cid, label: cr.label, selected: cid === custoRec })),
        duracao: Math.max(0, int(t.duracao)), duracaoTexto: int(t.duracao) > 0 ? `${int(t.duracao)} turno${int(t.duracao) > 1 ? "s" : ""}` : "até encerrar",
        trocarToken: !!t.trocarToken, ativa, turnos: ativa ? int(dados.transformacao?.turnos) : 0,
        mods, temMods: mods.some(m => m.alvoLabel), poderes: poderesT, temPoderes: poderesT.length > 0, criado: num(t.criado)
      };
    }).sort((a, b) => a.criado - b.criado);
    ctx.transformacoes = {
      lista, vazio: !lista.length, ativa: ctx.transformacaoAtiva,
      soltas: daTransf.filter(h => !h.transformacao).sort(ordenarPoderes)
    };
  }

  /* ---------- Arquétipos modelo (progressão e automações) ---------- */
  ctx.arquetiposPainel = painelArquetipos({ dados, ficha, itens, poderes, tipoDe, edicao, editavel });
  ctx.classePainel = painelClasse({ dados, poderes, editavel });
  ctx.temArquetipoModelo = ctx.arquetiposPainel.length > 0;
  ctx.combateArquetipo = combateArquetipo({ dados, ficha, itens, tipoDe, editavel });

  const magias = poderes.filter(p => p.tipo === "magia");
  const circuloAtual = String(ui.abas?.magias ?? "0");
  const circulos = CIRCULOS.map(c => ({ ...c, chave: String(c.nivel) }));
  if (magias.some(m => m.circulo > 6)) circulos.push({ nivel: 7, label: "7º ou acima", curto: "7+", chave: "7" });
  const nivelConj = nivelArquetipo(dados, "conjurador");
  ctx.magias = {
    circulos: circulos.map(c => {
      const lista = magias.filter(m => (c.nivel === 7 ? m.circulo >= 7 : m.circulo === c.nivel)).sort(ordenarPoderes);
      const conj = nivelConj && c.nivel <= 6 ? {
        custo: custoMagiaCirculo(c.nivel), liberado: circuloLiberado(c.nivel, nivelConj), liberaEm: ARQUETIPOS.conjurador.circulos[c.nivel]
      } : null;
      return { ...c, itens: lista, total: lista.length, vazia: !lista.length, ativa: c.chave === circuloAtual, cls: c.chave === circuloAtual ? "active" : "", conj, trancado: !!conj && !conj.liberado };
    }),
    conjurador: nivelConj,
    limites: Object.entries(RARIDADES_PODER).filter(([, r]) => r.limite !== null).map(([id, r]) => ({
      id, label: r.label, cor: r.cor, ...situacaoLimite(contagem, "magia", id, modo)
    })),
    total: magias.length,
    // Conjurador: o Acúmulo conta só as magias que não vêm de Classe, pergaminho, treinamento…
    conhecidas: magias.filter(m => m.circulo >= 1 && m.raridade !== "unica" && (!nivelConj || contaNoAcumulo(m))).length,
    truques: magias.filter(m => m.circulo === 0 && (!nivelConj || contaNoAcumulo(m))).length,
    espacosMagias: nivelConj ? acumuloDeMagias(nivelConj).magias : int(dados.espacos?.magias, 2),
    espacosTruques: nivelConj ? acumuloDeMagias(nivelConj).truques : int(dados.espacos?.truques, 0),
    acumulo: !!nivelConj,
    porFora: nivelConj ? magias.filter(m => !contaNoAcumulo(m)).length : 0,
    bloqueadas: ficha.bloqueios.magias.join(", ")
  };
  if (!ctx.magias.circulos.some(c => c.ativa)) {
    ctx.magias.circulos[0].ativa = true;
    ctx.magias.circulos[0].cls = "active";
  }
  ctx.modoLimites = modo;
  ctx.dtOpcoes = {
    atributos: Object.entries(ATRIBUTOS).map(([id, a]) => ({ id, label: a.label, selected: id === ficha.cd.atributo })),
    pericias: ficha.pericias.map(p => ({ id: p.id, nome: p.nome, selected: p.id === ficha.cd.pericia }))
  };

  /* ---------- Treinamentos ---------- */
  {
    const alvosT = alvosModificador(ficha.pericias.map(p => ({ id: p.id, nome: p.nome })));
    const gruposT = [...new Set(alvosT.map(a => a.grupo))];
    const rotuloT = Object.fromEntries(alvosT.map(a => [a.id, a.label]));
    const horasHoje = Math.max(0, num(dados.treinoDia?.horas));
    const livres = Math.max(0, TREINO.horasDia - horasHoje);
    const escolhasAtivasT = escolhasTreinoAtivas(dados, actor.items.filter(i => i.type === "weapon").map(i => ({ id: i.id, nome: i.name })));
    ctx.escolhasTreino = escolhasAtivasT;
    const lista = Object.entries(dados.treinamentos ?? {}).filter(([, t]) => t).map(([id, t]) => {
      const unidade = UNIDADES_TEMPO[t.unidade] ? t.unidade : "horas";
      const qtd = Math.max(0, num(t.tempo));
      const horas = Math.max(1, Math.round(qtd * UNIDADES_TEMPO[unidade].horas));
      const feitas = Math.min(horas, Math.max(0, num(t.horasFeitas)));
      const estado = ESTADOS_TREINO[t.estado] ? t.estado : "planejado";
      const pt = Math.max(0, int(t.pt));
      const mods = Object.entries(t.mods ?? {}).filter(([, m]) => m).map(([mid, m]) => ({
        id: mid, alvo: m.alvo ?? "", valor: num(m.valor), alvoLabel: rotuloT[m.alvo] ?? "",
        grupos: gruposT.map(g => ({ grupo: g, opcoes: alvosT.filter(a => a.grupo === g).map(a => ({ ...a, selected: a.id === m.alvo })) }))
      }));
      return {
        id, nome: t.nome || "Treinamento sem nome", nomeBruto: t.nome ?? "", tempo: qtd, unidade, horas, feitas,
        tempoTexto: `${arredondar(qtd, 2)} ${qtd === 1 ? UNIDADES_TEMPO[unidade].umLabel : UNIDADES_TEMPO[unidade].label}`,
        unidades: Object.entries(UNIDADES_TEMPO).map(([uid, u]) => ({ id: uid, label: u.label, selected: uid === unidade })),
        pt, requisitos: t.requisitos ?? "", treinador: !!t.treinador, modeloPendente: !t.modelo && !!t.modeloPendente, beneficios: t.beneficios ?? "", estado,
        estadoLabel: ESTADOS_TREINO[estado].label, estadoIcone: ESTADOS_TREINO[estado].icone,
        pct: Math.round((feitas / horas) * 100), faltam: horas - feitas,
        podeComecar: editavel && estado === "planejado", semPT: pt > ficha.pontos.pt,
        podeTreinar: editavel && estado === "andamento" && livres > 0,
        foraDaFaixa: pt > TREINO.ptMax || horas > TREINO.horasMax || (pt > 0 && pt < TREINO.ptMin) || horas < TREINO.horasMin,
        mods, temMods: mods.some(m => m.alvoLabel), criado: num(t.criado),
        categoriaId: t.categoria ?? "", categoriaLabel: CATEGORIAS_TREINO.find(c => c.id === t.categoria)?.label ?? "", categoriaIcone: CATEGORIAS_TREINO.find(c => c.id === t.categoria)?.icone ?? "",
        categorias: CATEGORIAS_TREINO.map(c => ({ id: c.id, label: c.label, selected: c.id === t.categoria })),
        // Treino que dá uma coisa OU outra (Aura de Proteção: RD ou CA): escolha no card, troca quando quiser
        escolha: estado === "concluido" ? (escolhasAtivasT.find(e => e.especial === especialDoTreino(t)) ?? null) : null
      };
    }).sort((a, b) => a.criado - b.criado);
    ctx.treinos = {
      pt: ficha.pontos.pt, horasHoje, horasDia: TREINO.horasDia, livres, pctDia: Math.round((Math.min(horasHoje, TREINO.horasDia) / TREINO.horasDia) * 100),
      acao: TREINO.acao, podeAcao: editavel && livres >= TREINO.acao.horas, podeMinijogo: editavel && livres >= TREINO.minijogo.horas,
      minijogos: Object.entries(MINIJOGOS).map(([mid, j]) => ({ id: mid, ...j })),
      exemplos: EXEMPLOS_TREINAMENTO.map((e, i) => ({ indice: i, nome: e.nome })),
      grupos: ["andamento", "planejado", "concluido"].map(estado => {
        const itens = lista.filter(t => t.estado === estado);
        // Concluídos: divididos por categoria (fechadas quando são muitos)
        let divisoes = null;
        if (estado === "concluido" && itens.length) {
          const cats = [...CATEGORIAS_TREINO, { id: "", label: "Sem categoria", icone: "fa-solid fa-dumbbell" }];
          divisoes = cats.map(c => ({ ...c, itens: itens.filter(t => (CATEGORIAS_TREINO.some(x => x.id === t.categoriaId) ? t.categoriaId : "") === c.id) }))
            .filter(d => d.itens.length).map(d => ({ ...d, aberta: itens.length <= 6 }));
        }
        return { id: estado, label: ESTADOS_TREINO[estado].label, icone: ESTADOS_TREINO[estado].icone, itens, vazio: !itens.length, divisoes };
      }),
      total: lista.length
    };
  }

  /* ---------- Inventário ---------- */
  const alvos = alvosModificador(ficha.pericias.map(p => ({ id: p.id, nome: p.nome })));
  const gruposAlvo = [...new Set(alvos.map(a => a.grupo))];
  const rotuloAlvo = Object.fromEntries(alvos.map(a => [a.id, a.label]));
  const opcoesEm = [
    { id: "testes", label: "Todos os testes" }, { id: "ataques", label: "Ataques" }, { id: "iniciativa", label: "Iniciativa" },
    ...ficha.pericias.map(p => ({ id: `pericia.${p.id}`, label: p.nome }))
  ];
  const rotuloEm = Object.fromEntries(opcoesEm.map(o => [o.id, o.label]));
  const nomes = {};
  for (const i of itens) { try { nomes[i.id] = i.name; } catch { /* item ilegível */ } }
  let pesoTotal = 0;
  const linhaItem = item => {
    const raridade = raridadeItem(item);
    const r = RARIDADES_ITEM[raridade];
    const qtd = num(item.system?.quantity, 1);
    const peso = pesoItem(item);
    pesoTotal += peso * qtd;
    const f = item.flags?.[FLAG] ?? {};
    const eArma = item.type === "weapon";
    const ataque = eArma ? resumoAtaque(ataqueDeArma(item), ficha, cena) : null;
    const efeitos = lerEfeitosItem(item);
    const ativo = itemAtivo(item);
    const md = eArma ? municaoDaArma(f) : { usa: false };
    const municaoItem = md.usa && md.itemId ? itens.find(i => i.id === md.itemId) : null;
    const cargasMax = Math.max(0, int(f.cargas?.max));
    return {
      id: item.id, uuid: item.uuid, name: item.name, img: item.img, type: item.type,
      municao: md.usa && md.itemId ? { nome: municaoItem?.name ?? "munição não encontrada", qtd: municaoItem ? num(municaoItem.system?.quantity, 0) : 0,
        acabou: !municaoItem || num(municaoItem.system?.quantity, 0) <= 0 } : null,
      pente: md.usa && md.pente ? { atual: md.pente.atual, max: md.pente.max, vazio: md.pente.atual <= 0 } : null,
      cargas: cargasMax ? { valor: limitar(int(f.cargas?.valor), 0, cargasMax), max: cargasMax, recarga: f.cargas?.recarga && f.cargas.recarga !== "nenhuma" ? RECARGAS[f.cargas.recarga] ?? "" : "" } : null,
      quantidade: qtd, peso: arredondar(peso, 2), pesoLinha: arredondar(peso * qtd, 2),
      raridade, raridadeLabel: r.label, raridadeCor: r.cor, raridadeOrdem: r.ordem,
      favorito: !!f.favorito,
      equipavel: ["weapon", "equipment"].includes(item.type),
      equipado: !!item.system?.equipped,
      eArma, eConsumivel: item.type === "consumable", ataque,
      formasQtd: Object.values(f.formas ?? {}).filter(Boolean).length,
      melhoriasResumo: (() => { const mel = melhoriasAtivas(item); return mel ? resumoMelhorias(mel) : ""; })(),
      // Passiva do item (efeitos, regeneração, gatilhos): pode ser desligada
      temPassiva: Object.keys(f.efeitos ?? {}).length > 0 || Object.values(f.formas ?? {}).some(fo => fo && (fo.acao === "passiva" || (fo.bonus?.gatilho && fo.bonus.gatilho !== "uso"))),
      passivaLigada: !f.passivaDesligada,
      eArmadura: item.type === "equipment", armadura: int(f.armadura),
      maestriaSelo: eArma ? seloMaestria(estadoMaestria(item, dados)) : null,
      formulaUso: f.formula ?? "",
      tecPenal: (() => { try { return penalidadeTec(item, ficha.extras?.tecnologia ?? 1)?.texto ?? ""; } catch { return ""; } })(),
      containerNome: item.system?.container ? (nomes[item.system.container] ?? "") : "",
      // Projeto recebido de um Artífice (0.8.28): botão Usar na linha
      projetoRecebido: f.projeto?.artificeId && f.projeto.artificeId !== actor?.id ? { cenas: int(f.projeto.cenas), cenasMax: int(f.projeto.cenasMax), de: globalThis.game?.actors?.get(f.projeto.artificeId)?.name ?? "" } : null,
      projetosInstalados: Object.values(f.projetosInstalados ?? {}).map(p => `${p.nome} (de ${p.artificeNome})`).join(", "),
      expandido: expandidos.has(item.id),
      descricao: enriquecidos.itens?.[item.id] ?? "",
      busca: textoDeBusca(item.name, item.system?.description?.value),
      opcoesRaridade: Object.entries(RARIDADES_ITEM).map(([id, rr]) => ({ id, label: rr.label, selected: id === raridade })),
      opcoesPericia: eArma ? opcoesPericia(ataque.periciaId) : [],
      efeitosAtivos: ativo || item.type === "consumable",
      resumoEfeitos: [...(item.type === "equipment" && int(f.armadura) ? [`CA +${int(f.armadura)}`] : []),
        ...efeitos.map(e => resumoEfeitoItem(e, { alvos: rotuloAlvo, em: rotuloEm })).filter(Boolean)],
      efeitos: efeitos.map(e => ({
        ...e,
        eMod: e.tipo === "mod", eRd: e.tipo === "rd", eTipoDano: ["resistencia", "imunidade", "vulnerabilidade", "danoExtra"].includes(e.tipo),
        eEm: e.tipo === "desvantagem" || e.tipo === "vantagem", eCura: e.tipo === "cura", eFormula: e.tipo === "cura" || e.tipo === "danoExtra",
        tipoLabel: TIPOS_EFEITO_ITEM[e.tipo]?.label ?? e.tipo,
        grupos: gruposAlvo.map(g => ({ grupo: g, opcoes: alvos.filter(a => a.grupo === g).map(a => ({ ...a, selected: a.id === e.alvo })) })),
        opcoesEm: opcoesEm.map(o => ({ ...o, selected: o.id === e.em })),
        opcoesRecurso: Object.entries(RECURSOS).map(([id, rr]) => ({ id, label: rr.label, selected: id === e.recurso })),
        opcoesQuando: Object.entries(QUANDO_CURA).map(([id, label]) => ({ id, label, selected: id === e.quando }))
      })),
      dicaAtivo: ["weapon", "equipment"].includes(item.type) ? "Os bônus valem com o item equipado"
        : item.type === "consumable" ? "Curas e recuperações acontecem ao usar" : "Os bônus valem enquanto o item estiver no inventário"
    };
  };
  const doInventario = itens.filter(i => {
    try { return !TIPOS_PODER.includes(i.type); } catch { return false; }
  });
  const idsMochilas = new Set(doInventario.filter(i => CATEGORIA_MOCHILAS.tipos.includes(tipoDe(i))).map(i => i.id));
  const dentro = {};
  for (const i of doInventario) {
    try {
      const c = i.system?.container;
      if (c && idsMochilas.has(c)) (dentro[c] ??= []).push(i);
    } catch { /* item ilegível */ }
  }
  const estaDentro = i => { try { return !!(i.system?.container && idsMochilas.has(i.system.container)); } catch { return false; } };
  const porNome = (a, b) => a.name.localeCompare(b.name, "pt-BR");
  ctx.mochilas = cadaSeguro(doInventario.filter(i => idsMochilas.has(i.id) && !estaDentro(i)), item => {
    const base = linhaItem(item);
    // Organização da mochila: manual (arrastar ou setas), nome, raridade, peso ou tipo
    const fm = item.flags?.[FLAG] ?? {};
    const modo = ORGANIZAR_MOCHILA[fm.organizarConteudo] ? fm.organizarConteudo : "nome";
    let conteudo = cadaSeguro(dentro[item.id] ?? [], x => ({ ...linhaItem(x), tipoItem: TIPOS_ITEM_LABEL[x.type] ?? x.type }), falhas);
    const comparar = {
      nome: (a, b) => (b.favorito - a.favorito) || porNome(a, b),
      raridade: (a, b) => (b.raridadeOrdem - a.raridadeOrdem) || porNome(a, b),
      peso: (a, b) => (b.pesoLinha - a.pesoLinha) || porNome(a, b),
      tipo: (a, b) => String(a.tipoItem ?? "").localeCompare(String(b.tipoItem ?? ""), "pt-BR") || porNome(a, b)
    };
    if (modo === "manual") {
      const pos = new Map((Array.isArray(fm.ordemConteudo) ? fm.ordemConteudo : []).map((id, i) => [id, i]));
      conteudo = conteudo.sort((a, b) => (pos.get(a.id) ?? 9999) - (pos.get(b.id) ?? 9999) || porNome(a, b));
    } else conteudo = conteudo.sort(comparar[modo]);
    conteudo.forEach((x, i, l) => { x.naMochila = true; x.manual = modo === "manual"; x.primeiraM = i === 0; x.ultimaM = i === l.length - 1; });
    const capacidade = capacidadeMochila(item);
    const pesoDentro = arredondar(conteudo.reduce((s, x) => s + x.pesoLinha, 0), 2);
    return {
      ...base, conteudo, qtdDentro: conteudo.length, pesoDentro,
      busca: textoDeBusca(base.busca, ...conteudo.map(x => x.name)),
      moedas: moedasDaMochila(item), temMoedas: moedasDaMochila(item).length > 0,
      capacidade, cheia: capacidade > 0 && pesoDentro > capacidade,
      organizar: Object.entries(ORGANIZAR_MOCHILA).map(([id, label]) => ({ id, label, selected: id === modo })), organizarAtual: modo,
      aberta: !(ui.mochilasFechadas ?? new Set()).has(item.id)
    };
  }, falhas).sort(porNome);
  ctx.temMochilas = ctx.mochilas.length > 0;
  // Mochilas compartilhadas: as minhas mostram com quem; as dos outros aparecem aqui para pegar e guardar
  try {
    for (const m of ctx.mochilas) {
      const mi = actor?.items?.get?.(m.id);
      const membros = membrosDe(mi).map(id => globalThis.game?.actors?.get(id)?.name).filter(Boolean);
      if (membros.length) m.compartilhadaTexto = membros.join(", ");
    }
    ctx.mochilasCompartilhadas = actor ? contextoCompartilhadas(actor, ui.mochilasFechadas ?? new Set()) : [];
  } catch (err) { console.warn("EPM | mochilas compartilhadas", err); ctx.mochilasCompartilhadas = []; }
  ctx.temCompartilhadas = ctx.mochilasCompartilhadas.length > 0;
  // Criação guiada: aparece em personagem novo (sem arquétipo) até ser usada
  ctx.mostrarAssistente = !!editavel && actor?.type === "character" && !dados.assistenteFeito && !String(dados.arquetipo ?? "").trim();
  const ordemCategorias = ordenarPorLista(CATEGORIAS_ITEM.map(c => c.id), dados.ui?.ordemCategorias, { aposVizinho: true });
  ctx.categorias = ordemCategorias.map((id, indice) => {
    const cat = CATEGORIAS_ITEM.find(c => c.id === id);
    const lista = cadaSeguro(doInventario.filter(i => itemNaCategoria(cat, i, tipoDe(i)) && !estaDentro(i)), linhaItem, falhas);
    const visiveis = lista.filter(i => !filtro.size || filtro.has(i.raridade));
    const grupos = [];
    const favoritos = visiveis.filter(i => i.favorito).sort((a, b) => b.raridadeOrdem - a.raridadeOrdem || porNome(a, b));
    if (favoritos.length) grupos.push({ id: "favoritos", label: "Favoritos", cor: "#D3A85E", favoritos: true, itens: favoritos });
    for (const [rid, r] of Object.entries(RARIDADES_ITEM).sort((a, b) => b[1].ordem - a[1].ordem)) {
      const doGrupo = visiveis.filter(i => !i.favorito && i.raridade === rid).sort(porNome);
      if (doGrupo.length) grupos.push({ id: rid, label: r.label, cor: r.cor, itens: doGrupo });
    }
    return {
      ...cat, total: lista.length, grupos, vazia: !lista.length, filtrada: lista.length > 0 && !visiveis.length,
      primeira: indice === 0, ultima: indice === ordemCategorias.length - 1
    };
  });
  ctx.categoriaMochilas = CATEGORIA_MOCHILAS;
  ctx.ordemCategoriasPadrao = !(dados.ui?.ordemCategorias ?? []).length;
  ctx.pesoTotal = arredondar(pesoTotal, 2);
  ctx.filtros = Object.entries(RARIDADES_ITEM).map(([id, r]) => ({ id, label: r.label, cor: r.cor, ativo: filtro.has(id) }));
  ctx.temFiltro = filtro.size > 0;
  ctx.moedas = MOEDAS.map(m => ({ ...m, quantidade: int(dados.moedas?.[m.id]) }));
  ctx.patrimonio = formatarMoedas(valorEmCobre(dados.moedas));
  ctx.metadeDinheiro = ficha.especiais.metadeDinheiro.join(", ");
  ctx.tiposEfeitoItem = Object.entries(TIPOS_EFEITO_ITEM).map(([id, t]) => ({ id, ...t }));
  ctx.sugestoesDano = [...sugestoesDano(), ...ficha.condicoes.filter(c => c.categoria === "basicas").map(c => c.label)];

  /* ---------- Sobre ---------- */
  ctx.camposSobre = CAMPOS_SOBRE.map(c => ({ ...c, valor: dados.sobre?.[c.id] ?? "" }));
  {
    const escolhida = FAIXAS_IDADE.find(f => f.id === dados.faixaIdade);
    const auto = ficha.extras?.idade;
    ctx.faixaIdadeOpcoes = [{ id: "", label: "Automática (pela idade e raça)", selected: !escolhida }, ...FAIXAS_IDADE.map(f => ({ id: f.id, label: f.label, dica: f.efeitos.join(" "), selected: f.id === escolhida?.id }))];
    ctx.faixaIdadeDica = (escolhida ?? auto)?.efeitos?.join(" ") ?? "";
    ctx.faixaIdadeTexto = escolhida ? escolhida.label : (auto?.label ? `${auto.label} (automática)` : "");
  }
  {
    // Região de origem (item 23): define o nível de tecnologia que o personagem domina
    const f = actor?.flags?.[FLAG] ?? {};
    const origem = String(f.regiaoOrigem ?? "");
    ctx.regiaoOrigem = {
      opcoes: [{ id: "", label: "— (usa o nível de tecnologia da ficha)", selected: !origem }, ...Object.entries(NOMES_REGIAO).map(([id, label], i) => ({ id, label: `${label} (nível ${i + 1})`, selected: id === origem }))],
      texto: NOMES_REGIAO[origem] ?? "", nivel: ficha.extras?.tecnologia ?? 1
    };
    // Arma favorita: libera a Maestria das Exóticas; 1 por personagem (o Mestre aumenta), primeira escolha livre
    const lista = armasFavoritas(f);
    const limite = limiteFavoritas(f);
    const eGM = !!globalThis.game?.user?.isGM;
    const temCatalogo = new Set(lista.map(x => x.catalogo).filter(Boolean));
    const doCatalogo = ITENS_CATALOGO.filter(x => x.categoria === "armas" && !temCatalogo.has(x.id));
    const proprias = (actor?.items ?? []).filter(i => i.type === "weapon" && !i.flags?.[FLAG]?.catalogo && !lista.some(x => x.nome === i.name));
    ctx.armasFavoritas = {
      lista: lista.map(x => ({ ...x, exotica: !!MAESTRIAS[x.nome] })), limite, eGM,
      podeEscolher: lista.length < limite, cheia: lista.length >= limite,
      grupos: [
        ...(proprias.length ? [{ label: "Do inventário", opcoes: [...new Set(proprias.map(i => i.name))].map(n => ({ id: `nome:${n}`, label: n })) }] : []),
        ...Object.entries(REGIOES_CATALOGO).map(([reg, label]) => ({ label, opcoes: doCatalogo.filter(x => x.regiao === reg).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
          .map(x => ({ id: `catalogo:${x.id}`, label: `${x.nome}${x.arma?.propriedades?.includes("Exótica") ? " (Exótica)" : ""}` })) }))
      ]
    };
  }
  ctx.voz = { bordao: dados.sobre?.bordao ?? "", musica: dados.sobre?.musica ?? "", musicaNome: dados.sobre?.musicaNome ?? "", link: ctx.musica };
  ctx.voz.vazia = !ctx.bordao && !ctx.musica;
  ctx.podeVerSegredos = isGM || !!usuario.dono;
  ctx.segredos = {
    editor: editores.sobre?.segredos ?? "",
    texto: temTexto(dados.sobre?.segredos) ? (enriquecidos.sobre?.segredos ?? "") : ""
  };
  ctx.marca = { aparencia: dados.sobre?.marcaAparencia ?? "", local: dados.sobre?.marcaLocal ?? "", imagem: dados.sobre?.imagemMarca ?? "" };
  ctx.imagemAparencia = dados.sobre?.imagemAparencia ?? "";
  ctx.textosSobre = TEXTOS_SOBRE.filter(t => t.id !== "aparencia")
    .map(t => ({ ...t, editor: editores.sobre?.[t.id] ?? "", texto: enriquecidos.sobre?.[t.id] ?? "" }));
  const textoAparencia = enriquecidos.sobre?.aparencia ?? "";
  ctx.aparencia = {
    editor: editores.sobre?.aparencia ?? "",
    texto: String(dados.sobre?.aparencia ?? "").replace(/<[^>]*>/g, "").trim() ? textoAparencia : "",
    imagem: ctx.imagemAparencia
  };
  ctx.aparencia.vazia = !ctx.aparencia.texto && !ctx.aparencia.imagem;
  const niveis = niveisRevelacao(dados.sobre);
  ctx.revelacoes = REVELACOES.map(r => ({
    ...r, nivel: String(niveis[r.id]),
    opcoes: OPCOES_REVELAR.map(o => ({ ...o, selected: o.id === String(niveis[r.id]) }))
  }));

  /* ---------- Anotações ---------- */
  const paginas = Object.entries(dados.notas?.paginas ?? {})
    .filter(([, p]) => p)
    .map(([id, p]) => ({ id, nome: p.nome || "Sem título", tipo: p.tipo === "mapa" ? "mapa" : "texto", ordem: num(p.ordem) }))
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
  const entradasDiario = Object.entries(dados.diario ?? {}).filter(([, e]) => e).map(([id, e]) => {
    const ganhos = [["pev", "PEv"], ["pt", "PT"], ["ph", "PH"]].map(([k, rot]) => ({ id: k, rotulo: rot, valor: int(e[k]) })).filter(g => g.valor);
    return {
      id, data: e.data ?? "", dataTexto: dataBR(e.data), sessao: int(e.sessao), titulo: e.titulo ?? "", resumo: e.resumo ?? "", itens: e.itens ?? "",
      pev: int(e.pev), pt: int(e.pt), ph: int(e.ph), ganhos, temGanhos: ganhos.length > 0, aplicado: !!e.aplicado,
      podeSomar: editavel && ganhos.length > 0 && !e.aplicado, criado: num(e.criado)
    };
  }).sort((a, b) => String(b.data).localeCompare(String(a.data)) || b.sessao - a.sessao || b.criado - a.criado);
  const diarioAtivo = ui.abas?.notas === "diario" || (!paginas.some(p => p.id === ui.abas?.notas) && !paginas.length);
  ctx.diario = { entradas: entradasDiario, total: entradasDiario.length, vazio: !entradasDiario.length, ativo: diarioAtivo, cls: diarioAtivo ? "active" : "" };
  const paginaAtiva = diarioAtivo ? null : (paginas.find(p => p.id === ui.abas?.notas)?.id ?? paginas[0]?.id ?? null);
  ctx.paginas = paginas.map((p, i) => ({
    ...p, ativa: p.id === paginaAtiva, cls: p.id === paginaAtiva ? "active" : "",
    eMapa: p.tipo === "mapa", primeira: i === 0, ultima: i === paginas.length - 1,
    editor: p.tipo === "texto" ? (editores.notas?.[p.id] ?? "") : ""
  }));
  ctx.semPaginas = !paginas.length;
  ctx.mostrarAjudaPaginas = !paginas.length && !diarioAtivo;

  /* ---------- Condições ---------- */
  const uiCond = ui.condicoes ?? {};
  const abertas = uiCond.abertas ?? null;
  ctx.condicoesUi = { busca: uiCond.busca ?? "", soAtivas: !!uiCond.soAtivas };
  ctx.categoriasCondicao = CATEGORIAS_CONDICAO.map(cat => {
    const lista = ficha.condicoes.filter(c => c.categoria === cat.id).map(c => ({
      ...c, porQueTexto: c.porQue.join(", "),
      busca: normalizarTexto(`${c.label} ${c.descricao} ${c.efeito} ${c.resumo.join(" ")}`)
    })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
    const ativas = lista.filter(c => c.ativa || c.automatica).length;
    const aberta = abertas ? abertas.has(cat.id) || ativas > 0 : ativas > 0 || cat.id === "basicas";
    return { ...cat, condicoes: lista, total: lista.length, ativas, aberta };
  });
  // Condições não oficiais (Notion): sub-aba própria quando o Mestre liga no Escudo (ou se alguma estiver ativa)
  {
    const lista = ficha.condicoes.filter(c => c.categoria === CATEGORIA_NOTION.id).map(c => ({
      ...c, porQueTexto: c.porQue.join(", "),
      busca: normalizarTexto(`${c.label} ${c.descricao} ${c.efeito} ${c.resumo.join(" ")}`)
    })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
    const ativas = lista.filter(c => c.ativa || c.automatica).length;
    const ligado = lerConteudoNotion("condicoes") || ativas > 0;
    const sub = ui.abas?.condicoes === "notion" && ligado ? "notion" : "oficiais";
    ctx.condicoesNotion = {
      ligado, ativas, total: lista.length,
      categoria: { ...CATEGORIA_NOTION, condicoes: lista, total: lista.length, ativas, aberta: true },
      clsOficiais: sub === "oficiais" ? "active" : "", clsNotion: sub === "notion" ? "active" : ""
    };
  }
  ctx.totalCondicoesAtivas = ficha.condicoesAtivas.length;
  ctx.combinacoesAtivas = ficha.combinacoes;
  ctx.tagsCondicoes = [
    { campo: "resistencias", label: "Resistências", dica: "Tipos de dano que você resiste. Escada de níveis: dano de nível abaixo da resistência é anulado, do mesmo nível cai à metade e acima passa inteiro. Sem nível = Natural; Fogo (Mágico) anula Fogo Natural e corta Fogo Mágico à metade. Vale também um grupo: Elementais.", itens: dados.resistencias, sugestoes: sugestoesDano() },
    { campo: "imunidades", label: "Imunidades", dica: "Danos ou condições. Uma condição com o mesmo nome é ignorada. O dano aceita nível: Veneno (Verdadeiro).", itens: dados.imunidades, sugestoes: [...sugestoesDano(), ...ficha.condicoes.map(c => c.label)] },
    { campo: "vulnerabilidades", label: "Vulnerabilidades", dica: "Tipos de dano que você recebe em dobro, em qualquer nível. Escreva ×3 para o triplo (ex.: Fogo ×3).", itens: dados.vulnerabilidades, sugestoes: sugestoesDano() }
  ];
  // As que vêm de fora (itens, bônus de cena, bênçãos, condições) também aparecem no modo edição, só para ver
  for (const g of ctx.tagsCondicoes) g.externos = (ficha.tags?.[g.campo] ?? []).filter(t => t?.fonte).map(t => ({ texto: t.tipo ?? t.texto ?? "", fonte: t.fonte }));

  /* ---------- Bênçãos e maldições ---------- */
  const situacao = new Map(ficha.bencaos.map(x => [x.id, x]));
  const entradas = Object.entries(dados.bencaos ?? {}).filter(([, b]) => b && typeof b === "object").map(([id, b]) => {
    const x = situacao.get(id);
    const auto = x?.auto ?? automacaoDe(b);
    const c = auto.catalogo;
    const tipo = b.tipo === "maldicao" ? "maldicao" : "bencao";
    const natureza = NATUREZAS[b.natureza] ? b.natureza : (c?.natureza ?? "");
    const raridade = RARIDADES_BENCAO[b.raridade] ? b.raridade : (c?.raridade ?? "");
    const freq = auto.frequencia;
    const duracao = auto.duracao;
    const restantes = int(b.turnosRestantes);
    const resumoAuto = [
      ...resumirAutomacao(auto),
      ...(c?.escolha && b.escolha ? [`Imune: ${b.escolha}`] : [])
    ];
    return {
      id, nome: b.nome ?? "", tipo, ativo: !!b.ativo,
      origem: b.origem ?? "", descricao: b.descricao ?? "", criado: num(b.criado),
      condicao: b.condicao ?? "", custo: b.custo ?? "", consequencia: b.consequencia ?? "", beneficio: b.beneficio ?? "",
      catalogo: b.catalogo ?? "", natureza, naturezaLabel: NATUREZAS[natureza]?.label ?? "",
      raridade, raridadeLabel: RARIDADES_BENCAO[raridade]?.label ?? "", raridadeCor: RARIDADES_BENCAO[raridade]?.cor ?? "",
      suspensa: (x?.suspensaPor ?? []).join(", "),
      frequencia: freq, frequenciaLabel: FREQUENCIAS[freq]?.curto ?? "", temFrequencia: freq !== "livre",
      usado: !!b.usado, duracao, restantes, emCurso: restantes > 0,
      podeUsar: tipo === "bencao", temTermino: !!auto.aoTerminar,
      resumoAuto,
      permanentes: Object.values(b.permanentes ?? {}).filter(m => m?.alvo && num(m.valor)).map(m => `${rotuloAlvo[m.alvo] ?? m.alvo} ${sinal(num(m.valor))}`),
      opcoesFrequencia: Object.entries(FREQUENCIAS).map(([fid, f]) => ({ id: fid, label: f.label, selected: fid === (b.frequencia ?? (c ? "" : "livre")) })),
      mods: Object.entries(b.mods ?? {}).filter(([, m]) => m).map(([mid, m]) => ({
        id: mid, alvo: m.alvo ?? "", valor: num(m.valor), alvoLabel: rotuloAlvo[m.alvo] ?? "",
        grupos: gruposAlvo.map(g => ({ grupo: g, opcoes: alvos.filter(a => a.grupo === g).map(a => ({ ...a, selected: a.id === m.alvo })) }))
      }))
    };
  }).sort((a, b) => a.criado - b.criado || a.nome.localeCompare(b.nome, "pt-BR"));
  ctx.bencaos = entradas.filter(e => e.tipo === "bencao");
  ctx.maldicoes = entradas.filter(e => e.tipo === "maldicao");
  const uiBen = ui.bencaos ?? {};
  const podeCatalogo = editavel && (edicao || isGM);
  ctx.catalogo = {
    pode: podeCatalogo, aberto: !!uiBen.aberto && podeCatalogo,
    busca: uiBen.busca ?? "", tipo: uiBen.tipo ?? "bencao",
    regras: REGRAS_BENCAOS
  };
  if (ctx.catalogo.aberto) {
    const naFicha = new Set(entradas.map(e => e.catalogo).filter(Boolean));
    const itemCatalogo = c => ({
      ...c, naFicha: naFicha.has(c.id), busca: textoBusca(c),
      frequenciaLabel: FREQUENCIAS[c.frequencia]?.curto ?? "", segundo: c.condicao || c.custo || c.consequencia,
      segundoRotulo: c.consequencia ? "Consequência" : c.custo ? "Custo" : "Condição"
    });
    ctx.catalogo.grupos = Object.entries(NATUREZAS).filter(([, n]) => !n.extra).map(([nid, n]) => ({
      id: nid, label: n[ctx.catalogo.tipo], descricao: GRUPOS_BENCAO[ctx.catalogo.tipo]?.[nid]?.descricao ?? "",
      raridades: Object.entries(RARIDADES_BENCAO).map(([rid, r]) => ({
        id: rid, label: r.label, cor: r.cor,
        itens: CATALOGO.filter(c => !c.extra && c.tipo === ctx.catalogo.tipo && c.natureza === nid && c.raridade === rid).map(itemCatalogo)
      }))
    }));
    // Itens extra do Notion (não oficiais): grupo à parte, só quando o Mestre liga no Escudo
    if (lerConteudoNotion("bencaos")) {
      ctx.catalogo.grupos.push({
        id: "notion", label: "Itens extra do Notion", extra: true,
        descricao: "Da página do Notion, fora da lista oficial. Sem raridade e sem automação (só o texto). As maldições trazem o benefício.",
        raridades: [{ id: "notion", label: "Notion", cor: "#9A8CC9",
          itens: CATALOGO.filter(c => c.extra && c.tipo === ctx.catalogo.tipo).map(itemCatalogo) }]
      });
    }
  }

  /* ---------- Relações ---------- */
  // Jogadores e Mestre mudam a afinidade com qualquer um (no modo edição), a menos que a opção "Só o Mestre" esteja ligada.
  const soMestre = ajustes.afinidadeSoMestre === true;
  const podeAjustar = () => edicao && (isGM || !soMestre);
  const relAbertas = ui.relacoesAbertas ?? new Set();
  ctx.relacoes = Object.entries(dados.relacoes ?? {}).filter(([, r]) => r).map(([id, r]) => {
    const af = Math.max(AFINIDADE.min, Math.min(AFINIDADE.max, int(r.afinidade)));
    const ator = r.uuid && atores.porUuid ? atores.porUuid(r.uuid) : null;
    const nome = ator?.name ?? r.nome ?? "";
    const img = ator?.img || r.img || "icons/svg/mystery-man.svg";
    let background = null;
    if (ator?.dados) {
      const nv = niveisRevelacao(ator.dados.sobre);
      background = REVELACOES.map(rv => {
        const ok = revelado(nv[rv.id], af);
        return {
          id: rv.id, label: rv.label, revelado: ok, nivel: nv[rv.id],
          nivelTexto: nv[rv.id] === "nunca" ? "fechado pelo dono" : nv[rv.id] === "sempre" ? "" : `libera com afinidade +${nv[rv.id]}`,
          conteudo: ok ? (ator.revelacoes?.[rv.id] ?? null) : null
        };
      });
    }
    const liberadas = background ? background.filter(b => b.revelado && b.conteudo && !b.conteudo.vazio).length : 0;
    return {
      id, nome, img, uuid: r.uuid ?? "", ligado: !!ator, perdido: !!r.uuid && !ator,
      tipo: r.tipo ?? "outro", tipoLabel: TIPOS_RELACAO[r.tipo ?? "outro"] ?? "Outro",
      tipoIcone: (ESTILO_RELACAO[r.tipo] ?? ESTILO_RELACAO.outro).icone, tipoCor: (ESTILO_RELACAO[r.tipo] ?? ESTILO_RELACAO.outro).cor,
      notaPrivada: r.notaPrivada ?? "", historico: historicoDe(r.historico, edicao), base: `flags.${FLAG}.relacoes.${id}`,
      confianca: limitar(int(r.confianca), 0, 5), receio: limitar(int(r.receio), 0, 5),
      trilhaConfianca: [1, 2, 3, 4, 5].map(n => ({ valor: n, ativa: n <= int(r.confianca) })),
      trilhaReceio: [1, 2, 3, 4, 5].map(n => ({ valor: n, ativa: n <= int(r.receio) })),
      afinidade: af, afinidadeLabel: rotuloAfinidade(af), podeAfinidade: podeAjustar(ator?.jogador),
      soMestreAqui: edicao && !isGM && soMestre,
      afinidadePct: Math.round(((af - AFINIDADE.min) / (AFINIDADE.max - AFINIDADE.min)) * 100),
      notas: r.notas ?? "", criado: num(r.criado),
      background, liberadas, totalPartes: background?.length ?? 0, aberta: relAbertas.has(id),
      opcoesTipo: Object.entries(TIPOS_RELACAO).map(([tid, label]) => ({ id: tid, label, selected: tid === (r.tipo ?? "outro") })),
      pasta: String(r.pasta ?? "")
    };
  }).sort((a, b) => a.criado - b.criado || a.nome.localeCompare(b.nome, "pt-BR"));
  // Pastas de relações (Membros do grupo, Aliados, Inimigos…): cada relação aponta para uma pasta ou fica sem pasta
  {
    const pastas = Object.entries(dados.pastasRelacoes ?? {}).filter(([, p]) => p)
      .map(([id, p]) => ({ id, nome: String(p.nome ?? "").trim() || "Pasta sem nome", nomeBruto: p.nome ?? "", fechada: !!p.fechada, ordem: num(p.ordem, num(p.criado)) }))
      .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
    const existe = new Set(pastas.map(p => p.id));
    for (const r of ctx.relacoes) {
      if (!existe.has(r.pasta)) r.pasta = "";
      r.opcoesPasta = [{ id: "", label: "Sem pasta", selected: !r.pasta }, ...pastas.map(p => ({ id: p.id, label: p.nome, selected: p.id === r.pasta }))];
    }
    ctx.pastasRelacoes = pastas;
    ctx.temPastasRelacoes = pastas.length > 0;
    const grupos = pastas.map(p => ({ ...p, ePasta: true, relacoes: ctx.relacoes.filter(r => r.pasta === p.id) }));
    const soltas = ctx.relacoes.filter(r => !r.pasta);
    if (soltas.length || !pastas.length) grupos.unshift({ id: "", nome: pastas.length ? "Sem pasta" : "", ePasta: false, fechada: false, relacoes: soltas });
    for (const g of grupos) { g.qtd = g.relacoes.length; g.semTitulo = !pastas.length; }
    ctx.gruposRelacao = grupos;
  }
  ctx.afinidade = AFINIDADE;
  ctx.podeAfinidade = ctx.relacoes.some(r => r.podeAfinidade);
  ctx.podeVerPrivado = isGM || !!usuario.dono;
  ctx.faccoes = Object.entries(dados.faccoes ?? {}).filter(([, f]) => f).map(([id, f]) => {
    const rep = Math.max(AFINIDADE.min, Math.min(AFINIDADE.max, int(f.reputacao)));
    return {
      id, nome: f.nome || "Facção sem nome", nomeBruto: f.nome ?? "", img: f.img || "", notas: f.notas ?? "",
      reputacao: rep, reputacaoLabel: ROTULOS_REPUTACAO[String(rep)] ?? "", podeAjustar: podeAjustar(),
      reputacaoPct: Math.round(((rep - AFINIDADE.min) / (AFINIDADE.max - AFINIDADE.min)) * 100),
      historico: historicoDe(f.historico, edicao), base: `flags.${FLAG}.faccoes.${id}`, criado: num(f.criado)
    };
  }).sort((a, b) => a.criado - b.criado || a.nome.localeCompare(b.nome, "pt-BR"));

  /* ---------- Companheiros ---------- */
  ctx.companheiros = montarCompanheiros({ dados, ficha, edicao, editavel });
  ctx.almas = contextoAlmas({ actor, dados, ficha, isGM, edicao, editavel });

  /* ---------- Bestiário ---------- */
  ctx.bestiario = Object.entries(dados.bestiario ?? {}).filter(([, b]) => b).map(([id, b]) => {
    const tags = campo => (Array.isArray(b[campo]) ? b[campo] : []).filter(Boolean);
    const busca = normalizarTexto([b.nome, b.tipo, b.local, ...tags("fraquezas"), ...tags("resistencias"), ...tags("imunidades"), b.notas].join(" "));
    return {
      id, nome: b.nome || "Criatura sem nome", nomeBruto: b.nome ?? "", img: b.img || "icons/svg/mystery-man.svg", uuid: b.uuid ?? "",
      tipo: b.tipo ?? "", local: b.local ?? "", notas: b.notas ?? "", encontros: Math.max(0, int(b.encontros)), derrotados: Math.max(0, int(b.derrotados)),
      fraquezas: tags("fraquezas"), resistencias: tags("resistencias"), imunidades: tags("imunidades"),
      campoFraquezas: `bestiario.${id}.fraquezas`, campoResistencias: `bestiario.${id}.resistencias`, campoImunidades: `bestiario.${id}.imunidades`,
      busca, criado: num(b.criado)
    };
  }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  ctx.bestiarioVazio = !ctx.bestiario.length;

  /* ---------- Produção (forja, alquimia, rituais, encantamento) ---------- */
  ctx.producao = contextoProducao({ dados, ficha, itens, edicao, editavel });
  ctx.itensComErro = falhas;

  /* ---------- 0.6.0 ---------- */
  try {
    ctx.v060 = contexto060({ actor, dados, ficha, edicao, editavel, isGM, mundo: mundo060, opcoesNotion: conteudoNotion() });
  } catch (err) {
    console.warn("EPM | painéis da 0.6.0", err);
    ctx.v060 = null;
  }
  ctx.tituloAtivo = ficha.extras?.titulos?.ativo?.nome ?? "";
  ctx.chatDiscreto = !!dados.ui?.chatDiscreto;

  /* ---------- Novas mecânicas ---------- */
  try {
    ctx.novas = contextoNovas({ actor, dados, ficha, itens, edicao, editavel, isGM, ui });
  } catch (err) {
    console.warn("EPM | novas mecânicas", err);
    ctx.novas = null;
  }

  /* ---------- 0.8.11: visual das fichas de NPC (igual aos modelos) ---------- */
  try {
    ctx.npcVisual = visualNpc({ ctx, actor, bruto: brutoFlags, ficha, poderes, isGM, edicao });
    ctx.npcPrincipal = !!ctx.npcVisual?.eImportante && !edicao;
  } catch (err) {
    console.warn("EPM | visual do NPC", err);
    ctx.npcVisual = null;
  }

  return ctx;
}

const TIPOS_PODER = ["feat", "spell", "class", "subclass", "background", "race", "facility"];

/** Lista curta do que a automação de uma bênção ou maldição faz sozinha. */
export function resumirAutomacao(auto) {
  const out = [];
  const e = auto?.efeitos ?? {};
  const u = auto?.aoUsar ?? {};
  if (e.deslocamentoMult === 0) out.push("Deslocamento 0");
  else if (e.deslocamentoMult !== undefined) out.push("Deslocamento ÷2");
  if (e.bloqueiaMagias) out.push("Sem magias");
  if (e.bloqueiaAtaques) out.push("Sem ataques");
  if (e.bloqueiaRequisitos?.length) out.push(`Bloqueia ${e.bloqueiaRequisitos.map(r => REQUISITOS[r]?.label ?? r).join(", ")}`);
  if (e.bloqueiaAcoes?.length) out.push(`Sem ${e.bloqueiaAcoes.map(a => ACOES[a]?.curto ?? a).join(", ")}`);
  if (e.semRecuperar?.length) out.push(`Não recupera ${e.semRecuperar.map(r => RECURSOS[r]?.abrev ?? r).join(", ")}`);
  if (e.recuperacaoMetade?.length) out.push(`Recupera ½ ${e.recuperacaoMetade.map(r => RECURSOS[r]?.abrev ?? r).join(", ")}`);
  for (const t of e.vulneravel ?? []) out.push(`${t} ×2`);
  for (const t of e.resistencias ?? []) out.push(`Resiste: ${t}`);
  for (const t of e.imunidades ?? []) out.push(`Imune: ${t}`);
  if (e.suspendeBencaos) out.push(e.suspendeBencaos === "divina" ? "Suspende bênçãos divinas" : "Suspende todas as bênçãos");
  if (e.danoAtaques) out.push(`+${e.danoAtaques} de dano nos ataques`);
  if (e.danoMult) out.push(`Dano ×${e.danoMult}`);
  if (e.custoExtraMagia) out.push(`Magias custam +${e.custoExtraMagia} PM`);
  if (e.pvPorPm) out.push("Gastar PM tira o mesmo em PV");
  if (e.pmPorPv) out.push("Recuperar PV tira o mesmo em PM");
  if (e.pvPorHabilidade) out.push(`−${e.pvPorHabilidade} PV por habilidade usada`);
  if (e.psFimCombate) out.push(`−${e.psFimCombate} PS no fim de cada combate`);
  if (e.psPorDescansoLongo) out.push(`−${e.psPorDescansoLongo} PS por dia`);
  if (e.pvMaxPorDescanso) out.push(`${e.pvMaxPorDescanso} PV máx. a cada descanso`);
  if (e.descansoCurtoMetade) out.push("Descanso curto recupera metade");
  if (e.iniciativaZero) out.push("Iniciativa 0");
  if (e.metadeDinheiro) out.push("Metade do dinheiro recebido some");
  if (e.bloqueiaPericias?.length) out.push(`Sem ${e.bloqueiaPericias.join(", ")}`);
  for (const dot of e.dot ?? []) out.push(`−${dot.formula} ${RECURSOS[dot.recurso]?.abrev ?? "PV"} por turno${dot.opcional ? " (quando valer)" : ""}`);
  for (const id of e.implica ?? []) out.push(`Fica ${id.replace("epm-", "").replace(/-/g, " ")}`);
  const res = (k, v) => (v === "max" ? `${k} cheio` : v === "metade" ? `${k} pela metade do máximo` : v === "zero" ? `${k} a 0` : `${v > 0 ? "+" : "−"}${Math.abs(v)} ${k}`);
  for (const k of ["pv", "pm", "pe", "ps"]) if (u[k] !== undefined) out.push(`Ao usar: ${res(RECURSOS[k].abrev, u[k])}`);
  if (u.temp) out.push("Ao usar: vida temporária = metade da Vida máxima");
  if (u.pvDefinir !== undefined) out.push(`Ao usar: PV vão a ${u.pvDefinir}`);
  if (u.removerCondicoes) out.push("Ao usar: remove as condições");
  if (u.condicoes?.length) out.push(`Ao usar: fica ${u.condicoes.map(id => id.replace("epm-", "")).join(", ")}`);
  if (u.permanentes?.length) out.push(`Ao usar: ${u.permanentes.map(m => `${m.alvo.split(".").pop()} ${m.valor}`).join(", ")} para sempre`);
  const t = auto?.aoTerminar ?? null;
  if (t) {
    const partes = [];
    for (const k of ["pv", "pm", "pe"]) if (t[k] !== undefined) partes.push(res(RECURSOS[k].abrev, t[k]));
    if (t.rolar) partes.push(`rola ${t.rolar}`);
    if (partes.length) out.push(`Ao terminar: ${partes.join(", ")}`);
  }
  if (auto?.duracao) out.push(`Dura ${auto.duracao} turnos`);
  return out;
}

/* -------------------------------------------- */
/*  Editor de habilidade / magia                */
/* -------------------------------------------- */

export function montarContextoPoder({ item, ficha = null, listaPericias = null, editores = {}, editavel = false }) {
  const p = lerPoder(item);
  const r = RARIDADES_PODER[p.raridade];
  const rolagem = ficha ? dadosRolagemEPM(ficha) : {};
  const fichaBase = ficha ?? { bloqueios: { acoes: {}, requisitos: {} }, recursos: {} };
  const pericias = ficha
    ? ficha.pericias.map(x => ({ id: x.id, nome: x.nome }))
    : (listaPericias ?? PERICIAS_PADRAO).map(e => entradaPericia(e)).map(x => ({ id: x.id, nome: x.nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const maxCirculo = Math.max(6, p.circulo ?? 0);
  const formas = p.formas.map((fo, i) => ({
    ...fo,
    av: avaliarForma(fo, fichaBase, { raridade: p.raridade, melhorias: p.melhorias, dadosRolagem: rolagem, poder: { tipo: p.tipo, origem: p.origem } }),
    primeira: i === 0,
    ultima: i === p.formas.length - 1,
    resistencia: fo.teste.tipo === "resistencia",
    opcoesAcao: Object.entries(ACOES).map(([id, a]) => ({ id, label: a.label, selected: id === fo.acao })),
    opcoesUso: Object.entries(USOS_FORMA).map(([id, label]) => ({ id, label, selected: id === (fo.uso ?? "livre") })),
    opcoesCusto: Object.entries(CUSTO_RECURSOS).map(([id, c]) => ({ id, label: c.label, selected: id === fo.custo.recurso })),
    opcoesPorTurno: Object.entries(CUSTO_RECURSOS).map(([id, c]) => ({ id, label: c.label, selected: id === (fo.porTurno?.recurso ?? "nenhum") })),
    porTurnoValor: fo.porTurno?.valor ?? 0,
    opcoesTeste: Object.entries(TIPOS_TESTE).map(([id, label]) => ({ id, label, selected: id === fo.teste.tipo })),
    opcoesPericia: pericias.map(x => ({ ...x, selected: x.id === fo.teste.pericia })),
    requisitosLista: Object.entries(REQUISITOS).map(([id, q]) => ({ id, label: q.label, dica: q.dica, checked: fo.requisitos[id] })),
    bonusSit: {
      ...fo.bonus,
      tem: fo.bonus.opcoes.length > 0,
      dado: `d${fo.bonus.opcoes.length || 1}`,
      opcoesGatilho: Object.entries(GATILHOS_BONUS).map(([id, label]) => ({ id, label, selected: id === fo.bonus.gatilho })),
      eDano: fo.bonus.gatilho === "dano", danoMinimo: fo.bonus.danoMinimo, eTurnos: fo.bonus.duracao === "turnos", turnos: fo.bonus.turnos || 1, eZero: fo.bonus.gatilho === "zeroPv", salvaVida: fo.bonus.salvaVida,
      opcoesEscolha: Object.entries(ESCOLHAS_BONUS).map(([id, label]) => ({ id, label, selected: id === fo.bonus.escolha })),
      opcoesDuracao: Object.entries(DURACOES_BONUS).map(([id, label]) => ({ id, label, selected: id === fo.bonus.duracao })),
      automatico: fo.bonus.gatilho !== "uso",
      linhas: fo.bonus.opcoes.map((o, i) => ({
        ...o, n: i + 1, eRd: o.tipo === "rd",
        eCura: o.tipo === "cura", eDanoTurno: o.tipo === "danoTurno", eSemValor: o.tipo === "limparCondicoes",
        podeAlvo: !o.acao && o.tipo !== "resistencia", usaTurnos: o.tipo === "danoTurno" || o.noAlvo,
        opcoesRecurso: [["pv", "PV"], ["pm", "PM"], ["pe", "PE"], ["ps", "PS"]].map(([id, label]) => ({ id, label, selected: id === o.recurso })),
        eCondicao: o.tipo === "condicao", eDesv: o.tipo === "desvantagem", eRes: o.tipo === "resistencia", eNumero: !o.semNumero,
        opcoesCondicao: o.tipo === "condicao" ? CONDICOES.map(c => ({ id: c.id, label: c.label, selected: c.id === o.valor })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR")) : [],
        opcoesDesv: [["ataques", "ataques"], ["testes", "testes"], ["ambos", "ataques e testes"]].map(([id, label]) => ({ id, label, selected: id === o.valor })),
        tipos: Object.entries(TIPOS_BONUS_SITUACIONAL).map(([id, t]) => ({ id, label: t.label, selected: id === o.tipo }))
      }))
    },
    editorEfeito: editores.formas?.[fo.id] ?? ""
  }));
  return {
    item: { id: item.id, uuid: item.uuid, name: item.name, img: item.img, type: item.type },
    editavel, eMagia: p.tipo === "magia", eItem: p.tipo === "item", dados: p,
    nivelHab: { nivel: int(item.flags?.[FLAG]?.nivelHab, 1) || 1, phPorNivel: int(item.flags?.[FLAG]?.phPorNivel), ph: ficha?.pontos?.ph ?? null },
    raridadeCor: r.cor, raridadeLabel: r.label,
    limite: { danoMax: r.danoMax, efeitos: r.efeitos, limite: r.limite },
    cd: ficha ? ficha.cd : null, cdFormula: ficha?.cd?.formula ?? `${CD.base} + Núcleo + Arcanismo`,
    opcoesRaridade: Object.entries(RARIDADES_PODER).map(([id, x]) => ({ id, label: x.label, selected: id === p.raridade })),
    opcoesOrigem: Object.entries(ORIGENS_HABILIDADE).map(([id, label]) => ({ id, label, selected: id === p.origem })),
    elemento: item.flags?.[FLAG]?.elemento ?? "", elementos: ["Fogo", "Água", "Ar", "Terra", "Gelo", "Raio", "Sonoro", "Ácido", "Força", "Radiante", "Luz", "Necrótico", "Sombra", "Espiritual", "Temporal", "Fogo Azul", "Raio Negro", "Zero Absoluto", "Vendaval", "Ruído", "Gravidade"],
    opcoesCirculo: Array.from({ length: maxCirculo + 1 }, (_, n) => ({
      nivel: n, label: CIRCULOS.find(c => c.nivel === n)?.label ?? `${n}º Círculo`, selected: n === p.circulo
    })),
    formas,
    melhoriasOpcoes: MELHORIAS,
    melhorias: p.melhorias.map(m => ({ ...m, formaNome: p.formas.find(f => f.id === m.forma)?.nome ?? m.formaNome ?? "" })),
    temDono: !!ficha,
    pt: ficha?.pontos.pt ?? 0,
    editorDescricao: editores.descricao ?? "",
    sugestoesDano: [...sugestoesDano(), "Cura"]
  };
}


/* -------------------------------------------- */
/*  Editor de item EPM (janela própria)         */
/* -------------------------------------------- */

const ORGANIZAR_MOCHILA = { nome: "Nome (favoritos primeiro)", manual: "Do meu jeito (arrastar)", raridade: "Raridade", peso: "Peso", tipo: "Tipo" };
const TIPOS_ITEM_LABEL = { weapon: "Arma", equipment: "Armadura, escudo ou equipamento", consumable: "Consumível", tool: "Ferramenta", loot: "Loot", container: "Mochila", backpack: "Mochila" };

/** Moedas guardadas numa mochila (só as que têm quantidade). */
export function moedasDaMochila(item) {
  const m = item?.flags?.[FLAG]?.moedas ?? {};
  return MOEDAS.map(x => ({ id: x.id, label: x.label, abrev: x.abrev, img: x.img, qtd: Math.max(0, int(m[x.id])) })).filter(x => x.qtd > 0);
}

/** Contexto do editor de item: dados gerais, ataque, armadura, efeitos, preço e (mochila) conteúdo e moedas. */
export function montarContextoItem({ item, ficha = null, editores = {}, editavel = false }) {
  const f = item.flags?.[FLAG] ?? {};
  const tipo = item.type;
  const eMochila = CATEGORIA_MOCHILAS.tipos.includes(tipo);
  const eArma = tipo === "weapon";
  const duravel = ["weapon", "equipment", "tool"].includes(tipo) && regra("durabilidade");
  const durabilidade = duravel ? (item.flags?.[FLAG]?.durabilidade ?? 100) : null;
  const raridade = raridadeItem(item);
  const r = RARIDADES_ITEM[raridade];
  const pericias = ficha?.pericias ?? PERICIAS_PADRAO.map(entradaPericia);
  const alvos = alvosModificador(pericias.map(p => ({ id: p.id, nome: p.nome })));
  const gruposAlvo = [...new Set(alvos.map(a => a.grupo))];
  const opcoesEm = [
    { id: "testes", label: "Todos os testes" }, { id: "ataques", label: "Ataques" }, { id: "iniciativa", label: "Iniciativa" },
    ...pericias.map(p => ({ id: `pericia.${p.id}`, label: p.nome }))
  ];
  // No editor, o campo Dano mostra a fórmula da arma (o atributo escolhido fica no seletor ao lado)
  const ataque = eArma ? { ...ataqueDeArma(item), dano: danoArma(item) } : null;
  const opcoesAtributoDano = [{ id: "", label: "Nenhum", selected: !ATRIBUTOS[f.atributoDano] },
    ...Object.entries(ATRIBUTOS).map(([id, a]) => ({ id, label: a.label, selected: id === f.atributoDano }))];
  const efeitos = lerEfeitosItem(item, { melhorias: false }).map(e => ({
    ...e,
    eMod: e.tipo === "mod", eRd: e.tipo === "rd", eTipoDano: ["resistencia", "imunidade", "vulnerabilidade", "danoExtra"].includes(e.tipo),
    eEm: e.tipo === "desvantagem" || e.tipo === "vantagem", eCura: e.tipo === "cura", eFormula: e.tipo === "cura" || e.tipo === "danoExtra",
    tipoLabel: TIPOS_EFEITO_ITEM[e.tipo]?.label ?? e.tipo,
    grupos: gruposAlvo.map(g => ({ grupo: g, opcoes: alvos.filter(a => a.grupo === g).map(a => ({ ...a, selected: a.id === e.alvo })) })),
    opcoesEm: opcoesEm.map(o => ({ ...o, selected: o.id === e.em })),
    opcoesRecurso: Object.entries(RECURSOS).map(([id, rr]) => ({ id, label: rr.label, selected: id === e.recurso })),
    opcoesQuando: Object.entries(QUANDO_CURA).map(([id, label]) => ({ id, label, selected: id === e.quando }))
  }));
  const preco = f.preco ?? {};
  const ctx = {
    item: { id: item.id, uuid: item.uuid, name: item.name, img: item.img, tipo, tipoLabel: TIPOS_ITEM_LABEL[tipo] ?? tipo },
    editavel, raridadeCor: r.cor, raridadeLabel: r.label,
    opcoesRaridade: Object.entries(RARIDADES_ITEM).map(([id, rr]) => ({ id, label: rr.label, selected: id === raridade })),
    quantidade: num(item.system?.quantity, 1), peso: num(item.system?.weight?.value ?? item.system?.weight, 0),
    equipavel: ["weapon", "equipment"].includes(tipo), equipado: !!item.system?.equipped,
    preco: { valor: num(preco.valor), moedas: MOEDAS.map(m => ({ id: m.id, label: m.label, selected: m.id === (preco.moeda ?? "po") })) },
    eArma, duravel, durabilidade, pontosEstrutura: int(f.pontosEstrutura), ataque, opcoesAtributoDano, opcoesPericia: eArma ? pericias.map(p => ({ id: p.id, nome: p.nome, selected: p.id === ataque.periciaId })) : [],
    modosArma: eArma ? modosDaArma(item).map(m => ({
      ...m, bonusTexto: m.bonusAcerto === null ? "" : m.bonusAcerto,
      opcoesPericia: [{ id: "", nome: "Igual à arma", selected: !m.pericia }, ...pericias.map(p => ({ id: p.id, nome: p.nome, selected: p.id === m.pericia }))]
    })) : [],
    eArmadura: tipo === "equipment", armadura: int(f.armadura),
    eConsumivel: tipo === "consumable", formulaUso: f.formula ?? "",
    eMochila, efeitos, temEfeitos: efeitos.length > 0,
    tiposEfeitoItem: Object.entries(TIPOS_EFEITO_ITEM).map(([id, t]) => ({ id, label: t.label, dica: t.dica ?? "" })),
    sugestoesDano: sugestoesDano(),
    dicaAtivo: ["weapon", "equipment"].includes(tipo) ? "Os bônus valem com o item equipado"
      : tipo === "consumable" ? "Curas e recuperações acontecem ao usar" : "Os bônus valem enquanto o item estiver no inventário",
    descricao: editores.descricao ?? ""
  };
  // Munição (armas) e cargas (qualquer item): descontadas sozinhas no ataque ou ao usar
  const doDono = item.actor ? (item.actor.items?.contents ?? [...(item.actor.items ?? [])]) : [];
  if (eArma) {
    ctx.tipoArma = String(f.tipoArma ?? "");
    ctx.contaDesarmado = !!f.contaDesarmado;
    {
      const efetivo = alcanceDaArma(item) || (periciaAtaquePadrao(item) === "pontaria" ? "distancia" : "corpo");
      ctx.opcoesAlcance = Object.entries(ALCANCES_ARMA).map(([id, label]) => ({ id, label: id ? label : `Automático (${ALCANCES_ARMA[efetivo].toLowerCase()})`, selected: id === alcanceEscolhido(item) }));
    }
    ctx.opcoesDesarmado = [["so", "Só os bônus de ataque desarmado"], ["ambos", "Os dois: bônus de desarmado e de arma"]].map(([id, label]) => ({ id, label, selected: id === (f.desarmadoBonus === "ambos" ? "ambos" : "so") }));
    ctx.sugestoesTipoArma = TIPOS_ARMA;
    const candidatos = doDono.filter(i => ["consumable", "loot"].includes(i.type) && i.id !== item.id);
    const md = municaoDaArma(f);
    ctx.municao = {
      usa: md.usa, unitario: md.usa && md.tipo === "unitario", pacote: md.usa && md.tipo === "pacote", temPente: md.usa && md.tipo === "pente",
      opcoesTipo: [{ id: "unitario", label: "Unitário (1 por disparo)" }, { id: "pente", label: "Pente" }, { id: "pacote", label: "Pacote (1 por combate, Notion)" }].map(x => ({ ...x, selected: x.id === md.tipo })),
      porAtaque: md.porAtaque, temDono: !!item.actor,
      opcoesRecarga: ["padrao", "bonus", "movimento", "reacao", "livre"].map(id => ({ id, label: ACOES[id].label, selected: id === (ACOES[f.recargaAcao] ? f.recargaAcao : "padrao") })),
      penteMax: md.pente?.max ?? (int(f.pente?.max) || 6), penteAtual: md.pente?.atual ?? Math.max(0, int(f.pente?.atual)),
      opcoes: [{ id: "", label: "— escolha a munição —", selected: !f.municao },
        ...candidatos.map(i => ({ id: i.id, label: `${i.name} (×${num(i.system?.quantity, 0)})`, selected: i.id === f.municao }))]
    };
  }
  // 0.6.0: propriedades, região e tecnologia, tipo de armadura, Estamina por turno, título e melhorias (base)
  if (eArma || ["equipment", "consumable", "tool"].includes(tipo)) {
    const props = listaPropriedades(f);
    // Propriedades de arma só para armas; de proteção só para armaduras e escudos (as de escudo, só em escudo)
    const eEscudo = tipo === "equipment" && (item.system?.type?.value === "shield" || /escudo|broquel/i.test(item.name ?? ""));
    const dicionario = eArma ? Object.fromEntries(Object.entries(PROPRIEDADES_ARMA).map(([k, v]) => [k, { efeito: v }]))
      : Object.fromEntries(Object.entries(PROPRIEDADES_PROTECAO).filter(([, v]) => eEscudo || !v.escudo));
    ctx.notion060 = {
      eUso: ["consumable", "tool"].includes(tipo), complexo: !!f.complexo, tecEntendido: !!f.tecEntendido,
      propriedadesTexto: props.join(", "),
      propriedades: props.map(n => ({ nome: n, texto: dicionario[n]?.efeito ?? PROPRIEDADES_ARMA[n] ?? PROPRIEDADES_PROTECAO[n]?.efeito ?? "", tipo: dicionario[n]?.tipo ?? "" })),
      opcoesPropriedade: Object.entries(dicionario).filter(([n]) => !props.includes(n)).sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))
        .map(([n, v]) => ({ nome: n, label: `${n}${v.tipo ? ` (${v.tipo})` : ""}`, dica: v.efeito })),
      rotuloPropriedades: eArma ? "Propriedades da arma" : eEscudo ? "Propriedades do escudo" : "Propriedades da proteção",
      sugestoesPropriedade: Object.keys(dicionario),
      regioes: [{ id: "", label: "—", selected: !f.regiao }, ...Object.entries(REGIOES).map(([id, label]) => ({ id, label, selected: id === f.regiao }))],
      nivelTec: int(f.nivelTec) || ({ umbra: 1, briavoterna: 2, genesis: 3 }[f.regiao] ?? 0),
      eArmadura: tipo === "equipment",
      tiposArmadura: [{ id: "", label: "—", selected: !f.tipoArmadura }, ...Object.entries(TIPOS_ARMADURA).map(([id, label]) => ({ id, label, selected: id === f.tipoArmadura }))],
      estaminaPorTurno: int(f.estaminaPorTurno), titulo: f.titulo ?? ""
    };
  }
  // Melhorias de itens (0.8.21): vagas por tipo, pré-requisitos, Material Especial, pergaminho e trabalho em etapas
  try {
    const est = estadoMelhorias(item, { dados: item.parent?.flags?.[FLAG] });
    const gm = !!globalThis.game?.user?.isGM;
    const fz = lerFazendo(item);
    const feitos = f.feitosMelhoria ?? {};
    ctx.melhoriasItem = {
      gm, nomeProprio: f.titulo ?? "", semMelhorias: !est.perfil.listas.length, lote: est.perfil.lote, titulos: est.titulos, temTitulos: est.titulos.length > 0,
      categoriaLabel: CATEGORIAS_MELHORIA[est.perfil.categoria] ?? est.perfil.categoria, automatica: est.perfil.automatica,
      opcoesCategoria: Object.entries(CATEGORIAS_MELHORIA).map(([id, label]) => ({ id, label: id ? label : `Automática (${CATEGORIAS_MELHORIA[categoriaAutomatica(item)] ?? "—"})`, selected: id === (f.listaMelhorias ?? "") })),
      pergaminho: est.pergaminho, podePergaminho: editavel && !est.pergaminho && !est.perfil.lote && est.perfil.listas.length > 0,
      fazendo: fz, temFazendo: !!fz,
      tipos: Object.values(est.vagas).map(v => ({
        ...v, completo: v.cheio && v.usadas > 0 && !est.perfil.lote,
        podeAdicionar: editavel && !v.cheio && !fz && (gm || ["modificacao", "encantamento"].includes(v.tipo)),
        entradas: est.entradas.filter(e => e.tipo === v.tipo).map(e => ({
          uid: e.uid, nome: e.nome, texto: e.texto, ativa: e.ativa, motivo: e.motivoTexto, selada: e.selada,
          eMaterial: e.id === "material-especial", podeTirar: editavel && !e.selada && (gm || ["modificacao", "encantamento"].includes(e.tipo)),
          feito: e.def?.pre?.feito ?? "", feitoId: e.id, feitoMarcado: !!feitos[e.id],
          origem: { feita: "feita", comprada: "comprada", mestre: "do Mestre", migrada: "de antes da 0.8.21" }[e.origem] ?? ""
        }))
      })),
      efeitosTexto: lerEfeitosItem(item).filter(e => e.deMelhoria).map(e => resumoEfeitoItem(e, { alvos: Object.fromEntries(alvosModificador(pericias).map(a => [a.id, a.label])) })).filter(Boolean).join(" · ")
    };
  } catch (err) { console.warn("EPM | melhorias do item", err); ctx.melhoriasItem = null; }
  const recarga = RECARGAS[f.cargas?.recarga] ? f.cargas.recarga : "nenhuma";
  ctx.cargas = {
    valor: Math.max(0, int(f.cargas?.valor)), max: Math.max(0, int(f.cargas?.max)),
    opcoesRecarga: Object.entries(RECARGAS).map(([id, label]) => ({ id, label: id === "nenhuma" ? "Não recarrega sozinha" : label, selected: id === recarga })),
    dica: eArma ? "Cada ataque gasta 1 carga" : tipo === "consumable" ? "Usar gasta 1 carga em vez de 1 unidade" : "Usar gasta 1 carga"
  };
  // Formas do item (poderes que se escolhe ao usar: as cabeças do Hydrakariel)
  if (!eMochila && tipo !== "consumable") {
    const formas = lerPoder(item).formas;
    ctx.formasItem = {
      pode: true, tem: formas.length > 0,
      lista: formas.map(fo => ({ id: fo.id, nome: fo.nome, meta: [ACOES[fo.acao]?.curto ?? "", fo.uso && fo.uso !== "livre" ? USOS_FORMA[fo.uso] : "", textoCusto(fo), fo.dano.formula].filter(Boolean).join(" · ") }))
    };
  }
  if (eMochila) {
    const actor = item.actor;
    const conteudo = (actor?.items?.contents ?? [...(actor?.items ?? [])]).filter(i => i.system?.container === item.id)
      .map(i => ({ id: i.id, name: i.name, img: i.img, qtd: num(i.system?.quantity, 1), peso: num(i.system?.weight?.value ?? i.system?.weight, 0) }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const m = f.moedas ?? {};
    const carteira = actor?.flags?.[FLAG]?.moedas ?? {};
    ctx.mochila = {
      membros: actor ? opcoesMembros(item) : [], temMembros: !!actor,
      conteudo, vazia: !conteudo.length, temDono: !!actor,
      capacidade: capacidadeMochila(item),
      pesoDentro: arredondar(conteudo.reduce((s, x) => s + x.peso * x.qtd, 0), 2),
      moedas: MOEDAS.map(x => ({ id: x.id, label: x.label, abrev: x.abrev, img: x.img, qtd: Math.max(0, int(m[x.id])), naCarteira: Math.max(0, int(carteira[x.id])) })),
      totalTexto: [...MOEDAS].reverse().filter(x => int(m[x.id]) > 0).map(x => `${int(m[x.id])} ${x.abrev}`).join(", ") || "vazia"
    };
  }
  return ctx;
}
