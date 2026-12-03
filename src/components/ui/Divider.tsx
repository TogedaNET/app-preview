/** A 1-px hairline rule between parts of a card or list. */
export function Divider({ className = "" }: { className?: string }) {
  return <hr className={`border-hairline ${className}`} />;
}
