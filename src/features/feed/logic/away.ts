// Coming back to a tab left open (iOS MainView's scenePhase rule). Pure.

/** iOS reloads the feeds after ten minutes away (`MainView.swift:293`). */
export const AWAY_RELOAD_MS = 10 * 60 * 1000;

/**
 * Whether being away that long means starting the feeds again from page 0. Strictly longer, as iOS
 * compares it (`> 10 * 60`), so exactly ten minutes keeps the rows that are on screen.
 *
 * The friends feed is deliberately not reloaded by this: iOS leaves it alone, because it is about
 * people rather than about where you are standing.
 */
export function shouldReloadAfterAway(hiddenMs: number): boolean {
  return hiddenMs > AWAY_RELOAD_MS;
}
