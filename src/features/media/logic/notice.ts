/**
 * The one line a picker says after a batch of files was chosen (ticket 1.3's rules 2 and 13). It
 * lived inside `PhotoPicker` until 2.5's evidence picker needed the same three sentences in the
 * same order, so it moved down here where both can reach it.
 */
export type PickNotice = { tone: "error" | "info"; text: string };

/**
 * `tooLarge` and `unusable` count the files that fell out while decoding, `usable` the ones that
 * survived, `dropped` the ones there was no room for, and `room` how many more would have fitted.
 *
 * A file the browser cannot read is only mentioned when nothing else survived: in a multi-pick the
 * rest go through and the bad one is simply left out, rather than stopping a batch over one file.
 */
export function pickNotice({
  tooLarge,
  unusable,
  usable,
  dropped,
  room,
}: {
  tooLarge: number;
  unusable: number;
  usable: number;
  dropped: number;
  room: number;
}): PickNotice | null {
  if (tooLarge > 0) return { tone: "error", text: "That photo is over 10 MB. Please pick a smaller one." };
  if (unusable > 0 && usable === 0) return { tone: "error", text: "That file isn't an image we can use." };
  if (dropped > 0) return { tone: "info", text: `Only ${room} more photo${room === 1 ? " fits" : "s fit"}.` };
  return null;
}
