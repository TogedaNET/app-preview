// What the /api/blocked routes accept (ticket 1.6). Pure zod: safe anywhere.
import { z } from "zod";

/** iOS caps the appeal at 4000 characters as you type (`BlockedDeviceView.swift:147`), and the
 * backend's `AppealRequestDto.text` has `maxLength: 4000`. The route takes nothing else: the case and
 * the `claimed*` identity come from the httpOnly cookie, never from the form. */
export const appealSchema = z.object({
  text: z.string().trim().min(1, "Write something before sending").max(4000, "An appeal is at most 4000 characters"),
});

export type AppealInput = z.infer<typeof appealSchema>;
