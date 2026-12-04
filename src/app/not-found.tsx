import { NotFound } from "~/components/states/NotFound";

/** A 404 outside the groups (the (main) catch-all takes unknown addresses, inside the shell). */
export default function RootNotFound() {
  return <NotFound kind="page" />;
}
