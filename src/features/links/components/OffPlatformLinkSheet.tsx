"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Icon } from "~/components/ui/Icon";
import { type Notice, NoticeList } from "~/components/ui/NoticeList";
import { PageHeader } from "~/components/ui/PageHeader";
import { Sheet } from "~/components/ui/Sheet";
import { type OffPlatformCategory, categorySubtitle } from "../logic/off-platform";
import { TeamNote } from "./TeamNote";

/** iOS OffPlatformLinkSheet.notices, verbatim. */
const NOTICES: readonly Notice[] = [
  {
    id: "verify",
    icon: "question-mark-circle",
    tint: "stone",
    title: "We can't verify who's behind it",
    message: "There are no ratings, history or reporting there.",
  },
  {
    id: "payments",
    icon: "credit-card",
    tint: "stone",
    title: "Payments there aren't protected",
    message: "We can't refund or recover money paid outside Togeda.",
  },
  {
    id: "details",
    icon: "eye",
    tint: "stone",
    title: "Your details may be visible",
    message: "Outside groups can show your phone number to everyone in them.",
  },
  {
    id: "help",
    icon: "no-symbol",
    tint: "stone",
    title: "We can't step in",
    message: "If something goes wrong there, we can't help.",
  },
];

/**
 * What a flagged link opens instead of the link: where it leads, why that is risky, and a way to go
 * anyway behind one more question (iOS `OffPlatformLinkSheet`).
 */
export function OffPlatformLinkSheet({
  href,
  domain,
  category,
  onClose,
}: {
  href: string;
  domain: string;
  category: OffPlatformCategory;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
    <Sheet
      title="This link leads off Togeda"
      hideTitle
      onClose={onClose}
      // The question sits on top, as iOS's alert does over its sheet: cancelling comes back to
      // this page where it was, instead of to the event page.
      suspended={confirming}
      footer={
        <Button variant="primary" fullWidth size="lg" onClick={onClose}>
          Stay on Togeda
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <PageHeader icon="exclamation-triangle" tint="amber" title="This link leads off Togeda" />
          <p className="text-center text-sm font-semibold break-all text-amber-300">{domain}</p>
          <p className="text-center text-sm text-fg-muted">{categorySubtitle(category)}</p>
        </div>
        <NoticeList notices={NOTICES} />
        <TeamNote reader="visitor" />
        {/*
          A button, not a link: a link here would be caught by the guard again and reopen this sheet.
        */}
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex items-start gap-2.5 rounded-2xl border border-hairline bg-glass p-3.5 text-left text-xs break-all text-fg transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Icon name="arrow-top-right-on-square" className="h-4 w-4 shrink-0" strokeWidth={2} />
          {href}
        </button>
      </div>
    </Sheet>
    {confirming && (
      <ConfirmDialog
        title="Open this link?"
        message="You're leaving Togeda. We can't verify this link or help if something goes wrong."
        confirmLabel="Open link"
        cancelLabel="Cancel"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          onClose();
          window.open(href, "_blank", "noopener,noreferrer");
        }}
      />
    )}
    </>
  );
}
