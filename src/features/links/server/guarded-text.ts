import "server-only";
import { getAppConfig } from "~/lib/config/app-config";
import { type TextSegment, describeText } from "../logic/description";

/**
 * User-written text as the pieces a reader sees, flagged links marked. The rules come from
 * `/app/config` and stay on the server: the browser is handed the finished segments, so the list of
 * watched domains never ships with the page.
 */
export async function guardedText(text: string | null | undefined): Promise<TextSegment[]> {
  if (!text) return [];
  const { offPlatformLinks } = await getAppConfig();
  return describeText(text, offPlatformLinks);
}
