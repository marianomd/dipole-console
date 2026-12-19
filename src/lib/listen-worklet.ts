import { JITTER } from "./jitter.ts";

export const WORKLET = `${JITTER}
class Rx extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = o.processorOptions;
    this.j = new Jitter(p.rate, sampleRate, p.start, p.cap, Math.round((sampleRate * p.stopMs) / 1000));
    this.port.onmessage = (e) => this.j.push(e.data);
    this.told = 0;
    this.calls = 0;
  }
  process(_in, out) {
    const o = out[0][0];
    this.j.pull(o);
    if (++this.calls >= 200 && this.j.gaps !== this.told) {
      this.calls = 0;
      this.told = this.j.gaps;
      this.port.postMessage(this.told);
    }
    for (let c = 1; c < out[0].length; c++) out[0][c].set(o);
    return true;
  }
}
registerProcessor("ferrite-rx", Rx);
`;

/** file:// has an opaque origin; a data module works without a blob:null fetch. */
export async function loadListenWorklet(worklet: Pick<AudioWorklet, "addModule">, protocol: string): Promise<void> {
  if (protocol === "file:") {
    await worklet.addModule("data:text/javascript;charset=utf-8," + encodeURIComponent(WORKLET));
    return;
  }
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
  try { await worklet.addModule(url); }
  finally { URL.revokeObjectURL(url); }
}
