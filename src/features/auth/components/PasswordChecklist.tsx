import { Icon } from "~/components/ui/Icon";
import { passwordChecks, SPECIAL_CHARACTERS_LABEL } from "~/lib/validation/password";

/**
 * iOS's `PasswordCondition` (`RegistrationView.swift:317-408`): four rows that turn green as the
 * password satisfies each rule, and red with an × only once a submit has been attempted. Labels
 * verbatim.
 *
 * The character class printed under the last row is iOS's own human-readable rendering, which is
 * looser than the set actually enforced (it shows `?-!` where the class holds `?[]-!`). Copy is
 * iOS's, so it is printed as iOS prints it; `passwordChecks` is the authority on what passes.
 */
export function PasswordChecklist({ password, showErrors }: { password: string; showErrors: boolean }) {
  const checks = passwordChecks(password);
  const rows: Array<[boolean, string]> = [
    [checks.length, "8 or more characters"],
    [checks.letterCase, "Upper and lowercase letters"],
    [checks.number, "At least one number"],
    [checks.special, "At least one special character"],
  ];

  return (
    <ul className="flex flex-col gap-1 text-xs">
      {rows.map(([met, label], index) => {
        const failing = !met && showErrors;
        return (
          <li
            key={label}
            className={`flex items-start gap-1.5 ${met ? "text-emerald-300" : failing ? "text-red-400" : "text-fg-muted"}`}
          >
            <Icon
              name={failing ? "x-circle" : "check-circle"}
              className={`mt-px h-3.5 w-3.5 shrink-0 ${met ? "" : "opacity-50"}`}
              strokeWidth={2}
            />
            <span>
              {label}
              {index === rows.length - 1 && (
                <span className="mt-0.5 block font-mono break-all">{SPECIAL_CHARACTERS_LABEL}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
