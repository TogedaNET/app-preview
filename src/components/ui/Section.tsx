import { type ReactNode, useId } from "react";
import { Card } from "./Card";

// Reading cards (xl) keep their heading closer to the text than the denser lg cards.
const HEADER_GAP = { lg: "mb-4", xl: "mb-3" } as const;

/**
 * A glass card titled by an eyebrow heading, a real h2 (or h3 inside a sheet) that names the
 * section. `aside` sits at the heading's end, such as a count.
 */
export function Section({
  title,
  aside,
  level = "h2",
  padding = "lg",
  blur = false,
  className,
  children,
}: {
  title: string;
  aside?: ReactNode;
  level?: "h2" | "h3";
  padding?: keyof typeof HEADER_GAP;
  blur?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const Heading = level;
  const heading = (
    <Heading id={id} className={`${aside ? "" : HEADER_GAP[padding]} text-xs font-semibold uppercase tracking-widest text-fg-muted`}>
      {title}
    </Heading>
  );
  return (
    <Card as="section" aria-labelledby={id} padding={padding} blur={blur} className={className}>
      {aside ? (
        <div className={`${HEADER_GAP[padding]} flex items-center justify-between`}>
          {heading}
          {aside}
        </div>
      ) : (
        heading
      )}
      {children}
    </Card>
  );
}
