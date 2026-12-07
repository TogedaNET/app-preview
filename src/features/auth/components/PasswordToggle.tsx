"use client";

import { Icon } from "~/components/ui/Icon";

/**
 * The eye inside a password field (iOS `eye`/`eye.slash`, `RegistrationView.swift:98-108`). iOS's
 * icon has no accessibility name; an icon-only button on the web needs one, so it carries a label
 * and `aria-pressed`.
 *
 * One toggle drives every password field on a screen, as iOS does.
 */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      aria-label={shown ? "Hide password" : "Show password"}
      className="flex h-10 w-10 items-center justify-center rounded-xl text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Icon name={shown ? "eye-slash" : "eye"} className="h-4.5 w-4.5" strokeWidth={2} />
    </button>
  );
}
