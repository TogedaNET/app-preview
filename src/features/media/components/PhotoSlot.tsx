"use client";

// One cell of the photo grid. Ported from iOS `PhotosGridView` (`PhotosGridView.swift:22-38` for
// the grid, `:136` for the cell's 1 : 1.3 shape, `:95-110` and `:160-175` for the menu).
//
// Reorder is a drag on iOS and nothing else. On the web a drag alone would be unreachable by
// keyboard, so the same menu also carries "Move left" and "Move right"
// (ui-adaptation.md § iOS patterns).

import { Icon } from "~/components/ui/Icon";
import { Menu, type MenuItem } from "~/components/ui/Menu";
import type { Slot } from "../logic/slots";
import type { PickedPhoto } from "../hooks/useImageEncode";

export function PhotoSlot({
  index,
  slot,
  count,
  disabled,
  dragging,
  onPick,
  onMove,
  onDelete,
  onDragStart,
  onDragEnd,
}: {
  index: number;
  slot: Slot<PickedPhoto>;
  /** How many slots there are, so the move items know which ends are the ends. */
  count: number;
  disabled: boolean;
  /** The slot a drag started from, so the drop target can be told apart. */
  dragging: number | null;
  onPick: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onDelete: (index: number) => void;
  onDragStart: (index: number) => void;
  onDragEnd: () => void;
}) {
  const preview = slot.picked?.src ?? slot.existingUrl;
  const shape = "relative aspect-[1/1.3] w-full rounded-2xl";
  // The menu is wider than one column of a phone-width grid, so each column anchors it to the side
  // that keeps it on screen. A one-slot picker is centred, where only "end" fits.
  const menuAlign = count === 1 ? "end" : (["start", "center", "end"] as const)[index % 3];

  if (preview === null || preview === undefined) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPick(index)}
        onDragOver={(e) => {
          // A filled slot may be dropped onto an empty one: that is a move, not a swap.
          if (dragging !== null) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (dragging !== null) onMove(dragging, index);
        }}
        aria-label="Add photo"
        className={`${shape} flex items-center justify-center overflow-hidden border border-dashed border-hairline-strong bg-fill text-fg-muted transition-colors hover:bg-fill-hover hover:text-fg disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`}
      >
        <Icon name="plus-circle" className="h-7 w-7" />
      </button>
    );
  }

  // The move rows are disabled at the ends rather than dropped, so every cell's menu has the same
  // rows in the same places.
  const items: MenuItem[] = [
    { label: "Change Image", icon: "photo", onSelect: () => onPick(index) },
    {
      label: "Move left",
      icon: "chevron-left",
      disabled: index === 0,
      onSelect: () => onMove(index, index - 1),
    },
    {
      label: "Move right",
      icon: "chevron-right",
      disabled: index === count - 1,
      onSelect: () => onMove(index, index + 1),
    },
    // iOS deletes straight away, with no confirmation (PhotosGridView.swift:172).
    { label: "Delete", icon: "trash", onSelect: () => onDelete(index) },
  ];

  return (
    <div
      draggable={!disabled}
      onDragStart={(e) => {
        // Safari refuses to start a drag whose data store is empty, and the payload itself is the
        // slot index so a drop knows where the photo came from.
        e.dataTransfer.setData("text/plain", String(index));
        e.dataTransfer.effectAllowed = "move";
        onDragStart(index);
      }}
      onDragEnd={onDragEnd}
      onDragOver={(e) => dragging !== null && dragging !== index && e.preventDefault()}
      onDrop={(e) => {
        // Without this the browser handles the drop itself — in Firefox, by navigating.
        e.preventDefault();
        if (dragging !== null) onMove(dragging, index);
      }}
      className={`${shape} border border-hairline bg-fill ${dragging === index ? "opacity-40" : ""} ${disabled ? "opacity-50" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={preview}
        alt={`Photo ${index + 1}`}
        draggable={false}
        className="h-full w-full rounded-2xl object-cover"
      />
      {/* The wrapper does the positioning: Menu's own wrapper must stay `relative` for its popup. */}
      <div className="absolute top-1.5 right-1.5">
        <Menu
          items={items}
          side="bottom"
          align={menuAlign}
          trigger={(props) => (
            <button
              {...props}
              disabled={disabled}
              aria-label={`Photo ${index + 1} options`}
              // It looks 32 px; `after` makes the touch target 44 px (SPEC § Web flow design).
              className="relative flex h-8 w-8 items-center justify-center rounded-full bg-scrim/70 text-fg backdrop-blur-sm transition-colors after:absolute after:-inset-1.5 after:content-[''] hover:bg-scrim/90 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <Icon name="pencil" className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
        />
      </div>
    </div>
  );
}
