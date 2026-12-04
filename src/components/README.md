# Shared UI

Shared UI that any feature may use. Never imports from `features/` or `app/` (checked by `src/test/architecture.test.ts` and ESLint). Subfolders: `ui/` (primitives), `entity/` (shared page pieces), `app-store/` (the native app from the web), and from later tickets `layout/`, `lists/`, `states/`.
