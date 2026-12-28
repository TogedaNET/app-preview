"use client";

import { type Ref, useState } from "react";
import { Card } from "~/components/ui/Card";
import { Icon } from "~/components/ui/Icon";
import { RichText } from "~/components/ui/RichText";
import { TextArea, type TextAreaProps } from "~/components/ui/TextArea";
import { MAX_DESCRIPTION } from "~/lib/validation/description";
import { useOffPlatformCheck } from "../hooks/useOffPlatformCheck";
import { type EditorLink, categoryIcon, editorLinks, offPlatformNoteText, renameLink } from "../logic/editor";
import { LinkLabelSheet } from "./LinkLabelSheet";
import { OffPlatformLinkInfoSheet } from "./OffPlatformLinkInfoSheet";

/**
 * The description field: text, the links written in it, and the note when one of them leads off
 * Togeda. iOS's `LinkTextEditor` / `LinkDescriptionField` pair, rebuilt for a keyboard.
 *
 * **The value is markdown source, not an attributed string.** iOS edits styled text in place and
 * keeps each link's address in an attribute beside it; a web field has nowhere to keep that, so the
 * author edits the `[name](address)` the backend stores — the same text the reader's side already
 * parses. What that costs is one visible difference from the phone: the address shows in the text
 * instead of hiding behind a styled name. What it buys is a field that types, pastes, undoes and
 * reads out like every other field on the page, and a link whose address nobody can hide.
 *
 * Renaming is still iOS's: the Links list below the field opens the same Edit-link sheet, which
 * writes the markdown for you.
 */
export function DescriptionEditor({
  value,
  onChange,
  label,
  maxLength = MAX_DESCRIPTION,
  ref,
  ...rest
}: Omit<TextAreaProps, "value" | "onChange" | "showCount" | "maxLength"> & {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  const { lookup, matches, failed, retry } = useOffPlatformCheck(value);
  const [editing, setEditing] = useState<EditorLink | null>(null);
  const [details, setDetails] = useState(false);

  const links = editorLinks(value, lookup);
  const note = offPlatformNoteText(matches);

  return (
    <div className="flex flex-col gap-3">
      <TextArea
        {...rest}
        ref={ref}
        label={label}
        value={value}
        maxLength={maxLength}
        showCount
        onChange={(event) => onChange(event.target.value.slice(0, maxLength))}
      />

      {failed && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs text-fg-muted" role="status">
          <Icon name="exclamation-circle" className="h-4 w-4 shrink-0 text-amber-400" />
          We couldn&apos;t check your links.
          <button
            type="button"
            onClick={retry}
            className="font-semibold text-fg underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Try again
          </button>
        </p>
      )}

      {note !== null && (
        <Card padding="md" className="flex items-start gap-3 border-amber-500/30 bg-amber-500/5">
          <Icon name="exclamation-triangle" className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
            <p className="text-sm text-fg-muted">
              <RichText text={note} />
            </p>
            <button
              type="button"
              onClick={() => setDetails(true)}
              className="text-sm font-semibold text-amber-300 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              Details
            </button>
          </div>
        </Card>
      )}

      {links.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="px-1 text-xs font-semibold uppercase tracking-widest text-fg-muted">Links</h3>
          <Card as="ul" className="divide-y divide-hairline">
            {/* Keyed by position in the list, not by where the link sits in the text: a rename
                moves every offset after it, and a key built from offsets would unmount the row the
                Edit sheet was opened from, dropping the focus the sheet tries to hand back. */}
            {links.map((link, index) => (
              <li key={index}>
                <button
                  type="button"
                  onClick={() => setEditing(link)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
                >
                  <Icon
                    name={link.match === null ? "link" : categoryIcon(link.match.category)}
                    className={`h-5 w-5 shrink-0 ${link.match === null ? "text-fg-muted" : "text-amber-400"}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-sm font-semibold ${
                        link.match === null ? "text-fg" : "text-amber-300"
                      }`}
                    >
                      {link.match !== null && <span aria-hidden="true">⚠︎ </span>}
                      {link.label}
                    </span>
                    {link.named && <span className="block truncate text-xs text-fg-muted">{link.target}</span>}
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-fg-muted">Rename</span>
                </button>
              </li>
            ))}
          </Card>
        </section>
      )}

      {editing !== null && (
        <LinkLabelSheet
          link={editing}
          tooLongReason={(name) =>
            renameLink(value, editing, name, maxLength) === null
              ? `That name doesn't fit in ${maxLength} characters.`
              : null
          }
          onSave={(name) => {
            const next = renameLink(value, editing, name, maxLength);
            if (next !== null) onChange(next);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}

      {details && <OffPlatformLinkInfoSheet matches={matches} onClose={() => setDetails(false)} />}

      {/* What changed below the field, for somebody who cannot see it: a link typed into the text
          appears in the list, and the note above it changes, without focus ever leaving the field.
          The note's `**bold**` runs are for the eye, so they are stripped before being read out. */}
      <p className="sr-only" aria-live="polite">
        {note?.replaceAll("**", "") ??
          (links.length === 0 ? "No links." : `${links.length} link${links.length === 1 ? "" : "s"}.`)}
      </p>
    </div>
  );
}
