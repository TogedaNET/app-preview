"use client";

import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Checkbox } from "~/components/ui/Checkbox";
import { Field } from "~/components/ui/Field";
import { InterestsPicker } from "~/components/entity/InterestsPicker";
import { Sheet } from "~/components/ui/Sheet";
import { Tag } from "~/components/ui/Tag";
import { PlaceSearch } from "~/features/places/components/PlaceSearch";
import type { CatalogInterest } from "~/lib/catalog/interests";
import { heightLabel } from "~/lib/format/numbers";
import type { Schemas } from "~/lib/api/types";
import { acceptHeightInput, heightIssue, parseHeight } from "../logic/height";
import { isHttpUrl } from "~/lib/app-api/schemas/users";

/**
 * One of the four single-choice "About Me" pickers (iOS `SelectTabTypeView`, one sheet with four
 * call sites).
 *
 * Choosing the chip that is already chosen clears the fact, which is iOS's behaviour
 * (`SelectTabTypeView.swift:42-52`) and the only way to unset one. `aria-pressed` on each chip
 * carries that to a screen reader, so the toggle is not purely visual.
 */
export function ChoiceSheet({
  title,
  options,
  value,
  onPick,
  onClose,
}: {
  title: string;
  options: readonly string[];
  value: string | null;
  onPick: (next: string | null) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose} size="sm">
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <Tag key={option} selected={option === value} onToggle={() => onPick(option === value ? null : option)}>
            {option}
          </Tag>
        ))}
      </div>
    </Sheet>
  );
}

/**
 * Height, in centimetres with the feet-and-inches reading iOS shows beside it.
 *
 * Two limits, both iOS's and both kept: the field refuses a keystroke over 300
 * (`EditProfileHeightView.swift:41-45`) while the Save gate refuses anything outside 60-280
 * (`EditProfileView.swift:909-919`). So 281 can be typed and is then reported here, which is better
 * than a field that silently stops accepting digits.
 */
export function HeightSheet({
  value,
  onChange,
  onClose,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const parsed = parseHeight(text);
  const issue = heightIssue(parsed);

  return (
    <Sheet
      title="How tall are you?"
      onClose={onClose}
      size="sm"
      footer={
        <Button
          fullWidth
          disabled={issue !== null}
          onClick={() => {
            onChange(parsed);
            onClose();
          }}
        >
          Done
        </Button>
      }
    >
      <Field
        label="Height in centimetres"
        labelHidden
        placeholder="100"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        error={issue === null ? undefined : "Invalid height."}
        onChange={(event) => setText(acceptHeightInput(event.target.value, text))}
        // iOS shows "cm (feet)" until a number is typed, then the feet-and-inches reading.
        trailing={
          <span className="whitespace-nowrap text-sm text-fg-muted">
            {parsed === null ? "cm (feet)" : heightLabel(parsed).replace(`${parsed} `, "")}
          </span>
        }
      />
    </Sheet>
  );
}

const SOCIALS = {
  instagram: { title: "What's your Instagram?", placeholder: "@username", url: false },
  tiktok: { title: "What's your TikTok?", placeholder: "@username", url: false },
  x: { title: "What's your X profile?", placeholder: "@username", url: false },
  linkedin: { title: "What's your Linkedin?", placeholder: "https://www.linkedin.com/in/togeda-net", url: true },
} as const;

export type SocialKind = keyof typeof SOCIALS;

/**
 * One of the four social handles (iOS `EditProfileSocialsView`).
 *
 * LinkedIn alone is validated, because iOS validates it alone: closing with something that is not a
 * link is refused with "The link is invalid." (`EditProfileInstagramView.swift:30-36`). iOS asks the
 * OS whether it could open the string; the web checks that it parses as `http(s)`, which is also
 * what stops a `javascript:` value being stored and later rendered as an `href`.
 */
export function SocialSheet({
  kind,
  value,
  onChange,
  onClose,
}: {
  kind: SocialKind;
  value: string | null;
  onChange: (next: string | null) => void;
  onClose: () => void;
}) {
  const { title, placeholder, url } = SOCIALS[kind];
  const [text, setText] = useState(value ?? "");
  const [showError, setShowError] = useState(false);
  const trimmed = text.trim();
  const invalid = url && trimmed !== "" && !isHttpUrl(trimmed);

  function commit() {
    if (invalid) {
      setShowError(true);
      return;
    }
    onChange(trimmed === "" ? null : trimmed);
    onClose();
  }

  return (
    <Sheet
      title={title}
      onClose={commit}
      size="sm"
      footer={
        <Button fullWidth onClick={commit}>
          Done
        </Button>
      }
    >
      <Field
        label={title}
        labelHidden
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        inputMode={url ? "url" : "text"}
        value={text}
        error={showError && invalid ? "The link is invalid." : undefined}
        onChange={(event) => {
          setText(event.target.value);
          setShowError(false);
        }}
      />
    </Sheet>
  );
}

/** Gender, and whether it is shown to others (iOS `EditProfileGenderView`). Two options, as iOS. */
export function GenderSheet({
  gender,
  visible,
  onChange,
  onClose,
}: {
  gender: "MALE" | "FEMALE";
  visible: boolean;
  onChange: (next: { gender: "MALE" | "FEMALE"; visible: boolean }) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="What's your gender?" onClose={onClose} size="sm">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          {(["MALE", "FEMALE"] as const).map((option) => (
            <Button
              key={option}
              variant={option === gender ? "primary" : "secondary"}
              fullWidth
              aria-pressed={option === gender}
              onClick={() => onChange({ gender: option, visible })}
            >
              {option === "MALE" ? "Male" : "Female"}
            </Button>
          ))}
        </div>
        <Checkbox checked={visible} onChange={(next) => onChange({ gender, visible: next })}>
          Make my gender visible to others.
        </Checkbox>
      </div>
    </Sheet>
  );
}

/** Interests, through the picker shared with onboarding's step 7. */
export function InterestsSheet({
  value,
  onChange,
  onClose,
}: {
  value: CatalogInterest[];
  onChange: (next: CatalogInterest[]) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Interests" onClose={onClose}>
      <InterestsPicker value={value} onChange={onChange} />
    </Sheet>
  );
}

/**
 * The city picker (iOS `EditProfileLocationView`).
 *
 * iOS searches Apple Maps directly from the device; the web goes through `features/places`
 * (ticket 1.4), which calls Google Places from our own server. iOS's hint about naming both a city
 * and a country is kept verbatim, because the same "city, country" shape is what gets stored.
 */
export function CitySheet({
  initialQuery,
  onPick,
  onClose,
}: {
  /** The city already saved, so the field opens showing it rather than empty. */
  initialQuery?: string;
  onPick: (location: Schemas["BaseLocation"]) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Where are you from?" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <label htmlFor="edit-profile-city" className="text-xs font-medium text-fg-muted">
          City
        </label>
        <PlaceSearch
          mode="cities"
          inputId="edit-profile-city"
          placeholder="Search"
          initialQuery={initialQuery}
          onPick={(place) => {
            onPick(place);
            onClose();
          }}
        />
        <p className="text-sm font-semibold text-fg-muted">
          Please enter both a city and a country (e.g. “London, United Kingdom”).
        </p>
      </div>
    </Sheet>
  );
}
