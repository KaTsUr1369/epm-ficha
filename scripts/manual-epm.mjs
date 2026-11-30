/**
 * Manual EPM (0.8.23; revisto na 0.9.3): o diário "Manual da Ficha EPM" no compêndio "EPM · Manual", com as abas Começando,
 * Guia do jogador, Habilidades e HUI, Guia do Mestre, Inimigos e encontros, Condições, Regras rápidas, Créditos e Patch notes.
 * Só dados e contas puras aqui; quem grava é conteudo-epm.mjs.
 */

const p = t => `<p>${t}</p>`;
const ul = itens => `<ul>${itens.map(i => `<li>${i}</li>`).join("")}</ul>`;
const h = (n, t) => `<h${n}>${t}</h${n}>`;

export const PAGINAS_MANUAL = [
  {
    nome: "Começando",
    html: [
      p("A ficha <strong>Escolhidos pelo Multiverso</strong> troca a ficha do D&D 5e pela ficha do EPM: atributos, perícias, recursos, arquétipo, classe, treinos, itens e tudo o que a mesa usa. Os dados ficam na própria ficha; a Vida usa a barra do token do Foundry."),
      h(2, "Primeiros passos"),
      ul([
        "<strong>Abrir a ficha:</strong> clique duas vezes no personagem na aba Atores.",
        "<strong>Modo edição:</strong> o botão de lápis no topo libera os campos (atributos, pontos de perícia, criar itens, reordenar abas). Fora dele a ficha fica limpa para jogar.",
        "<strong>Abas:</strong> ficam à esquerda. No modo edição dá para arrastar e mudar a ordem.",
        "<strong>Buscar na ficha inteira:</strong> o campo embaixo das abas acha perícia, item, habilidade, magia, treino, receita ou relação; clique no resultado e a ficha vai até ele.",
        "<strong>Atalhos:</strong> arraste o botão de uma perícia, de um ataque ou de uma habilidade para a barra de macros.",
        "<strong>Caixas de texto:</strong> salvam sozinhas enquanto você escreve."
      ]),
      h(2, "Onde está cada coisa"),
      ul([
        "<strong>Principal:</strong> atributos, perícias, recursos (Vida, Mana, Estamina, Sanidade), CA, defesas e deslocamento.",
        "<strong>Combate:</strong> ataques, defesas, ações do turno e botões rápidos.",
        "<strong>Inventário:</strong> itens por categoria e raridade, mochilas, moedas e peso.",
        "<strong>Habilidades, Arquétipo e Magias:</strong> poderes, a árvore do arquétipo, a classe e o grimório.",
        "<strong>Treinamentos:</strong> treinos (os antigos talentos viraram treinamentos), Oficina e criações.",
        "<strong>Sobre, Anotações, Relações, Bênçãos, Companheiros, Bestiário, Produção:</strong> a história, o diário de sessões, as pessoas e o resto da vida do personagem."
      ])
    ].join("")
  },
  {
    nome: "Guia do jogador",
    html: [
      h(2, "Rolar e atacar"),
      ul([
        "<strong>Perícia:</strong> clique no d20 da perícia. Shift dá vantagem; Ctrl dá desvantagem.",
        "<strong>Ataque:</strong> botão Atacar na arma (Inventário ou Combate). O diálogo deixa escolher vantagem, bônus, Ataque Extra e opções do arquétipo; o cartão mostra acerto, dano e crítico.",
        "<strong>Defesa:</strong> ao ser atacado, o cartão traz Esquiva (Reflexos), Bloqueio (Fortitude) e Contra-ataque (Luta).",
        "<strong>Habilidade ou magia:</strong> botão Usar. O custo (PM, PE, PS ou Vida) sai sozinho.",
        "<strong>Dobro e Passo:</strong> depois da defesa, quando o seu ataque acerta, o cartão deixa passar o Dobro e Passo para um aliado da cena (ação livre, +5 no próximo teste de ataque dele)."
      ]),
      h(2, "Recursos e descanso"),
      ul([
        "Vida, Mana, Estamina e Sanidade ficam no topo da aba Principal. Os máximos são calculados pela raça, atributos e níveis.",
        "Descanso curto e longo ficam na aba Principal; o Pular tempo (relógio) faz o tempo passar para treinos, criações, produções e melhorias."
      ]),
      h(2, "Treinos, criações e produção"),
      ul([
        "<strong>Treinamentos:</strong> escolha no catálogo, pague os PT e treine as horas (até 8 h por dia, divididas com criações e melhorias).",
        "<strong>Oficina:</strong> crie itens com materiais e teste no fim.",
        "<strong>Produção:</strong> receitas de Forja, Alquimia, Ritual e Encantamento (4 h por profissão, um teste por profissão no fim)."
      ]),
      h(2, "Melhorias de itens"),
      ul([
        "No editor do item (lápis no item), seção <strong>Melhorias</strong>: Modificações 3, Encantamentos 2 (3 com o Pergaminho), Maldições 3 e Bênçãos 2.",
        "<strong>Adicionar:</strong> escolha na lista. Para <strong>fazer</strong>, escolha seu Ofício e o atributo; são 3 etapas, cada uma com um teste. Para <strong>comprar</strong>, paga com as moedas da ficha.",
        "Pré-requisitos e efeitos automáticos aparecem no próprio item; uma melhoria desligada mostra o motivo.",
        "<strong>Nome do item (Nomeação):</strong> dá um nome próprio ao item."
      ]),
      h(2, "Mochilas compartilhadas"),
      p("No editor da mochila, marque com quem ela é compartilhada. Os outros veem o conteúdo no Inventário e podem pegar ou guardar itens (botão ou arrastando)."),
      h(2, "Se algo der errado"),
      p("Aparece um aviso dizendo o que fazer e um cartão no chat (só para você) com o botão <strong>Copiar o erro</strong>. Cole o erro na mensagem para quem cuida do módulo.")
    ].join("")
  },
  {
    nome: "Habilidades e HUI",
    html: [
      h(2, "Criar uma habilidade, magia ou ritual"),
      ul([
        "Aba Habilidades (ou Magias) → <strong>Criar</strong>. Escolha a categoria, a natureza (Física, Mística, Técnica ou Mental), a raridade e o modo de cada técnica (Golpe, Disparo, Explosão, Defesa, Cura, Suporte, Buff, Movimento, Utilidade ou Passiva).",
        "Cada raridade dá um <strong>Orçamento</strong>: os modificadores (área, alcance, condição, ignorar RD…) gastam Orçamento e as restrições (1x por combate, sacrifício, condição de uso…) devolvem. O criador mostra a conta e não deixa passar do limite.",
        "A <strong>Potência</strong> da raridade decide o dano, a cura e o bônus. A CD é 10 + atributo da natureza (Mística: 10 + Arcanismo) + o bônus da raridade.",
        "Limite na ficha: 4 Épicas, 3 Lendárias, 2 Míticas e 2 Únicas. Mítica e Única pedem um Catalisador; a Única também pede o Despertar (o Mestre aprova o nome e o conceito).",
        "<strong>Magia</strong> paga os PM do círculo (+50% com área) e precisa do círculo liberado. <strong>Ritual</strong> leva 10 minutos, gasta materiais em vez de PM e ganha +2 de Orçamento.",
        "O compêndio <strong>EPM · Habilidades de exemplo</strong> tem 47 modelos prontos para copiar ou adaptar."
      ]),
      h(2, "Habilidade Única Inicial (HUI)"),
      ul([
        "No nível 1 o jogador responde 6 perguntas (aba Habilidades). As respostas vão para o Mestre.",
        "O Mestre monta a HUI pelo criador, ou usa <strong>Gerar HUI</strong>: o módulo monta 4 técnicas (1 leve, 2 regulares e 1 suprema) pelas respostas, dentro do Orçamento, e abre o criador preenchido para revisar.",
        "A HUI cresce com o personagem: Estágio II no nível 10, III no 20, IV no 30, V no 40 e VI no 50 (todas as técnicas Transcendidas)."
      ])
    ].join("")
  },
  {
    nome: "Guia do Mestre",
    html: [
      h(2, "Escudo do Mestre"),
      ul([
        "Abra pela aba Atores ou pelo Carousel Combat Tracker. Tem grupo, condições, itens para dar, códigos, relógios, enquetes, testes e as regras opcionais.",
        "Solte uma ficha no Escudo para pôr no grupo; solte um item para dar a quem está em \"Dar para\" (ou às fichas marcadas).",
        "<strong>Pular tempo (grupo):</strong> avança o relógio do mundo (e o Simple Calendar) e o tempo das fichas marcadas."
      ]),
      h(2, "NPCs"),
      ul([
        "<strong>NPC rápido</strong> (aba Atores ou Escudo): tipo de ficha, força da criatura, nível, natureza, foco, tamanho, disposição e se é inteligente. A ficha já nasce com atributos, Vida, CA, acerto, CD e ataques.",
        "<strong>Bestiário</strong> (aba Atores, Escudo ou macro): 89 modelos prontos das três eras. Escolha o modelo, o nível e a raridade; a ficha nasce com os números do nível e com as defesas, a tática, as habilidades e o loot do modelo.",
        "<strong>Preencher pelo nível</strong> (aba Mestre da ficha do NPC): ajusta CA, acerto, CD, Vida e ataques pela tabela de inimigos.",
        "O compêndio <strong>EPM · NPCs modelo</strong> tem criaturas prontas por região."
      ]),
      h(2, "Itens e tesouros"),
      ul([
        "Compêndios <strong>EPM · Itens</strong> (catálogo), <strong>EPM · Tabelas de loot</strong> (por região e faixa de nível) e <strong>EPM · Melhorias</strong> (arraste uma melhoria para o editor de um item).",
        "Maldições e Bênçãos de item só o Mestre adiciona. Feitos exigidos por uma melhoria o Mestre marca no item.",
        "Com o Item Piles, lojas e baús usam as moedas EPM."
      ]),
      h(2, "Regras opcionais"),
      p("No Escudo → Ajustes: falha crítica com tabela, chefes com fases, aura de horror, âncoras, traumas, domínio de arma, feitos, purificação, acúmulos, atividades de descanso, Teto de Bônus, Títulos de itens e durabilidade."),
      h(2, "Configurações do módulo"),
      ul(["Barra de Vida nos tokens novos (opcional).", "Avisos de erro da ficha.", "Item Piles com as moedas EPM.", "Números das regras (Ajustar bônus) por mundo e por ficha."])
    ].join("")
  },
  {
    nome: "Inimigos e encontros",
    html: [
      h(2, "Tabela de inimigos"),
      ul([
        "Uma linha por nível, de 1 a 100 (do 51 em diante é projeção, até existir o multiarquétipo). O ND do inimigo é o nível dele.",
        "Tipos: <strong>Lacaio</strong> (1 ataque, ¼ da Vida), <strong>Monstro</strong> (2 ataques), <strong>Monstro Forte</strong> (3 ataques e área) e <strong>Chefe</strong> (4 ataques, 2 deles Lendárias, e área).",
        "O dano da tabela é o total da rodada se tudo acertar; o módulo divide em ataques (uns 60% em d8 e o resto fixo).",
        "Na 0.9.3 a tabela foi recalibrada sem talentos e com treinamentos, habilidades e HUI: quase igual até o nível 30 e até ~10% mais forte do 31 ao 50."
      ]),
      h(2, "Raridade e poder do grupo"),
      ul([
        "Raridade do inimigo: Comum, Raro (+1 e ×1,3), Épico (+2 e ×1,6) e Lendário (+3 e ×2) em CA, acerto e CD / Vida e dano.",
        "Poder do grupo (opção do mundo): Fraco ×0,7, Normal ×1, Equipado ×1,2 (×1,1 do 31 em diante), Lendário ×1,45 (×1,25 do 31 em diante) na Vida e no dano."
      ]),
      h(2, "Orçamento do encontro"),
      ul([
        "Cada jogador vale 1. Custo: Lacaio 0,25, Monstro 1, Forte 2, Chefe 4, vezes o custo da raridade (Raro ×1,5, Épico ×2, Lendário ×3).",
        "O Escudo mostra o custo do combate atual: Fácil até 60% do orçamento, Justo até 120%, Difícil acima disso."
      ])
    ].join("")
  },
  {
    nome: "Condições",
    html: [
      p("As condições ficam no menu de efeitos do token e no Escudo. As automáticas mudam a ficha sozinhas; as outras trazem o texto da regra no cartão."),
      h(2, "Peso das condições nas habilidades"),
      ul([
        "<strong>Leves:</strong> Desestabilizado, Desprevenido, Lento, Abalado, Caído, Revelado, Enredado, Surdo.",
        "<strong>Médias:</strong> Cego, Silenciado, Preso, Sangrando, Em Chamas, Envenenado, Eletrizado, Enregelado, Fraco.",
        "<strong>Fortes:</strong> Atordoado, Paralisado, Incapacitado, Apavorado. Dominado só a partir da Mítica."
      ]),
      h(2, "Algumas regras"),
      ul([
        "<strong>Desprevenido:</strong> −5 na CA e sem Reações. <strong>Indefeso:</strong> −10 na CA, sem Reações e ataques contra ele com vantagem.",
        "<strong>Em Chamas:</strong> 1d6 de Fogo por turno (Ação Padrão apaga). <strong>Sangrando:</strong> 1d4 por turno (Fortitude CD 15 no fim do turno, Medicina DT 12 ou cura).",
        "<strong>Núcleo Selado:</strong> sem Mana, magias nem habilidades que gastam PM. <strong>Mana Instável:</strong> desvantagem em ataques mágicos; ao conjurar, 1d6: no 1 a magia falha.",
        "<strong>Confuso:</strong> 1d6 no início do turno (1–2 normal, 3–4 não age, 5 anda sem rumo, 6 ataca o mais próximo).",
        "A lista completa, com o texto de cada uma, está no Escudo → Condições."
      ])
    ].join("")
  },
  {
    nome: "Regras rápidas",
    html: [
      h(2, "Testes"),
      ul([
        "Teste = 1d20 + perícia (pontos + atributos somados + outros) contra a DT.",
        "CD das magias e habilidades Místicas = 10 + Arcanismo (o Arcanismo já soma o Núcleo). As outras naturezas usam 10 + o atributo delas.",
        "Crítico padrão: 20/×2; a margem e o multiplicador mudam com arma, arquétipo, classe e melhorias.",
        "Teto de Bônus das habilidades num mesmo teste: +5 (Nv. 1–10), +8 (11–30), +12 (31–50), +15 (51+). Itens, Bênçãos e Maldições ficam fora."
      ]),
      h(2, "Tipos de dano"),
      ul(["Físicos: Contundente, Cortante, Perfurante. Elementais: Fogo, Gelo, Raio, Ácido, Sonoro, Água, Ar, Terra. Energéticos e místicos: Força, Radiante, Necrótico, Sombra, Espiritual, Temporal, Corrupção. Outros: Psíquico, Venenoso, Queda. Tecnológicos: Balístico, Explosivo e os de Energia.", "Dano Verdadeiro (modificador de habilidade) não tem tipo: ignora resistência e imunidade."]),
      h(2, "Produção (Ofícios)"),
      ul([
        "Dificuldade Baixa CD 15, Média CD 25, Superior CD 35.",
        "4 horas por profissão. Precisa da receita, dos ingredientes e das ferramentas. O teste é no fim.",
        "Falha: perde os materiais. Falha crítica: perde os materiais e pode haver acidente ou produto defeituoso.",
        "Forja: +3 Pontos de Estrutura no equipamento (cada ponto segura uma perda de durabilidade)."
      ]),
      h(2, "Melhorias de itens"),
      ul([
        "Fazer: Modificação DT 35/50/70 (8 h); Encantamento DT 30/45/70 (24 h); 3 etapas, cada uma com teste.",
        "Comprar: Modificação 200/800/3.000 PO; Encantamento 1.000/4.000 PO (o 3º pede o Pergaminho, à parte); loja de armas +50%; consumíveis e munição 1/5 por lote.",
        "Material Especial ocupa 1 vaga de Modificação. Trocar: preço do novo − metade do anterior."
      ]),
      h(2, "Tempo"),
      ul(["Treino, criação e melhorias dividem 8 h por dia.", "6 h de treino = 5 PT."])
    ].join("")
  },
  {
    nome: "Créditos",
    html: [
      p("<strong>Escolhidos pelo Multiverso</strong>: sistema, cenário e textos de KaTsUr1369. Ficha e módulo feitos com a ajuda do Claude (Anthropic)."),
      ul([
        "<strong>Foundry VTT</strong> e o sistema <strong>dnd5e</strong> (Foundry Gaming LLC): plataforma em que a ficha roda. O módulo não inclui código deles.",
        "<strong>Grimório de Magias</strong>: magias adaptadas do Pathfinder 2e (Paizo) e reescritas para o EPM. A licença que cobre a adaptação está no CREDITOS.md.",
        "<strong>Fonte Cormorant Garamond</strong> (Christian Thalmann): SIL Open Font License 1.1 (fonts/OFL.txt).",
        "<strong>Ícones</strong>: Font Awesome Free (incluído no Foundry) e os ícones do próprio Foundry.",
        "Módulos recomendados (Polyglot, Carousel Combat Tracker, Item Piles, Simple Calendar, Quench): de seus autores, cada um com a sua licença.",
        "Detalhes no arquivo CREDITOS.md do módulo."
      ])
    ].join("")
  }
];

const inline = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");

/**
 * Patch notes resumidas: cada "## Novidades da X" do README, só com o primeiro nível de cada lista
 * (o resumo; os detalhes ficam no README). Mais nova primeiro.
 */
export function patchNotesHtml(readme, { max = 30 } = {}) {
  const partes = String(readme ?? "").split(/^## Novidades da /m).slice(1, max + 1);
  if (!partes.length) return "<p>Sem patch notes.</p>";
  return partes.map(bloco => {
    const [versao, ...resto] = bloco.split("\n");
    // Primeiro nível; quando o item só abre uma sublista ("Melhorias:"), junta os títulos dos filhos
    const lis = [];
    for (const l of resto) {
      if (/^- /.test(l)) lis.push({ texto: l.slice(2), filhos: [] });
      else if (/^\s{2,}- /.test(l) && lis.length) {
        const t = l.trim().slice(2);
        const rot = t.match(/^\*\*(.+?)\*\*/)?.[1] ?? t.split(/[.:]/)[0];
        lis.at(-1).filhos.push(rot.replace(/:$/, ""));
      }
    }
    const itens = lis.map(x => {
      const soTitulo = /:\**\s*$/.test(x.texto.trim()) || /\*\*$/.test(x.texto.trim());
      return `<li>${inline(x.texto)}${soTitulo && x.filhos.length ? ` ${inline(x.filhos.join("; "))}.` : ""}</li>`;
    }).join("");
    return `<h2>Versão ${inline(versao.trim())}</h2>${itens ? `<ul>${itens}</ul>` : ""}`;
  }).join("");
}
