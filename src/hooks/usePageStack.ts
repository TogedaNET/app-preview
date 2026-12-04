"use client";

import { useCallback, useMemo, useReducer } from "react";

/** A sheet's pages, last one shown (never empty), and the join steps its progress bar counts. */
export type PageStack<P, S> = { stack: [P, ...P[]]; journey: S[] };

export type PageMove<P, S> =
  | { type: "push"; page: P }
  /** One page back; the first page stays. */
  | { type: "back" }
  /** Starts over on `page`; a new journey when given. */
  | { type: "replaceAll"; page: P; journey?: S[] }
  /** Back to the first page of `page`'s kind, or to `page` alone when there is none. */
  | { type: "popTo"; page: P }
  /** Drops the top page when it is of this kind. */
  | { type: "popIf"; kind: string }
  | { type: "journey"; journey: (current: S[]) => S[] };

export function pageStackReducer<P extends { kind: string }, S>(state: PageStack<P, S>, move: PageMove<P, S>): PageStack<P, S> {
  const { stack } = state;
  switch (move.type) {
    case "push":
      return { ...state, stack: [...stack, move.page] };
    case "back": {
      const [first, ...rest] = stack;
      return rest.length > 0 ? { ...state, stack: [first, ...rest.slice(0, -1)] } : state;
    }
    case "replaceAll":
      return { stack: [move.page], journey: move.journey ?? state.journey };
    case "popTo": {
      const index = stack.findIndex((p) => p.kind === move.page.kind);
      const [first, ...rest] = stack;
      return { ...state, stack: index >= 0 ? [first, ...rest.slice(0, index)] : [move.page] };
    }
    case "popIf":
      return lastOf(stack).kind === move.kind ? pageStackReducer(state, { type: "back" }) : state;
    case "journey":
      return { ...state, journey: move.journey(state.journey) };
  }
}

const lastOf = <P,>(stack: [P, ...P[]]): P => stack[stack.length - 1] ?? stack[0];

/**
 * The page stack both join sheets walk (event and club). `onMove` runs on every push, back and
 * replaceAll: both sheets clear their error there.
 */
export function usePageStack<P extends { kind: string }, S>(initial: () => PageStack<P, S>, onMove?: () => void) {
  const [state, dispatch] = useReducer(
    (s: PageStack<P, S>, m: PageMove<P, S>) => pageStackReducer(s, m),
    undefined,
    initial,
  );

  const push = useCallback(
    (page: P) => {
      onMove?.();
      dispatch({ type: "push", page });
    },
    [onMove],
  );
  const back = useCallback(() => {
    onMove?.();
    dispatch({ type: "back" });
  }, [onMove]);
  const replaceAll = useCallback(
    (page: P, journey?: S[]) => {
      onMove?.();
      dispatch({ type: "replaceAll", page, journey });
    },
    [onMove],
  );
  const popTo = useCallback((page: P) => dispatch({ type: "popTo", page }), []);
  const popIf = useCallback((kind: P["kind"]) => dispatch({ type: "popIf", kind }), []);
  const setJourney = useCallback((journey: (current: S[]) => S[]) => dispatch({ type: "journey", journey }), []);

  return useMemo(
    () => ({ stack: state.stack, page: lastOf(state.stack), journey: state.journey, push, back, replaceAll, popTo, popIf, setJourney }),
    [state, push, back, replaceAll, popTo, popIf, setJourney],
  );
}

export type PageNav<P extends { kind: string }, S> = ReturnType<typeof usePageStack<P, S>>;
