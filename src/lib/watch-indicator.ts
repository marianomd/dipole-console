import type { Ui } from "./core.ts";

/** Match the radio's status codes, including Zone Watch and its paused state. */
export function watchIndicator(ui: Ui): string {
  if (ui.state?.mode === "hf" || ui.screen?.id === "Hf" || ui.screen?.id === "HfStations") return "";
  return ({ 2: "DW", 3: "TW", 4: "ZW", 5: "ZP", 6: "ZO" } as Record<number, string>)[Number(ui.bar?.watch)] ?? "";
}

/** Only the live counter is a speed: an omitted field means there is no active scan. */
export function scanRateIndicator(ui: Ui): string {
  const value = ui.bar?.scan_rate;
  if (value === undefined || value === null || value === "") return "";
  const rate = Number(value);
  return Number.isInteger(rate) && rate >= 0 ? `${Math.min(rate, 999)}f/s` : "";
}
