const http = require("http");
const fs = require("fs");
const path = require("path");

const port = Number(process.env.PORT) || 3000;
const dataFile = path.join(__dirname, "scores.json");
const publicDir = __dirname;

if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, "[]");

function readScores() {
  try {
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
  } catch {
    return [];
  }
}

function saveScore(name, score, table, stars) {
  const scores = readScores();
  const cleanName = String(name).trim().slice(0, 30);
  if (!cleanName) return null;
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: cleanName,
    score: Number(score) || 0,
    table: table === "all" ? "جميع الجداول" : `جدول ${Number(table)}`,
    stars: Number(stars) || 0,
    date: new Date().toISOString()
  };
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score || b.stars - a.stars);
  fs.writeFileSync(dataFile, JSON.stringify(scores.slice(0, 100), null, 2));
  return entry;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/api/scores") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET") {
      return res.end(JSON.stringify(readScores().slice(0, 10)));
    }
    if (req.method === "POST") {
      let body = "";
      req.on("data", chunk => {
        body += chunk;
        if (body.length > 10_000) req.destroy();
      });
      req.on("end", () => {
        try {
          const data = JSON.parse(body);
          const entry = saveScore(data.name, data.score, data.table, data.stars);
          res.statusCode = entry ? 200 : 400;
          res.end(JSON.stringify(entry || { error: "اسم الطالب مطلوب" }));
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "بيانات غير صحيحة" }));
        }
      });
      return;
    }
  }

  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(publicDir, requested));
  if (!filePath.startsWith(publicDir)) {
    res.statusCode = 403;
    return res.end("Forbidden");
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.statusCode = 404;
      return res.end("غير موجود");
    }
    const ext = path.extname(filePath);
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
    res.setHeader("Content-Type", `${types[ext] || "application/octet-stream"}; charset=utf-8`);
    res.end(data);
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Multiplication Heroes running on http://0.0.0.0:${port}`);
});
