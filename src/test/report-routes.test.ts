// The two routes ticket 2.5 adds, driven as Next drives them. `api-routes.test.ts` checks that each
// browser call reaches the right route; this checks what the routes then do.
//
// The report route is the one that matters: the browser sends ids and free text, and the route maps
// them to a `reportType` and composes the `description` from its own copy of the reason tree. Every
// refusal in the spec's acceptance criteria is asserted here, each with "and the backend was never
// called", because a refusal that still files a report is the failure this is guarding against.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("~/env.js", () => ({ env: { NODE_ENV: "test" } }));

let sessions = 0;
/** A different username per call, so no test inherits another's per-person rate-limit budget. */
vi.mock("~/lib/auth/session", () => ({
  readSession: vi.fn(async (token: string | undefined) =>
    token ? { user: { sub: "me-id", username: `me-${++sessions}` }, accessToken: token } : null,
  ),
}));

const backend = {
  reports: { sendReport: vi.fn() },
  posts: { hideOrRevealPost: vi.fn() },
};

vi.mock("~/lib/api", () => ({
  createTogedaApi: vi.fn(() => backend),
  publicApi: vi.fn(() => backend),
}));

vi.spyOn(console, "warn").mockImplementation(() => undefined);
vi.spyOn(console, "error").mockImplementation(() => undefined);

const { sessionCookies } = await import("~/lib/auth/cookies");
const { TogedaApiError } = await import("~/lib/api/errors");
const { POST: sendReport } = await import("~/app/api/reports/[kind]/[id]/route");
const { POST: hideEvent } = await import("~/app/api/events/[eventId]/hide/route");

const PHOTO = "https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/evidence-1.jpeg";

let ip = 0;
function request(path: string, body: unknown) {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: new Headers({
      "x-forwarded-for": `10.2.${Math.floor(++ip / 250)}.${ip % 250}`,
      cookie: `${sessionCookies.names.access}=access-token; ${sessionCookies.names.refresh}=refresh-token`,
      "content-type": "application/json",
      "user-agent": "Mozilla/5.0 (QA)",
    }),
    body: JSON.stringify(body),
  });
}

const segments = (params: Record<string, string>) => ({ params: Promise.resolve(params) });

/** Posts a report about an event, a club or a person. */
function report(kind: "event" | "club" | "user", id: string, body: unknown) {
  return sendReport(request(`/api/reports/${kind}/${id}`, body), segments({ kind, id }));
}

beforeEach(() => {
  vi.clearAllMocks();
  backend.posts.hideOrRevealPost.mockResolvedValue({ success: true });
});

describe("POST /api/reports/[kind]/[id]", () => {
  it("maps a chosen option to iOS's own reportType, description and target", async () => {
    const res = await report("event", "EV-1", { reason: "photos", option: "nudity" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(backend.reports.sendReport).toHaveBeenCalledWith({
      reportType: "INAPPROPRIATE_PHOTOS",
      description: "Nudity or sexual activity",
      reportedPost: "EV-1",
    });
  });

  it("names exactly one target, the one in the path", async () => {
    await report("club", "CL-1", { reason: "advertising" });
    await report("user", "US-1", { reason: "fake-profile" });

    const [club] = backend.reports.sendReport.mock.calls[0] as [Record<string, unknown>];
    const [user] = backend.reports.sendReport.mock.calls[1] as [Record<string, unknown>];
    // A text page sends what was typed and nothing else, so an empty comment is an empty description.
    expect(club).toEqual({ reportType: "ADVERTISING", description: "", reportedClub: "CL-1" });
    expect(Object.keys(user).filter((key) => key.startsWith("reported"))).toEqual(["reportedUser"]);
  });

  it("appends the evidence it was given, under the account of what happened", async () => {
    await report("user", "US-1", { reason: "in-person", option: "hurt", comment: "  at the meetup  ", evidence: [PHOTO] });

    expect(backend.reports.sendReport).toHaveBeenCalledWith({
      reportType: "ISSUE_IN_PERSON",
      description: `I was physically hurt: at the meetup\n\nEvidence:\n${PHOTO}`,
      reportedUser: "US-1",
    });
  });

  it("refuses a reason that is not on that kind's tree", async () => {
    const unknown = await report("event", "EV-1", { reason: "made-up" });
    // Scam is an event reason; a person cannot be reported for it.
    const wrongTree = await report("user", "US-1", { reason: "scam", option: "host-absent" });

    expect([unknown.status, wrongTree.status]).toEqual([400, 400]);
    expect(await unknown.json()).toEqual({ error: "We don't know that reason" });
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("refuses an option that belongs to another page", async () => {
    const res = await report("event", "EV-1", { reason: "photos", option: "host-absent" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "We don't know that option" });
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("refuses an in-person report with no account of what happened", async () => {
    const blank = await report("user", "US-1", { reason: "in-person", option: "harassed", comment: "   " });
    const missing = await report("user", "US-1", { reason: "in-person", option: "harassed" });
    const noOption = await report("user", "US-1", { reason: "in-person", comment: "they pushed me" });

    expect([blank.status, missing.status, noOption.status]).toEqual([400, 400, 400]);
    expect(await blank.json()).toEqual({ error: "Please finish the report before sending it" });
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("refuses a choice page with nothing chosen", async () => {
    const res = await report("event", "EV-1", { reason: "photos" });

    expect(res.status).toBe(400);
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("takes a text page with no comment, as iOS does", async () => {
    const res = await report("event", "EV-1", { reason: "abusive-text", comment: "" });

    expect(res.status).toBe(200);
    expect(backend.reports.sendReport).toHaveBeenCalledWith({
      reportType: "ABUSIVE_TEXT",
      description: "",
      reportedPost: "EV-1",
    });
  });

  it("refuses evidence that isn't one of our own photos, however many", async () => {
    const elsewhere = await report("user", "US-1", { reason: "other", evidence: ["https://evil.example.com/x.jpeg"] });
    const tooLong = await report("user", "US-1", {
      reason: "other",
      evidence: [`https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/${"a".repeat(400)}.jpeg`],
    });
    const tooMany = await report("user", "US-1", { reason: "other", evidence: Array.from({ length: 11 }, () => PHOTO) });

    expect([elsewhere.status, tooLong.status, tooMany.status]).toEqual([400, 400, 400]);
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("refuses a comment past the ceiling", async () => {
    const res = await report("event", "EV-1", { reason: "abusive-text", comment: "x".repeat(4001) });

    expect(res.status).toBe(400);
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("turns the backend's 'already reported' into the success the person wanted", async () => {
    backend.reports.sendReport.mockRejectedValueOnce(new TogedaApiError("sendReport", 409, undefined));
    const res = await report("event", "EV-1", { reason: "advertising" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });

  it("answers its own wording when the backend fails, never the backend's", async () => {
    backend.reports.sendReport.mockRejectedValueOnce(
      new TogedaApiError("sendReport", 500, { message: "NullPointerException at ReportService" } as never),
    );
    const res = await report("event", "EV-1", { reason: "advertising" });

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "Couldn't send your report. Please try again." });
  });

  it("refuses a report from nobody", async () => {
    const res = await sendReport(
      new NextRequest("http://localhost/api/reports/event/EV-1", {
        method: "POST",
        headers: new Headers({ "content-type": "application/json", "x-forwarded-for": "10.3.0.1" }),
        body: JSON.stringify({ reason: "advertising" }),
      }),
      segments({ kind: "event", id: "EV-1" }),
    );

    expect(res.status).toBe(401);
    expect(backend.reports.sendReport).not.toHaveBeenCalled();
  });

  it("answers nothing cacheable", async () => {
    const res = await report("event", "EV-1", { reason: "advertising" });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("POST /api/events/[eventId]/hide", () => {
  const hide = (body: unknown) => hideEvent(request("/api/events/EV-1/hide", body), segments({ eventId: "EV-1" }));

  it("passes the direction through and forwards the backend's own answer", async () => {
    const hidden = await hide({ hide: true });
    expect(hidden.status).toBe(200);
    expect(await hidden.json()).toEqual({ success: true });
    expect(backend.posts.hideOrRevealPost).toHaveBeenCalledWith("EV-1", true);

    backend.posts.hideOrRevealPost.mockResolvedValueOnce({ success: false });
    const refused = await hide({ hide: false });
    expect(await refused.json()).toEqual({ success: false });
    expect(backend.posts.hideOrRevealPost).toHaveBeenLastCalledWith("EV-1", false);
  });

  it("refuses a body without a direction", async () => {
    const res = await hide({});
    expect(res.status).toBe(400);
    expect(backend.posts.hideOrRevealPost).not.toHaveBeenCalled();
  });
});
