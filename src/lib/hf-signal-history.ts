import type {Ui} from "./core";

export type HfSignalHistory = {
  x:number; y:number; w:number; h:number; fg:number; bg:number; axis:number; columns:number[];
};

/** The radio's existing RF history, not a second sampler in Console. One complete line also fits BLE. */
export function hfSignalHistory(ui:Ui):HfSignalHistory|null {
  if(!["HfStations","Hf"].includes(ui.screen?.id ?? ""))return null;
  const line=ui.other.find(l=>l.kind==="hfrf");
  if(!line)return null;
  const k=line.kv;
  const fields=["x","y","w","h","n","fg","bg","axis","freq","mode"].map(key=>Number(k[key]));
  if(fields.some(v=>!Number.isInteger(v)))return null;
  const [x,y,w,h,n,fg,bg,axis,freq,mode]=fields;
  if(x<0||y<20||w<1||w>120||h<2||h>120||x+w>240||y+h>300||n<0||n>w||freq<15000||freq>=6400000||mode<0||mode>5)return null;
  if([fg,bg,axis].some(c=>c<0||c>65535))return null;
  const data=String(k.data??"");
  if(!/^p[0-9a-m]*$/i.test(data)||data.length!==n+1)return null;
  const samples=[...data.slice(1)].map(c=>parseInt(c,32));
  if(samples.some(v=>v>=h))return null;
  const receiver=ui.other.find(l=>l.kind==="hf");
  if(receiver?.kv.freq!==undefined&&Math.round(Number(receiver.kv.freq)*100000)!==freq)return null;
  const names=["FM","NFM","AM","USB","LSB","CW"];
  if(receiver?.kv.mode!==undefined&&String(receiver.kv.mode)!==names[mode])return null;
  return {x,y,w,h,fg,bg,axis,columns:[...Array(w-n).fill(0),...samples]};
}
