/** Full-screen tasks (create, later edit): no navigation; each page's top bar has a close button. */
export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return <main className="min-h-dvh bg-canvas pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-fg">{children}</main>;
}
