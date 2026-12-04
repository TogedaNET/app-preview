/**
 * The sign-in pages (ticket 1.1: login, register, verify, forgot password, onboarding): a centred
 * column, no navigation. Sending a signed-in visitor on is 1.1's, since onboarding is for them.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-fg">
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
