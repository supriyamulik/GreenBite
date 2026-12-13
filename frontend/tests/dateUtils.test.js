import assert from "node:assert/strict";
import test from "node:test";
import {
  formatExpiryDate,
  getDaysUntilExpiry,
  getExpiryStatus,
  parseExpiryDate,
} from "../src/lib/dateUtils.js";

test("parseExpiryDate handles ISO, slash, and DD/MM/YYYY formats", () => {
  const iso = parseExpiryDate("2026-12-25");
  assert.ok(iso instanceof Date);
  assert.equal(iso.getFullYear(), 2026);

  const slashYmd = parseExpiryDate("2026/12/25");
  assert.ok(slashYmd instanceof Date);
  assert.equal(slashYmd.getFullYear(), 2026);

  const dmy = parseExpiryDate("25/12/2026");
  assert.ok(dmy instanceof Date);
  assert.equal(dmy.getFullYear(), 2026);
  assert.equal(dmy.getMonth(), 11);
  assert.equal(dmy.getDate(), 25);

  assert.equal(parseExpiryDate("invalid-date"), null);
  assert.equal(parseExpiryDate(null), null);
});

test("getDaysUntilExpiry calculates whole calendar days accurately", () => {
  const reference = new Date(2026, 10, 28, 22, 30, 0); // 2026-11-28 22:30
  const tomorrow = new Date(2026, 10, 29, 0, 5, 0); // 2026-11-29 00:05
  assert.equal(getDaysUntilExpiry(tomorrow, reference), 1);

  const yesterday = new Date(2026, 10, 27, 12, 0, 0);
  assert.equal(getDaysUntilExpiry(yesterday, reference), -1);
});

test("getExpiryStatus returns expected labels", () => {
  const reference = new Date(2026, 10, 28);
  assert.equal(getExpiryStatus(null, reference).label, "Unknown");
  assert.equal(getExpiryStatus(new Date(2026, 10, 27), reference).label, "Expired");
  assert.equal(getExpiryStatus(new Date(2026, 10, 28), reference).label, "Expiring Soon");
  assert.equal(getExpiryStatus(new Date(2026, 11, 5), reference).label, "Expiring Soon");
  assert.equal(getExpiryStatus(new Date(2026, 11, 15), reference).label, "Fresh");
});

test("formatExpiryDate never throws on invalid inputs", () => {
  assert.equal(formatExpiryDate(null), "No Date");
  assert.equal(formatExpiryDate("not-a-date"), "No Date");
  assert.notEqual(formatExpiryDate("2026-12-25"), "No Date");
});
