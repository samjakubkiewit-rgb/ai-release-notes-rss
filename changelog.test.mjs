import test from "node:test";
import assert from "node:assert/strict";
import { entriesFromChangelogMarkdown } from "./changelog.mjs";

test("parses the captured OpenAI format and source link", () => {
  const input = "Dec 18, 2026\n\nChatGPT\n\nGA\n\n## A product update\n\nFirst & second.\n\n[View source(opens in a new window)](https://example.com/source)\n";
  const [entry] = entriesFromChangelogMarkdown(input, {sourceUrl:"https://openai.com/products/release-notes/", titlePrefix:"OpenAI"});
  assert.equal(entry.title, "OpenAI — A product update");
  assert.equal(entry.date.toISOString(), "2026-12-18T12:00:00.000Z");
  assert.equal(entry.link, "https://example.com/source");
  assert.equal(entry.content, "<p>First &amp; second.</p>");
});
test("parses Claude's repeated dates and linked titles", () => {
  const input = "Dec 21, 2026\n\nDec 21, 2026\n\n## [First item](https://claude.com/changelog/first)\n\nFirst body.\n\nDec 21, 2026\n\n## [Second item](https://claude.com/changelog/second)\n\nLast body.";
  const entries = entriesFromChangelogMarkdown(input, {sourceUrl:"https://claude.com/changelog", titlePrefix:"Claude updates"});
  assert.equal(entries.length, 2);
  assert.equal(entries[0].link, "https://claude.com/changelog/first");
  assert.equal(entries[1].content, "<p>Last body.</p>");
  assert.notEqual(entries[0].guid, entries[1].guid);
});
test("rejects an error page instead of producing an empty feed", () => {
  assert.throws(() => entriesFromChangelogMarkdown("Unavailable", {sourceUrl:"https://example.com", titlePrefix:"X"}), /did not contain/);
});
