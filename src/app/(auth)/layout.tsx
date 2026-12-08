import { Suspense } from "react";
import { AuthPagesFlow } from "~/features/auth/components/AuthFlowProvider";

/**
 * The sign-in pages (ticket 1.1: login, register, verify, forgot password): a centred column, no
 * navigation. Onboarding is **not** one of them — it is a `(focus)` route (ticket 1.5), because it
 * is a task a signed-in person has to finish, not a way in.
 *
 * The flow provider lives **here**, not on each page, so moving from `/register` to `/verify` keeps
 * the email and password in memory while the URL stays clean — a layout survives a client-side
 * navigation between its own pages. `Suspense` because the provider reads `returnTo` from the query.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-fg">
      <div className="w-full max-w-md py-10">
        <Suspense>
          <AuthPagesFlow>{children}</AuthPagesFlow>
        </Suspense>
      </div>
    </main>
  );
}
