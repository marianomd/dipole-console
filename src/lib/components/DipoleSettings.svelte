<script lang="ts">
 import {dipole} from "../dipole.svelte";
 import {radio} from "../radio.svelte";
 import {WATCH,pathOf,codeOf,SQL_FIELDS} from "../dipole";
 let paths=$state<string[]>([]),opened=false;
 $effect(()=>{if(dipole.value)paths=dipole.value.shortcuts.map(pathOf);});
 $effect(()=>{if(radio.phase==="connected"&&!opened){opened=true;void dipole.read();}if(radio.phase!=="connected")opened=false;});
 function methodChange(value:string){if(!dipole.value)return;const m=Number(value);dipole.value.method=m;if(m!==0&&dipole.value.sql)dipole.value.sql.profile=m-1;}
 function change(i:number,s:string){paths[i]=s;try{if(dipole.value)dipole.value.shortcuts[i]=codeOf(s);dipole.error="";}catch(e){dipole.error=(e as Error).message;}}
</script>
<section class="custom" aria-label="Dipole custom settings">
 <h2>Dipole settings</h2>
 <p>Full menu path: 033 = HF mode; 0167 = Skip toggle on Home. Quick settings: 1–9. Blank restores the factory action.</p>
 <button class="btn" disabled={dipole.busy||radio.phase!=="connected"||!!radio.busy} onclick={()=>dipole.read()}>Read Dipole settings</button>
 {#if dipole.identity}<p>Dipole {dipole.identity.firmware} · build {dipole.identity.build}</p>{/if}
 {#if dipole.value}
  <label>Watch <select aria-label="Dipole Watch" bind:value={dipole.value.watch} disabled={dipole.busy}>{#each WATCH as name,i}<option value={i}>{name}</option>{/each}</select></label>
  {#if dipole.value.zoneStay!==undefined}
   <label>Zone after RX<select aria-label="Zone after RX" bind:value={dipole.value.zoneStay} disabled={dipole.busy}><option value={false}>Return</option><option value={true}>Stay</option></select></label>
   <p>After a Zone Watch reception, return to the original channel or keep the heard channel selected. Watch continues.</p>
  {/if}
  {#if dipole.value.tuning}
   <div class="keys">
    <label>HF arrow repeat (ms)<input type="number" min="30" max="1000" step="10" bind:value={dipole.value.tuning.hfRepeatMs} disabled={dipole.busy}/></label>
    <label>AM dwell (ms)<input type="number" min="10" max="200" step="5" bind:value={dipole.value.tuning.amDwellMs} disabled={dipole.busy}/></label>
   </div>
  {/if}
  {#if dipole.value.receive}
   <fieldset><legend>Receive preferences</legend>
    <label>AM scan<select aria-label="AM scan" bind:value={dipole.value.receive.amFast} disabled={dipole.busy}><option value={false}>Normal</option><option value={true}>Fast</option></select></label>
    <p>Fast rejects clearly weak AM frequencies early. Possible signals keep full dwell and squelch confirmation; compare weak and short calls before relying on it.</p>
    <label>HF AC filter<select aria-label="HF AC filter" bind:value={dipole.value.receive.powerLine} disabled={dipole.busy}><option value={false}>Off</option><option value={true}>On</option></select></label>
    <p>100 Hz audio high-pass on SI4732 AM. In HF: hold 8 toggles it; SIDE1 + knob adjusts SSB/CW BFO and hold 2 resets BFO.</p>
   </fieldset>
  {/if}
  {#if dipole.value.scopeSql!==undefined}
   <fieldset><legend>Band scope</legend>
    <label>Listen audio<select aria-label="Scope Listen audio" bind:value={dipole.value.scopeSql} disabled={dipole.busy}><option value={false}>Open</option><option value={true}>Squelch</option></select></label>
    <p>Open: manual Listen plays all audio; automatic Listen follows the red line. Squelch: both use the selected receiver squelch method and level.</p>
   </fieldset>
  {/if}
  {#if dipole.value.hfScope}
   <fieldset><legend>HF scope</legend>
    <p>A sequential SI4732 sweep. Sweep is muted; stop to listen. The SSB patch stays loaded.</p>
    <div class="keys">
     <label>Bars<select aria-label="HF scope bars" bind:value={dipole.value.hfScope.bars} disabled={dipole.busy}>{#each [30,60,120] as bars}<option value={bars}>{bars}</option>{/each}</select></label>
     <label>Step (kHz)<input aria-label="HF scope step" type="number" min="1" max="500" bind:value={dipole.value.hfScope.stepKhz} disabled={dipole.busy}/></label>
     <label>Extra settle (ms)<input aria-label="HF scope settle" type="number" min="10" max="500" step="5" bind:value={dipole.value.hfScope.settleMs} disabled={dipole.busy}/></label>
    </div>
   </fieldset>
  {/if}
  {#if dipole.value.sql}
   <fieldset>
    <legend>Squelch</legend>
    <p>For fixed AM/FM, Watch and scan. Adaptive learns the noise floor in RAM; signals and monitor freeze learning. Learned floors are not included in backups.</p>
    {#if dipole.value.method!==undefined}
     <label>Method<select value={dipole.value.method} onchange={e=>methodChange(e.currentTarget.value)} disabled={dipole.busy}><option value={0}>Chip</option><option value={1}>Calibrated</option><option value={2}>Adaptive</option></select></label>
    {:else}
     <p>This firmware uses the separate Chip/Software selector at MENU 0 9 5.</p>
     <label>SQL profile<select bind:value={dipole.value.sql.profile} disabled={dipole.busy}><option value={0}>Calibrated</option><option value={1}>Adaptive</option></select></label>
    {/if}
    {#if dipole.value.method!==undefined?dipole.value.method!==2:dipole.value.sql.profile!==1}<p>Select Adaptive to edit its parameters.</p>{/if}
    <fieldset disabled={dipole.busy||(dipole.value.method!==undefined?dipole.value.method!==2:dipole.value.sql.profile!==1)}>
    <legend>Adaptive parameters</legend>
    <div class="keys">{#each SQL_FIELDS as [key,label,min,max,step]}<label>{label}<input type="number" {min} {max} {step} bind:value={dipole.value.sql[key]} disabled={dipole.busy}/></label>{/each}</div>
    </fieldset>
   </fieldset>
  {/if}
  <div class="keys">{#each paths as path,i}<label>LP{i}<input aria-label={`LP${i} menu path`} value={path} placeholder="Factory" disabled={dipole.busy} oninput={e=>change(i,e.currentTarget.value)}/></label>{/each}</div>
  <button class="btn primary" disabled={dipole.busy||!!dipole.error||!dipole.dirty||radio.phase!=="connected"||!!radio.busy} onclick={()=>dipole.write()}>Back up and write Dipole settings</button>
 {/if}
 {#if dipole.error}<div class="banner">{dipole.error}</div>{/if}
 {#if dipole.note}<p aria-live="polite">{dipole.note}</p>{/if}
</section>
<style>fieldset:disabled{opacity:.45}.custom{padding:16px;border:1px solid var(--line);border-radius:8px;background:var(--surface)}h2{font-size:18px;margin-top:0}.keys{display:grid;grid-template-columns:repeat(5,minmax(90px,1fr));gap:12px;margin:16px 0}label{display:flex;flex-direction:column;gap:6px}input,select{padding:8px;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:4px}p{color:var(--sub);font-size:13px}@media(max-width:900px){.keys{grid-template-columns:repeat(2,minmax(90px,1fr))}}</style>
