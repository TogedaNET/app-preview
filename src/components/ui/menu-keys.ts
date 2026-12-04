// Where focus goes in an open menu (WAI-ARIA menu button pattern). Pure, so it's tested on its own.

/**
 * The item to focus after `key`, from `current` (-1 when no item has focus), in a menu of `count`
 * items. Arrows wrap; Home and End jump. Null when the key doesn't move focus.
 */
export function nextMenuIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowDown":
      return current < 0 ? 0 : (current + 1) % count;
    case "ArrowUp":
      return current < 0 ? count - 1 : (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
