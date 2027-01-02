import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, capitaliseFirst } from "../../Wend.Api/wwwroot/js/text.js";

test("formatDate turns an ISO date around", () => {
  assert.equal(formatDate("2027-01-05"), "05.01.2027");
  assert.equal(formatDate("2026-12-31"), "31.12.2026");
});

test("formatDate gives an empty string when there is no date", () => {
  for (const value of [null, undefined, "", "tomorrow", "2027-1-5"]) {
    assert.equal(formatDate(value), "");
  }
});

test("capitaliseFirst leaves a deliberate second capital alone", () => {
  assert.equal(capitaliseFirst("buy milk"), "Buy milk");
  assert.equal(capitaliseFirst("iOS crash"), "iOS crash");
});
