import "server-only";
import type { TogedaApi } from "~/lib/api";
import { type ClubGate, clubGateFrom } from "../logic/people";

/**
 * Who may act on a club's members, checked on our side before the backend is asked.
 *
 * `features/events/server/host-gate.ts` is the same thing for an event, and its reasoning holds
 * here word for word: the backend is expected to refuse everyone else too, but nobody has confirmed
 * it (QA-FINDINGS 21.1 — the 403 in the spec appears on 238 of 242 operations, so it is generator
 * boilerplate and no evidence at all), and confirming it means calling a write endpoint as a
 * non-admin, which changes a real club. Four writes that can throw somebody out of a club, hand or
 * take an admin role and move a paying member's tier are not worth leaving on an unverified
 * assumption.
 *
 * This protects our own `/api` only. The backend stays reachable by the iOS app and by anyone
 * holding a token, so it does **not** replace the backend's own check — it stops these routes being
 * the easy path to a hole we cannot see.
 *
 * A refusal is **not found**, not forbidden: a stranger guessing ids learns nothing about which
 * clubs exist, or who is in them. That is 3.4's reasoning, and it applies the same way here.
 *
 * Each gate costs one read of the club as the viewer. All four actions are rare and deliberate, so
 * the extra round trip is not worth optimising away. The rules themselves are pure and tested in
 * `../logic/people.ts`; this file is only the read.
 */
export async function readClubGate(api: TogedaApi, clubId: string, viewerId: string): Promise<ClubGate> {
  return clubGateFrom(await api.clubs.getClubById(clubId), viewerId);
}
