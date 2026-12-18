<script lang="ts">
  import { radio } from "../radio.svelte";
  import { FfwFile, loadCore } from "../core";
  import { writeParts } from "../parts";
  import { packHfStations, hfSeason } from "../hfStations";

  let input: HTMLInputElement;
  let body = $state<Uint8Array | null>(null);
  let build = $state("");
  let present = $state("");
  let season = $state(hfSeason());
  let loaded = $state("");
  let error = $state("");
  let busy = $state("");
  const connected = $derived(radio.phase === "connected");
  const cable = $derived(connected && radio.kind === "cable");
  let asked = false;
  $effect(() => {
    if (connected && !asked) { asked = true; void readRadio(); }
    else if (!connected) { asked = false; build = ""; present = ""; }
  });
  async function readRadio() {
    const link = radio.connectedLink;
    if (!link) return;
    build = ""; error = "";
    try {
      const b = await link.dataRead(0x0c8000, 96);
      const text = (s: Uint8Array) => new TextDecoder().decode(s).replace(/\0.*$/, "");
      if (text(b.slice(0, 4)) !== "FSTN" || text(b.slice(32, 36)) !== "HFBC") {
        present = "Install a Dipole update with the HF catalogue first."; build = ""; return;
      }
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      const size = v.getUint32(24, true), crc = v.getUint32(28, true);
      if (size < 64 || size > 0x18000 - 32 || (await link.dataCrc(0x0c8020, size)) >>> 0 !== crc) {
        throw new Error("The radio's catalogue is damaged. Install the complete Dipole update again.");
      }
      if (v.getUint16(36, true) < 2) {
        present = "Install matching Dipole firmware before importing the expanded catalogue."; build = ""; return;
      }
      build = text(b.slice(8, 24));
      present = `${text(b.slice(84, 88))}: ${v.getUint16(38, true).toLocaleString()} schedule entries`;
    } catch (e) { present = ""; error = (e as Error).message; }
  }
  async function picked(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    error = ""; body = null;
    try {
      const match = /sked-([ab]\d{2})/i.exec(file.name); if (match) season = match[1].toUpperCase();
      const csv = new TextDecoder("windows-1252").decode(await file.arrayBuffer());
      const packed = packHfStations(csv, season);
      body = packed;
      const n = new DataView(packed.buffer).getUint16(6, true);
      loaded = `${season}: ${n.toLocaleString()} schedule entries (${Math.ceil(packed.length / 1024)} KB)`;
    } catch (e) { error = (e as Error).message; loaded = ""; }
    input.value = "";
  }
  async function update() {
    if (!body || !build || busy || !cable) return;
    error = ""; busy = "Preparing HF station catalogue…";
    let f: FfwFile | null = null;
    let got: ReturnType<typeof radio.takeForUpdate> = null;
    try {
      await loadCore();
      f = FfwFile.hf_stations(body, build);
      got = radio.takeForUpdate();
      if (!got) throw new Error("Connect the radio by cable to update the catalogue.");
      const held = got;
      busy = "Writing HF station catalogue…";
      await writeParts(got.t, got.link, f, m => busy = m, () => {
        if (!radio.holds(held.t)) throw new Error("The cable disconnected; import the catalogue again.");
      });
    } catch (e) { error = (e as Error).message; }
    finally { f?.free(); if (got) await radio.handBack(got.t); busy = ""; }
  }
</script>

<section class="catalogue" data-k="hf-station-table">
  <h3>HF station catalogue</h3>
  <p>On the radio: {present || "Connect to read the catalogue."}</p>
  <p>Import the latest <a href="https://www.eibispace.de/" target="_blank" rel="noreferrer">EiBi</a> <code>sked-*.csv</code> season file. Frequencies and UTC schedules change during the year.</p>
  <div class="actions">
    <label>Season <input aria-label="EiBi season" bind:value={season} maxlength="3" disabled={!!busy || !!body} /></label>
    <input class="file" type="file" accept=".csv,text/csv" bind:this={input} onchange={picked} />
    <button disabled={!!busy} onclick={() => input.click()}>Import EiBi CSV</button>
    <button disabled={!!busy || !body || !build || !cable} onclick={update}>Update HF catalogue</button>
  </div>
  {#if loaded}<p>{loaded}</p>{/if}
  {#if busy}<p role="status">{busy}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <p class="note">Updates only the station database; the radio restarts afterwards. Firmware, memories and settings are kept. Requires the programming cable. Schedules are a guide, not confirmation of reception.</p>
  <p class="note">Data: EiBi, Eike Bierwirth. The radio keeps the catalogue for offline use, including utility, time, numbers and Morse services. Use matching Dipole firmware for format 2 catalogues.</p>
  <p class="note">Transmitter coordinates are included where the bundled EiBi site reference identifies one location. Unknown or ambiguous sites remain unlocated. Radio distances use its existing Units setting.</p>
</section>

<style>
  .catalogue { border: 1px solid var(--line); border-radius: 8px; padding: 12px 16px; }
  h3 { margin: 0 0 8px; font-size: 15px; }
  p { margin: 6px 0; }
  .actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin: 10px 0; }
  label input { width: 4em; margin-left: 6px; }
  .file { display: none; }
  .note { color: var(--dim); font-size: 12px; }
  .error { color: var(--red); }
</style>
