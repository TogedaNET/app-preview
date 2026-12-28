// Pure price helpers — safe to import from client components (no server-only imports).

/**
 * Joined by buying tickets rather than paying one flat price (iOS `PostResponseDto.isTicketed`).
 * Ticketed events always cost money, since a ticket is at least 1.
 */
export function isTicketed(event: { toPayment?: number | null }): boolean {
  return event.toPayment != null;
}
