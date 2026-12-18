"use client";

import { useQuery } from "@tanstack/react-query";
import { directionsUrl } from "~/lib/links/maps";
import { useSession } from "~/lib/session/SessionProvider";
import { clubStatusQuery } from "~/lib/query/clubs";
import { eventStatusQuery } from "~/lib/query/events";

interface Props {
  lat: number;
  lon: number;
  askToJoin: boolean;
  id: string;
  type: "event" | "club";
  apiKey: string | undefined;
}

export default function LocationMap({ lat, lon, askToJoin, id, type, apiKey }: Props) {
  const { key: sessionKey } = useSession();
  // The page's join state reads the same status, so this costs no extra request. Not needed when
  // the exact map is shown to everyone.
  const wanted = askToJoin && sessionKey !== null;
  const eventStatus = useQuery({ ...eventStatusQuery(id), enabled: wanted && type === "event" });
  const clubStatus = useQuery({ ...clubStatusQuery(id), enabled: wanted && type === "club" });
  const viewer = type === "event" ? eventStatus.data : clubStatus.data;
  const role = viewer?.currentUserRole;
  const isParticipant =
    wanted && (viewer?.currentUserStatus === "PARTICIPATING" || role === "HOST" || role === "CO_HOST" || role === "ADMIN");

  const showExact = !askToJoin || isParticipant;

  const embedSrc = showExact
    ? `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${lat},${lon}&zoom=15`
    : `https://www.google.com/maps/embed/v1/view?key=${apiKey}&center=${lat},${lon}&zoom=13`;

  // Directions: coordinates pin the exact spot; Google Maps reverse-geocodes to show the street name
  const directions = directionsUrl(lat, lon);

  const iframe = (
    <iframe
      src={embedSrc}
      title="Location map"
      className="h-48 w-full rounded-xl border-0 opacity-90"
      loading="lazy"
      allowFullScreen
    />
  );

  if (showExact) {
    return (
      <a
        href={directions}
        target="_blank"
        rel="noopener noreferrer"
        className="block cursor-pointer overflow-hidden rounded-xl"
        aria-label="Open in Google Maps"
      >
        {iframe}
      </a>
    );
  }

  return <div className="overflow-hidden rounded-xl">{iframe}</div>;
}
