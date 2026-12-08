"use client";

import { useState } from "react";
import { Field } from "~/components/ui/Field";
import { Tag } from "~/components/ui/Tag";
import { interestSections, isSelected, toggleInterest } from "../logic/interest-sections";
import type { Onboarding } from "../hooks/useOnboarding";

/**
 * Step 7 (iOS `RegistartionInterestsView`): the nine bundled lists as six sections, 5 to 20 chosen.
 * The search filters every list on the name; a section with nothing left disappears, heading and
 * all (Rules 26-27).
 */
export function InterestsStep({ flow }: { flow: Onboarding }) {
  const { answers, update } = flow;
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
                  selected={isSelected(answers.interests, interest)}
                  onToggle={() => update({ interests: toggleInterest(answers.interests, interest) })}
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
