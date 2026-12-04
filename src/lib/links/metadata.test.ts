import { describe, expect, it } from "vitest";
import { entityMetadata, type EntityPreview } from "./metadata";

const event: EntityPreview = {
  kind: "event",
  id: "E",
  title: "Sunset run",
  description: "Meet at the gate.\n\nBring  water.",
  image: "https://togeda-bucket.s3.amazonaws.com/e.jpg",
  place: "Sofia, Bulgaria",
  isPrivate: false,
};

describe("entityMetadata", () => {
  it("previews the title, the description and the first photo, with the path URL as canonical", () => {
    const meta = entityMetadata(event);
    expect(meta.title).toBe("Sunset run");
    expect(meta.description).toBe("Meet at the gate. Bring water.");
    expect(meta.alternates?.canonical).toBe("https://app.togeda.net/event/E");
    expect(meta.openGraph).toMatchObject({
      url: "https://app.togeda.net/event/E",
      title: "Sunset run",
      images: [{ url: "https://togeda-bucket.s3.amazonaws.com/e.jpg", alt: "Sunset run" }],
    });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
    expect(meta.robots).toBeUndefined();
  });

  it("cuts a long description at 160 characters like iOS truncatedText", () => {
    const meta = entityMetadata({ ...event, description: "a".repeat(200) });
    expect(meta.description).toBe(`${"a".repeat(160)}...`);
  });

  it("falls back to the place, and to nothing", () => {
    expect(entityMetadata({ ...event, description: "  \n " }).description).toBe("Sofia, Bulgaria");
    expect(entityMetadata({ ...event, description: null, place: "" }).description).toBeUndefined();
  });

  it("has no image without a photo", () => {
    const meta = entityMetadata({ ...event, image: undefined });
    expect(meta.openGraph).toMatchObject({ images: undefined });
    expect(meta.twitter).toMatchObject({ card: "summary", images: undefined });
  });

  it("keeps a private page out of search engines", () => {
    expect(entityMetadata({ ...event, kind: "club", id: "C", isPrivate: true })).toMatchObject({
      robots: { index: false },
      alternates: { canonical: "https://app.togeda.net/club/C" },
    });
  });
});
