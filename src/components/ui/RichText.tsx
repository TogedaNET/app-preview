/**
 * Text with `**bold**` runs, as iOS writes its markdown copy. User values (club and tier names)
 * are inserted as plain text: nothing is ever parsed as HTML.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split("**");
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-semibold text-white">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
