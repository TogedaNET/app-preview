"use client";

import { type ReactNode } from "react";
import type { EventTicket } from "~/lib/api/types";
import type { EventViewer } from "~/lib/app-api/types/events";
import { summaryDateText } from "../logic/dates";
import { formatMoney } from "~/lib/format/money";
import {
  type JoinNotice,
  activeSaleEnd,
  buyerStatus,
  memberDiscountLabel,
  memberDiscountTag,
} from "../logic/rules";
import { type SaleDeadline, saleDeadline, saleEndLabel, saleEndNotice } from "~/features/tickets/logic/sale-deadline";
import { truncatedText } from "~/lib/format/text";
import { formatPriceRange } from "~/lib/format/money";
import { useNow } from "~/hooks/useNow";
import { Card } from "~/components/ui/Card";
import { Icon, type IconName } from "~/components/ui/Icon";
import { NoticeList } from "~/components/ui/NoticeList";
import { RichText } from "~/components/ui/RichText";
import { TINT_DISC } from "~/components/ui/tint";

// Shared pieces of the event join sheet (iOS JoinSheetComponents, EventTicketRowView, TicketSaleDeadline).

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

/** iOS EventSummaryCard: the first photo, the title and price, then when and where. */
export function EventSummaryCard({ event, showsPrice = true }: { event: EventViewer; showsPrice?: boolean }) {
  const now = useNow(false);
  const symbol = event.currency?.symbol ?? "€";
  return (
    <Card padding="sm" className="flex items-start gap-3.5">
      {event.image ? (
        <img
          src={event.image}
          alt=""
          width={72}
          height={72}
          loading="lazy"
          decoding="async"
          className="h-18 w-18 shrink-0 rounded-xl bg-fill-strong object-cover"
        />
      ) : (
        <span className="h-18 w-18 shrink-0 rounded-xl bg-fill-strong" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold text-fg">{event.title}</p>
          {showsPrice && (
            <p className="shrink-0 text-sm font-bold text-fg">{formatPriceRange(event.payment, event.toPayment, symbol)}</p>
          )}
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-xs text-fg-muted">
          <Icon name="calendar" className="h-3.5 w-3.5 shrink-0" />
          <span suppressHydrationWarning>{summaryDateText(event.fromDate, now)}</span>
        </p>
        {event.place && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-fg-muted">
            <Icon name="map-pin" className="h-3.5 w-3.5 shrink-0" />
            {truncatedText(event.place, 28)}
          </p>
        )}
      </div>
    </Card>
  );
}

/** "Good to know" before joining (iOS NoticeList with EventJoinNotices). */
export function JoinNoticeList({
  notices,
  disabled = false,
  onLink,
}: {
  notices: readonly JoinNotice[];
  disabled?: boolean;
  onLink: (link: "askToJoinInfo") => void;
}) {
  return (
    <NoticeList
      disabled={disabled}
      notices={notices.map((notice) => ({
        id: notice.id,
        icon: NOTICE_ICONS[notice.id],
        tint: notice.tint,
        title: notice.title,
        message: notice.message,
        action: notice.link ? { label: "How it works", onClick: () => onLink("askToJoinInfo") } : undefined,
      }))}
    />
  );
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
        className={`text-sm ${style === "emphasized" ? "font-semibold text-fg" : style === "muted" ? "text-fg-muted" : "text-fg-body"}`}
      >
        {label}
      </span>
      <span className="flex shrink-0 items-baseline gap-2">
        {originalValue && <s className="text-sm text-fg-muted tabular-nums">{originalValue}</s>}
        {strikesValue ? (
          <s className="text-sm text-fg-muted tabular-nums">{value}</s>
        ) : (
          <span
            className={`tabular-nums ${style === "emphasized" ? "text-lg font-bold text-fg" : style === "muted" ? "text-sm font-semibold text-fg-muted" : "text-sm font-semibold text-fg"}`}
          >
            {value}
          </span>
        )}
      </span>
    </div>
  );
}

const DEADLINE_TONE: Record<SaleDeadline, string> = {
  later: "text-fg-muted",
  passed: "text-fg-muted",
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
    <Card padding="sm" className="flex items-start gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${TINT_DISC[tint]}`}>
        <Icon name="clock" className={`h-4.5 w-4.5 ${notice.deadline === "finalHour" ? "motion-safe:animate-pulse" : ""}`} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-fg tabular-nums">
          {notice.title}
          {notice.countdown && <span className={DEADLINE_TONE[notice.deadline]}> {notice.countdown}</span>}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-fg-muted">
          <RichText text={notice.message} />
        </p>
      </div>
    </Card>
  );
}

const STATUS_TONE = { red: "text-red-300", amber: "text-amber-300", muted: "text-fg-muted" } as const;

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
        selected ? "border-fg/60 bg-fill-strong" : "border-hairline-strong bg-glass"
      } ${ticket.onSale ? "" : "opacity-55"} ${interactive ? "cursor-pointer hover:bg-fill" : ""}`}
    >
      <div className="flex items-start gap-2.5">
        <p className="min-w-0 flex-1 text-base font-semibold text-fg">{ticket.name}</p>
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
            selected ? "border-fg/40 bg-fg/15 text-fg" : "border-fg/20 bg-fill-strong text-fg"
          }`}
        >
          {discounted && <s className="font-semibold text-fg-muted">{formatMoney(ticket.price, symbol)}</s>}
          {formatMoney(discounted ? ticket.discountedPrice : ticket.price, symbol)}
        </span>
      </div>
      {ticket.description && <p className="mt-1.5 line-clamp-2 text-sm text-fg-muted">{ticket.description}</p>}
      {(end !== null || status !== null || Boolean(accessory)) && (
        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
            {end && <SaleEndLabel end={end} />}
            {end && status && (
              <span aria-hidden className="text-xs text-fg-faint">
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
