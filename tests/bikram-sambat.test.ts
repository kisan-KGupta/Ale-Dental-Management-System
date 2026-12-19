import test from "node:test";
import assert from "node:assert/strict";
import {
  adToBs,
  bsToAd,
  toNepaliDigits,
} from "../src/lib/bikram-sambat";

test("Bikram Sambat: reference date matches exactly", () => {
  const refBs = adToBs("2013-04-14");
  assert.ok(refBs);
  assert.equal(refBs.year, 2070);
  assert.equal(refBs.month, 1);
  assert.equal(refBs.day, 1);
  assert.equal(refBs.monthNameEn, "Baisakh");

  const roundtrip = bsToAd(2070, 1, 1);
  assert.equal(roundtrip, "2013-04-14");
});

test("Bikram Sambat: 2083 government calendar anchors", () => {
  assert.equal(adToBs("2026-04-14")?.formattedEn, "2083-01-01");
  assert.equal(adToBs("2026-10-18")?.formattedEn, "2083-07-01");
  assert.equal(bsToAd(2083, 7, 1), "2026-10-18");
});

test("Bikram Sambat: bidirectional conversion holds for operational range dates", () => {
  const sampleDates = [
    "2024-04-13",
    "2024-10-18",
    "2025-01-01",
    "2026-09-25",
    "2026-10-04",
    "2026-10-18",
  ];

  for (const adStr of sampleDates) {
    const bs = adToBs(adStr);
    assert.ok(bs, `adToBs must succeed for ${adStr}`);
    const backToAd = bsToAd(bs.year, bs.month, bs.day);
    assert.equal(backToAd, adStr, `Roundtrip must match for ${adStr} (got ${backToAd})`);
  }
});

test("Bikram Sambat: nepali digits formatting converts properly", () => {
  assert.equal(toNepaliDigits("2081"), "२०८१");
  assert.equal(toNepaliDigits(12345), "१२३४५");
  assert.equal(toNepaliDigits("Date: 2083-05-12"), "Date: २०८३-०५-१२");
});

test("Bikram Sambat: out of range dates safely return null without throwing", () => {
  assert.equal(adToBs("1900-01-01"), null);
  assert.equal(adToBs("2026-02-31"), null);
  assert.equal(adToBs("2026-13-01"), null);
  assert.equal(adToBs("2026-10-18T00:00:00Z"), null);
  assert.equal(adToBs(new Date(Number.NaN)), null);
  assert.equal(bsToAd(1990, 1, 1), null);
  assert.equal(bsToAd(3000, 1, 1), null);
  assert.equal(bsToAd(2080, 13, 1), null);
  assert.equal(bsToAd(2080, 1, 45), null);
});

test("Bhadra 2083 and new year 2084 start on the expected days", () => {
  assert.equal(bsToAd(2083, 5, 1), "2026-08-17");
  assert.equal(adToBs("2027-04-14")?.formattedEn, "2084-01-01");
});
