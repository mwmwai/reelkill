/* Throwaway static server so the preview can be opened in a browser.
   Usage: node serve.js [port]   (serves this directory) */
const http = require("http");
const fs = require("fs");
const path = require("path");
const port = Number(process.argv[2] || 8899);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png" };

http.createServer(function (req, res) {
  var rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel === "/") rel = "/index.html";
  var file = path.join(__dirname, rel);
  if (!file.startsWith(__dirname)) { res.writeHead(403).end("no"); return; }
  fs.readFile(file, function (err, buf) {
    if (err) { res.writeHead(404); res.end("not found"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  });
}).listen(port, function () {
  console.log("serving " + __dirname + " on http://localhost:" + port + "/");
});