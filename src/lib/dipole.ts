// Dipole API v1: 0x70 index1 discovery, index0 LP/Watch, optional index2 saved tuning intervals.
export const DIPOLE_RECORD = 0x70;
export const WATCH = ["Off", "A+B", "A+B+C", "A+B+C+Zone", "Zone only"];
export type Tuning = { hfRepeatMs: number; amDwellMs: number };
export type Custom = { watch: number; shortcuts: number[]; tuning?: Tuning };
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
export function pathOf(code:number): string {
  if(code===0)return "";
  const n=code>>>12,p=[code>>>8&15,code>>>4&15,code&15];
  if(!Number.isInteger(code)||code<0||code>65535||n<1||n>3||p.slice(n).some(x=>x!==0)||p.slice(0,n).some(x=>x>9))throw new Error("Invalid shortcut path");
  if(n===2&&p[0]===0)return p[1]===0?"quick":`${p[1]}`;
  if(p.slice(0,n).some(x=>x===0)&&!(n===1&&p[0]===0))throw new Error("Invalid shortcut path");
  return `0${p.slice(0,n).join("")}`;
}
export function codeOf(path:string):number {
  const s=path.replace(/\s+/g,"").toLowerCase();if(!s)return 0;if(s==="quick")return 0x2000;
  if(!/^0[0-9]{1,3}$/.test(s)&&! /^[1-9]$/.test(s))throw new Error("Use a full menu path such as 033, a quick setting 1-9, or leave blank for factory");
  const p=s[0]==="0"?[...s.slice(1)].map(Number):[0,Number(s)];
  const c=(p.length<<12)|p.reduce((v,d,i)=>v|(d<<(8-4*i)),0);pathOf(c);return c;
}
export function backup(s: Custom): string {encode(s);if(s.tuning)encodeTuning(s.tuning);return JSON.stringify({format:"dipole-custom-settings",version:s.tuning?2:1,saved:new Date().toISOString(),...s},null,2);}
export function restore(s:string): Custom {
 const f=JSON.parse(s);if(f?.format!=="dipole-custom-settings"||![1,2].includes(f.version)||!Array.isArray(f.shortcuts))throw new Error("Unsupported Dipole settings backup");
 const result:Custom={watch:f.watch,shortcuts:f.shortcuts};encode(result);
 if(f.version===2){if(!f.tuning)throw new Error("Missing tuning intervals");encodeTuning(f.tuning);result.tuning={hfRepeatMs:f.tuning.hfRepeatMs,amDwellMs:f.tuning.amDwellMs};}return result;
}
