import { NotFound } from "~/components/states/NotFound";

/** Any (main) address that leads nowhere, inside the shell. Event and club pages have their own. */
export default function MainNotFound() {
  return <NotFound kind="page" />;
}
