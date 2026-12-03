"use client";

import { useState } from "react";
import { StoreModal } from "~/components/app-store/StoreModal";
import { Icon } from "~/components/ui/Icon";

export default function HostRow({
  name,
  photo,
  type,
  label = "Host of the event",
}: {
  name: string;
  photo?: string;
  type: "event" | "club";
  label?: string;
}) {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="flex w-full items-center gap-3 text-left transition-opacity hover:opacity-80 active:opacity-60"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center text-fg-muted">
          <Icon name="star" className="h-5 w-5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-fg truncate">{name}</p>
          <p className="text-xs text-fg-muted">{label}</p>
        </div>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt={name}
            className="h-9 w-9 shrink-0 rounded-full object-cover border border-hairline"
          />
        )}
      </button>
      {showModal && <StoreModal type={type} variant="explore" onClose={() => setShowModal(false)} />}
    </>
  );
}
