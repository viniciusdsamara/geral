# Levantamento de Obra — guia para sessões do Claude

App de levantamento de quantitativos a partir dos PDFs do projeto. Uso pessoal
do Vini (engenheiro civil). Módulo 1 de um caminho maior:
levantamento → proposta → orçamento (SINAPI) → cronograma físico-financeiro.

## Stack — deliberadamente simples

**1 arquivo HTML** (`index.html`) com CSS e JS embutidos. Sem build, sem
framework, abre com duplo-clique. `pdf.js 3.11.174` do CDN com fallback local
em `vendor/`. Dois canvas sobrepostos: `#pdfCanvas` (planta) + `#drawCanvas`
(medições). Tema escuro, destaque `#ff7a1a`.

Não introduzir framework, bundler ou dependência de runtime sem motivo forte.

## Comandos

- `npm run dev` — servidor local em :8080 **com `Cache-Control: no-store`**.
  Sem isso o navegador serve a versão velha e a edição parece não ter pegado.
- `npm run fixture` — gera os PDFs de teste em `test/pdfs/`.
- `npm test` — roda os critérios de aceite no Chromium (Playwright).
  No ambiente remoto o Chromium está em `/opt/pw-browsers`; o CDN é bloqueado,
  então o app cai no `vendor/` — isso é parte do teste.

**Rodar `npm test` antes de qualquer push.**

## Invariantes (quebrar isso já custou caro uma vez)

- **Layout fixo.** O canvas do PDF é gigante e estica o flexbox, jogando a
  barra lateral para fora da tela. `min-width:0` + `overflow:hidden` em
  `#workspace` e `main`, `flex:1 1 0` + `overflow:auto` em `#stage`,
  `flex:0 0 320px` na `aside`. A lateral **só afina** (270/220px), nunca
  empilha embaixo.
- **Coordenadas em unidades PDF na escala 1** (`state.baseViewport`). O zoom
  só afeta a exibição (`p × zoom × dpr`). Mudar o zoom nunca pode alterar uma
  medição.
- **Render do pdf.js**: cancelar o render anterior, contador de sequência,
  desenhar em canvas offscreen e só então copiar. Senão a planta pisca.
- **Nada de `prompt()` nativo** — trava em navegador embutido. Use `modal()`.
- **Nenhuma ferramenta falha em silêncio.** Todo clique dá feedback em
  `#status` dizendo o que aconteceu e qual é o próximo passo.
- **Listener de card ignora controles**: `if (e.target.closest("input,button,select,label")) return;`
  Sem isso o card re-renderiza e o `<select>` fecha sozinho ao ser clicado.
- **Calibração é por página** (`floor.calib[pageNum]`).

## Regras de negócio (vieram do dono da obra — não inventar outras)

```
Parede bruta   = Perímetro × PD osso  (fallback: PD acabado)
Parede acabada = Perímetro × PD acabado
Parede líquida = Parede bruta − descontos de vãos
```

Vão: **porta/porta de correr desconta sempre**; **janela só desconta se a área
for maior que 2,00 m²** (2 m² exatos não descontam). A regra fica escrita na
interface, e cada vão mostra `desconta X m²` ou `não desconta (≤ 2 m²)`.

Lado **ou** contorno, nunca os dois. Depois de gravar um Lado a seleção é
liberada sozinha, para encadear clica-mede-clica-mede.

## Leitura de PDF — o que já foi sofrido

O texto vem fatiado (`A=` + `18,05 m` + `2`, com o `²` sobrescrito numa linha
acima); há rótulos desenhados 2×; o nome vem por proximidade e **erra** em
ambientes colados (fica editável, e a interface nunca finge certeza); a
primeira folha costuma ser a legenda com um "EXEMPLO"; e muitas pranchas saem
com o texto achatado em vetor (< ~40 itens ⇒ avisar e oferecer OCR/DWG/manual,
nunca adivinhar). Escala e disciplina saem do carimbo/rodapé.

Outras disciplinas estão em **modo aprendizado**: reconhecem e listam, não
medem. Antes de automatizar qualquer uma, perguntar ao Vini o que faz sentido
levantar.

## Convenções

- Código, UI e commits em português; tom direto, sem emojis na UI.
- Números no padrão BR (vírgula decimal); CSV com `;` + BOM UTF-8.
- Nada de gamificação nem de ruído visual: a tela é ferramenta de trabalho.
