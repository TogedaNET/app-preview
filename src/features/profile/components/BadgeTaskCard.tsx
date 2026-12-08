"use client";

import { useEffect, useState } from "react";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Icon } from "~/components/ui/Icon";
import type { BadgeSupply, BadgeTask } from "~/lib/api/types";
import { badgesLeft } from "../logic/badge-task";

/** "Copied" stays this long, as "Saved" does in the image viewer. */
const COPIED_MS = 1500;

/**
 * The badge the person is working towards (iOS `UserTaskView`): the badge's emoji, the task's
 * title, what it takes, how far along they are, their referral code to share, and how many of the
 * badge the world has left.
 */
export function BadgeTaskCard({
  task,
  referralCode,
  supply,
}: {
  task: BadgeTask;
  referralCode: string;
  supply: BadgeSupply;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(referralCode);
      setError(null);
      setCopied(true);
    } catch {
      setError("Couldn't copy the code.");
    }
  }

  // The task's own description, else the badge's, as iOS falls back (`UserTaskView.swift:44-69`).
  const taskDescription = task.description?.trim() ?? "";
  const description = taskDescription === "" ? (task.badge?.description?.trim() ?? "") : taskDescription;
  const left = badgesLeft(task.title, supply);
  const done = Math.min(task.currentNumber, task.completionNumber);
  const percent = task.completionNumber > 0 ? (done / task.completionNumber) * 100 : 0;

  return (
    <Card padding="lg" className="mt-4 flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3">
        <span aria-hidden className="flex h-24 w-24 items-center justify-center rounded-full bg-fill text-5xl">
          {task.badge?.image ?? "🏅"}
        </span>
        <h2 className="text-center text-xl font-bold text-fg">{task.title}</h2>
      </div>

      {description !== "" && (
        <p className="text-sm leading-relaxed text-fg-soft">
          <span className="font-bold text-fg">Description: </span>
          {description}
        </p>
      )}

      <div>
        <p className="text-sm font-bold text-fg">{`${task.counterName}: (${task.currentNumber}/${task.completionNumber})`}</p>
        <div
          role="progressbar"
          aria-label={task.counterName}
          aria-valuemin={0}
          aria-valuemax={task.completionNumber}
          aria-valuenow={done}
          className="mt-2 h-2 overflow-hidden rounded-full bg-fill-strong"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div>
        <p className="text-sm font-bold text-fg">Referral Code:</p>
        <div className="mt-2 flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate rounded-xl bg-fill px-3.5 py-3 text-center text-sm font-semibold text-fg-body">
            {referralCode}
          </span>
          <Button variant="primary" onClick={() => void copy()} className="min-w-25">
            <Icon name={copied ? "check" : "clipboard"} className="h-4.5 w-4.5" strokeWidth={2} />
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <p aria-live="polite" className="mt-1.5 min-h-5 text-sm">
          {error !== null && <span className="text-red-300">{error}</span>}
          {error === null && copied && <span className="text-emerald-300">Code copied</span>}
        </p>
      </div>

      {left !== null && <p className="text-xs font-semibold text-fg-muted">{`Badges Left: ${left}`}</p>}
    </Card>
  );
}
