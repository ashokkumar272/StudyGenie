const test = require("node:test");
const assert = require("node:assert/strict");
const { findSelectionSpan, excerptAround } = require("./controllers/contextBuilder");

test("rendered selection maps back across bold text and a link", () => {
  const source = "Use **binary** [search](https://example.org) here";
  const span = findSelectionSpan(source, "binary search");
  assert.equal(source.slice(span.start, span.end), "binary** [search");
});

test("blank selections never create anchors", () => {
  assert.equal(findSelectionSpan("two  spaces", "  "), null);
});

test("excerpt keeps the selected concept near the end of a long reply", () => {
  const source = "Introduction. " + "context ".repeat(300) + "quorum reads require overlap.";
  const excerpt = excerptAround(source, "quorum reads", 24);
  assert.ok(excerpt.includes("quorum reads"));
  assert.ok(!excerpt.includes("Introduction"));
});

test("unmatched text has no anchor", () => {
  assert.equal(findSelectionSpan("binary search", "heap sort"), null);
});
