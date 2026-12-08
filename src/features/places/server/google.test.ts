// What we send Google and what we make of what comes back. Google itself is never called: the
// Places API (New) is not enabled on the project yet, so these fixtures are the contract.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env: { GOOGLE_MAPS_SERVER_KEY?: string } = { GOOGLE_MAPS_SERVER_KEY: "test-key" };
vi.mock("~/env.js", () => ({ env }));
const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);

const { lookupFailure, resolvePlace, reverseGeocode, suggestPlaces } = await import("./google");
const { biasRectangle } = await import("../logic/place");

/** The JSON a call sent. */
function sentBody(init: RequestInit | undefined): Record<string, unknown> {
  return JSON.parse(typeof init?.body === "string" ? init.body : "{}") as Record<string, unknown>;
}

/** The next answer Google gives, and the calls it was asked for. */
function googleAnswers(...answers: Array<{ status?: number; body?: unknown } | Error>) {
  const fetchMock = vi.fn(async (..._args: [string, RequestInit?]) => {
    const answer = answers.shift() ?? { body: {} };
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const sofiaSuggestion = {
  suggestions: [
    {
      placePrediction: {
        placeId: "ChIJ1",
        structuredFormat: { mainText: { text: "Sofia" }, secondaryText: { text: "Bulgaria" } },
      },
    },
  ],
};

const sofiaDetails = {
  id: "ChIJ1",
  displayName: { text: "Sofia" },
  location: { latitude: 42.6977, longitude: 23.3219 },
  addressComponents: [
    { longText: "Sofia", types: ["locality"] },
    { longText: "Bulgaria", types: ["country"] },
  ],
};

beforeEach(() => {
  env.GOOGLE_MAPS_SERVER_KEY = "test-key";
  logged.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("suggestPlaces", () => {
  it("asks for cities in English, with the key in a header", async () => {
    const fetchMock = googleAnswers({ body: sofiaSuggestion });
    const lookup = await suggestPlaces({ query: "sof", mode: "cities", sessionToken: "token-1" });

    expect(lookup).toEqual({ ok: true, data: [{ id: "ChIJ1", main: "Sofia", secondary: "Bulgaria" }] });
    const [url, init] = fetchMock.mock.calls[0] ?? ["", undefined];
    expect(url).toBe("https://places.googleapis.com/v1/places:autocomplete");
    expect(new Headers(init?.headers).get("X-Goog-Api-Key")).toBe("test-key");
    expect(sentBody(init)).toEqual({
      input: "sof",
      includedPrimaryTypes: ["(cities)"],
      languageCode: "en",
      sessionToken: "token-1",
    });
  });

  it("offers everything in places mode, and sends the 1,000 km rectangle when given a centre", async () => {
    const fetchMock = googleAnswers({ body: sofiaSuggestion });
    await suggestPlaces({ query: "pizza", mode: "places", bias: { latitude: 42.6977, longitude: 23.3219 } });

    const body = sentBody(fetchMock.mock.calls[0]?.[1]);
    expect(body.includedPrimaryTypes).toBeUndefined();
    // The rectangle's own numbers are pinned in logic/place.test.ts.
    expect(body.locationBias).toEqual({ rectangle: biasRectangle({ latitude: 42.6977, longitude: 23.3219 }) });
  });

  it("keeps five rows at most", async () => {
    const many = { suggestions: Array.from({ length: 9 }, (_, i) => ({ placePrediction: { placeId: `p${i}`, text: { text: `City ${i}` } } })) };
    googleAnswers({ body: many });
    const lookup = await suggestPlaces({ query: "a", mode: "cities" });
    expect(lookup.ok && lookup.data).toHaveLength(5);
  });

  it("reads an empty answer as no match", async () => {
    googleAnswers({ body: {} });
    expect(await suggestPlaces({ query: "zzz", mode: "cities" })).toEqual({ ok: true, data: [] });
  });

  it("calls nothing and says so when the deployment has no key", async () => {
    env.GOOGLE_MAPS_SERVER_KEY = undefined;
    const fetchMock = googleAnswers();
    expect(await suggestPlaces({ query: "sof", mode: "cities" })).toEqual({ ok: false, reason: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails on a refusal, a thrown fetch and JSON that isn't Google's shape", async () => {
    googleAnswers({ status: 403, body: { error: { message: "This API is not enabled" } } });
    expect(await suggestPlaces({ query: "sof", mode: "cities" })).toEqual({ ok: false, reason: "failed" });

    googleAnswers(Object.assign(new Error("timed out"), { name: "TimeoutError" }));
    expect(await suggestPlaces({ query: "sof", mode: "cities" })).toEqual({ ok: false, reason: "failed" });

    googleAnswers({ body: { suggestions: "nope" } });
    expect(await suggestPlaces({ query: "sof", mode: "cities" })).toEqual({ ok: false, reason: "failed" });
  });

  it("never writes the key or the URL to the log", async () => {
    googleAnswers({ status: 500 });
    await suggestPlaces({ query: "sof", mode: "cities" });
    for (const [line] of logged.mock.calls) expect(String(line)).not.toMatch(/test-key|places\.googleapis/);
  });
});

describe("resolvePlace", () => {
  it("asks for the fields we read, in English", async () => {
    const fetchMock = googleAnswers({ body: sofiaDetails });
    const lookup = await resolvePlace({ id: "ChIJ1", mode: "cities", sessionToken: "token-1" });

    expect(lookup).toEqual({
      ok: true,
      data: { name: "Sofia, Bulgaria", city: "Sofia", state: "", country: "Bulgaria", latitude: 42.6977, longitude: 23.3219 },
    });
    const [url, init] = fetchMock.mock.calls[0] ?? ["", undefined];
    expect(url).toBe("https://places.googleapis.com/v1/places/ChIJ1?languageCode=en&sessionToken=token-1");
    expect(new Headers(init?.headers).get("X-Goog-FieldMask")).toBe(
      "id,displayName,formattedAddress,location,addressComponents",
    );
  });

  it("escapes a forged id into the path instead of trusting it", async () => {
    const fetchMock = googleAnswers({ body: sofiaDetails });
    await resolvePlace({ id: "../../v1/places:autocomplete", mode: "cities" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://places.googleapis.com/v1/places/..%2F..%2Fv1%2Fplaces%3Aautocomplete?languageCode=en",
    );
  });

  it("refuses a street address in cities mode", async () => {
    googleAnswers({
      body: {
        ...sofiaDetails,
        addressComponents: [
          { longText: "18", types: ["street_number"] },
          { longText: "Gogol Street", types: ["route"] },
          { longText: "Sofia", types: ["locality"] },
        ],
      },
    });
    expect(await resolvePlace({ id: "ChIJ1", mode: "cities" })).toEqual({ ok: false, reason: "notACity" });
  });

  it("answers notFound when Google has no such place", async () => {
    googleAnswers({ status: 404 });
    expect(await resolvePlace({ id: "gone", mode: "cities" })).toEqual({ ok: false, reason: "notFound" });
  });
});

describe("reverseGeocode", () => {
  const point = { latitude: 42.65, longitude: 23.38 };

  it("names the point it was given, keeping its coordinates", async () => {
    const fetchMock = googleAnswers({
      body: {
        status: "OK",
        results: [
          {
            address_components: [
              { long_name: "Sofia", types: ["locality"] },
              { long_name: "Bulgaria", types: ["country"] },
            ],
          },
        ],
      },
    });
    expect(await reverseGeocode(point)).toEqual({
      ok: true,
      data: { city: "Sofia", country: "Bulgaria", latitude: 42.65, longitude: 23.38 },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toContain("latlng=42.65%2C23.38&language=en");
  });

  it("answers no city rather than a failure when Google finds nothing", async () => {
    googleAnswers({ body: { status: "ZERO_RESULTS", results: [] } });
    expect(await reverseGeocode(point)).toEqual({ ok: true, data: null });
  });
});

describe("lookupFailure", () => {
  it("gives each reason its own status and code", async () => {
    const answer = async (reason: Parameters<typeof lookupFailure>[0]) => {
      const res = lookupFailure(reason, "Couldn't search right now.");
      return { status: res.status, body: (await res.json()) as Record<string, unknown> };
    };
    expect(await answer("unavailable")).toEqual({
      status: 503,
      body: { error: "Couldn't search right now.", code: "PLACES_UNAVAILABLE" },
    });
    expect(await answer("notFound")).toEqual({
      status: 404,
      body: { error: "Couldn't open that place. Please try again.", code: "NOT_FOUND" },
    });
    expect(await answer("notACity")).toEqual({
      status: 422,
      body: { error: "Choose a city or town.", code: "NOT_A_CITY" },
    });
    expect(await answer("failed")).toEqual({ status: 502, body: { error: "Couldn't search right now." } });
  });
});
