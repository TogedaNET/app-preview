import type { ReactNode } from "react";
import { Card } from "~/components/ui/Card";
import { Divider } from "~/components/ui/Divider";
import { Skeleton } from "~/components/ui/Skeleton";
import { formatDateAndTime, parseDate } from "~/lib/format/dates";
import type { BlockCaseResponse } from "~/lib/app-api/types/blocked";
import { hasReason } from "../logic/countdown";
import { ExpandableReason } from "./ExpandableReason";

/**
 * The case's details, as iOS's `infoCard` lists them (`BlockedDeviceView.swift:86-131`): case
 * number, blocked-until, email, reason, each after a hairline.
 *
 * The case number and email come from the page's own cookie, so they are on screen at first paint;
 * the other two arrive with the live read, and the reason holds a skeleton until it lands.
 */
export function BlockedInfoCard({
  caseId,
  email,
  blockCase,
  loading,
}: {
  caseId: string;
  email?: string;
  blockCase: BlockCaseResponse | null;
  loading: boolean;
}) {
  const blockedUntil = parseDate(blockCase?.blockedUntil);
  const reason = blockCase?.caseDescription;

  return (
    <Card padding="lg">
      <dl className="flex flex-col gap-3">
        <Row label="Case number">
          {/* Selectable, so it can be copied into an email (iOS textSelection(.enabled)). */}
          <span className="font-mono text-sm font-semibold break-all select-all">{caseId}</span>
        </Row>

        {blockedUntil && (
          <>
            <Divider />
            <Row label="Blocked until">
              <span className="text-sm font-semibold">{formatDateAndTime(blockedUntil)}</span>
            </Row>
          </>
        )}

        {email && (
          <>
            <Divider />
            <Row label="Email">
              <span className="text-sm font-semibold break-all">{email}</span>
            </Row>
          </>
        )}

        {loading && !blockCase ? (
          <>
            <Divider />
            <Row label="Reason">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-4/5" />
              </div>
            </Row>
          </>
        ) : (
          hasReason(reason) && (
            <>
              <Divider />
              <Row label="Reason">
                <ExpandableReason reason={reason} />
              </Row>
            </>
          )
        )}
      </dl>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="text-fg">{children}</dd>
    </div>
  );
}
