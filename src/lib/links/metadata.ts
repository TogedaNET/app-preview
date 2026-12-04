// What a shared event or club link previews as (chat apps, X, search engines). Web only: iOS has
// no link previews. Pure: safe anywhere.
import type { Metadata } from "next";
import { truncatedText } from "~/lib/format/text";
import { canonicalUrl, type EntityKind } from "./urls";

const DESCRIPTION_LENGTH = 160;

export type EntityPreview = {
  kind: EntityKind;
  id: string;
  title: string;
  description: string | null | undefined;
  /** The first photo. */
  image: string | null | undefined;
  /** City and country only, never the venue or the street: an ask-to-join page hides those. */
  place: string;
  /** `accessibility: PRIVATE`: the host chose "won't be visible for everyone". */
  isPrivate: boolean;
};

/**
 * The title (the root layout adds " · Togeda"), the description cut like iOS's truncatedText, the
 * first photo, the canonical path URL, and noindex for a private page.
 */
export function entityMetadata(preview: EntityPreview): Metadata {
  const text = preview.description?.replace(/\s+/g, " ").trim();
  const description = text ? truncatedText(text, DESCRIPTION_LENGTH) : preview.place || undefined;
  const url = canonicalUrl(preview.kind, preview.id);
  const image = preview.image ?? undefined;
  return {
    title: preview.title,
    description,
    alternates: { canonical: url },
    ...(preview.isPrivate ? { robots: { index: false } } : {}),
    openGraph: {
      type: "website",
      siteName: "Togeda",
      url,
      title: preview.title,
      description,
      images: image ? [{ url: image, alt: preview.title }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: preview.title,
      description,
      images: image ? [image] : undefined,
    },
  };
}
