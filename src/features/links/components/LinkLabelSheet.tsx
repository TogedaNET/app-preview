"use client";

import { useRef, useState } from "react";
import { Button } from "~/components/ui/Button";
import { Field } from "~/components/ui/Field";
import { Icon } from "~/components/ui/Icon";
import { Sheet } from "~/components/ui/Sheet";
import { MAX_LINK_LABEL, type EditorLink, sanitiseLabel, suggestedLabel } from "../logic/editor";

/**
 * Rename a link, or open it — iOS `LinkLabelSheet`. iOS reaches it by tapping the link inside the
 * text; the web reaches it from a row in the editor's Links list, because nothing may be reachable
 * only by pointing at a character.
 *
 * `onSave` is given the sanitised name. The editor refuses it when the rewritten text would not fit
 * its limit, and says so here: iOS's rename writes straight into the text storage and quietly
 * exceeds its own limit, which would leave the web's form holding a value it will reject.
 */
export function LinkLabelSheet({
  link,
  tooLongReason,
  onSave,
  onClose,
}: {
  link: EditorLink;
  /** Why this name cannot be saved, when it cannot: shown beside a disabled Save. */
  tooLongReason: (label: string) => string | null;
  onSave: (label: string) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(link.label);
  const input = useRef<HTMLInputElement>(null);
  const suggestion = link.href === null ? null : suggestedLabel(link.href);

  const trimmed = sanitiseLabel(label);
  const refusal = trimmed === "" ? null : tooLongReason(trimmed);
  const canSave = trimmed !== "" && refusal === null;

  const focusInput = () => input.current?.focus();

  const save = () => {
    if (!canSave) return;
    onSave(trimmed);
  };

  return (
    <Sheet
      title="Edit link"
      onClose={onClose}
      initialFocus={input}
      footer={
        <div className="flex flex-col gap-2.5">
          <Button variant="primary" fullWidth size="lg" disabled={!canSave} onClick={save}>
            Save
          </Button>
          <div className="flex gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              size="lg"
              disabled={link.href === null}
              title={link.href === null ? "This address can't be opened." : undefined}
              onClick={() => {
                if (link.href !== null) window.open(link.href, "_blank", "noopener,noreferrer");
                onClose();
              }}
            >
              <Icon name="arrow-top-right-on-square" className="mr-1.5 inline h-4 w-4" strokeWidth={2} />
              Open Link
            </Button>
            <Button variant="ghost" fullWidth size="lg" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        {suggestion !== null && (
          <button
            type="button"
            onClick={() => {
              setLabel(suggestion);
              focusInput();
            }}
            aria-label={`Use ${suggestion} as the name`}
            className="inline-flex max-w-full items-center gap-1 self-start rounded-full bg-blue-500/15 px-2.5 py-1.5 text-sm font-medium text-blue-300 transition-colors hover:bg-blue-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span className="truncate">{suggestion}</span>
            <Icon name="arrow-down" className="h-2.5 w-2.5 shrink-0" strokeWidth={2.5} />
          </button>
        )}

        <Field
          ref={input}
          label="Link name"
          labelHidden
          placeholder="Link name"
          value={label}
          maxLength={MAX_LINK_LABEL}
          enterKeyHint="done"
          error={refusal ?? undefined}
          onChange={(event) => setLabel(event.target.value)}
          trailing={
            <button
              type="button"
              aria-label={label === "" ? "Put the old name back" : "Clear the name"}
              onClick={() => {
                setLabel(label === "" ? link.label : "");
                focusInput();
              }}
              className="rounded-full p-1 text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name={label === "" ? "arrow-uturn-left" : "x-circle"} className="h-5 w-5" />
            </button>
          }
        />

        <p className="text-xs break-all text-fg-muted">{link.href ?? link.target}</p>
      </form>
    </Sheet>
  );
}
