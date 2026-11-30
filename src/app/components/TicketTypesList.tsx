import type { EventTicket } from "~/lib/api/types";

// Read-only list of an event's ticket types for the event page (server-rendered). Prices are list
// prices — the service account that renders the page has no club tier, so a member's discount
// shows up in the checkout quote instead.

function formatSaleDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

function stateOf(t: EventTicket, now: number): { label: string; tone: "muted" | "warn" } | null {
  if (t.soldOut || (t.remaining != null && t.remaining <= 0)) return { label: "Sold out", tone: "muted" };
  if (!t.onSale) {
    if (t.salesStartDate && new Date(t.salesStartDate).getTime() > now) {
      return { label: `On sale ${formatSaleDate(t.salesStartDate)} UTC`, tone: "muted" };
    }
    if (t.salesEndDate && new Date(t.salesEndDate).getTime() <= now) return { label: "Sales ended", tone: "muted" };
    return { label: "Not on sale", tone: "muted" };
  }
  if (t.remaining != null && t.remaining <= 10) return { label: `Only ${t.remaining} left`, tone: "warn" };
  return null;
}

function money(symbol: string, amount: number) {
  return `${symbol}${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

export default function TicketTypesList({ tickets, symbol }: { tickets: EventTicket[]; symbol: string }) {
  const list = tickets.filter((t) => t.isActive !== false).sort((a, b) => a.sortOrder - b.sortOrder);
  if (list.length === 0) return null;
  const now = Date.now();

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">Tickets</h2>
      <ul className="divide-y divide-white/10">
        {list.map((t) => {
          const state = stateOf(t, now);
          const unavailable = state?.tone === "muted";
          return (
            <li key={t.id} className={`flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0 ${unavailable ? "opacity-60" : ""}`}>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{t.name}</p>
                {t.description && <p className="mt-0.5 text-xs leading-relaxed text-stone-400">{t.description}</p>}
                {state && (
                  <p className={`mt-1 text-xs font-medium ${state.tone === "warn" ? "text-amber-300" : "text-stone-400"}`}>
                    {state.label}
                  </p>
                )}
              </div>
              <span className="shrink-0 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                {money(symbol, t.price)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
