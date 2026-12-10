"use client";

import { useState } from "react";
import { Field } from "~/components/ui/Field";
import { Tag } from "~/components/ui/Tag";
import type { CatalogInterest } from "~/lib/catalog/interests";
import { interestSections, isSelected, toggleInterest } from "~/lib/catalog/interest-sections";

/**
 * The interest chooser: the nine bundled lists as six sections, with a search over every name
 * (iOS `RegistartionInterestsView`). A section with nothing left after a search disappears, heading
 * and all.
 *
 * Shared by onboarding's step 7 (ticket 1.5) and Edit Profile (ticket 1.8). It owns only the search
 * box; the chosen list belongs to whoever renders it, so neither screen has to adopt the other's
 * state. The 5-to-20 bounds are enforced where the value is saved, not here: onboarding blocks its
 * Next button and Edit Profile blocks Save, and a picker that refused a 21st chip would leave the
 * person no way to see why.
 */
export function InterestsPicker({
  value,
  onChange,
}: {
  value: CatalogInterest[];
  onChange: (next: CatalogInterest[]) => void;
}) {
  const [query, setQuery] = useState("");
  const sections = interestSections(query);

  return (
    <div className="flex flex-col gap-4">
      <Field
        label="Search interests"
        labelHidden
        placeholder="Search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoComplete="off"
      />
      {sections.length === 0 ? (
        <p className="py-6 text-center text-sm text-fg-muted">No interests match “{query.trim()}”</p>
      ) : (
        sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-fg">{section.title}</h2>
            <div className="flex flex-wrap gap-1.5">
              {section.interests.map((interest) => (
                <Tag
                  key={interest.name}
                  selected={isSelected(value, interest)}
                  onToggle={() => onChange(toggleInterest(value, interest))}
                >
                  <span aria-hidden>{interest.icon}</span> {interest.name}
                </Tag>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
