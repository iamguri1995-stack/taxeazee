/** Minimal, XSS-safe Markdown renderer for admin-authored articles (headings, lists, tables, links, bold/italic, paragraphs). */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
function inline(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, (_, t, u) => `<a href="${u}"${u.startsWith("/") ? "" : ' rel="noopener noreferrer" target="_blank"'}>${t}</a>`);
}
export function renderMarkdown(md: string): { html: string; toc: { id: string; text: string; level: number }[] } {
  const lines = md.replace(/\r/g, "").split("\n");
  const out: string[] = []; const toc: { id: string; text: string; level: number }[] = [];
  let list: "ul" | "ol" | null = null; let para: string[] = []; let table: string[][] | null = null;
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const flushT = () => {
    if (!table) return;
    const [head, ...rows] = table.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
    out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    table = null;
  };
  const flushP = () => { if (para.length) { out.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
  const flushL = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^\s*\|.*\|\s*$/.test(line)) { flushP(); flushL(); (table ??= []).push(cells(line)); continue; }
    flushT();
    const h = line.match(/^(#{2,4})\s+(.*)$/);
    const ul = line.match(/^[-*]\s+(.*)$/); const ol = line.match(/^\d+\.\s+(.*)$/);
    if (h) { flushP(); flushL(); const lvl = h[1].length; const id = slug(h[2]); if (lvl <= 3) toc.push({ id, text: h[2], level: lvl }); out.push(`<h${lvl} id="${id}">${inline(h[2])}</h${lvl}>`); }
    else if (ul || ol) { flushP(); const t = ul ? "ul" : "ol"; if (list !== t) { flushL(); out.push(`<${t}>`); list = t; } out.push(`<li>${inline((ul ?? ol)![1])}</li>`); }
    else if (!line.trim()) { flushP(); flushL(); }
    else { flushL(); para.push(line.trim()); }
  }
  flushP(); flushL(); flushT();
  return { html: out.join("\n"), toc };
}
