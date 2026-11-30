"use client";

import { type ReactNode, useEffect, useState } from "react";
import type { EventTicket } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types";
import { summaryDateText } from "~/lib/event-join/dates";
import { formatMoney } from "~/lib/event-join/money";
import {
  type JoinNotice,
  type NoticeTint,
  activeSaleEnd,
  buyerStatus,
  memberDiscountLabel,
  memberDiscountTag,
} from "~/lib/event-join/rules";
import { type SaleDeadline, saleDeadline, saleEndLabel, saleEndNotice } from "~/lib/event-join/sale-deadline";
import { truncatedText } from "~/lib/club-membership/format";
import { formatPriceRange } from "~/lib/pricing";
import { Icon, type IconName } from "../ui/Icon";
import { RichText } from "../ui/RichText";

// Shared pieces of the event join sheet (iOS JoinSheetComponents, EventTicketRowView, TicketSaleDeadline).

const TINT: Record<NoticeTint, string> = {
  amber: "bg-amber-500/15 text-amber-300",
  blue: "bg-blue-500/15 text-blue-300",
  emerald: "bg-emerald-500/15 text-emerald-300",
  red: "bg-red-500/15 text-red-300",
  stone: "bg-white/10 text-stone-300",
};

const NOTICE_ICONS: Record<JoinNotice["id"], IconName> = {
  approval: "clock",
  waitlist: "queue-list",
  spots: "fire",
  started: "clock",
  checkin: "map-pin",
  location: "eye-slash",
  noLeave: "arrow-uturn-left",
  hold: "clock",
  ended: "flag",
  closedAfterStart: "lock-closed",
  soldOut: "ticket",
};

export function noticeIcon(id: JoinNotice["id"]): IconName {
  return NOTICE_ICONS[id];
}

/** A clock that ticks every second while `active`; the time once otherwise. Renders after mount only. */
export function useNow(active: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** iOS EventSummaryCard: the first photo, the title and price, then when and where. */
export function EventSummaryCard({ event, showsPrice = true }: { event: EventViewer; showsPrice?: boolean }) {
  const now = useNow(false);
  const symbol = event.currency?.symbol ?? "€";
  return (
    <div className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/5 p-3.5">
      {event.image ? (
        <img
          src={event.image}
          alt=""
          width={72}
          height={72}
          loading="lazy"
          decoding="async"
          className="h-18 w-18 shrink-0 rounded-xl bg-white/10 object-cover"
        />
      ) : (
        <span className="h-18 w-18 shrink-0 rounded-xl bg-white/10" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold text-white">{event.title}</p>
          {showsPrice && (
            <p className="shrink-0 text-sm font-bold text-white">{formatPriceRange(event.payment, event.toPayment, symbol)}</p>
          )}
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-xs text-stone-400">
          <Icon name="calendar" className="h-3.5 w-3.5 shrink-0" />
          <span suppressHydrationWarning>{summaryDateText(event.fromDate, now)}</span>
        </p>
        {event.place && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-400">
            <Icon name="map-pin" className="h-3.5 w-3.5 shrink-0" />
            {truncatedText(event.place, 28)}
          </p>
        )}
      </div>
    </div>
  );
}

/** "Good to know": what joining involves, before committing (iOS NoticeList). */
export function NoticeList({
  notices,
  disabled = false,
  onLink,
}: {
  notices: readonly JoinNotice[];
  disabled?: boolean;
  onLink: (link: "askToJoinInfo") => void;
}) {
  if (notices.length === 0) return null;
  return (
    <section aria-labelledby="good-to-know" className="flex flex-col gap-2">
      <h3 id="good-to-know" className="px-1 text-xs font-semibold uppercase tracking-widest text-stone-400">
        Good to know
      </h3>
      <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
        {notices.map((notice) => (
          <li key={notice.id} className="flex items-start gap-3 px-4 py-3.5">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TINT[notice.tint]}`}>
              <Icon name={NOTICE_ICONS[notice.id]} className="h-4.5 w-4.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{notice.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-400">
                <RichText text={notice.message} />
              </p>
              {notice.link && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onLink("askToJoinInfo")}
                  className="mt-1.5 inline-flex items-center gap-0.5 rounded-md text-xs font-semibold text-white underline-offset-2 hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  How it works
                  <Icon name="chevron-right" className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A glass card (iOS CardBackground). */
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/5 px-4 py-4 ${className}`}>{children}</div>;
}

/** One line of a price breakdown (iOS PriceBreakdownRow). */
export function PriceRow({
  label,
  value,
  originalValue,
  style = "normal",
  strikesValue = false,
}: {
  label: string;
  value: string;
  /** Shown struck through before `value`. */
  originalValue?: string | null;
  style?: "normal" | "muted" | "emphasized";
  /** Strikes `value` itself. */
  strikesValue?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span
        className={`text-sm ${style === "emphasized" ? "font-semibold text-white" : style === "muted" ? "text-stone-400" : "text-stone-200"}`}
      >
        {label}
      </span>
      <span className="flex shrink-0 items-baseline gap-2">
        {originalValue && <s className="text-sm text-stone-400 tabular-nums">{originalValue}</s>}
        {strikesValue ? (
          <s className="text-sm text-stone-400 tabular-nums">{value}</s>
        ) : (
          <span
            className={`tabular-nums ${style === "emphasized" ? "text-lg font-bold text-white" : style === "muted" ? "text-sm font-semibold text-stone-400" : "text-sm font-semibold text-white"}`}
          >
            {value}
          </span>
        )}
      </span>
    </div>
  );
}

export function Divider() {
  return <hr className="border-white/10" />;
}

const DEADLINE_TONE: Record<SaleDeadline, string> = {
  later: "text-stone-400",
  passed: "text-stone-400",
  soon: "text-amber-300",
  finalHour: "text-red-300",
};

/** The sales-end line on an on-sale ticket: the date while far off, then a live countdown. */
export function SaleEndLabel({ end }: { end: Date }) {
  const initial = saleDeadline(end, new Date());
  const now = useNow(initial !== "later");
  const label = saleEndLabel(end, now);
  return (
    <span suppressHydrationWarning className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${DEADLINE_TONE[label.deadline]}`}>
      {(label.deadline === "soon" || label.deadline === "finalHour") && (
        <Icon
          name="clock"
          className={`h-3.5 w-3.5 ${label.deadline === "finalHour" ? "motion-safe:animate-pulse" : ""}`}
          strokeWidth={2}
        />
      )}
      {label.text}
    </span>
  );
}

/** The cart checkout's heads-up when a ticket stops selling within 3 days (iOS TicketSaleEndNotice). */
export function SaleEndNotice({ cart }: { cart: readonly { name: string; salesEndDate?: string }[] }) {
  const now = useNow(true);
  const notice = saleEndNotice(cart, now);
  if (!notice) return null;
  const tint = notice.deadline === "finalHour" ? "red" : notice.deadline === "soon" ? "amber" : "stone";
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TINT[tint]}`}>
        <Icon name="clock" className={`h-4.5 w-4.5 ${notice.deadline === "finalHour" ? "motion-safe:animate-pulse" : ""}`} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white tabular-nums">
          {notice.title}
          {notice.countdown && <span className={DEADLINE_TONE[notice.deadline]}> {notice.countdown}</span>}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-stone-400">
          <RichText text={notice.message} />
        </p>
      </div>
    </div>
  );
}

const STATUS_TONE = { red: "text-red-300", amber: "text-amber-300", muted: "text-stone-400" } as const;

/**
 * A ticket as the buyer sees it (iOS EventTicketRowView .buyer): name, member tag and price, the
 * description, then the sales-end label and stock, with the stepper trailing.
 */
export function TicketRow({
  ticket,
  symbol,
  selected,
  showsDiscount,
  memberDiscountPercent,
  accessory,
  onPick,
}: {
  ticket: EventTicket;
  symbol: string;
  selected: boolean;
  /** Before anything is picked, every row shows its member price. */
  showsDiscount: boolean;
  /** The green "−20% on 1" tag: this is the ticket that gets the member discount. */
  memberDiscountPercent: number | null;
  accessory?: ReactNode;
  /** Selecting anywhere on an unpicked, on-sale row picks one. */
  onPick?: () => void;
}) {
  const now = useNow(false);
  const discounted = showsDiscount && ticket.discountedPrice < ticket.price;
  const end = activeSaleEnd(ticket);
  const status = buyerStatus(ticket, now);
  const interactive = Boolean(onPick);
  return (
    <div
      onClick={onPick}
      className={`rounded-2xl border px-4 py-3.5 transition-colors ${
        selected ? "border-white/60 bg-white/10" : "border-white/15 bg-white/5"
      } ${ticket.onSale ? "" : "opacity-55"} ${interactive ? "cursor-pointer hover:bg-white/8" : ""}`}
    >
      <div className="flex items-start gap-2.5">
        <p className="min-w-0 flex-1 text-base font-semibold text-white">{ticket.name}</p>
        {memberDiscountPercent !== null && (
          <span
            aria-label={memberDiscountLabel(memberDiscountPercent)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-300"
          >
            <Icon name="tag" className="h-3 w-3" strokeWidth={2} />
            <span aria-hidden>{memberDiscountTag(memberDiscountPercent)}</span>
          </span>
        )}
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums ${
            selected ? "border-white/40 bg-white/15 text-white" : "border-white/20 bg-white/10 text-white"
          }`}
        >
          {discounted && <s className="font-semibold text-stone-400">{formatMoney(ticket.price, symbol)}</s>}
          {formatMoney(discounted ? ticket.discountedPrice : ticket.price, symbol)}
        </span>
      </div>
      {ticket.description && <p className="mt-1.5 line-clamp-2 text-sm text-stone-400">{ticket.description}</p>}
      {(end !== null || status !== null || Boolean(accessory)) && (
        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
            {end && <SaleEndLabel end={end} />}
            {end && status && (
              <span aria-hidden className="text-xs text-stone-500">
                ·
              </span>
            )}
            {status && (
              <span suppressHydrationWarning className={`text-xs font-semibold ${STATUS_TONE[status.tone]}`}>
                {status.text}
              </span>
            )}
          </div>
          {accessory}
        </div>
      )}
    </div>
  );
}

/** A centred state with an icon (loading, empty, failed). */
export function MessageState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <Icon name={icon} className="h-10 w-10 text-stone-400" />
      <p className="text-base font-semibold text-white">{title}</p>
      <p className="text-sm text-stone-400">{message}</p>
      {action}
    </div>
  );
}
