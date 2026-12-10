import type { Metadata } from "next";
import { Banner } from "~/components/ui/Banner";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";
import { BirthdayForm } from "~/features/profile/components/BirthdayForm";
import { getProfileEditData } from "~/features/profile/server/edit";
import { requireSession } from "~/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * The one-time birthday change (ticket 1.8, iOS `EditProfileBirthdayView`).
 *
 * Its own route, not a sheet: it is the single irreversible thing this screen can do, so it must
 * survive a reload, be reachable by back, and be guarded by its URL. iOS can only grey out the row
 * that opens it; a URL can be typed, so the page refuses as well — and when the flag can't be read
 * at all it errs towards refusing (`server/edit.ts`).
 */
export default async function Page() {
  await requireSession("/profile/edit/birthday");
  const data = await getProfileEditData();

  return (
    <>
      <TopBar title="Birthday" back="/profile/edit" />
      <PageContainer className="max-w-2xl py-6">
        {data === null || data.alreadyEdited ? (
          <Banner tone="info" title="Birthday already changed">
            You&apos;ve already changed your birthday and it can&apos;t be changed again.
          </Banner>
        ) : (
          <BirthdayForm />
        )}
      </PageContainer>
    </>
  );
}
