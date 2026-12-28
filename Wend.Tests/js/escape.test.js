import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../../Wend.Api/wwwroot/js/escape.js";

test("escapeHtml covers the five characters, quotes included", () => {
  assert.equal(escapeHtml(`<b title="x">Tom & 'Ann'</b>`),
    "&lt;b title=&quot;x&quot;&gt;Tom &amp; &#39;Ann&#39;&lt;/b&gt;");
});

test("a name can't break out of an attribute", () => {
  assert.equal(escapeHtml(`x" onfocus="alert(1)`), "x&quot; onfocus=&quot;alert(1)");
});
