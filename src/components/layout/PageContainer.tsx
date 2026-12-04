import type { ReactNode } from "react";

/** The page's content column inside the shell: `reading` for forms and settings, `wide` for grids. */
export function PageContainer({
  width = "reading",
  className = "",
  children,
}: {
  width?: "reading" | "wide";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`mx-auto w-full px-4 sm:px-6 lg:px-10 ${width === "reading" ? "max-w-2xl" : "max-w-300"} ${className}`}>
      {children}
    </div>
  );
}
