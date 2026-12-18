"use client";

import { useId, useRef } from "react";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

/**
 * iOS .alert / confirmationDialog: a title, a message, Cancel (focused first) and a confirm button,
 * red when destructive. With no `cancelLabel` it's a one-button notice (OK).
 *
 * Some of iOS's dialogs offer two ways to say yes — "Remove and Ban" or "Remove Only", "Refund and
 * Ban" or "Refund Only" (`UsersListView.swift:467-501`). `secondLabel` and `onSecond` add that
 * middle button; it keeps the confirm button's place as the first, destructive one.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  secondLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onSecond,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  /** The second way to say yes, shown between the confirm and Cancel. Needs `onSecond`. */
  secondLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onSecond?: () => void;
  onCancel: () => void;
}) {
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  return (
    <Sheet
      title={title}
      onClose={onCancel}
      size="sm"
      role="alertdialog"
      describedBy={messageId}
      initialFocus={cancelLabel ? cancelRef : confirmRef}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {cancelLabel && (
            <Button ref={cancelRef} variant="secondary" fullWidth onClick={onCancel}>
              {cancelLabel}
            </Button>
          )}
          {secondLabel && onSecond && (
            <Button variant="secondary" fullWidth onClick={onSecond}>
              {secondLabel}
            </Button>
          )}
          <Button ref={confirmRef} variant={destructive ? "danger" : "primary"} fullWidth onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p id={messageId} className="text-sm leading-relaxed text-fg-soft">
        {message}
      </p>
    </Sheet>
  );
}
