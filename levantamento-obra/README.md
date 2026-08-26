# Levantamento de Obra

App web que lê os **PDFs do projeto** e monta a tabela de levantamento de
quantitativos: ambientes, áreas, perímetros, pés-direitos, paredes
(bruta / acabada / líquida) e vãos.

**Filosofia:** o app puxa o máximo sozinho do PDF; o usuário confere e
completa. Nunca o contrário.

Este repositório cobre o **módulo 1 — Levantamento**. O roadmap segue para
proposta → orçamento (produtividade SINAPI) → cronograma físico-financeiro.

## Como rodar

Duplo-clique no `index.html`. É isso — sem build, sem framework, um arquivo só.

Para desenvolver (o servidor manda `Cache-Control: no-store`, senão o
navegador serve a versão velha e você jura que sua edição não funcionou):

```
npm run dev        # http://localhost:8080
```

O `pdf.js 3.11.174` vem do CDN e, se não houver internet (obra), cai
automaticamente para a cópia local em `vendor/`.

## Fluxo

1. **+ Pranchas** — importa vários PDFs de uma vez. O popup adivinha
   pavimento e disciplina pelo nome do arquivo (`-TER-` → Térreo,
   `-HID-` → Hidráulica); você confirma. Cada prancha vira uma aba de
   pavimento (duplo-clique renomeia, ✕ remove).
2. **Calibrar escala** — *Ler escala do carimbo* procura `1:50`, `1/75` no
   texto priorizando o quadrante inferior direito; ou *Calibrar por uma cota*,
   clicando nas 2 pontas de uma medida conhecida. A calibração é **por página**.
   Mesmo lendo do carimbo, confira numa cota: a folha pode ter detalhes em
   outra escala.
3. **Analisar planta** — extrai os ambientes do texto do PDF (`SALA`,
   `A=18,05 m²`, `PD=2,60 m`) e cria um pin por ambiente.
4. **Conferir e completar** — ferramentas Lado, Perímetro, Linear, Contagem;
   edição nos cards e na tabela.
5. **Exportar CSV** — separador `;`, BOM UTF-8, decimal com vírgula (Excel BR).

## Regras de negócio

```
Parede bruta   = Perímetro × PD osso        (usa o PD acabado se o osso estiver vazio)
Parede acabada = Perímetro × PD acabado
Parede líquida = Parede bruta − descontos de vãos
```

**Vãos:** porta e porta de correr **descontam sempre** a área inteira (pegam a
parede desde o piso). Janela **só desconta se a área do vão for maior que
2,00 m²** — com 2 m² ou menos não desconta nada.

**Lado ou contorno, nunca os dois.** A maioria dos ambientes é retangular:
mede-se **um** lado, o outro sai da área (`outro = área / lado`) e o perímetro
é `2 × (lado + outro)`. Usar Lado apaga o contorno; desenhar contorno apaga o
Lado; digitar o perímetro na mão apaga o Lado.

## O que o app assume sobre PDFs de projeto

- **O texto vem fatiado**: `A=` + `18,05 m` + `2` são três itens, e o `²` sai
  sobrescrito (numa "linha" acima). O app agrupa por linha e por proximidade
  antes de ler.
- **Rótulos duplicados**: o mesmo texto desenhado 2× quase no mesmo lugar é
  deduplicado.
- **O nome vem por proximidade** (maiúsculas mais próximo acima do `A=`) e
  **erra** em ambientes pequenos e colados. Fica editável de propósito.
- **A primeira folha costuma ser a legenda** — ambientes "EXEMPLO" são ignorados.
- **Pranchas cegas**: quando o PDF sai com o texto achatado em vetor (menos de
  ~40 itens de texto), o app avisa e sugere OCR, pedir o PDF com texto/DWG ou
  medir à mão. Ele não tenta adivinhar.

Para estrutura, fundação, hidráulica, elétrica e ar-condicionado o app está em
**modo aprendizado**: reconhece e lista o que achou (pilares, seções, `fck`,
`Ø`, `DN`, `TUG`, circuitos, difusores, BTU…) e **não mede nada** — a ideia é
decidir junto o que vale automatizar.

## Testes

```
npm run fixture    # gera PDFs de teste com texto fatiado, rótulo duplicado,
                   # folha de legenda, prancha cega e carimbo 1:50
npm test           # roda os critérios de aceite no Chromium (Playwright)
```

O `npm test` cobre os 10 critérios do blueprint: importação e classificação,
calibração pelo carimbo, leitura da planta, dedup, navegação, ferramenta Lado,
regra dos vãos, tabela travada/editável, preenchimento em massa, CSV Excel BR e
o layout em 680px.

## Roadmap

- OCR para pranchas vetorizadas (hidráulica/elétrica/metálica).
- Contagem automática de estrutura e AVAC a partir do modo aprendizado.
- Persistência (hoje o estado vive na memória da página) e multi-obra.
- Módulo Orçamento com produtividades SINAPI; módulo Cronograma físico-financeiro.
- Ler o PD osso automaticamente dos PDFs de corte.
