/* Servidor local só para desenvolvimento.
   Cache-Control: no-store é OBRIGATÓRIO — sem isso o navegador serve a
   versão velha do index.html e você jura que sua edição "não funcionou". */
const http = require("http"), fs = require("fs"), path = require("path");
const TIPOS = { ".html":"text/html; charset=utf-8", ".js":"application/javascript",
                ".css":"text/css", ".pdf":"application/pdf", ".json":"application/json" };
const PORT = process.env.PORT || 8080;
const RAIZ = __dirname;

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const f = path.join(RAIZ, url === "/" ? "/index.html" : url);
  if (!f.startsWith(RAIZ)) { res.writeHead(403); return res.end("403"); }
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404); return res.end("404 " + url); }
    res.writeHead(200, {
      "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Pragma": "no-cache"
    });
    res.end(b);
  });
}).listen(PORT, () => console.log("Levantamento de Obra → http://localhost:" + PORT));
