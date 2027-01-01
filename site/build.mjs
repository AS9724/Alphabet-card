// games/ と site.json、それに Alphabet Card のビルド結果（../dist/public）から公開用の dist/ を作る。
// リポジトリの一番上で npm run build:site を実行する。
// PREVIEW=1 を付けると、フォルダ名だけのURLを開けない場所でも動くリンクになる。
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

process.chdir(import.meta.dirname);
const site = JSON.parse(readFileSync("site.json", "utf8"));
// Vercel では本番のドメイン（独自ドメインがあればそれ）が自動で入る
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const base = (site.url || (host ? `https://${host}` : "")).replace(/\/$/, "");
const page = process.env.PREVIEW ? "index.html" : "";
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

const meta = (title, text, path, image) => `
<meta name="description" content="${esc(text)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(text)}">
<meta name="twitter:card" content="summary_large_image">${base ? `
<meta property="og:url" content="${base}/${path}">
<meta property="og:image" content="${base}/assets/og/${image}.jpg">
<link rel="canonical" href="${base}/${path}">` : ""}`;

rmSync("dist", { recursive: true, force: true });
// 公開をやめたゲーム（site.json の retired）は games/ に残すだけで、公開しない
const retired = new Set(site.retired);
cpSync("games", "dist", { recursive: true, filter: f => !retired.has(f.split(/[\\/]/)[1]) });
cpSync("assets", "dist/assets", { recursive: true, filter: f => !retired.has(f.split(/[\\/]/).pop().replace(/\.\w+$/, "")) });
// 前のURLを開いた人は、外したゲームなら一覧へ、名前を変えたゲーム（site.json の moved）なら今の場所へ
for (const [id, to] of [...[...retired].map(id => [id, ""]), ...Object.entries(site.moved ?? {})]) {
  const url = `../${to && to + "/"}${page}`;
  mkdirSync(`dist/${id}`);
  writeFileSync(`dist/${id}/index.html`, `<!DOCTYPE html><meta charset="utf-8"><title>${esc(site.name)}</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${url}"><a href="${url}">${esc(site.name)} へ</a>\n`);
}
// 本番で使わない開発用スクリプトと、4MB の元画像は公開しない
cpSync("../dist/public", "dist/alphabet", { recursive: true, filter: f => !/__manus__|uni\.png|\.gitkeep/.test(f) });
// Alphabet Card だけを公開していたころの URL
mkdirSync("dist/game");
writeFileSync("dist/game/index.html", `<!DOCTYPE html><meta charset="utf-8"><title>Alphabet Card Game</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=../alphabet/${page}#/game"><a href="../alphabet/${page}#/game">Alphabet Card Game へ</a>\n`);

for (const g of site.games) {
  const file = `dist/${g.id}/index.html`;
  let html = readFileSync(file, "utf8")
    .replace(/<meta name="claude:search"[^>]*>\s*/, "")
    .replace(/<meta\s+name="description"[^>]*>\s*/, "");
  if (!/rel="icon"/.test(html)) html = html.replace("</title>", `</title>\n<link rel="icon" href="../assets/icon.svg">`);
  html = html.replace("</title>", () => `</title>${meta(g.title, g.text, g.id + "/", g.id)}`);
  writeFileSync(file, html);
}

const poster = (g, i) => `<li><a href="${g.id}/${page}">
<span class="no" aria-hidden="true">${i + 1}</span>
<img src="assets/poster/${g.id}.webp" width="640" height="800" alt="">
<div><h2>${esc(g.title)}${g.wip ? ' <small>試作中</small>' : ""}</h2><p>${esc(g.text)}</p><p class="k">${esc(g.kind)}、${esc(g.time)}</p></div></a></li>`;

const fill = html => html
  .replaceAll("{{name}}", esc(site.name))
  .replaceAll("{{description}}", esc(site.description))
  .replaceAll("{{next}}", String(site.games.length + 1))
  .replace("{{meta}}", () => meta(site.name, site.description, "", "top"))
  .replace("{{games}}", () => site.games.map(poster).join("\n"));
writeFileSync("dist/index.html", fill(readFileSync("top.html", "utf8")));
writeFileSync("dist/404.html", fill(readFileSync("404.html", "utf8")));
if (base) {
  const urls = ["", ...site.games.map(g => g.id + "/")];
  writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${base}/${u}</loc></url>`).join("")}</urlset>\n`);
}
console.log(`dist/ を作りました（ゲーム${site.games.length}本${base ? "" : "、URL未設定のためシェア画像なし"}）`);
