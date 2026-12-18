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
  assert.equal(v.getUint16(6, true), 3);
  assert.equal(v.getUint16(8, true), 3);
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
  assert.equal(new DataView(b.buffer).getUint16(6, true), 3);
  const a = packHfStations(csv, "A27");
  assert.equal(new DataView(a.buffer).getUint16(6, true), 4);
  const dated = packHfStations(csv.replaceAll(";;1;;;", ";;1;0109;3110;"), "B26");
  assert.deepEqual(dated, b, "permanent-service dates do not limit validity");
});

test("transmitter mapping uses the relay site and leaves conflicting locations unknown",()=>{
  const raw="kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop;\n"+
    "6000;0000-2400;;TST;Sample;E;Eu;a;1;;;\n6000;0000-2400;;TST;Sample;E;Eu;b;1;;;\n"+
    "7000;0000-2400;;TST;Other;E;Eu;/RLY-r;1;;;\n";
  const b=packHfStations(raw,"B26",{"TST/a":[100000000,200000000],"TST/b":[110000000,210000000],"RLY/r":[300000000,400000000]});
  const v=new DataView(b.buffer),f=b.length-16,at=v.getUint32(f+4,true);
  assert.equal(v.getUint16(6,true),2);
  assert.equal(b[55],1);
  assert.equal(new TextDecoder().decode(b.slice(f,f+4)),"HFGL");
  assert.equal(v.getUint16(f+8,true),1);
  assert.equal(v.getInt32(at,true),300000000);
  assert.equal(v.getInt32(at+4,true),400000000);
  assert.equal(b[at+8],2,"first programme unlocated; second points at the relay");
});

test("a larger season keeps all programmes when only some optional coordinates fit",()=>{
  const sites:Record<string,number[]>={},rows:string[]=[];
  const hhmm=(n:number)=>String(Math.floor(n/60)).padStart(2,"0")+String(n%60).padStart(2,"0");
  for(let i=0;i<7600;i++) {
    sites[`TST/a${i}`]=[100000000+i*10000,200000000];
    rows.push(`6000;${hhmm(i%1440)}-${hhmm(i%1440+1)};;TST;Sample ${Math.floor(i/1440)};E;Eu;a${i};1;;;`);
  }
  const b=packHfStations("kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop;\n"+rows.join("\n"),"B26",sites);
  const v=new DataView(b.buffer);
  assert.equal(v.getUint16(6,true),7600);
  assert.ok(b.length+32<=0x18000);
  assert.ok(v.getUint16(b.length-8,true)>0&&v.getUint16(b.length-8,true)<7600);
});

test("all utility categories and entries without a language are retained with mode and weekdays",()=>{
  const header="kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop;\n";
  const raw=header+["","-CW","-HF","-TY","-TS","-MX"].map((c,i)=>`${4000+i};1000-1200;Mo,We;TST;Service ${i};${c};Eu;;1;;;`).join("\n");
  const b=packHfStations(raw,"B26");
  assert.equal(new DataView(b.buffer).getUint16(6,true),6);
  assert.equal(b[4],2);
  const pool=new TextDecoder().decode(b);
  assert.ok(pool.includes("Mo,We|CW\0"));assert.ok(pool.includes("Mo,We|USB\0"));
  const buzzer=packHfStations(header+"4625;0000-2400;;RUS;The Buzzer;;RUS;B2;1;;;\n","B26");
  assert.ok(new TextDecoder().decode(buzzer).includes("UVB-76 / The Buzzer\0"));
});

test("overlapping and adjacent programmes become one window, preserving overnight anchors and other frequencies",()=>{
  const header="kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop;\n";
  const raw=header+[[6000,"2300-0100"],[6000,"2330-0200"],[6000,"2200-2300"],[6000,"1000-1100"],[7000,"2300-0100"]].map(([f,t])=>`${f};${t};;TST;Sample;E;Eu;;1;;;`).join("\n");
  const b=packHfStations(raw,"B26"),v=new DataView(b.buffer),at=v.getUint32(24,true),rows:number[][]=[];
  assert.equal(v.getUint16(6,true),3);
  for(let i=0;i<3;i++) {const w=v.getBigUint64(64+i*8,true),p=at+Number(w&2047n)*3;rows.push([b[p]|b[p+1]<<8|b[p+2]<<16,Number(w>>11n&2047n),Number(w>>22n&2047n)]);}
  assert.deepEqual(rows,[[600000,600,660],[600000,1320,120],[700000,1380,60]]);
  const weekdays=header+"6000;2300-0100;Mo;TST;Sample;E;Eu;;1;;;\n6000;0000-0200;Mo;TST;Sample;E;Eu;;1;;;\n";
  assert.equal(new DataView(packHfStations(weekdays,"B26").buffer).getUint16(6,true),2);
});
test("different programme languages, weekdays, validity dates, modes and transmitters remain distinct",()=>{
  const header="kHz;Time(UTC);Days;ITU;Station;Lng;Target;Remarks;P;Start;Stop;\n";
  const base="6000;1000-1200;Mo;TST;Sample;E;Eu;a;1;;;\n";
  for(const [lang,rule,site,kind,start,end] of [["E","Tu","a",1,"",""],["S","Mo","a",1,"",""],["E","USB","a",1,"",""],["E","Mo","a",6,"0111","3011"],["E","Mo","b",1,"",""]]){
    const csv=header+base+`6000;1100-1300;${rule};TST;Sample;${lang};Eu;${site};${kind};${start};${end};\n`;
    const b=packHfStations(csv,"B26",{"TST/a":[100000000,200000000],"TST/b":[110000000,200000000]});
    assert.equal(new DataView(b.buffer).getUint16(6,true),2);
  }
});
