"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { ServerError } from "./ServerError";

/**
 * The body of every `error.tsx`: a page that failed to render shows `ServerError` in its place,
 * inside its group's layout. A retry renders the page again on the server, then clears the error.
 * Only a failure from the server render (it carries a `digest`: the backend down or answering 5xx)
 * retries by itself; a mistake in the page's own code would fail the same way every time.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [retrying, startTransition] = useTransition();
  const retry = useCallback(() => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }, [router, reset]);
  return <ServerError onRetry={retry} retrying={retrying} auto={error.digest !== undefined} />;
}
