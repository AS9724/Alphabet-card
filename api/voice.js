// ゲームの「感想を送る」の受け口。作者の Discord へそのまま届ける。
// 送り先は Vercel の環境変数 VOICE_WEBHOOK（Discord のウェブフックURL）。コードには書かない。
// GET は「送れる状態か」だけを返し、ゲームは送れない時にボタンを出さない。
const HOOK = /^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
const MAX = 1000, GAP = 20000, last = new Map();
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f]/g, "").trim().slice(0, n);

export default async function handler(req, res) {
  const hook = (process.env.VOICE_WEBHOOK || "").trim();
  const on = HOOK.test(hook);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ on });
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  if (!on) return res.status(503).json({ ok: false });

  // ほかのサイトからは受け取らない
  let from = "";
  try { from = new URL(req.headers.origin || "").host; } catch {}
  if (!from || from !== req.headers.host) return res.status(403).json({ ok: false });

  let body = {};
  try { body = (typeof req.body === "string" ? JSON.parse(req.body) : req.body) || {}; } catch { return res.status(400).json({ ok: false }); }
  const text = clean(body.text, MAX), facts = clean(body.facts, 700);
  if (!text) return res.status(400).json({ ok: false });

  // 続けて何度も送られるのを防ぐ。送り主の番号は、この場で比べるだけで残さない
  const who = String(req.headers["x-forwarded-for"] || "").split(",")[0], now = Date.now();
  for (const [k, t] of last) if (now - t > GAP) last.delete(k);
  if (last.has(who)) return res.status(429).json({ ok: false });
  last.set(who, now);

  try {
    const r = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "POLIPARTY! の感想", content: `**感想が届きました**\n${text}${facts ? `\n\n${facts.split("\n").map(x => "-# " + x).join("\n")}` : ""}`, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) return res.status(200).json({ ok: true });
  } catch {}
  last.delete(who);
  return res.status(502).json({ ok: false });
}
