# Feature slices

One folder per domain. Each README says what the slice owns, its routes, the iOS files it ports and its tickets.

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/` (`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. Create a subfolder when the first file needs it. See `docs/web-app/ARCHITECTURE.md` §3 for the import rules.

A feature may use another feature's `components/`, `hooks/` and `logic/`, never its `server/`. No cycles: when two features need each other, move the shared piece into `src/components/` or `src/lib/`.

These rules are checked by `src/test/architecture.test.ts` and by ESLint.
