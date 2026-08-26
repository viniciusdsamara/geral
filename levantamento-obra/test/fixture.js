/* Gera PDFs de teste (texto real, fatiado como nas pranchas de verdade). */
const fs = require("fs"), path = require("path");
const W = 1190, H = 842;

const escTxt = t => String(t).replace(/([\\()])/g, "\\$1");
function makePdf(pages) {
  const n = pages.length, fontId = 3 + 2 * n, objs = [];
  objs[1] = "<</Type/Catalog/Pages 2 0 R>>";
  objs[2] = "<</Type/Pages/Kids[" + pages.map((_, i) => (3 + 2 * i) + " 0 R").join(" ") + "]/Count " + n + ">>";
  pages.forEach((items, i) => {
    const pid = 3 + 2 * i, cid = pid + 1;
    objs[pid] = "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + W + " " + H +
      "]/Resources<</Font<</F1 " + fontId + " 0 R>>>>/Contents " + cid + " 0 R>>";
    const st = items.map(t => "BT /F1 " + (t.s || 8) + " Tf " + t.x + " " + t.y +
      " Td (" + escTxt(t.t) + ") Tj ET").join("\n");
    objs[cid] = "<</Length " + st.length + ">>\nstream\n" + st + "\nendstream";
  });
  objs[fontId] = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>";
  let out = "%PDF-1.4\n"; const off = [];
  for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += i + " 0 obj\n" + objs[i] + "\nendobj\n"; }
  const xref = out.length;
  out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
  for (let i = 1; i < objs.length; i++) out += String(off[i]).padStart(10, "0") + " 00000 n \n";
  out += "trailer\n<</Size " + objs.length + "/Root 1 0 R>>\nstartxref\n" + xref + "\n%%EOF";
  return Buffer.from(out, "latin1");
}
/* rótulo de ambiente: nome em cima, A= no meio (FATIADO em 3 itens), PD= embaixo */
function ambiente(nome, area, pd, x, y) {
  const it = [{ t: nome, x: x, y: y }];
  it.push({ t: "A=", x: x, y: y - 12 });
  it.push({ t: area + " m", x: x + 13, y: y - 12 });
  it.push({ t: "2", x: x + 47, y: y - 9, s: 5 });         // o "²" vem solto
  if (pd) { it.push({ t: "PD=", x: x, y: y - 24 }); it.push({ t: pd + " m", x: x + 17, y: y - 24 }); }
  return it;
}
const cotas = (n, x0, y0) => Array.from({ length: n }, (_, i) =>
  ({ t: (2 + (i % 7) * 0.35).toFixed(2).replace(".", ","), x: x0 + (i % 10) * 95, y: y0 - Math.floor(i / 10) * 22 }));

const legenda = [{ t: "LEGENDA DE AMBIENTES", x: 80, y: 780, s: 12 }]
  .concat(ambiente("EXEMPLO", "99,99", "2,60", 80, 740))
  .concat(cotas(40, 80, 640));

const terreo = [{ t: "PLANTA BAIXA - PAVIMENTO TERREO", x: 80, y: 800, s: 12 }]
  .concat(ambiente("SALA DE ESTAR", "18,05", "2,60", 200, 700))
  .concat(ambiente("SALA DE ESTAR", "18,05", "2,60", 203, 702))   // rótulo duplicado (dedup)
  .concat(ambiente("COZINHA", "9,60", "2,60", 450, 700))
  .concat(ambiente("SUÍTE 01", "12,00", "2,60", 700, 700))
  .concat(ambiente("BANHO SOCIAL", "3,20", null, 900, 700))       // sem PD (teste do preenchimento em massa)
  .concat(cotas(30, 80, 560))
  .concat([{ t: "ESC. 1:50", x: 1000, y: 60, s: 9 }, { t: "PRANCHA 01/03", x: 1000, y: 45, s: 7 }]);

const cega = [{ t: "PLANTA VETORIZADA", x: 80, y: 780, s: 12 },
              { t: "SEM TEXTO", x: 80, y: 760 }, { t: "01", x: 1000, y: 60 }];

const hid = [{ t: "INSTALACOES HIDRAULICAS", x: 80, y: 800, s: 12 },
  { t: "Ø 25", x: 200, y: 700 }, { t: "Ø 32", x: 300, y: 700 }, { t: "Ø 50", x: 400, y: 700 },
  { t: "DN 100", x: 500, y: 700 }, { t: "DN 75", x: 600, y: 700 },
  { t: "PVC SOLDAVEL", x: 200, y: 660 }, { t: "CAIXA SIFONADA", x: 400, y: 660 },
  { t: "RALO SECO", x: 600, y: 660 }, { t: "REGISTRO DE GAVETA", x: 800, y: 660 },
  { t: "ESC. 1:75", x: 1000, y: 60, s: 9 }].concat(cotas(40, 80, 560));

const dir = path.join(__dirname, "pdfs");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "PROJ-ARQ-TER-planta.pdf"), makePdf([legenda, terreo, cega]));
fs.writeFileSync(path.join(dir, "PROJ-HID-1PAV-agua-fria.pdf"), makePdf([hid]));
console.log("PDFs de teste gerados em test/pdfs/");
