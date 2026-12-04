"use client";

import { createContext, useContext } from "react";

export type ShellCountsValue = { unreadMessages: number; unreadNotifications: number };

const ShellCountsContext = createContext<ShellCountsValue>({ unreadMessages: 0, unreadNotifications: 0 });

/**
 * The unread counts the navigation's badges show. Nothing provides them yet, so they read 0;
 * notifications (6.2) and realtime (7.1) wrap the shell with this provider.
 */
export const ShellCountsProvider = ShellCountsContext.Provider;

export function useShellCounts(): ShellCountsValue {
  return useContext(ShellCountsContext);
}
