const DATE = /^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},\s+\d{4}$/i;

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function plainMarkdown(value) {
  return value.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "").replace(/^[-*]\s+/gm, "")
    .replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
}

// Both changelogs put a date before each level-two heading. Claude may
// repeat a date above the first entry of a day.
export function entriesFromChangelogMarkdown(markdown, { sourceUrl, titlePrefix }) {
  const lines = markdown.split(/\r?\n/);
  const markers = lines.flatMap((line, index) => DATE.test(line.trim()) ? [{index, label: line.trim()}] : []);
  const entries = [];
  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i];
    const end = markers[i + 1]?.index ?? lines.length;
    const headingIndex = lines.findIndex((line, index) => index > marker.index && index < end && /^##\s+/.test(line.trim()));
    if (headingIndex < 0) continue;
    const date = new Date(marker.label + " 12:00:00 UTC");
    const heading = lines[headingIndex].trim().replace(/^##\s+/, "");
    const title = plainMarkdown(heading);
    if (!Number.isFinite(date.getTime()) || !title) continue;
    const section = lines.slice(headingIndex + 1, end);
    const bodyEnd = section.findIndex(line => /^\[View source/i.test(line.trim()));
    const body = plainMarkdown(section.slice(0, bodyEnd < 0 ? section.length : bodyEnd).join("\n"));
    const sourceLink = section.join("\n").match(/\[View source[^\]]*\]\((https?:\/\/[^)]+)\)/i)?.[1];
    const headingLink = heading.match(/^\[[^\]]+\]\((https?:\/\/[^)]+)\)/)?.[1];
    const day = date.toISOString().slice(0, 10);
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    entries.push({
      date, title: titlePrefix + " — " + title,
      link: headingLink ?? sourceLink ?? sourceUrl,
      guid: sourceUrl + "#rss-" + day + "-" + slug,
      content: "<p>" + escapeHtml(body || title) + "</p>",
    });
  }
  if (!entries.length) throw new Error(sourceUrl + " did not contain any dated release-note entries");
  return entries;
}
