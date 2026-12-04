// Pure price helpers — safe to import from client components (no server-only imports).

/** True when the event sells ticket types (multi-ticketing) rather than one flat price. */
export function isTicketed(event: { toPayment?: number | null }): boolean {
  return event.toPayment != null;
}
