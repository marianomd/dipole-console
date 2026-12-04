import type {Ui} from "./core";

/** The device sends only its current sweep. History lives in Console, including over BLE. */
export class ScopeWaterfall {
 private axis="";
 private seq=-1;
 private rows:number[][]=[];
 update(ui:Ui):number[][] {
  const chunks=ui.other.filter(l=>l.kind==="scopewf");
  if(ui.screen?.id!=="Scope"||!chunks.length){this.axis="";this.seq=-1;return this.rows=[];}
  const a=chunks[0].kv,n=Number(a.n),seq=Number(a.seq);
  if(![30,60,120].includes(n)||!Number.isInteger(seq)||seq<0||seq>255)return this.rows;
  const axis=[a.centre,a.step,a.n,a.hf,a.theme].join(":"),samples=new Array<number>(n),seen=new Set<number>();
  for(const {kv:c} of chunks){
   if([c.centre,c.step,c.n,c.hf,c.theme].join(":")!==axis||c.seq!==a.seq)return this.rows;
   const start=Number(c.start),encoded=String(c.data??""),data=encoded.slice(1);
   if(!encoded.startsWith("c"))return this.rows;
   if(!Number.isInteger(start)||start<0||start>=n||!/^([0-9a-f]{4}){1,40}$/i.test(data)||start+data.length/4>n)return this.rows;
   for(let j=0;j<data.length/4;j++){if(seen.has(start+j))return this.rows;seen.add(start+j);samples[start+j]=parseInt(data.slice(j*4,j*4+4),16);}
  }
  if(seen.size!==n)return this.rows;
  if(axis!==this.axis){this.axis=axis;this.seq=-1;this.rows=[];}
  if(seq===this.seq)return this.rows;
  this.seq=seq;
  return this.rows=[samples,...this.rows].slice(0,26);
 }
}
