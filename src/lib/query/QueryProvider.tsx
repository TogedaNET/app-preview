"use client";

import { QueryClientProvider, isServer } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useSession } from "~/lib/session/SessionProvider";
import { makeQueryClient, readEmptiedAgain, tabQueryClient } from "./client";

/**
 * The query cache for client components, one per tab. The moment someone signs in or out it is emptied,
 * here, while rendering, so no component below reads the last person's data or starts a read before it.
 * After that render, what is still shown and still enabled is read again (`readEmptiedAgain`).
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const { key } = useSession();
  // Rendering on the server: a client for this render only, never one shared between requests.
  const [renderClient] = useState(() => (isServer ? makeQueryClient({ server: true }) : null));
  const client = renderClient ?? tabQueryClient(key);

  // This effect runs after the components below have applied their new options (children's effects
  // run first). Compared with the last key, not a first-run flag: Strict Mode runs effects twice.
  const lastKey = useRef(key);
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    void readEmptiedAgain(client);
  }, [client, key]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
