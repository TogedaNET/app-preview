import type { HTMLAttributes, ReactNode } from "react";

const PADDING = { sm: "p-3.5", md: "p-4", lg: "p-5", xl: "p-6" } as const;
export type CardPadding = keyof typeof PADDING;

/**
 * The glass card (iOS CardBackground): a hairline border on a 5 % white wash. `blur` frosts what's
 * behind it, for cards over the page photo. Without `padding` the caller sets its own.
 */
export function Card({
  as: Tag = "div",
  padding,
  blur = false,
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: "div" | "section" | "ul" | "ol" | "p";
  padding?: CardPadding;
  blur?: boolean;
  children: ReactNode;
}) {
  return (
    <Tag
      className={`rounded-2xl border border-hairline bg-glass ${padding ? PADDING[padding] : ""} ${blur ? "backdrop-blur-sm" : ""} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
