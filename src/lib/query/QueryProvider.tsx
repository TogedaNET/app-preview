"use client";

import { QueryClientProvider, isServer } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useSession } from "~/lib/session/SessionProvider";
import { makeQueryClient, tabQueryClient } from "./client";

/**
 * The query cache for client components, one per tab. The moment someone signs in or out it is emptied,
 * here, while rendering, so no component below reads the last person's data or starts a read before it.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const { key } = useSession();
  // Rendering on the server: a client for this render only, never one shared between requests.
  const [renderClient] = useState(() => (isServer ? makeQueryClient({ server: true }) : null));
  const client = renderClient ?? tabQueryClient(key);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
