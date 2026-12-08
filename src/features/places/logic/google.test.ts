// Google's answers in, our shapes out. Fixtures are the shapes Google's own reference documents,
// cut down to the fields our field mask asks for.
import { describe, expect, it } from "vitest";
import {
  cityAtPoint,
  cityOf,
  highlightRanges,
  isStreetLevel,
  parsePlace,
  parseSuggestions,
  resolveCity,
  resolveVenue,
} from "./google";

const sofiaPlace = {
  id: "ChIJ73H6Hy6DqkAR-l_Dvf9Wa_Y",
  displayName: { text: "Sofia" },
  formattedAddress: "Sofia, Bulgaria",
  location: { latitude: 42.6977, longitude: 23.3219 },
  addressComponents: [
    { longText: "Sofia", types: ["locality", "political"] },
    { longText: "Sofia-grad", types: ["administrative_area_level_1", "political"] },
    { longText: "Bulgaria", types: ["country", "political"] },
  ],
};

const place = (json: unknown) => {
  const parsed = parsePlace(json);
  if (!parsed) throw new Error("the fixture should parse");
  return parsed;
};

describe("parseSuggestions", () => {
  it("takes the two lines of each place prediction", () => {
    expect(
      parseSuggestions({
        suggestions: [
          {
            placePrediction: {
              placeId: "ChIJ1",
              text: { text: "Sofia, Bulgaria" },
              structuredFormat: { mainText: { text: "Sofia" }, secondaryText: { text: "Bulgaria" } },
            },
          },
        ],
      }),
    ).toEqual([{ id: "ChIJ1", main: "Sofia", secondary: "Bulgaria" }]);
  });

  it("reads no suggestions as no match, not as a failure", () => {
    expect(parseSuggestions({})).toEqual([]);
    expect(parseSuggestions({ suggestions: [] })).toEqual([]);
  });

  it("skips a query prediction, which has no place to resolve", () => {
    expect(parseSuggestions({ suggestions: [{ queryPrediction: { text: { text: "pizza" } } }] })).toEqual([]);
  });

  it("falls back to the one-line text when there is no structured format", () => {
    const rows = parseSuggestions({ suggestions: [{ placePrediction: { placeId: "ChIJ1", text: { text: "Sofia" } } }] });
    expect(rows).toEqual([{ id: "ChIJ1", main: "Sofia", secondary: "" }]);
  });

  it("refuses JSON that isn't the documented shape instead of reading empty strings from it", () => {
    expect(parseSuggestions({ suggestions: {} })).toBeNull();
    expect(parseSuggestions({ suggestions: [{ placePrediction: { placeId: "" } }] })).toBeNull();
    expect(parseSuggestions("<html>502</html>")).toBeNull();
  });
});

describe("parsePlace", () => {
  it("refuses a place with no point", () => {
    expect(parsePlace({ id: "ChIJ1", displayName: { text: "Sofia" } })).toBeNull();
    expect(parsePlace({ ...sofiaPlace, location: { latitude: "42" } })).toBeNull();
  });
});

describe("cityOf", () => {
  it("prefers the locality, then the postal town, then the third-level area, then the name", () => {
    expect(cityOf(place(sofiaPlace))).toBe("Sofia");
    const base = { ...sofiaPlace, displayName: { text: "Somewhere" } };
    expect(cityOf(place({ ...base, addressComponents: [{ longText: "Reading", types: ["postal_town"] }] }))).toBe("Reading");
    expect(
      cityOf(place({ ...base, addressComponents: [{ longText: "Bankya", types: ["administrative_area_level_3"] }] })),
    ).toBe("Bankya");
    expect(cityOf(place({ ...base, addressComponents: [] }))).toBe("Somewhere");
  });
});

describe("resolveCity", () => {
  it("names a city 'City, Country' and sends no address", () => {
    expect(resolveCity(place(sofiaPlace))).toEqual({
      name: "Sofia, Bulgaria",
      city: "Sofia",
      state: "Sofia-grad",
      country: "Bulgaria",
      latitude: 42.6977,
      longitude: 23.3219,
    });
  });

  it("names a city alone when Google knows no country", () => {
    const noCountry = { ...sofiaPlace, addressComponents: [{ longText: "Sofia", types: ["locality"] }] };
    expect(resolveCity(place(noCountry))?.name).toBe("Sofia");
  });

  it("refuses a street address, as iOS does", () => {
    const street = {
      ...sofiaPlace,
      addressComponents: [
        { longText: "18", types: ["street_number"] },
        { longText: "Gogol Street", types: ["route"] },
        { longText: "Sofia", types: ["locality"] },
        { longText: "Bulgaria", types: ["country"] },
      ],
    };
    expect(isStreetLevel(place(street))).toBe(true);
    expect(resolveCity(place(street))).toBeNull();
  });

  it("refuses a place with no city at all", () => {
    expect(resolveCity(place({ ...sofiaPlace, displayName: undefined, addressComponents: [] }))).toBeNull();
  });
});

describe("resolveVenue", () => {
  it("takes the display name and the house number with the street", () => {
    const venue = {
      ...sofiaPlace,
      displayName: { text: "Raiffeisen Bank" },
      addressComponents: [
        { longText: "18", types: ["street_number"] },
        { longText: "Gogol Street", types: ["route"] },
        { longText: "Sofia", types: ["locality"] },
        { longText: "Sofia-grad", types: ["administrative_area_level_1"] },
        { longText: "Bulgaria", types: ["country"] },
      ],
    };
    expect(resolveVenue(place(venue))).toEqual({
      name: "Raiffeisen Bank",
      address: "18 Gogol Street",
      city: "Sofia",
      state: "Sofia-grad",
      country: "Bulgaria",
      latitude: 42.6977,
      longitude: 23.3219,
    });
  });

  it("leaves out the address when there is no street at all", () => {
    const resolved = resolveVenue(place(sofiaPlace));
    expect(resolved && "address" in resolved).toBe(false);
  });

  it("falls back to the formatted address when Google sends no name", () => {
    expect(resolveVenue(place({ ...sofiaPlace, displayName: undefined }))?.name).toBe("Sofia, Bulgaria");
    expect(resolveVenue(place({ ...sofiaPlace, displayName: undefined, formattedAddress: undefined }))).toBeNull();
  });

  it("keeps no city when Google names none, rather than the venue's own name", () => {
    const atSea = { ...sofiaPlace, displayName: { text: "Lighthouse" }, addressComponents: [] };
    expect(resolveVenue(place(atSea))?.city).toBe("");
  });
});

describe("cityAtPoint", () => {
  const point = { latitude: 42.65, longitude: 23.38 };
  const geocode = {
    status: "OK",
    results: [
      {
        address_components: [
          { long_name: "Sofia", types: ["locality", "political"] },
          { long_name: "Bulgaria", types: ["country", "political"] },
        ],
      },
    ],
  };

  it("keeps the point it was asked about, not the city's middle", () => {
    expect(cityAtPoint(geocode, point)).toEqual({
      ok: true,
      place: { city: "Sofia", country: "Bulgaria", latitude: 42.65, longitude: 23.38 },
    });
  });

  it("answers no city when Google knows none there", () => {
    expect(cityAtPoint({ status: "ZERO_RESULTS", results: [] }, point)).toEqual({ ok: true, place: null });
    expect(cityAtPoint({ status: "OK", results: [{ address_components: [] }] }, point)).toEqual({
      ok: true,
      place: null,
    });
  });

  it("fails when Google refuses, rather than claiming there is no city there", () => {
    // The Geocoding API answers 200 with a status, so this is the only sign the key was refused.
    expect(cityAtPoint({ status: "REQUEST_DENIED", error_message: "bad key" }, point)).toEqual({ ok: false });
    expect(cityAtPoint({ status: "OVER_QUERY_LIMIT" }, point)).toEqual({ ok: false });
  });

  it("fails on an answer that isn't the documented shape", () => {
    expect(cityAtPoint({ error: "boom" }, point)).toEqual({ ok: false });
  });

  it("skips a result with no city and takes the next one", () => {
    const results = [{ address_components: [{ long_name: "10", types: ["street_number"] }] }, ...geocode.results];
    const lookup = cityAtPoint({ status: "OK", results }, point);
    expect(lookup.ok && lookup.place?.city).toBe("Sofia");
  });
});

describe("highlightRanges", () => {
  it("marks every word of the query", () => {
    expect(highlightRanges("Sofia, Bulgaria", "sof bul")).toEqual([
      { start: 0, end: 3 },
      { start: 7, end: 10 },
    ]);
  });

  it("marks the right characters of a Cyrillic name", () => {
    // Google's own match offsets are byte offsets, which would land mid-letter here.
    expect(highlightRanges("София, България", "соф")).toEqual([{ start: 0, end: 3 }]);
  });

  it("joins spans that touch, so no character is bold twice", () => {
    expect(highlightRanges("Sofia", "so of")).toEqual([{ start: 0, end: 3 }]);
  });

  it("marks nothing when the query isn't in the text", () => {
    expect(highlightRanges("Sofia", "plovdiv")).toEqual([]);
    expect(highlightRanges("Sofia", "   ")).toEqual([]);
  });
});
