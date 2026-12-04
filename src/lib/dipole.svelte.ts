import { radio } from "./radio.svelte";
import { P } from "./core";
import { RadioError } from "./link";
import { saveAs } from "./download";
import { DIPOLE_RECORD, identity, decode, encode, decodeTuning, encodeTuning, decodeReceive, encodeReceive, decodeHfScope, encodeHfScope, decodeZoneAfterRx, encodeZoneAfterRx, decodeScopeAudio, encodeScopeAudio, decodeSql, encodeSql, decodeMethod, encodeMethod, backup, restore, type Custom, type Identity } from "./dipole";

export async function readCustom(): Promise<Custom | null> {
  const link=radio.connectedLink;if(!link)throw new Error("Connect to the radio first");
  try {
    const b=await link.readRecord(DIPOLE_RECORD,0);if(!b)return null;const result=decode(b);
    try{const t=await link.readRecord(DIPOLE_RECORD,2);if(t)result.tuning=decodeTuning(t);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    try{const s=await link.readRecord(DIPOLE_RECORD,3);if(s)result.sql=decodeSql(s);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    try{const m=await link.readRecord(DIPOLE_RECORD,4);if(m)result.method=decodeMethod(m);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    try{const p=await link.readRecord(DIPOLE_RECORD,5);if(p)result.receive=decodeReceive(p);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    try{const p=await link.readRecord(DIPOLE_RECORD,6);if(p)result.hfScope=decodeHfScope(p);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    try{const p=await link.readRecord(DIPOLE_RECORD,7);if(p)result.zoneStay=decodeZoneAfterRx(p);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    try{const p=await link.readRecord(DIPOLE_RECORD,8);if(p)result.scopeSql=decodeScopeAudio(p);}
    catch(e){if(!(e instanceof RadioError&&[2,3].includes(e.status)))throw e;}
    return result;
  }
  catch(e){ if(e instanceof RadioError && [2,3].includes(e.status))return null;throw e; }
}
class DipoleSettings {
  value=$state<Custom|null>(null);base=$state<Custom|null>(null);identity=$state<Identity|null>(null);
  busy=$state(false);error=$state("");note=$state("");
  get dirty(){return JSON.stringify(this.value)!==JSON.stringify(this.base);}
  async read(){this.busy=true;this.error="";try{
    const link=radio.connectedLink;if(!link)throw new Error("Connect to the radio first");
    const b=await link.readRecord(DIPOLE_RECORD,1);if(!b)throw new Error("Dipole API not available on this firmware");
    this.identity=identity(b);const v=await readCustom();this.base=v;this.value=v?structuredClone(v):null;
    this.note="Read from radio";
  }catch(e){this.error=(e as Error).message;}finally{this.busy=false;}}
  load(s:string){try{this.value=restore(s);this.note="Opened file; changes are not written";this.error="";return true;}catch(e){this.error=(e as Error).message;return false;}}
  text(){return this.value?backup(this.value):null;}
  async write(){this.busy=true;this.error="";radio.busy="Writing Dipole settings";try{
    const link=radio.connectedLink;if(!link||!this.value)throw new Error("Read Dipole settings first");
    const id=await link.readRecord(DIPOLE_RECORD,1);if(!id)throw new Error("Dipole API not available");identity(id);
    const before=await readCustom();if(!before)throw new Error("Dipole settings unavailable");
    const want=encode(this.value);
    const method=this.value.method===undefined?null:encodeMethod(this.value.method);
    if(method&&before.method===undefined)throw new Error("This firmware does not support the unified squelch selector");
    if(this.value.sql&&this.value.method!==undefined&&this.value.method!==0&&this.value.sql.profile!==this.value.method-1)throw new Error("SQL method and profile disagree");
    const sql=this.value.sql?encodeSql(this.value.sql):null;
    if(sql&&!before.sql)throw new Error("This firmware does not support adaptive SQL settings");
    const tuning=this.value.tuning?encodeTuning(this.value.tuning):null;
    if(tuning&&!before.tuning)throw new Error("This firmware does not support saved tuning intervals");
    const receive=this.value.receive?encodeReceive(this.value.receive):null;
    if(receive&&!before.receive)throw new Error("This firmware does not support receive preferences");
    const hfScope=this.value.hfScope?encodeHfScope(this.value.hfScope):null;
    if(hfScope&&!before.hfScope)throw new Error("This firmware does not support HF scope settings");
    const zoneAfterRx=this.value.zoneStay===undefined?null:encodeZoneAfterRx(this.value.zoneStay);
    if(zoneAfterRx&&before.zoneStay===undefined)throw new Error("This firmware does not support Zone after RX");
    const scopeAudio=this.value.scopeSql===undefined?null:encodeScopeAudio(this.value.scopeSql);
    if(scopeAudio&&before.scopeSql===undefined)throw new Error("This firmware does not support scope Listen audio selection");
    const saved=await saveAs(`dipole-custom-backup-${Date.now()}.json`,new Blob([backup(before)],{type:"application/json"}));
    if(!saved){this.note="Cancelled; radio unchanged";return;}
    if(sql)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,3,0,0,0,sql.length,0,...sql]));
    if(method)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,4,0,0,0,method.length,0,...method]));
    if(tuning)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,2,0,0,0,tuning.length,0,...tuning]));
    if(receive)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,5,0,0,0,receive.length,0,...receive]));
    if(hfScope)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,6,0,0,0,hfScope.length,0,...hfScope]));
    if(zoneAfterRx)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,7,0,0,0,zoneAfterRx.length,0,...zoneAfterRx]));
    if(scopeAudio)await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,8,0,0,0,scopeAudio.length,0,...scopeAudio]));
    await link.ok(P.msg.WRITE,new Uint8Array([DIPOLE_RECORD,0,0,0,0,want.length,0,...want]));
    const back=await readCustom();if(!back||!encode(back).every((x,i)=>x===want[i]))throw new Error("Readback differs; keep the backup");
    if(tuning&&(!back.tuning||!encodeTuning(back.tuning).every((x,i)=>x===tuning[i])))throw new Error("Timing readback differs; keep the backup");
    if(sql&&(!back.sql||!encodeSql(back.sql).every((x,i)=>x===sql[i])))throw new Error("SQL readback differs; keep the backup");
    if(method&&back.method!==this.value.method)throw new Error("Method readback differs; keep the backup");
    if(receive&&(!back.receive||!encodeReceive(back.receive).every((x,i)=>x===receive[i])))throw new Error("Receive preferences readback differs; keep the backup");
    if(hfScope&&(!back.hfScope||!encodeHfScope(back.hfScope).every((x,i)=>x===hfScope[i])))throw new Error("HF scope readback differs; keep the backup");
    if(zoneAfterRx&&back.zoneStay!==this.value.zoneStay)throw new Error("Zone after RX readback differs; keep the backup");
    if(scopeAudio&&back.scopeSql!==this.value.scopeSql)throw new Error("Scope Listen audio readback differs; keep the backup");
    this.base=back;this.value=structuredClone(back);this.note="Written and readback verified";
  }catch(e){this.error=(e as Error).message;}finally{this.busy=false;radio.busy="";}}
}
export const dipole = new DipoleSettings();
