// Dipole API v1: 0x70 index1 discovery, index0 LP/Watch, optional index2 saved tuning intervals.
export const DIPOLE_RECORD = 0x70;
export const WATCH = ["Off", "A+B", "A+B+C", "A+B+C+Zone", "Zone only"];
export type Tuning = { hfRepeatMs: number; amDwellMs: number };
export type ReceivePrefs = { powerLine: boolean; amFast: boolean };
export type HfScopePrefs = { reserved:number[]; bars:number; stepKhz:number; settleMs:number };
export type SqlConfig = {
 profile:number; marginDb:number; stepDb:number; rssiHystDb:number;
 noiseOpen:number; noiseClose:number; ceiling:number; learnNoise:number;
 settleMs:number; openMs:number; closeMs:number; minOpenMs:number; learnMs:number;
};
export const SQL_FIELDS = [
 ["marginDb","Floor margin (dB)",0,20,1], ["stepDb","Level step (dB)",0,6,1],
 ["rssiHystDb","RSSI hysteresis (dB)",0,12,1], ["noiseOpen","Noise open",0,126,1],
 ["noiseClose","Noise close",1,127,1], ["ceiling","Noise ceiling",1,127,1],
 ["learnNoise","Learn noise",1,127,1], ["settleMs","Settle time (ms)",10,100,5],
 ["openMs","Open confirm (ms)",10,250,10], ["closeMs","Close confirm (ms)",10,500,10],
 ["minOpenMs","Minimum open (ms)",0,1000,10], ["learnMs","Learn time (ms)",100,10000,100],
] as const;
export type Custom = { watch: number; shortcuts: number[]; tuning?: Tuning; sql?:SqlConfig; method?:number; receive?:ReceivePrefs; hfScope?:HfScopePrefs; zoneStay?:boolean; scopeSql?:boolean };
export type Identity = { product: "dipole"; firmware: string; build: string; protocol: number; layout: number; state: number };
const text = new TextDecoder();
export function identity(b: Uint8Array): Identity {
  if (text.decode(b.subarray(0,4)) !== "DPI1") throw new Error("Unsupported Dipole discovery format");
  let at=4;
  const take=()=>{ const n=b[at++]; if(n===undefined || at+n>b.length) throw new Error("Truncated Dipole identity"); const s=text.decode(b.subarray(at,at+n)); at+=n; return s; };
  const product=take(),firmware=take(),build=take();
  if(product!=="dipole" || b.length!==at+5) throw new Error("Unsupported Dipole identity");
  return {product,firmware,build,protocol:b[at],layout:b[at+1],state:b[at+2]};
}
export function decode(b: Uint8Array): Custom {
  if(b.length!==25 || text.decode(b.subarray(0,4))!=="DPC1" || b[4]>4) throw new Error("Unsupported Dipole settings format");
  const s={watch:b[4],shortcuts:Array.from({length:10},(_,i)=>b[5+2*i]|b[6+2*i]<<8)};
  for(const c of s.shortcuts) pathOf(c);
  return s;
}
export function encode(s: Custom): Uint8Array {
  if(!Number.isInteger(s.watch)||s.watch<0||s.watch>4||s.shortcuts.length!==10) throw new Error("Invalid Dipole settings");
  const b=new Uint8Array(25);b.set([68,80,67,49,s.watch]);
  s.shortcuts.forEach((c,i)=>{pathOf(c);b[5+2*i]=c&255;b[6+2*i]=c>>8;});return b;
}
export function encodeTuning(t: Tuning): Uint8Array {
  if(!Number.isInteger(t.hfRepeatMs)||t.hfRepeatMs<30||t.hfRepeatMs>1000||t.hfRepeatMs%10!==0||!Number.isInteger(t.amDwellMs)||t.amDwellMs<10||t.amDwellMs>200||t.amDwellMs%5!==0)throw new Error("HF repeat must be 30–1000 ms in steps of 10; AM dwell must be 10–200 ms in steps of 5");
  return new Uint8Array([68,80,84,49,t.hfRepeatMs&255,t.hfRepeatMs>>8,t.amDwellMs]);
}
export function decodeTuning(b: Uint8Array): Tuning {
  if(b.length!==7||text.decode(b.subarray(0,4))!=="DPT1")throw new Error("Unsupported tuning settings format");
  const t={hfRepeatMs:b[4]|b[5]<<8,amDwellMs:b[6]};encodeTuning(t);return t;
}
export function encodeScopeAudio(squelch:boolean):Uint8Array {
 if(typeof squelch!=="boolean")throw new Error("Invalid scope Listen audio choice");
 return new Uint8Array([68,80,71,49,Number(squelch)]);
}
export function decodeScopeAudio(b:Uint8Array):boolean {
 if(b.length!==5||text.decode(b.subarray(0,4))!=="DPG1"||b[4]>1)throw new Error("Unsupported scope Listen audio format");
 return b[4]!==0;
}
export function encodeZoneAfterRx(stay:boolean):Uint8Array {
 if(typeof stay!=="boolean")throw new Error("Invalid Zone after RX choice");
 return new Uint8Array([68,80,90,49,Number(stay)]);
}
export function decodeZoneAfterRx(b:Uint8Array):boolean {
 if(b.length!==5||text.decode(b.subarray(0,4))!=="DPZ1"||b[4]>1)throw new Error("Unsupported Zone after RX format");
 return b[4]!==0;
}
export function encodeReceive(p:ReceivePrefs):Uint8Array {
 if(typeof p.powerLine!=="boolean"||typeof p.amFast!=="boolean")throw new Error("Invalid receive preferences");
 return new Uint8Array([68,80,82,49,Number(p.powerLine),Number(p.amFast)]);
}
export function decodeReceive(b:Uint8Array):ReceivePrefs {
 if(b.length!==6||text.decode(b.subarray(0,4))!=="DPR1"||b[4]>1||b[5]>1)throw new Error("Unsupported receive preferences format");
 return {powerLine:b[4]!==0,amFast:b[5]!==0};
}
export function encodeHfScope(p:HfScopePrefs):Uint8Array {
 if(!Array.isArray(p.reserved)||p.reserved.length!==7||p.reserved.some(v=>!Number.isInteger(v)||v<0||v>255))throw new Error("Invalid HF scope reserved bytes");
 if(![30,60,120].includes(p.bars)||!Number.isInteger(p.stepKhz)||p.stepKhz<1||p.stepKhz>500||!Number.isInteger(p.settleMs)||p.settleMs<10||p.settleMs>500)throw new Error("Invalid HF scope settings");
 const b=new Uint8Array(16);b.set([68,80,69,49,...p.reserved,p.bars]);
 const step=p.stepKhz*100;b[12]=step&255;b[13]=step>>8;b[14]=p.settleMs&255;b[15]=p.settleMs>>8;return b;
}
export function decodeHfScope(b:Uint8Array):HfScopePrefs {
 if(b.length!==16||text.decode(b.subarray(0,4))!=="DPE1")throw new Error("Unsupported HF scope format");
 const p={reserved:Array.from(b.subarray(4,11)),bars:b[11],stepKhz:(b[12]|b[13]<<8)/100,settleMs:b[14]|b[15]<<8};
 encodeHfScope(p);return p;
}
// Import the earlier optional record without interpreting its reserved prefix.
function legacyScope(p:{txModes:number[];txDepth:number;txSpan:number;hfBars:number;hfStepKhz:number;hfSettleMs:number}):HfScopePrefs {
 if(!p||!Array.isArray(p.txModes)||p.txModes.length!==4||p.txModes.some(v=>!Number.isInteger(v)||v<0||v>2)||!Number.isInteger(p.txDepth)||p.txDepth<10||p.txDepth>90||!Number.isInteger(p.txSpan)||p.txSpan<128||p.txSpan>2048)throw new Error("Invalid legacy optional settings");
 return decodeHfScope(encodeHfScope({reserved:[...p.txModes,p.txDepth,p.txSpan&255,p.txSpan>>8],bars:p.hfBars,stepKhz:p.hfStepKhz,settleMs:p.hfSettleMs}));
}
const sqlByteKeys = ["profile","marginDb","stepDb","rssiHystDb","noiseOpen","noiseClose","ceiling","learnNoise"] as const;
const sqlWordKeys = ["settleMs","openMs","closeMs","minOpenMs","learnMs"] as const;
export function encodeSql(c:SqlConfig):Uint8Array {
 if(!Number.isInteger(c.profile)||c.profile<0||c.profile>1)throw new Error("Invalid SQL profile");
 for(const [key,label,lo,hi,step] of SQL_FIELDS)if(!Number.isInteger(c[key])||c[key]<lo||c[key]>hi||c[key]%step!==0)throw new Error(`Invalid ${label}`);
 if(c.noiseOpen>=c.noiseClose||c.noiseClose>c.ceiling||c.learnNoise<c.noiseClose)throw new Error("Noise open must be below close; ceiling and learn noise must be at least close");
 const b=new Uint8Array(22);b.set([68,80,83,49]);sqlByteKeys.forEach((k,i)=>b[4+i]=c[k]);
 sqlWordKeys.forEach((k,i)=>{b[12+i*2]=c[k]&255;b[13+i*2]=c[k]>>8;});return b;
}
export function decodeSql(b:Uint8Array):SqlConfig {
 if(b.length!==22||text.decode(b.subarray(0,4))!=="DPS1")throw new Error("Unsupported SQL settings format");
 const c={} as SqlConfig;sqlByteKeys.forEach((k,i)=>c[k]=b[4+i]);sqlWordKeys.forEach((k,i)=>c[k]=b[12+i*2]|b[13+i*2]<<8);encodeSql(c);return c;
}
export function encodeMethod(method:number):Uint8Array {
 if(!Number.isInteger(method)||method<0||method>2)throw new Error("Invalid squelch method");
 return new Uint8Array([68,80,77,49,method]);
}
export function decodeMethod(b:Uint8Array):number {
 if(b.length!==5||text.decode(b.subarray(0,4))!=="DPM1")throw new Error("Unsupported squelch method format");
 encodeMethod(b[4]);return b[4];
}
export function pathOf(code:number): string {
  if(code===0)return "";
  const n=code>>>12,p=[code>>>8&15,code>>>4&15,code&15];
  if(!Number.isInteger(code)||code<0||code>65535||n<1||n>3||p.slice(n).some(x=>x!==0)||p.slice(0,n).some(x=>x>9))throw new Error("Invalid shortcut path");
  if(n===2&&p[0]===0)return p[1]===0?"quick":`${p[1]}`;
  if(p.slice(0,n).some(x=>x===0)&&!(n===1&&p[0]===0))throw new Error("Invalid shortcut path");
  const raw=`0${p.slice(0,n).join("")}`;
  if(/^017[1-7]$/.test(raw))return `095${raw[3]}`;
  if(/^01[89][1-9]$/.test(raw))return `095${raw[2]}${raw[3]}`;
  if(raw==="017")return "095";
  if(raw==="018"||raw==="019")return `095${raw[2]}`;
  return raw;
}
export function codeOf(path:string):number {
  let s=path.replace(/\s+/g,"").toLowerCase();if(!s)return 0;if(s==="quick")return 0x2000;
  if(/^095[89][1-9]$/.test(s))s=`01${s[3]}${s[4]}`;
  if(!/^0[0-9]{1,3}$/.test(s)&&! /^[1-9]$/.test(s))throw new Error("Use a full menu path such as 033, a quick setting 1-9, or leave blank for factory");
  const p=s[0]==="0"?[...s.slice(1)].map(Number):[0,Number(s)];
  const c=(p.length<<12)|p.reduce((v,d,i)=>v|(d<<(8-4*i)),0);pathOf(c);return c;
}
export function backup(s: Custom): string {encode(s);if(s.tuning)encodeTuning(s.tuning);if(s.receive)encodeReceive(s.receive);if(s.hfScope)encodeHfScope(s.hfScope);if(s.zoneStay!==undefined)encodeZoneAfterRx(s.zoneStay);if(s.scopeSql!==undefined)encodeScopeAudio(s.scopeSql);if(s.sql)encodeSql(s.sql);if(s.method!==undefined){encodeMethod(s.method);if(s.sql&&s.method!==0&&s.sql.profile!==s.method-1)throw new Error("SQL method and profile disagree");}return JSON.stringify({format:"dipole-custom-settings",version:s.scopeSql!==undefined?9:s.zoneStay!==undefined?8:s.hfScope?7:s.receive?5:s.method!==undefined?4:s.sql?3:s.tuning?2:1,saved:new Date().toISOString(),...s},null,2);}
export function restore(s:string): Custom {
 const f=JSON.parse(s);if(f?.format!=="dipole-custom-settings"||![1,2,3,4,5,6,7,8,9].includes(f.version)||!Array.isArray(f.shortcuts))throw new Error("Unsupported Dipole settings backup");
 const result:Custom={watch:f.watch,shortcuts:f.shortcuts};encode(result);
 if(f.version===2&&!f.tuning)throw new Error("Missing tuning intervals");
 if(f.version>=2&&f.tuning){encodeTuning(f.tuning);result.tuning={hfRepeatMs:f.tuning.hfRepeatMs,amDwellMs:f.tuning.amDwellMs};}
 if(f.version===3||f.sql){if(!f.sql)throw new Error("Missing SQL settings");result.sql=decodeSql(encodeSql(f.sql));}
 if(f.version===4||f.method!==undefined){result.method=decodeMethod(encodeMethod(f.method));if(result.sql&&result.method!==0&&result.sql.profile!==result.method-1)throw new Error("SQL method and profile disagree");}
 if(f.version===5&&!f.receive)throw new Error("Missing receive preferences");
 if(f.version>=5&&f.receive)result.receive=decodeReceive(encodeReceive(f.receive));
 if(f.version===6){if(!f.experiments)throw new Error("Missing legacy optional settings");result.hfScope=legacyScope(f.experiments);}
 if(f.version===7&&!f.hfScope)throw new Error("Missing HF scope settings");
 if(f.version>=7&&f.hfScope)result.hfScope=decodeHfScope(encodeHfScope(f.hfScope));
 if(f.version===8||f.version>=9&&f.zoneStay!==undefined)result.zoneStay=decodeZoneAfterRx(encodeZoneAfterRx(f.zoneStay));
 if(f.version>=9)result.scopeSql=decodeScopeAudio(encodeScopeAudio(f.scopeSql));return result;
}
