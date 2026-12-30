import { mkdir, readFile, writeFile } from "node:fs/promises";
import { entriesFromChangelogMarkdown } from "./changelog.mjs";
import { entriesFromDatedHtml, entriesFromDatedMarkdown, entriesFromInlineDatedMarkdown, renderFeed } from "./worker.mjs";
import { preserveProductItems } from "./product-fallback.mjs";

const urls = {
  claude: "https://claude.com/changelog",
  claudeReader: "https://r.jina.ai/https://claude.com/changelog",
  microsoft: "https://learn.microsoft.com/en-us/microsoft-365/copilot/release-notes",
  openai: "https://openai.com/products/release-notes/",
  openaiReader: "https://r.jina.ai/http://openai.com/products/release-notes/",
  chatgpt: "https://help.openai.com/en/articles/6825453-chatgpt-release-notes",
  chatgptReader: "https://r.jina.ai/http://help.openai.com/en/articles/6825453-chatgpt-release-notes",
  enterpriseEdu: "https://help.openai.com/en/articles/10128477-chatgpt-enterprise-edu-release-notes",
  enterpriseEduReader: "https://r.jina.ai/http://help.openai.com/en/articles/10128477-chatgpt-enterprise-edu-release-notes",
  models: "https://help.openai.com/en/articles/9624314-model-release-notes",
  modelsReader: "https://r.jina.ai/http://help.openai.com/en/articles/9624314-model-release-notes",
};

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "User-Agent": "ReleaseNotesRSS/2.0 (+GitHub Pages feed generator)" },
  });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.text();
}

const [claudeMarkdown, microsoftHtml, chatgptMarkdown, enterpriseEduMarkdown, modelMarkdown, openaiMarkdown] = await Promise.all([
  fetchText(urls.claudeReader),
  fetchText(urls.microsoft),
  // OpenAI's Help Center blocks these public pages from GitHub-hosted runners
  // (HTTP 403). Jina Reader supplies them as Markdown, which we parse below.
  fetchText(urls.chatgptReader),
  fetchText(urls.enterpriseEduReader),
  fetchText(urls.modelsReader),
  fetchText(urls.openaiReader).catch(error => { console.warn(`OpenAI product source unavailable: ${error.message}`); return null; }),
]);

const claudeEntries = entriesFromChangelogMarkdown(claudeMarkdown, {
  sourceUrl: urls.claude, titlePrefix: "Claude updates",
});
const microsoftEntries = entriesFromDatedHtml(microsoftHtml, {
  sourceUrl: urls.microsoft, headingLevel: 2, titlePrefix: "Microsoft 365 Copilot updates",
});
let productEntries = [];
try {
  if (!openaiMarkdown) throw new Error("empty or unavailable response");
  productEntries = entriesFromChangelogMarkdown(openaiMarkdown, { sourceUrl: urls.openai, titlePrefix: "OpenAI" });
} catch (error) {
  console.warn(`OpenAI product entries unavailable; preserving the previous product entries: ${error.message}`);
}
const openaiEntries = [
  ...productEntries,
  ...entriesFromDatedMarkdown(chatgptMarkdown, {
    sourceUrl: urls.chatgpt, titlePrefix: "ChatGPT release notes",
  }),
  ...entriesFromDatedMarkdown(enterpriseEduMarkdown, {
    sourceUrl: urls.enterpriseEdu, titlePrefix: "ChatGPT Enterprise & Edu release notes",
  }),
  ...entriesFromInlineDatedMarkdown(modelMarkdown, {
    sourceUrl: urls.models, titlePrefix: "OpenAI model release notes",
  }),
];

const baseUrl = process.env.PAGES_BASE_URL ?? "";
const feeds = [
  ["feed.xml", renderFeed({
    title: "Claude release notes", description: "Claude features and improvements.",
    siteUrl: urls.claude, selfUrl: baseUrl && `${baseUrl}/feed.xml`, entries: claudeEntries,
  })],
  ["microsoft-365-copilot.xml", renderFeed({
    title: "Microsoft 365 Copilot release notes", description: "Microsoft 365 Copilot features and improvements.",
    siteUrl: urls.microsoft, selfUrl: baseUrl && `${baseUrl}/microsoft-365-copilot.xml`, entries: microsoftEntries,
  })],
  ["openai.xml", renderFeed({
    title: "ChatGPT & OpenAI release notes", description: "ChatGPT, Enterprise & Edu, model, and OpenAI product updates.",
    siteUrl: urls.openai, selfUrl: baseUrl && `${baseUrl}/openai.xml`, entries: openaiEntries,
  })],
];

if (!productEntries.length) {
  const previous = await readFile("public/openai.xml", "utf8");
  const feed = feeds.find(([name]) => name === "openai.xml");
  feed[1] = preserveProductItems(feed[1], previous, urls.openai);
}

await mkdir("public", { recursive: true });
for (const [filename, xml] of feeds) await writeFile(`public/${filename}`, xml, "utf8");
await writeFile("public/index.html", `<!doctype html><meta charset="utf-8"><title>AI release-note feeds</title>
<h1>AI release-note feeds</h1><ul>
<li><a href="feed.xml">Claude release notes</a></li>
<li><a href="microsoft-365-copilot.xml">Microsoft 365 Copilot release notes</a></li>
<li><a href="openai.xml">ChatGPT & OpenAI release notes</a></li>
</ul>`, "utf8");

console.log(JSON.stringify({
  claude: claudeEntries.length,
  microsoft: microsoftEntries.length,
  openai: openaiEntries.length,
}));


