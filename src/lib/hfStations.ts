/** EiBi season CSV -> the same compact, offline catalogue as tools/mkstations.py. */
export function hfSeason(now = new Date()): string {
  const year = now.getUTCFullYear();
  const sunday = (month: number) => { const d = new Date(Date.UTC(year, month + 1, 0)); return d.getTime() - d.getUTCDay() * 86400000; };
  return now.getTime() >= sunday(9) ? `B${year % 100}` : now.getTime() >= sunday(2) ? `A${year % 100}` : `B${(year - 1) % 100}`;
}
export function packHfStations(csv: string, season: string): Uint8Array {
  season = season.trim().toUpperCase();
  if (!/^[AB]\d{2}$/.test(season)) throw new Error("Season must be A26, B26, etc.");
  const ascii = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").trim();
  const records: { f: number; a: number; b: number; name: string; lang: string; country: string; rule: string; dates: string }[] = [];
  const lines = csv.replace(/\r/g, "").split("\n").filter(Boolean);
  if (!lines[0]?.startsWith("kHz")) throw new Error("Choose an EiBi sked-*.csv file.");
  const seen = new Set<string>();
  for (const line of lines.slice(1)) {
    const r = line.split(";");
    const f = Math.round(Number(r[0]) * 100);
    if (r.length < 11 || !Number.isFinite(f) || f < 160000 || f >= 3000000 || !r[5] || r[5].startsWith("-")) continue;
    const persistence = Number(r[8] || 0) % 90;
    if (persistence === 8 || persistence === 4 && season[0] !== "B" || persistence === 5 && season[0] !== "A") continue;
    const times = /^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(r[1]);
    if (!times) continue;
    const a = Number(times[1]) * 60 + Number(times[2]), b = Number(times[3]) * 60 + Number(times[4]);
    if (a >= 1440 || b > 1440 || Number(times[2]) >= 60 || Number(times[4]) >= 60) continue;
    const v = { f, a, b, name: ascii(r[4]), lang: ascii(r[5]), country: ascii(r[3]), rule: ascii(r[2]),
      dates: persistence === 6 ? [9, 10].map(i => Number(/^\d*/.exec(r[i])?.[0] || 0)).join(",") : "0,0" };
    const key = JSON.stringify(v); if (!seen.has(key)) { seen.add(key); records.push(v); }
  }
  records.sort((a, b) => a.f - b.f || a.a - b.a || a.b - b.b ||
    cmp(a.name, b.name) || cmp(a.lang, b.lang) || cmp(a.country, b.country) || cmp(a.rule, b.rule) || cmpDates(a.dates, b.dates));
  const tables: (string[] | number[])[] = [
    [...new Set(records.map(r => r.f))].sort((a, b) => a - b),
    ...["name", "lang", "country", "rule", "dates"].map(k => [...new Set(records.map(r => r[k as "name"]))].sort(cmp))
  ];
  // Dates are pairs of integers, not lexicographically ordered strings (the Python packer uses tuples).
  tables[5].sort((a, b) => { const x = String(a).split(",").map(Number), y = String(b).split(",").map(Number); return x[0] - y[0] || x[1] - y[1]; });
  if (!records.length || records.length > 8192 || tables.some((t, i) => t.length > [2048, 512, 256, 128, 128, 256][i])) throw new Error("This season does not fit the radio's catalogue format.");
  const ids = tables.map(t => new Map(t.map((v, i) => [v, i] as [string | number, number])));
  const chunks: Uint8Array[] = [], pool: number[] = [], strings = new Map<string, number>();
  const rows = new Uint8Array(records.length * 10), row = new DataView(rows.buffer);
  records.forEach((r, i) => {
    const word = BigInt(ids[0].get(r.f)!) | BigInt(r.a) << 11n | BigInt(r.b) << 22n |
      BigInt(ids[1].get(r.name)!) << 33n | BigInt(ids[2].get(r.lang)!) << 42n |
      BigInt(ids[3].get(r.country)!) << 50n | BigInt(ids[4].get(r.rule)!) << 57n;
    row.setBigUint64(i * 10, word, true); row.setUint16(i * 10 + 8, ids[5].get(r.dates)!, true);
  });
  chunks.push(rows);
  const freqs = new Uint8Array(tables[0].length * 3);
  tables[0].forEach((f, i) => { const n = Number(f); for (let j = 0; j < 3; j++) freqs[i * 3 + j] = n >> (j * 8) & 255; });
  chunks.push(freqs);
  for (const table of tables.slice(1, 5)) {
    const b = new Uint8Array(table.length * 2), v = new DataView(b.buffer);
    table.forEach((s, i) => {
      s = String(s);
      if (!strings.has(s)) { strings.set(s, pool.length); pool.push(...new TextEncoder().encode(s), 0); }
      v.setUint16(i * 2, strings.get(s)!, true);
    }); chunks.push(b);
  }
  const dates = new Uint8Array(tables[5].length * 4), dv = new DataView(dates.buffer);
  tables[5].forEach((s, i) => String(s).split(",").forEach((d, k) => dv.setUint16(i * 4 + k * 2, Number(d), true)));
  chunks.push(dates, Uint8Array.from(pool));
  const size = 64 + chunks.reduce((n, b) => n + b.length, 0);
  if (size + 32 > 0x18000 || pool.length > 65535) throw new Error("The catalogue exceeds its 96 KB flash region.");
  const out = new Uint8Array(size), h = new DataView(out.buffer);
  out.set(new TextEncoder().encode("HFBC")); h.setUint16(4, 1, true); h.setUint16(6, records.length, true);
  tables.forEach((t, i) => h.setUint16(8 + i * 2, t.length, true));
  let at = 64; chunks.forEach((b, i) => { h.setUint32(20 + i * 4, at, true); out.set(b, at); at += b.length; });
  out.set(new TextEncoder().encode(season), 52);
  const year = 2000 + Number(season.slice(1));
  const sunday = (y: number, month: number) => { const d = new Date(Date.UTC(y, month + 1, 0)); return d.getTime() / 1000 - d.getUTCDay() * 86400; };
  h.setUint32(56, season[0] === "A" ? sunday(year, 2) : sunday(year, 9), true);
  h.setUint32(60, season[0] === "A" ? sunday(year, 9) : sunday(year + 1, 2), true);
  return out;
}
function cmp(a: string | number, b: string | number) { return a < b ? -1 : a > b ? 1 : 0; }
function cmpDates(a: string, b: string) { const x = a.split(",").map(Number), y = b.split(",").map(Number); return x[0] - y[0] || x[1] - y[1]; }
