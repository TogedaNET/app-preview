"use client";

import { useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Icon } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import { StoreModal } from "~/components/app-store/StoreModal";
import { ShareSheet } from "~/features/sharing/components/ShareSheet";
import type { PublicUser } from "~/lib/app-api/types/users";
import { shareUrl } from "~/lib/links/urls";
import { useFriendship } from "../hooks/useFriendship";
import { primaryButton, respondEmoji, secondButton } from "../logic/friendship";

/**
 * The two buttons under somebody else's name, and the three dialogs behind them
 * (iOS `UserProfileView.swift:268-347`, `:473-509`).
 *
 * iOS's one-button sheets become confirmations, which is how the rest of the web app asks. The
 * Accept/Deny sheet stays a sheet, because it offers two choices rather than confirming one.
 */
export function FriendshipActions({
  user,
  viewerGender,
}: {
  user: PublicUser;
  /** The viewer's own gender, which picks the emoji on the respond rows. */
  viewerGender: PublicUser["gender"] | null;
}) {
  const friendship = useFriendship(user.id);
  const [asking, setAsking] = useState<"remove" | "cancel" | "respond" | "share" | "message" | null>(null);

  const status = user.currentFriendshipStatus;
  const primary = primaryButton(status);
  const name = `${user.firstName} ${user.lastName}`.trim();
  const emoji = respondEmoji(viewerGender, user.gender);

  function press() {
    if (primary.action === "send") friendship.run("send");
    else if (primary.action === "remove") setAsking("remove");
    else if (primary.action === "cancel") setAsking("cancel");
    else if (primary.action === "respond") setAsking("respond");
  }

  const busy = friendship.pending !== null;

  return (
    <div className="flex flex-col gap-2.5">
      {friendship.error && (
        <Banner tone="error">{friendship.error}</Banner>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Button
          variant="tinted"
          tone="stone"
          fullWidth
          onClick={press}
          disabled={primary.action === "none" || busy}
          loading={friendship.pending === "send"}
        >
          {primary.label}
        </Button>

        {secondButton(status) === "message" ? (
          // Chat arrives in Stage 7; until then the app is where a conversation happens.
          <Button variant="tinted" tone="stone" fullWidth onClick={() => setAsking("message")} disabled={busy}>
            <Icon name="chat-bubble-oval-left" className="h-4.5 w-4.5" strokeWidth={2} />
            Message
          </Button>
        ) : (
          <Button variant="tinted" tone="stone" fullWidth onClick={() => setAsking("share")} disabled={busy}>
            <Icon name="share" className="h-4.5 w-4.5" strokeWidth={2} />
            Share
          </Button>
        )}
      </div>

      {asking === "remove" && (
        <ConfirmDialog
          title={`Remove ${user.firstName} as a friend?`}
          message="You'll stop being friends. You can send a new request later."
          confirmLabel="Remove Friend"
          cancelLabel="Keep"
          destructive
          onConfirm={() => {
            friendship.run("remove");
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      )}

      {asking === "cancel" && (
        <ConfirmDialog
          title="Cancel your friend request?"
          message={`${user.firstName} won't see it any more.`}
          confirmLabel="Cancel Response"
          cancelLabel="Keep"
          onConfirm={() => {
            friendship.run("cancel");
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      )}

      {asking === "share" && (
        <ShareSheet title="Share profile" url={shareUrl("user", user.id)} onClose={() => setAsking(null)} />
      )}

      {asking === "message" && (
        <StoreModal type="person" variant="message" name={user.firstName} onClose={() => setAsking(null)} />
      )}

      {asking === "respond" && (
        <Sheet title={`${name} wants to be friends`} onClose={() => setAsking(null)} size="sm">
          <div className="flex flex-col gap-2.5">
            <Button
              variant="tinted"
              tone="stone"
              fullWidth
              onClick={() => {
                friendship.run("accept");
                setAsking(null);
              }}
            >
              <span aria-hidden>{emoji.accept}</span>
              Accept
            </Button>
            <Button
              variant="tinted"
              tone="stone"
              fullWidth
              onClick={() => {
                friendship.run("deny");
                setAsking(null);
              }}
            >
              <span aria-hidden>{emoji.deny}</span>
              Deny
            </Button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
