import Image from "next/image";
import { StoreButtons } from "./StoreButtons";

/**
 * A part of Togeda the web doesn't have yet: says so and offers the app. The destinations later
 * tickets build use it until their page lands.
 */
export function AppOnlyState({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center gap-6 px-2 py-12 text-center">
      <Image src="/togeda-logo.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl" />
      <div>
        <h2 className="text-lg font-bold text-fg">{title}</h2>
        <p className="mt-1 text-sm text-fg-muted">Until then, it&apos;s in the Togeda app.</p>
      </div>
      <div className="w-full max-w-sm">
        <StoreButtons />
      </div>
    </div>
  );
}
