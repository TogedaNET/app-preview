// Moved to `components/ui` by ticket 2.1: the feed's cards need it, and `features/profile` already
// imports `features/feed`, so the other direction would be a cycle the architecture test fails.
export { RoleSeal, sealRole, type SealRole } from "~/components/ui/RoleSeal";
