"use client";

import { useEffect } from "react";
import type { ClubStatusResponse, MembershipTier } from "~/lib/app-api/types/clubs";
import { AuthDialog } from "~/features/auth/components/AuthDialog";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Sheet, SheetBody, SheetHeader } from "~/components/ui/Sheet";
import { type ClubSheetPage, progress } from "../logic/entry";
import { leaveAlertMessage } from "../logic/manager";
import { COMPACT, type MembershipSheetContext, asSheetPage } from "../logic/sheet-model";
import { currentTier } from "../logic/subscription";
import { useClubJoinActions } from "../hooks/useClubJoinActions";
import { useManagerActions } from "../hooks/useManagerActions";
import { useMembershipFlow } from "../hooks/useMembershipFlow";
import { MembershipPage, membershipTitle } from "./MembershipPages";
import type { PublicClub } from "./parts";

export type { MembershipSheetContext };

/**
 * The one sheet for a club's membership: joining (request, free join, tier pick and checkout),
 * cancelling a request, leaving, the tier manager for members, and the club steps of a
 * members-only event. Ports iOS ClubJoinSheet, ClubTiersListView and the event membership steps.
 * The work is in `../hooks`: the shared flow, the join actions and the manager's actions.
 */
export function MembershipSheet({
  clubId,
  publicClub,
  publicTiers,
  knownStatus,
  context,
  onClose,
  onChanged,
  embedded,
}: {
  clubId: string;
  publicClub: PublicClub;
  publicTiers: MembershipTier[];
  /** The viewer's status the page already has (null signed out). */
  knownStatus: ClubStatusResponse | null;
  context: MembershipSheetContext;
  onClose: () => void;
  /** Something changed on the server: the page refreshes its status and data. */
  onChanged: () => void;
  /**
   * Drawn inside another sheet's frame (the event join sheet): only the header and body render here,
   * the frame's state goes up through `onFrame`, and the progress bar counts `extraSteps` more steps
   * after the membership ones.
   */
  embedded?: {
    titleId: string;
    extraSteps: number;
    onFrame: (frame: { busy: boolean; dismissible: boolean; suspended: boolean }) => void;
  };
}) {
  const flow = useMembershipFlow({ clubId, publicClub, publicTiers, knownStatus, context, onClose, onChanged });
  const join = useClubJoinActions(flow);
  const manager = useManagerActions(flow);
  const { nav, club, showAuth } = flow;
  const page = nav.page;

  const sheetStack = nav.stack.map(asSheetPage).filter((p): p is ClubSheetPage => p !== null);
  const bar = progress(nav.journey, sheetStack);
  const compact = COMPACT.has(page.kind) && nav.journey.length <= 1;
  const isResult = page.kind === "resultJoined" || page.kind === "resultRequested" || page.kind === "clubRequested";
  const anyBusy = flow.busy || flow.stepBusy || flow.managerBusy !== null || flow.finishing;
  const canBack = nav.stack.length > 1 && !isResult && page.kind !== "priceChange" && page.kind !== "activating";
  const title = membershipTitle(page, context.kind, club);
  const hideTitle = compact || isResult || page.kind === "priceChange";
  const dismissible = page.kind !== "priceChange";
  // Inside the event sheet the bar also counts the event's own steps after these.
  const shownProgress =
    embedded && nav.journey.length > 0 && !isResult
      ? { step: bar?.step ?? 1, count: (bar?.count ?? nav.journey.length) + embedded.extraSteps }
      : bar;

  const onFrame = embedded?.onFrame;
  useEffect(() => {
    onFrame?.({ busy: anyBusy, dismissible, suspended: showAuth });
  }, [onFrame, anyBusy, dismissible, showAuth]);

  const body = <MembershipPage flow={flow} join={join} manager={manager} />;
  const onBack = canBack ? nav.back : null;

  return (
    <>
      {embedded ? (
        <>
          <SheetHeader
            titleId={embedded.titleId}
            title={title}
            hideTitle={hideTitle}
            onClose={onClose}
            onBack={onBack}
            progress={shownProgress}
            dismissible={dismissible}
            busy={anyBusy}
          />
          <SheetBody>{body}</SheetBody>
        </>
      ) : (
        <Sheet
          title={title}
          hideTitle={hideTitle}
          onClose={onClose}
          onBack={onBack}
          progress={bar}
          dismissible={dismissible}
          busy={anyBusy}
          suspended={showAuth}
        >
          {body}
        </Sheet>
      )}

      {flow.adminOnlyAlert && (
        <ConfirmDialog
          title="Admin-only tier"
          message="Only a club admin can assign this tier. Please choose another tier to join."
          confirmLabel="OK"
          onConfirm={() => flow.setAdminOnlyAlert(false)}
          onCancel={() => flow.setAdminOnlyAlert(false)}
        />
      )}
      {flow.confirmLeave && (
        <ConfirmDialog
          title={`Leave ${club.title}?`}
          message={leaveAlertMessage(flow.isAdmin, (currentTier(flow.tiers, flow.subscription)?.monthlyPrice ?? 0) > 0)}
          confirmLabel="Cancel and leave"
          cancelLabel="Keep membership"
          destructive
          onConfirm={() => void manager.leaveFromManager()}
          onCancel={() => flow.setConfirmLeave(false)}
        />
      )}
      {showAuth && (
        <AuthDialog onClose={() => flow.setShowAuth(false)} onSignedIn={() => flow.setShowAuth(false)} />
      )}
    </>
  );
}
