import { Suspense } from "react";
import UserBadge from "~/features/auth/components/UserBadge";

/** Outside the app shell until 0.8 moves this page into (main); then this layout and UserBadge go. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <UserBadge />
      </Suspense>
      {children}
    </>
  );
}
