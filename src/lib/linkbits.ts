/** LINK-60: the reason the radio gives with `invalid` for a raw write the flash failed. */
export const WRITE_FAILED = "flash: a write failed";

/**
 * LINK-59, LINK-60: a raw data answer to send again, and after how many ms (null: not one to send again). `busy`
 * (the store still writing, or its queue full) and a failed flash write: the radio says that once per failure, and a
 * retry is kept for it as `busy` once covered it (some chips may take a write the second time).
 */
export function dataAgain(status: number, rest: Uint8Array): number | null {
  if (status === 7) return 20;
  if (status === 9 && new TextDecoder().decode(rest) === WRITE_FAILED) return 100;
  return null;
}
