"use client";

import RouteError from "~/components/states/RouteError";

/** A group layout that failed to render: no shell around it, so it paints its own canvas. */
export default function RootError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-dvh bg-canvas text-fg">
      <RouteError {...props} />
    </main>
  );
}
