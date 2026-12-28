import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("~/env.js", () => ({ env: { NODE_ENV: "test" } }));

const { validate } = await import("./route-helpers");

async function refusal(schema: Parameters<typeof validate>[0], raw: unknown) {
  const result = validate(schema, raw);
  if (!result.error) throw new Error("expected a refusal");
  return { status: result.error.status, body: (await result.error.json()) as { error?: string } };
}

describe("validate", () => {
  it("passes a value that fits", () => {
    expect(validate(z.object({ a: z.string() }), { a: "x" }).data).toEqual({ a: "x" });
  });

  // Zod's own wording names our field types and reads as developer text. The answer carries no
  // message instead, and the caller shows its own copy for whatever it was trying to do.
  it("never forwards a message zod wrote itself", async () => {
    const { status, body } = await refusal(z.object({ city: z.string().optional() }), { city: null });
    expect(status).toBe(400);
    expect(body.error).toBeUndefined();
  });

  it("forwards a message we wrote on a refinement", async () => {
    const schema = z.object({ name: z.string().refine(() => false, "Please use only letters for your name.") });
    expect((await refusal(schema, { name: "Ada2" })).body.error).toBe("Please use only letters for your name.");
  });

  it("forwards a message we wrote on a bound", async () => {
    const schema = z.object({ tickets: z.array(z.string()).min(1, "Pick at least one ticket") });
    expect((await refusal(schema, { tickets: [] })).body.error).toBe("Pick at least one ticket");
  });

  it("keeps ours and drops zod's when a body fails both ways", async () => {
    const schema = z.object({ note: z.string().min(1, "Write something before sending"), count: z.number() });
    expect((await refusal(schema, { note: "", count: "x" })).body.error).toBe("Write something before sending");
  });
});
