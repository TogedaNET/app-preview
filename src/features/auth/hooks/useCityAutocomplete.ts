"use client";

import { useEffect, useRef, useState } from "react";

/** The city picked for a new profile, with the place details the profile needs. */
export type RegLocation = {
  display: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
};

/**
 * The auth modal's city search: Google Places predictions for cities, the picked place's details,
 * and a city filled in from the browser's position on the profile screens.
 */
export function useCityAutocomplete(screen: string) {
  const [cityInput, setCityInput] = useState("");
  const [citySuggestions, setCitySuggestions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [regLocation, setRegLocation] = useState<RegLocation | null>(null);
  const autocompleteServiceRef = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesServiceRef = useRef<google.maps.places.PlacesService | null>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const cityDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Google Places ────────────────────────────────────────────────────────────
  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey || autocompleteServiceRef.current) return;
    if (typeof google !== "undefined" && google.maps?.places) {
      autocompleteServiceRef.current = new google.maps.places.AutocompleteService();
      placesServiceRef.current = new google.maps.places.PlacesService(document.createElement("div"));
      return;
    }
    const existing = document.querySelector('script[src*="maps.googleapis.com"][src*="language=en"]');
    if (existing) {
      if (typeof google !== "undefined" && google.maps?.places) {
        autocompleteServiceRef.current = new google.maps.places.AutocompleteService();
        placesServiceRef.current = new google.maps.places.PlacesService(document.createElement("div"));
      } else {
        existing.addEventListener("load", () => {
          autocompleteServiceRef.current = new google.maps.places.AutocompleteService();
          placesServiceRef.current = new google.maps.places.PlacesService(document.createElement("div"));
        });
      }
      return;
    }
    // Remove any old script without language=en
    document.querySelectorAll('script[src*="maps.googleapis.com"]').forEach((s) => s.remove());
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&language=en`;
    script.async = true;
    script.onload = () => {
      autocompleteServiceRef.current = new google.maps.places.AutocompleteService();
      placesServiceRef.current = new google.maps.places.PlacesService(document.createElement("div"));
    };
    document.head.appendChild(script);
  }, []);

  // ── Auto-fill location from browser geolocation ──────────────────────────
  useEffect(() => {
    if (screen !== "registerDetails" && screen !== "googleProfile") return;
    if (regLocation) return;
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      void fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=en`,
        { headers: { "User-Agent": "togeda-web-app" } }
      )
        .then((r) => r.json())
        .then((data: { address?: { city?: string; town?: string; village?: string; state?: string; country?: string }; display_name?: string }) => {
          const addr = data.address ?? {};
          const city = addr.city ?? addr.town ?? addr.village ?? "";
          const state = addr.state ?? "";
          const country = addr.country ?? "";
          if (!city) return;
          const display = [city, state, country].filter(Boolean).join(", ");
          setRegLocation({ display, name: city, address: display, city, state, country, latitude, longitude });
          setCityInput(display);
        });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  function handleCityInput(value: string) {
    setCityInput(value);
    if (regLocation) setRegLocation(null);
    if (cityDebounceRef.current) clearTimeout(cityDebounceRef.current);
    if (!value.trim()) {
      setCitySuggestions([]);
      setCityDropdownOpen(false);
      return;
    }
    cityDebounceRef.current = setTimeout(() => {
      if (!autocompleteServiceRef.current) return;
      void autocompleteServiceRef.current.getPlacePredictions(
        { input: value, types: ["(cities)"] },
        (predictions, status) => {
          if (status === google.maps.places.PlacesServiceStatus.OK && predictions) {
            setCitySuggestions(predictions.slice(0, 4));
            setCityDropdownOpen(true);
          } else {
            setCitySuggestions([]);
            setCityDropdownOpen(false);
          }
        }
      );
    }, 500);
  }

  function handleCitySelect(prediction: google.maps.places.AutocompletePrediction) {
    if (!placesServiceRef.current) return;
    placesServiceRef.current.getDetails(
      { placeId: prediction.place_id, fields: ["address_components", "formatted_address", "geometry", "name"] },
      (place, status) => {
        if (status !== google.maps.places.PlacesServiceStatus.OK || !place) return;
        let city = "";
        let state = "";
        let country = "";
        for (const comp of place.address_components ?? []) {
          if (comp.types.includes("locality") || comp.types.includes("postal_town")) city = comp.long_name;
          else if (comp.types.includes("administrative_area_level_1")) state = comp.long_name;
          else if (comp.types.includes("country")) country = comp.long_name;
        }
        if (!city) city = place.name ?? prediction.structured_formatting.main_text;
        const lat = place.geometry?.location?.lat() ?? 0;
        const lng = place.geometry?.location?.lng() ?? 0;
        const display = prediction.description;
        const name = place.name ?? city;
        const address = place.formatted_address ?? display;
        setRegLocation({ display, name, address, city, state, country, latitude: lat, longitude: lng });
        setCityInput(display);
        setCitySuggestions([]);
        setCityDropdownOpen(false);
      }
    );
  }

  return {
    cityInput,
    citySuggestions,
    cityDropdownOpen,
    setCityDropdownOpen,
    regLocation,
    cityInputRef,
    handleCityInput,
    handleCitySelect,
  };
}
