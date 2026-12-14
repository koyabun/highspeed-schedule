// イベントは Google スプレッドシート（「ウェブに公開」したCSV）から読み込みます。
export const config = { path: "/api/events" };

const json = (d, s = 200) =>
  new Response(JSON.stringify(d), {
    status: s,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  text = text.replace(/^\ufeff/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = ""; rows.push(row); row = [];
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const HEAD = {
  date: ["日付"], time: ["時間"], title: ["タイトル", "イベント名"], place: ["場所"],
  img: ["画像URL", "画像"], url: ["詳細リンク", "リンク"], desc: ["詳細"], pub: ["公開"],
};
const hash = (s) => { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); };

function imgUrl(u) {
  u = (u || "").trim();
  if (!/^https?:\/\//.test(u)) return "";
  if (u.includes("drive.google.com")) {
    const m = u.match(/\/d\/([\w-]+)/) || u.match(/[?&]id=([\w-]+)/);
    if (m) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1000";
  }
  return u;
}

function toEvents(rows) {
  if (!rows.length) return [];
  const names = rows[0].map((h) => h.trim());
  const col = {};
  for (const k in HEAD) col[k] = names.findIndex((n) => HEAD[k].includes(n));
  const get = (r, k) => (col[k] >= 0 && r[col[k]] != null ? String(r[col[k]]).trim() : "");
  const out = [];
  for (const r of rows.slice(1)) {
    const m = get(r, "date").match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    const title = get(r, "title");
    if (!m || !title) continue;
    if (["×", "x", "X", "非公開", "no", "NO"].includes(get(r, "pub"))) continue;
    const date = m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
    out.push({
      id: "s" + hash(date + title), date, title, time: get(r, "time"), place: get(r, "place"),
      img: imgUrl(get(r, "img")), url: get(r, "url"), desc: get(r, "desc"),
    });
  }
  return out;
}

let memo = { t: 0, v: null };

export default async () => {
  const url = Netlify.env.get("SHEET_CSV_URL");
  if (!url) return json({ error: "スプレッドシートがまだ設定されていません" }, 500);
  if (memo.v && Date.now() - memo.t < 30000) return json(memo.v);
  try {
    const r = await fetch(url, { redirect: "follow" });
    if (!r.ok) throw new Error("status " + r.status);
    memo = { t: Date.now(), v: toEvents(parseCSV(await r.text())) };
    return json(memo.v);
  } catch (e) {
    console.error("sheet error", e && e.message);
    if (memo.v) return json(memo.v); // 読めないときは前回の内容を表示
    return json({ error: "スプレッドシートを読み込めませんでした" }, 502);
  }
};
