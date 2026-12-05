// Posts an announcement of newly added (non-draft) articles to a Telegram channel.
// Used by .github/workflows/telegram-announce.yml. Needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL (e.g. @mychannel).
import fs from "node:fs";

const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHANNEL: chat, SITE_URL = "https://impelix.space" } = process.env;
const files = process.argv.slice(2).filter((f) => /\.(md|mdx)$/.test(f) && fs.existsSync(f));
if (!token || !chat) { console.log("No TELEGRAM_BOT_TOKEN / TELEGRAM_CHANNEL — skipping."); process.exit(0); }

const field = (fm, k) => (fm.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1] ?? "").replace(/^["']|["']$/g, "").trim();
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

for (const f of files) {
  const fm = fs.readFileSync(f, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  if (field(fm, "draft") === "true") { console.log(`draft, skip: ${f}`); continue; }
  const slug = f.replace(/^src\/content\/posts\//, "").replace(/\/index\.mdx?$/, "").replace(/\.mdx?$/, "");
  const url = `${SITE_URL}/posts/${slug}/`;
  const text = `<b>${esc(field(fm, "title"))}</b>\n\n${esc(field(fm, "description"))}\n\n${url}`;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML", link_preview_options: { url, prefer_large_media: true } }),
  });
  console.log(`${res.ok ? "sent" : "failed"}: ${slug}`, res.ok ? "" : await res.text());
}
