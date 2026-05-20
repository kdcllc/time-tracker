import { describe, it } from "node:test";
import assert from "node:assert";

function isValidPeriod(startIso, endIso) {
  return startIso <= endIso;
}

describe("isValidPeriod", () => {
  it("accepts equal start and end", () => {
    assert.strictEqual(isValidPeriod("2026-04-01", "2026-04-01"), true);
  });

  it("accepts start before end", () => {
    assert.strictEqual(isValidPeriod("2026-04-01", "2026-04-15"), true);
  });

  it("rejects end before start", () => {
    assert.strictEqual(isValidPeriod("2026-04-15", "2026-04-01"), false);
  });
});
