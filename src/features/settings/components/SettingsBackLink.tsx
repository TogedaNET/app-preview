import Link from "next/link";
import { buttonClasses } from "~/components/ui/Button";

/** Where a finished sub-page sends the person: back to the menu. */
export function SettingsBackLink({ label = "Back to Settings" }: { label?: string }) {
  return (
    <Link href="/settings" className={buttonClasses({ variant: "secondary" })}>
      {label}
    </Link>
  );
}
