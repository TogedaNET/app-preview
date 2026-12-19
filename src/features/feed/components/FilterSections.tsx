"use client";

// The filter sheet's five sections, split out so neither file runs past 250 lines (CLAUDE.md
// § Code). Each one is iOS's section of `AllInOneFilterView`, in its order, and each takes the
// draft and a setter rather than reaching for state of its own.
import type { ReactNode } from "react";
import { useId } from "react";
import { Checkbox } from "~/components/ui/Checkbox";
import { Icon, type IconName } from "~/components/ui/Icon";
import { Tag } from "~/components/ui/Tag";
import { calendarDateValue } from "~/lib/format/dates";
import { CATEGORIES } from "~/lib/catalog/categories";
import { ANY_DISTANCE } from "~/lib/app-api/schemas/feed";
import {
  clampCustomEnd,
  distanceLabel,
  type FeedFilters,
  type FeedKind,
  type FeedSort,
  MAX_DISTANCE_KM,
  newCustomRange,
  sortHint,
  sortLabel,
  sortOptions,
  TIME_OPTIONS,
  type TimeOption,
  withCalendarDate,
} from "../logic/filters";

/** Every section has a bold heading and, on two of them, a value on the right (iOS's `HStack`). */
export function FilterSection({
  title,
  value,
  children,
}: {
  title: string;
  value?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        {value && <span className="text-sm font-semibold text-fg-muted">{value}</span>}
      </div>
      {children}
    </section>
  );
}

/**
 * iOS `FilterPill`: a capsule that is picked or not. One of a set, so `aria-pressed` says which —
 * the same shape 2.1 gave Home's inline sort pills, and at least 36 px high for a thumb.
 */
function FilterChip({
  label,
  icon,
  selected,
  onSelect,
}: {
  label: string;
  icon?: IconName;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
        selected ? "bg-primary text-on-primary" : "bg-fill text-fg-soft hover:bg-fill-strong hover:text-fg"
      }`}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5" strokeWidth={2} />}
      {label}
    </button>
  );
}

const SORT_ICONS: Record<FeedSort, IconName> = {
  trending: "fire",
  newest: "clock",
  location: "map-pin",
};

export function SortSection({
  kind,
  sort,
  onChange,
}: {
  kind: FeedKind;
  sort: FeedSort;
  onChange: (sort: FeedSort) => void;
}) {
  const hint = sortHint(kind, sort);
  return (
    <FilterSection title="Sort">
      <div role="group" aria-label="Sort" className="flex flex-wrap gap-2">
        {sortOptions(kind).map((option) => (
          <FilterChip
            key={option}
            label={sortLabel(option)}
            icon={SORT_ICONS[option]}
            selected={sort === option}
            onSelect={() => onChange(option)}
          />
        ))}
      </div>
      {hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </FilterSection>
  );
}

/**
 * Events only — iOS hides the whole section for clubs, and `/api/clubs` takes no window. Picking
 * Custom opens the two date fields under the pills; iOS puts them inside the pill itself, which a
 * browser's date input is far too wide for.
 */
export function TimeSection({
  filters,
  onChange,
}: {
  filters: FeedFilters;
  onChange: (next: Partial<FeedFilters>) => void;
}) {
  function pick(option: TimeOption) {
    if (option !== "Custom") {
      onChange({ time: option, customFrom: null, customTo: null });
      return;
    }
    const range = newCustomRange(new Date());
    onChange({
      time: "Custom",
      customFrom: filters.customFrom ?? range.from.toISOString(),
      customTo: filters.customTo ?? range.to.toISOString(),
    });
  }

  return (
    <FilterSection title="Time">
      <div role="group" aria-label="Time" className="flex flex-wrap gap-2">
        {TIME_OPTIONS.map((option) => (
          <FilterChip
            key={option}
            label={option}
            selected={filters.time === option}
            onSelect={() => pick(option)}
          />
        ))}
      </div>
      {filters.time === "Custom" && <CustomRange filters={filters} onChange={onChange} />}
    </FilterSection>
  );
}

const DATE_INPUT =
  "min-h-11 w-full rounded-xl border border-hairline bg-fill px-3 text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/**
 * The two dates (iOS `CustomDateRangePill`). The start cannot be in the past and the end is kept at
 * least fifteen minutes after it: moving the start past the end drags the end along, exactly as
 * iOS's `in:` range on the second picker does.
 */
function CustomRange({
  filters,
  onChange,
}: {
  filters: FeedFilters;
  onChange: (next: Partial<FeedFilters>) => void;
}) {
  const fromId = useId();
  const toId = useId();
  const now = new Date();
  const range = newCustomRange(now);
  const from = filters.customFrom ? new Date(filters.customFrom) : range.from;
  const to = filters.customTo ? new Date(filters.customTo) : range.to;

  function setFrom(value: string) {
    const moved = withCalendarDate(from, value);
    if (moved === null) return;
    onChange({ customFrom: moved.toISOString(), customTo: clampCustomEnd(moved, to).toISOString() });
  }

  function setTo(value: string) {
    const moved = withCalendarDate(to, value);
    if (moved === null) return;
    onChange({ customTo: clampCustomEnd(from, moved).toISOString() });
  }

  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <label htmlFor={fromId} className="mb-1 block text-xs text-fg-muted">
          From
        </label>
        <input
          id={fromId}
          type="date"
          className={DATE_INPUT}
          value={calendarDateValue(from)}
          min={calendarDateValue(now)}
          onChange={(event) => setFrom(event.target.value)}
        />
      </div>
      <Icon name="arrow-right" className="mb-3.5 h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} />
      <div className="min-w-0 flex-1">
        <label htmlFor={toId} className="mb-1 block text-xs text-fg-muted">
          To
        </label>
        <input
          id={toId}
          type="date"
          className={DATE_INPUT}
          value={calendarDateValue(to)}
          min={calendarDateValue(from)}
          onChange={(event) => setTo(event.target.value)}
        />
      </div>
    </div>
  );
}

/**
 * iOS's slider, without its dead zone (SPEC D1): the track runs 1…301 and 301 **is** "Any
 * distance", so one drag or one arrow press reaches it. The value reported is iOS's — kilometres,
 * or the 3 000 000 sentinel.
 */
export function DistanceSection({
  distance,
  onChange,
}: {
  distance: number;
  onChange: (distance: number) => void;
}) {
  const id = useId();
  const position = distance >= ANY_DISTANCE ? MAX_DISTANCE_KM + 1 : distance;
  return (
    <FilterSection title="Distance" value={distanceLabel(distance)}>
      <input
        id={id}
        type="range"
        min={1}
        max={MAX_DISTANCE_KM + 1}
        step={1}
        value={position}
        aria-label="Distance"
        aria-valuetext={distanceLabel(distance)}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange(next > MAX_DISTANCE_KM ? ANY_DISTANCE : next);
        }}
        className="h-11 w-full accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      />
    </FilterSection>
  );
}

/** The nine chips (iOS `CategoryFilterView`), kept in the order they were picked. */
export function CategoriesSection({
  categories,
  onChange,
}: {
  categories: string[];
  onChange: (categories: string[]) => void;
}) {
  return (
    <FilterSection title="Categories" value={`${categories.length} selected`}>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((category) => {
          const picked = categories.includes(category.name);
          return (
            <Tag
              key={category.name}
              selected={picked}
              onToggle={() =>
                onChange(
                  picked
                    ? categories.filter((name) => name !== category.name)
                    : [...categories, category.name],
                )
              }
            >
              {category.icon} {category.name}
            </Tag>
          );
        })}
      </div>
    </FilterSection>
  );
}

/**
 * "Remember these filters" (iOS's `rememberCard`). A checkbox rather than a switch, because the
 * choice waits for Submit — which is `Checkbox.tsx`'s own reason for existing (SPEC D4).
 */
export function RememberCard({
  remember,
  caption,
  onChange,
}: {
  remember: boolean;
  caption: string;
  onChange: (remember: boolean) => void;
}) {
  return (
    <div className="rounded-2xl border border-hairline bg-fill/60 p-3.5">
      <Checkbox checked={remember} onChange={onChange}>
        <span className="block text-sm font-semibold text-fg">Remember these filters</span>
        <span className="mt-0.5 block text-xs text-fg-muted">{caption}</span>
      </Checkbox>
    </div>
  );
}
