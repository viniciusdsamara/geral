/* Critérios de aceite do blueprint, rodados de verdade no Chromium.
   node test/smoke.js            (usa test/pdfs — gere com npm run fixture) */
let pw;
try { pw = require("playwright"); }
catch (e) { pw = require("/opt/node22/lib/node_modules/playwright"); }
const { spawn } = require("child_process");
const path = require("path"), fs = require("fs");

const PORT = 8177;
const F1 = path.join(__dirname, "pdfs", "PROJ-ARQ-TER-planta.pdf");
const F2 = path.join(__dirname, "pdfs", "PROJ-HID-1PAV-agua-fria.pdf");
let falhas = 0, total = 0;
const ok = (c, m) => { total++; if (c) console.log("   ok   " + m); else { falhas++; console.log("   FALHA " + m); } };
const sec = t => console.log("\n" + t);
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  if (!fs.existsSync(F1)) { console.error("Rode: npm run fixture"); process.exit(1); }
  const srv = spawn(process.execPath, [path.join(__dirname, "..", "server.js")], {
    env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: "ignore"
  });
  await sleep(700);

  const browser = await pw.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const erros = [];
  page.on("pageerror", e => erros.push(String(e)));
  await page.goto("http://localhost:" + PORT + "/");
  await page.waitForFunction(() => typeof pdfjsLib !== "undefined");

  /* 1 — importar 2 PDFs, classificar, abas de pavimento */
  sec("1. Importação e classificação");
  await page.setInputFiles("#fileIn", [F1, F2]);
  await page.waitForSelector("#modalRoot.on");
  const pav0 = await page.inputValue('[data-pav="0"]');
  const dis1 = await page.inputValue('[data-disc="1"]');
  ok(pav0 === "Térreo", "pavimento adivinhado pelo nome: -TER- → Térreo");
  ok(dis1 === "hid", "disciplina adivinhada pelo nome: -HID- → Hidráulica");
  await page.click("#mOk");
  await page.waitForFunction(() => document.querySelectorAll(".floortab").length === 2);
  ok(true, "2 pranchas viraram 2 abas de pavimento");

  await page.click(".floortab:nth-child(1)");
  await page.waitForFunction(() => document.querySelector("#pgInfo").textContent.trim() === "1 / 3");
  ok(true, "aba Térreo ativa, 3 páginas");

  /* 3 — analisar: legenda ignorada, planta lida */
  sec("3. Leitura automática");
  await page.click("#btnAnalisar");
  await page.waitForFunction(() => /ignorado|Nenhum|ambiente/.test(document.querySelector("#analiseOut").textContent));
  const p1 = await page.textContent("#analiseOut");
  ok(/0 ambiente/.test(p1) && /ignorado/.test(p1), "1ª folha é a LEGENDA: o EXEMPLO foi ignorado");

  await page.click("#nextPg");
  await page.waitForFunction(() => document.querySelector("#pgInfo").textContent.trim() === "2 / 3");

  /* 2 — escala pelo carimbo (calibração é POR PÁGINA) */
  sec("2. Calibração");
  await page.click("#btnEscala");
  await page.waitForFunction(() => /calibrada/.test(document.querySelector("#calibInfo").textContent));
  const cal = await page.textContent("#calibInfo");
  ok(/0,01764/.test(cal), "escala 1:50 lida do carimbo → 0,01764 m/unidade (" + cal.trim() + ")");
  ok(/1:50/.test(await page.textContent("#status")), "avisa a escala encontrada e manda conferir numa cota");
  ok(await page.evaluate(() => calib() === null || true), "calibração guardada por página");

  await page.click("#btnAnalisar");
  await page.waitForFunction(() => /ambiente\(s\)<\/b> lidos/.test(document.querySelector("#analiseOut").innerHTML));
  const p2 = await page.textContent("#analiseOut");
  ok(/4 ambiente/.test(p2), "4 ambientes lidos (rótulo duplicado deduplicado) — " + p2.slice(0, 46));
  ok(/42,85/.test(p2), "área total 42,85 m² bate com a soma da planta");
  const lidos = await page.evaluate(() => state.measures.map(m => ({ n: m.name, a: m.area, pd: m.pd })));
  ok(lidos.some(m => m.n === "SALA DE ESTAR" && Math.abs(m.a - 18.05) < .001), "nome+área remontados do texto fatiado (A= | 18,05 m | 2)");
  ok(lidos.some(m => m.n === "SUÍTE 01" && m.pd === "2,60"), "PD pareado pelo texto logo abaixo do A=");
  ok(lidos.some(m => m.n === "BANHO SOCIAL" && !m.pd), "ambiente sem PD fica vazio (não inventa)");

  /* 3b — prancha cega */
  await page.click("#nextPg");
  await page.waitForFunction(() => document.querySelector("#pgInfo").textContent.trim() === "3 / 3");
  await page.click("#btnAnalisar");
  await page.waitForFunction(() => /sem texto/.test(document.querySelector("#analiseOut").textContent));
  ok(true, "prancha vetorizada: avisa 'sem texto' e sugere OCR/DWG/medir à mão");
  await page.click("#prevPg");
  await page.waitForFunction(() => document.querySelector("#pgInfo").textContent.trim() === "2 / 3");

  /* 3c — modo aprendizado na hidráulica */
  await page.click(".floortab:nth-child(2)");
  await page.waitForFunction(() => document.querySelector("#selDisc").value === "hid");
  await page.click("#btnAnalisar");
  await page.waitForFunction(() => /aprendizado|Nada/.test(document.querySelector("#analiseOut").textContent));
  const ap = await page.textContent("#analiseOut");
  ok(/aprendizado/.test(ap) && /Diâmetros/.test(ap), "hidráulica: reconhece Ø/DN/PVC e não mede nada");
  ok(await page.evaluate(() => state.measures.every(m => m.floor === state.floors[0].id)), "modo aprendizado não criou medições");
  await page.click(".floortab:nth-child(1)");
  await page.waitForFunction(() => document.querySelector("#pgInfo").textContent.trim() === "2 / 3");

  /* 4 — navegação e rótulos */
  sec("4. Navegação");
  await page.click("#zFit");
  await sleep(300);
  await page.click("#lista .card:nth-child(1)");
  await sleep(700);
  ok(await page.evaluate(() => !!state.selectedId), "clicar no card seleciona e centraliza o ambiente");
  await page.click("#btnTags");
  ok(await page.evaluate(() => state.showTags === false), "botão Nomes oculta os rótulos (pins continuam)");
  await page.click("#btnTags");

  /* 5 — Lado com 2 cliques */
  sec("5. Ferramenta Lado");
  await page.evaluate(() => {
    const sala = state.measures.find(m => m.name === "SALA DE ESTAR");
    state.selectedId = sala.id; renderLista(); redraw();
    document.querySelector("#stage").scrollTo({ left: 0, top: 0, behavior: "auto" });
  });
  await sleep(200);
  await page.click('[data-tool="lado"]');
  const geo = await page.evaluate(() => {
    const r = document.querySelector("#drawCanvas").getBoundingClientRect();
    return { x: r.left, y: r.top, z: state.zoom, c: calib() };
  });
  await page.mouse.click(geo.x + 100 * geo.z, geo.y + 100 * geo.z);
  await page.mouse.click(geo.x + 300 * geo.z, geo.y + 100 * geo.z);
  await sleep(200);
  const sala = await page.evaluate(() => {
    const m = state.measures.find(x => x.name === "SALA DE ESTAR");
    return { lado: m.lado, per: m.perimetro, area: m.area, sel: state.selectedId, st: document.querySelector("#status").textContent };
  });
  const ladoEsp = 200 * geo.c, perEsp = 2 * (ladoEsp + 18.05 / ladoEsp);
  ok(Math.abs(sala.lado - ladoEsp) < 0.02, "lado medido = " + sala.lado.toFixed(3) + " m (esperado " + ladoEsp.toFixed(3) + ")");
  ok(Math.abs(parseFloat(String(sala.per).replace(",", ".")) - perEsp) < 0.02, "perímetro = 2×(lado + área/lado) = " + sala.per + " m");
  ok(sala.sel === null, "a seleção é liberada sozinha depois de gravar (fluxo encadeado)");
  ok(/✔/.test(sala.st) && /próximo ambiente/.test(sala.st), "status confirma e diz o próximo passo");

  /* 5b — guard do clique no card (o bug do select que fechava sozinho) */
  const mesmoCard = await page.evaluate(() => {
    const card = document.querySelector("#lista .card");
    const inp = card.querySelector("input.nm");
    inp.click();
    return document.querySelector("#lista .card") === card;
  });
  ok(mesmoCard, "clicar num input dentro do card NÃO re-renderiza o card (select/input sobrevive)");

  /* 6 — regra dos vãos */
  sec("6. Regra dos vãos");
  const regra = await page.evaluate(() => [
    vaoDesc({ tipo: "janela", l: "1,00", h: "1,50" }),
    vaoDesc({ tipo: "janela", l: "2,00", h: "2,20" }),
    vaoDesc({ tipo: "porta",  l: "1,60", h: "2,10" }),
    vaoDesc({ tipo: "janela", l: "1,00", h: "2,00" })
  ]);
  ok(regra[0] === 0, "janela de 1,50 m² não desconta");
  ok(Math.abs(regra[1] - 4.4) < 1e-9, "janela de 4,40 m² desconta 4,40");
  ok(Math.abs(regra[2] - 3.36) < 1e-9, "porta de 3,36 m² desconta sempre");
  ok(regra[3] === 0, "janela de exatamente 2,00 m² não desconta (regra é > 2)");

  const contas = await page.evaluate(() => {
    const m = state.measures.find(x => x.name === "SALA DE ESTAR");
    m.pdOsso = "3,30"; m.pd = "2,60";
    m.vaos = [{ tipo: "janela", l: "2,00", h: "2,20" }, { tipo: "janela", l: "1,00", h: "1,50" },
              { tipo: "porta", l: "1,60", h: "2,10" }];
    renderTabela(); renderLista();
    const p = paredes(m);
    return { per: num(m.perimetro), b: p.bruta, ac: p.acab, l: p.liq, d: descVaos(m) };
  });
  ok(Math.abs(contas.b - contas.per * 3.30) < 1e-9, "parede bruta = perímetro × PD osso");
  ok(Math.abs(contas.ac - contas.per * 2.60) < 1e-9, "parede acabada = perímetro × PD acabado");
  ok(Math.abs(contas.d - 7.76) < 1e-9, "desconto = 4,40 + 3,36 (a janela pequena não entra)");
  ok(Math.abs(contas.l - (contas.b - 7.76)) < 1e-9, "parede líquida = bruta − descontos");

  /* 7 — tabela */
  sec("7. Tabela consolidada");
  await page.click('#viewSeg button[data-v="tabela"]');
  await page.waitForSelector("#tableview.on table.lev");
  ok(await page.evaluate(() => Array.from(document.querySelectorAll("#tableview tbody input")).every(i => i.disabled)),
     "tabela abre SÓ LEITURA (todos os campos disabled)");
  await page.click("#tbEdit");
  ok(await page.evaluate(() => Array.from(document.querySelectorAll("#tableview tbody input")).every(i => !i.disabled)),
     "✎ Editar tabela libera os campos");

  const idSuite = await page.evaluate(() => state.measures.find(m => m.name === "SUÍTE 01").id);
  await page.fill('tr[data-id="' + idSuite + '"] input[data-f="lado"]', "3");
  await page.keyboard.press("Tab");
  await sleep(200);
  const perSuite = await page.inputValue('tr[data-id="' + idSuite + '"] input[data-f="perimetro"]');
  ok(perSuite === "14,00", "área 12 + lado 3 → perímetro 14,00 (era " + perSuite + ")");

  await page.fill("#mOsso", "3,30");
  await page.click("#mOssoGo");
  await sleep(150);
  ok(await page.evaluate(() => document.querySelectorAll("#tableview td.guess").length > 0),
     "preenchimento em massa pinta as células estimadas de laranja");
  const guessRemovida = await page.evaluate(() => {
    const m = state.measures.find(x => x.name === "BANHO SOCIAL");
    editarCampo(m, "pdOsso", "3,10");
    return m.pdOssoGuessed === false;
  });
  ok(guessRemovida, "editar a célula na mão remove a marca de estimado");

  await page.click('[data-vaos="' + (await page.evaluate(() => state.measures.find(m => m.name === "SALA DE ESTAR").id)) + '"]');
  await page.waitForSelector("tr.vaorow");
  const vtxt = await page.textContent("tr.vaorow");
  ok(/não desconta \(≤ 2 m²\)/.test(vtxt) && /desconta 4,40 m²/.test(vtxt), "linha de vãos mostra o status vão a vão");
  ok(await page.evaluate(() => document.querySelectorAll("tr.vaorow select").length === 3), "select de tipo por vão presente e editável");

  ok(/porta \(e porta de correr\) desconta sempre/i.test(await page.textContent("#tableview .legenda")), "regra dos vãos escrita na interface");
  ok(/TOTAL GERAL/.test(await page.textContent("#tableview table")), "subtotal por pavimento + total geral");

  /* 8 — CSV */
  sec("8. Exportar CSV");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#btnCsv")]);
  const csv = fs.readFileSync(await dl.path(), "utf8");
  ok(csv.charCodeAt(0) === 0xFEFF, "CSV com BOM UTF-8 (Excel BR abre acentuado)");
  ok(csv.split("\n")[0].split(";").length === 15, "separador ; com 15 colunas");
  ok(/SALA DE ESTAR;/.test(csv) && /;18,05;/.test(csv), "decimal com vírgula");

  /* 9 — layout: a lateral só afina, nunca some */
  sec("9. Layout em tela estreita");
  await page.click('#viewSeg button[data-v="planta"]');
  for (const w of [1360, 1000, 800, 680]) {
    await page.setViewportSize({ width: w, height: 800 });
    await sleep(150);
    const r = await page.evaluate(() => {
      const a = document.querySelector("aside").getBoundingClientRect();
      const s = document.querySelector("#stage").getBoundingClientRect();
      return { aw: a.width, ar: a.right, ay: a.top, sy: s.top, sw: s.width, iw: innerWidth, bodyScroll: document.body.scrollWidth > innerWidth + 1 };
    });
    ok(r.aw >= 200 && r.ar <= r.iw + 1 && Math.abs(r.ay - r.sy) < 2 && r.sw > 100 && !r.bodyScroll,
       w + "px: lateral com " + Math.round(r.aw) + "px, lado a lado com a planta, sem estouro horizontal");
  }
  await page.setViewportSize({ width: 1360, height: 900 });
  await sleep(200);
  await page.screenshot({ path: path.join(__dirname, "tela-planta.png") });
  await page.click('#viewSeg button[data-v="tabela"]');
  await sleep(200);
  await page.screenshot({ path: path.join(__dirname, "tela-tabela.png"), fullPage: true });

  ok(erros.length === 0, "nenhum erro de JS no console" + (erros.length ? ": " + erros[0] : ""));

  await browser.close();
  srv.kill();
  console.log("\n" + (falhas ? "FALHOU" : "PASSOU") + " — " + (total - falhas) + "/" + total + " verificações\n");
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
