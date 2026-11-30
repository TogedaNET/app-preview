"use client";

import { useId, useRef } from "react";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

/**
 * iOS .alert / confirmationDialog: a title, a message, Cancel (focused first) and a confirm button,
 * red when destructive. With no `cancelLabel` it's a one-button notice (OK).
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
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
          <Button ref={confirmRef} variant={destructive ? "danger" : "primary"} fullWidth onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p id={messageId} className="text-sm leading-relaxed text-stone-300">
        {message}
      </p>
    </Sheet>
  );
}
