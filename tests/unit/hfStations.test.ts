import { test } from "node:test";
import assert from "node:assert/strict";
import { packHfStations, hfSeason } from "../../src/lib/hfStations.ts";

const csv = "kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop;\n" +
  "6000;2300-0100;Mo-Fr;TST;Sample Radio;E;Eu;;1;;;\n" +
  "6000;2300-0100;Mo-Fr;TST;Sample Radio;E;Eu;;1;;;\n" +
  "7000;1000-1200;;TST;Other Radio;S;Eu;;6;0111;2802;\n" +
  "8000;0000-2400;;TST;Inactive;E;Eu;;8;;;\n" +
  "8000;0000-2400;;TST;Summer only;E;Eu;;5;;;\n" +
  "8000;0000-2400;;TST;Not broadcast;-CW;Eu;;1;;;\n";

test("HF catalogue packs deduplicated rows and preserves UTC crossing midnight", () => {
  const b = packHfStations(csv, "B26"), v = new DataView(b.buffer);
  assert.equal(new TextDecoder().decode(b.slice(0, 4)), "HFBC");
  assert.equal(v.getUint16(6, true), 2);
  assert.equal(v.getUint16(8, true), 2);
  const row = v.getBigUint64(64, true);
  assert.equal(Number(row >> 11n & 2047n), 23 * 60);
  assert.equal(Number(row >> 22n & 2047n), 60);
  assert.equal(v.getUint32(56, true), Date.UTC(2026, 9, 25) / 1000);
  assert.equal(v.getUint32(60, true), Date.UTC(2027, 2, 28) / 1000);
  assert.ok(b.length + 32 <= 0x18000);
});
test("HF catalogue rejects wrong formats and empty or unsupported seasons", () => {
  assert.throws(() => packHfStations("other data", "B26"));
  assert.throws(() => packHfStations(csv, "b2026"));
  assert.throws(() => packHfStations(csv.split("\n")[0], "B26"));
  assert.throws(() => packHfStations(csv.split("\n")[0] + "\n6000;1260-1400;;TST;Invalid;E;Eu;;1;;;\n", "B26"));
  assert.equal(new DataView(packHfStations(csv, "A27").buffer).getUint32(56, true), Date.UTC(2027, 2, 28) / 1000);
});
test("suggested EiBi season follows both annual UTC changes", () => {
  assert.equal(hfSeason(new Date("2027-01-15T00:00Z")), "B26");
  assert.equal(hfSeason(new Date("2027-03-28T00:00Z")), "A27");
  assert.equal(hfSeason(new Date("2026-10-25T00:00Z")), "B26");
});

test("season persistence excludes inactive entries and treats permanent dates as information", () => {
  const b = packHfStations(csv, "B26");
  assert.equal(new DataView(b.buffer).getUint16(6, true), 2);
  const a = packHfStations(csv, "A27");
  assert.equal(new DataView(a.buffer).getUint16(6, true), 3);
  const dated = packHfStations(csv.replaceAll(";;1;;;", ";;1;0109;3110;"), "B26");
  assert.deepEqual(dated, b, "permanent-service dates do not limit validity");
});
