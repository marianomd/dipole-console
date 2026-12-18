/** EiBi season CSV -> the same compact, offline catalogue as tools/mkstations.py. */
import transmitterSites from "../../../ferrite/assets/hf-transmitter-sites.json" with { type: "json" };
import serviceHints from "../../../ferrite/assets/hf-station-services.json" with { type: "json" };
const services: Record<string, {mode: string; name?: string; language?: string}> = serviceHints.services;

type Sites = Readonly<Record<string, readonly number[]>>;

export function hfSeason(now = new Date()): string {
  const year = now.getUTCFullYear();
  const sunday = (month: number) => { const d = new Date(Date.UTC(year, month + 1, 0)); return d.getTime() - d.getUTCDay() * 86400000; };
  return now.getTime() >= sunday(9) ? `B${year % 100}` : now.getTime() >= sunday(2) ? `A${year % 100}` : `B${(year - 1) % 100}`;
}
export function packHfStations(csv: string, season: string, sites: Sites = transmitterSites): Uint8Array {
  season = season.trim().toUpperCase();
  if (!/^[AB]\d{2}$/.test(season)) throw new Error("Season must be A26, B26, etc.");
  const ascii = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").trim();
  const records: { f: number; a: number; b: number; name: string; lang: string; country: string; rule: string; dates: string; site: string | null }[] = [];
  const lines = csv.replace(/\r/g, "").split("\n").filter(Boolean);
  if (!lines[0]?.startsWith("kHz")) throw new Error("Choose an EiBi sked-*.csv file.");
  const seen = new Map<string, typeof records[number]>();
  for (const line of lines.slice(1)) {
    const r = line.split(";");
    const f = Math.round(Number(r[0]) * 100);
    if (r.length < 11 || !Number.isFinite(f) || f < 160000 || f >= 3000000) continue;
    const persistence = Number(r[8] || 0) % 90;
    if (persistence === 8 || persistence === 4 && season[0] !== "B" || persistence === 5 && season[0] !== "A") continue;
    const times = /^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(r[1]);
    if (!times) continue;
    const a = Number(times[1]) * 60 + Number(times[2]), b = Number(times[3]) * 60 + Number(times[4]);
    if (a >= 1440 || b > 1440 || Number(times[2]) >= 60 || Number(times[4]) >= 60) continue;
    const hint = services[r[4]];
    const mode = ["USB","LSB"].includes(r[2]) ? r[2] : hint?.mode
      || (r[5] === "-CW" ? "CW" : ["-TY","-HF"].includes(r[5]) || r[4].includes("Fax") ? "USB" : "");
    const rule = !mode || r[2] === mode ? r[2] : `${r[2]}|${mode}`;
    const v = { f, a, b, name: ascii(hint?.name ?? r[4]), lang: ascii(hint?.language ?? r[5]), country: ascii(r[3]), rule: ascii(rule),
      dates: persistence === 6 ? [9, 10].map(i => Number(/^\d*/.exec(r[i])?.[0] || 0)).join(",") : "0,0" };
    const key = JSON.stringify(v), code = r[7].trim();
    const relay = code.startsWith("/") ? code.slice(1).split(/-(.*)/s) : null;
    const location = sites[relay ? `${relay[0]}/${relay[1] || ""}` : `${r[3]}/${code}`];
    const site = location?.length === 2 && location.every(Number.isInteger)
      && Math.abs(location[0]) <= 900000000 && Math.abs(location[1]) <= 1800000000 ? location.join(",") : null;
    const previous = seen.get(key);
    if (previous) { if (previous.site !== site) previous.site = null; }
    else { const row = {...v,site}; seen.set(key,row); records.push(row); }
  }
  // Equal services keep disjoint calendars, sites and windows; only continuous overlap is redundant.
  const groups = new Map<string, typeof records>();
  for(const r of records) {
    const key=JSON.stringify([r.f,r.name,r.lang,r.country,r.rule,r.dates,r.site]);
    const rows=groups.get(key); if(rows) rows.push(r); else groups.set(key,[r]);
  }
  records.length=0;
  const merged = new Map<string, typeof records[number]>();
  for(const rows of groups.values()) {
    rows.sort((a,b)=>a.a-b.a||a.b-b.b);
    let current={...rows[0]},end=current.b+(current.b<=current.a?1440:0);
    const keep=()=>{
      const row={...current,b:end<=1440?end:end%1440};
      const key=JSON.stringify({...row,site:null}),previous=merged.get(key);
      if(previous) {if(previous.site!==row.site) previous.site=null;}
      else {merged.set(key,row);records.push(row);}
    };
    for(const r of rows.slice(1)) {
      const finish=r.b+(r.b<=r.a?1440:0);
      if(r.a<=end&&Math.max(end,finish)-current.a<=1440) end=Math.max(end,finish);
      else {keep();current={...r};end=finish;}
    }
    keep();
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
  const dateBits = Math.ceil(Math.log2(tables[5].length));
  const rows = new Uint8Array(records.length * 8 + Math.ceil(records.length * dateBits / 8)), row = new DataView(rows.buffer);
  records.forEach((r, i) => {
    const word = BigInt(ids[0].get(r.f)!) | BigInt(r.a) << 11n | BigInt(r.b) << 22n |
      BigInt(ids[1].get(r.name)!) << 33n | BigInt(ids[2].get(r.lang)!) << 42n |
      BigInt(ids[3].get(r.country)!) << 50n | BigInt(ids[4].get(r.rule)!) << 57n;
    row.setBigUint64(i * 8, word, true);
    const dates = ids[5].get(r.dates)!;
    for(let bit=0;bit<dateBits;bit++) if(dates & 1<<bit) rows[records.length*8+((i*dateBits+bit)>>3)] |= 1<<((i*dateBits+bit)&7);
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
  const baseSize = 64 + chunks.reduce((n, b) => n + b.length, 0);
  const comparePosition = (a:string,b:string)=>{const x=a.split(",").map(Number),y=b.split(",").map(Number);return x[0]-y[0]||x[1]-y[1];};
  const frequency = new Map<string,number>();
  records.forEach(r=>{if(r.site!==null) frequency.set(r.site,(frequency.get(r.site)||0)+1);});
  const ranked = [...frequency.keys()].sort((a,b)=>frequency.get(b)!-frequency.get(a)!||comparePosition(a,b));
  let kept = ranked.length;
  while(kept && baseSize+kept*8+Math.ceil(records.length*(Math.floor(Math.log2(kept))+1)/8)+16+32>0x18000) kept--;
  const coordinates = ranked.slice(0,kept).sort(comparePosition);
  if (coordinates.length) {
    const ids = new Map(coordinates.map((p,i)=>[p,i+1]));
    const bits = Math.floor(Math.log2(coordinates.length)) + 1;
    const positions = new Uint8Array(coordinates.length*8), pv = new DataView(positions.buffer);
    coordinates.forEach((p,i)=>p.split(",").forEach((angle,j)=>pv.setInt32(i*8+j*4,Number(angle),true)));
    const mapping = new Uint8Array(Math.ceil(records.length*bits/8));
    records.forEach((r,i)=>{
      const id = r.site===null ? 0 : ids.get(r.site)||0;
      for(let bit=0;bit<bits;bit++) if(id & 1<<bit) mapping[(i*bits+bit)>>3] |= 1<<((i*bits+bit)&7);
    });
    const footer = new Uint8Array(16), fv = new DataView(footer.buffer);
    footer.set(new TextEncoder().encode("HFGL")); fv.setUint32(4,baseSize,true); fv.setUint16(8,coordinates.length,true);
    footer[10]=1; footer[11]=bits; fv.setUint16(12,mapping.length,true);
    chunks.push(positions,mapping,footer);
  }
  const size = 64 + chunks.reduce((n, b) => n + b.length, 0);
  if (size + 32 > 0x18000 || pool.length > 65535) throw new Error("The catalogue exceeds its 96 KB flash region.");
  const out = new Uint8Array(size), h = new DataView(out.buffer);
  out.set(new TextEncoder().encode("HFBC")); h.setUint16(4, 2, true); h.setUint16(6, records.length, true);
  tables.forEach((t, i) => h.setUint16(8 + i * 2, t.length, true));
  let at = 64; chunks.forEach((b, i) => { if(i<8) h.setUint32(20 + i * 4, at, true); out.set(b, at); at += b.length; });
  out.set(new TextEncoder().encode(season), 52);
  if(coordinates.length) out[55]=1; // the season's reserved byte marks the optional coordinate trailer
  const year = 2000 + Number(season.slice(1));
  const sunday = (y: number, month: number) => { const d = new Date(Date.UTC(y, month + 1, 0)); return d.getTime() / 1000 - d.getUTCDay() * 86400; };
  h.setUint32(56, season[0] === "A" ? sunday(year, 2) : sunday(year, 9), true);
  h.setUint32(60, season[0] === "A" ? sunday(year, 9) : sunday(year + 1, 2), true);
  return out;
}
function cmp(a: string | number, b: string | number) { return a < b ? -1 : a > b ? 1 : 0; }
function cmpDates(a: string, b: string) { const x = a.split(",").map(Number), y = b.split(",").map(Number); return x[0] - y[0] || x[1] - y[1]; }
