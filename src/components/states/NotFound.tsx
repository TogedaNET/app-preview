import { Icon, type IconName } from "~/components/ui/Icon";

// Each kind's colours, icon and copy. Class strings stay whole so Tailwind finds them.
const KINDS: Record<
  "event" | "club",
  { orbs: [string, string, string]; glow: string; icon: IconName; eyebrowTone: string; eyebrow: string; title: string; message: string; tip: string; footnote: string }
> = {
  event: {
    orbs: [
      "from-amber-500/20 via-rose-500/10",
      "from-indigo-500/20 via-fuchsia-500/10",
      "from-emerald-500/15 via-cyan-500/10",
    ],
    glow: "from-amber-400/30 via-rose-400/20 to-fuchsia-500/30",
    icon: "calendar-x",
    eyebrowTone: "text-amber-300/90",
    eyebrow: "Event not found",
    title: "This event has slipped away",
    message:
      "The link may be broken, the event may have ended, or it might never have existed. Either way — there is so much more waiting for you.",
    tip: "Open the app to discover events happening near you.",
    footnote: "Error 404 · Event",
  },
  club: {
    orbs: [
      "from-indigo-500/20 via-fuchsia-500/10",
      "from-emerald-500/20 via-cyan-500/10",
      "from-amber-500/15 via-rose-500/10",
    ],
    glow: "from-indigo-400/30 via-fuchsia-400/20 to-emerald-500/30",
    icon: "user-group-x",
    eyebrowTone: "text-indigo-300/90",
    eyebrow: "Club not found",
    title: "This club has moved on",
    message:
      "The link may be broken, the club may have disbanded, or it might never have existed. Either way — there is so much more waiting for you.",
    tip: "Open the app to discover clubs and communities near you.",
    footnote: "Error 404 · Club",
  },
};

/** The full-page "not found" for an event or a club link. */
export function NotFound({ kind }: { kind: keyof typeof KINDS }) {
  const k = KINDS[kind];
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-canvas px-6 text-fg">
      {/* Ambient gradient orbs */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className={`absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-gradient-to-br ${k.orbs[0]} to-transparent blur-3xl`} />
        <div className={`absolute bottom-[-200px] left-[10%] h-[420px] w-[420px] rounded-full bg-gradient-to-tr ${k.orbs[1]} to-transparent blur-3xl`} />
        <div className={`absolute right-[5%] top-[20%] h-[360px] w-[360px] rounded-full bg-gradient-to-bl ${k.orbs[2]} to-transparent blur-3xl`} />
      </div>

      {/* Subtle grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      <div className="relative w-full max-w-md">
        {/* Card */}
        <div className="relative overflow-hidden rounded-3xl border border-hairline bg-fg/[0.04] p-8 text-center backdrop-blur-xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] sm:p-10">
          {/* Soft inner glow */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-3xl"
            style={{
              background: "radial-gradient(120% 60% at 50% 0%, rgba(255,255,255,0.08), transparent 60%)",
            }}
          />

          {/* Icon badge */}
          <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
            <div className={`absolute inset-0 rounded-full bg-gradient-to-br ${k.glow} blur-xl`} />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-hairline-strong bg-fg/[0.06] backdrop-blur-md">
              <Icon name={k.icon} className="h-9 w-9 text-fg/90" strokeWidth={1.4} />
            </div>
          </div>

          {/* Headline */}
          <p className={`relative mb-2 text-xs font-semibold uppercase tracking-[0.22em] ${k.eyebrowTone}`}>{k.eyebrow}</p>
          <h1 className="relative bg-gradient-to-b from-fg to-fg/70 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-4xl">
            {k.title}
          </h1>
          <p className="relative mx-auto mt-4 max-w-sm text-sm leading-relaxed text-fg-soft/90">{k.message}</p>

          {/* Decorative divider */}
          <div className="relative my-7 flex items-center justify-center gap-2">
            <span className="h-px w-10 bg-gradient-to-r from-transparent to-fg/20" />
            <span className="h-1.5 w-1.5 rounded-full bg-fg/30" />
            <span className="h-px w-10 bg-gradient-to-l from-transparent to-fg/20" />
          </div>

          {/* Tip */}
          <p className="relative text-xs text-fg-muted">{k.tip}</p>
        </div>

        {/* Footnote */}
        <p className="mt-6 text-center text-[11px] uppercase tracking-[0.2em] text-fg-faint">{k.footnote}</p>
      </div>
    </div>
  );
}
