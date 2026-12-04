import { AppOnlyState } from "~/components/app-store/AppOnlyState";
import { PageContainer } from "~/components/layout/PageContainer";
import { TopBar } from "~/components/layout/TopBar";

/** Chats (ticket 7.2 builds it). */
export default function Page() {
  return (
    <>
      <TopBar title="Chats" />
      <PageContainer>
        <AppOnlyState title="Chats are coming to the web" />
      </PageContainer>
    </>
  );
}
