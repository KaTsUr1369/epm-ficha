# Ficha EPM no Owlbear Rodeo

Extensão que leva a Ficha EPM (módulo `epm-ficha` do Foundry) para o Owlbear Rodeo: ficha completa, rolagens, chat, combate, Escudo do Mestre, compêndios e tokens com Vida e condições.

As regras são as do próprio módulo. A pasta `src/` faz o papel do Foundry; o resto é copiado do repositório `KaTsUr1369/epm-ficha` na hora de publicar.

## 1. Como é publicada

- Este código fica no ramo `owlbear` do repositório `KaTsUr1369/epm-ficha`. Ele não se mistura com a `main` e não gera versão do módulo.
- O repositório `KaTsUr1369/epm-owlbear` só publica: o workflow "Publicar a extensão" junta este ramo com a `main` do módulo e põe o site no GitHub Pages.

O endereço da extensão é:

```
https://katsur1369.github.io/epm-owlbear/manifest.json
```

## 2. Instalar no Owlbear

1. No seu perfil do Owlbear Rodeo, clique em **Add Extension** e cole o endereço acima.
2. Abra a sala, entre nas extensões e ligue a **Ficha EPM**. O ícone aparece no canto superior esquerdo.
3. Os jogadores não instalam nada: ligou na sala, vale para todos.

## 3. Trazer as fichas do Foundry

**Todas de uma vez (com imagens):**
1. No Foundry, clique num espaço vazio da barra de macros, escolha o tipo **Script** e cole o conteúdo de `site/exportar-do-foundry.js`.
2. Salve, clique na macro, marque as fichas e exporte. Ela só lê os dados.
3. No Owlbear, abra a Ficha EPM → aba **Fichas** → **Importar** e escolha o arquivo.

**Uma por uma:** botão direito no personagem → **Exportar dados**, e importe o `.json`. Aqui as imagens guardadas no seu Foundry não vêm.

Depois, em cada ficha: menu ⋮ → **Permissões dos jogadores** → "É dono (edita)". O jogador só aparece na lista depois de abrir a Ficha EPM na sala uma vez.

## 4. Ligar fichas aos tokens

Botão direito no token → **Ligar a uma ficha EPM**. Depois disso o mesmo menu abre a ficha, marca o alvo e põe no combate. Copiar o token de um NPC cria uma ficha própria para a cópia.

## 5. Onde os dados ficam

Cada navegador guarda uma cópia da mesa, e as mudanças passam entre quem está na sala. Quem entra recebe o que falta de quem já está lá.

- Se ninguém com os dados estiver na sala, quem entra num navegador novo encontra a mesa vazia.
- Limpar os dados do navegador apaga a cópia dele. Baixe uma cópia em **Mesa → Baixar cópia de segurança** de vez em quando.
- Como no Foundry, as fichas escondidas chegam ao navegador dos jogadores; a tela não mostra, mas alguém com conhecimento técnico consegue ver.

### Nuvem (opcional, recomendado)

1. Crie uma conta e um projeto gratuito em supabase.com.
2. Em **SQL Editor**, cole o conteúdo de `site/banco.sql` e clique em **Run**.
3. Nas configurações da API do projeto, copie o **Project URL** e a chave **pública** (anon ou publishable). Nunca use a secreta (service_role ou secret).
4. No Owlbear, com o Mestre: **Mesa → Ligar a nuvem** e cole os dois.

Os jogadores conectam sozinhos.

## 6. Atualizar

Publicou versão nova do módulo? No repositório `epm-owlbear`, em **Actions → Publicar a extensão → Run workflow**. Se o módulo mudou algo que a extensão precisa ajustar, a publicação para com o nome do arquivo, e a versão anterior continua no ar.

## O que é diferente do Foundry

- Alvos: use a mira no rodapé da barra lateral ou selecione tokens no mapa.
- Não há barra de macros, Polyglot, Combat Tracker Dock, Simple Calendar nem Item Piles.
- Visão e alcance do token não são controlados pela ficha.
- Trocar a imagem do token pelo estado (Machucado, Transformado…) só funciona com imagens em link `https://`.
- Alguns textos de ajuda ainda dizem "Foundry".

## Créditos

Regras e conteúdo: ver `CREDITOS.md` do módulo. Bibliotecas: Owlbear Rodeo SDK e Handlebars (MIT), Font Awesome Free, fonte Signika (OFL).
