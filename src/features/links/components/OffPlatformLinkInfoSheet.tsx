"use client";

import { Button } from "~/components/ui/Button";
import { type Notice, NoticeList } from "~/components/ui/NoticeList";
import { PageHeader } from "~/components/ui/PageHeader";
import { Sheet } from "~/components/ui/Sheet";
import { categoryIcon } from "../logic/editor";
import { type OffPlatformMatch, categoryLabel } from "../logic/off-platform";
import { TeamNote } from "./TeamNote";

/** iOS OffPlatformLinkInfoSheet.notices, verbatim. */
const NOTICES: readonly Notice[] = [
  {
    id: "warning",
    icon: "exclamation-circle",
    tint: "stone",
    title: "People see a warning first",
    message: "Before the link opens, they see why it may be unsafe.",
  },
  {
    id: "yellow",
    icon: "paint-brush",
    tint: "stone",
    title: "It shows in yellow",
    message: "So people know it leads off Togeda.",
  },
  {
    id: "allowed",
    icon: "check-circle",
    tint: "stone",
    title: "You can still post it",
    message: "Nothing is blocked.",
  },
  {
    id: "onTogeda",
    icon: "shield-check",
    tint: "stone",
    title: "Keep it on Togeda",
    message: "Use the event or club chat and Togeda tickets so we can help if something goes wrong.",
  },
];

/**
 * What the author's note opens: which links in their text get flagged, and what that means for the
 * people who will tap them (iOS `OffPlatformLinkInfoSheet`). Informational only — nothing the author
 * wrote is blocked.
 */
export function OffPlatformLinkInfoSheet({
  matches,
  onClose,
}: {
  matches: readonly OffPlatformMatch[];
  onClose: () => void;
}) {
  const flagged: Notice[] = matches.map((match) => ({
    id: match.domain,
    icon: categoryIcon(match.category),
    tint: "amber",
    title: match.domain,
    message: categoryLabel(match.category),
  }));

  return (
    <Sheet
      title="Why links get flagged"
      hideTitle
      onClose={onClose}
      footer={
        <Button variant="primary" fullWidth size="lg" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <PageHeader
          icon="exclamation-triangle"
          tint="amber"
          title="Why links get flagged"
          subtitle="Links to outside chats, ticketing pages and link shorteners take people off Togeda, where we can't keep them safe."
        />
        <NoticeList title="In your text" notices={flagged} />
        <TeamNote reader="author" />
        <NoticeList notices={NOTICES} />
      </div>
    </Sheet>
  );
}
