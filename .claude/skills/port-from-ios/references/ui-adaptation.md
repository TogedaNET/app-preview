# Adapting iOS UI to the web

The goal: the feature **behaves** exactly like iOS, **looks** like the Togeda web pages, and **flows** like a good website. A SwiftUI screen copied pixel for pixel into a browser is a failure. So is a web screen that drops an iOS state.

## The web's design language (match it)

The site is **dark-only**. There are no `dark:` variants and no light theme; don't add either without asking. The body has no background, so every page paints its own: `min-h-dvh bg-canvas text-fg`. On the event and club pages, a blurred hero image sits underneath.

Colours are the role tokens of ARCHITECTURE §8 (`src/styles/globals.css`), never raw `stone-*`, `white` or `black`; `src/test/design-system.test.ts` fails on those.

| Token | Web value | Where it's established |
|---|---|---|
| Font | Geist via `next/font` (`--font-sans`) | `src/app/layout.tsx`, `src/styles/globals.css` |
| Page background | `bg-canvas`; sheet surface `bg-surface`; dropdowns `bg-elevated` | pages, `Sheet` |
| Text | primary `text-fg`; body `text-fg-body`; chips and dialog text `text-fg-soft`; secondary `text-fg-muted`; tertiary `text-fg-faint`, only for large or non-essential text (contrast) | |
| Glass card | `Card` (`rounded-2xl border-hairline bg-glass`, `padding`, `blur` over a photo) | `src/components/ui/Card.tsx` |
| Section eyebrow | `Section` (`text-xs font-semibold uppercase tracking-widest text-fg-muted`, a real heading) | `src/components/ui/Section.tsx` |
| Primary button | `bg-primary text-on-primary font-bold`; hover `bg-primary-hover`; press `active:scale-[0.98]`; `disabled:opacity-50` | `src/components/ui/Button.tsx` |
| Secondary button | `border border-hairline-strong text-fg-body hover:bg-glass` | `src/components/ui/Button.tsx` |
| Tinted state | `bg-{c}-500/20 border border-{c}-500/30 text-{c}-300` (buttons); `bg-{c}-500/15 text-{c}-300` (banners, icon discs: `tint.ts`) | `src/components/ui/Button.tsx`, `Banner.tsx`, `tint.ts` |
| Chip | `Tag` (`rounded-full bg-fill px-3 py-1 text-xs font-medium text-fg-soft`) | interest chips |
| Input | `rounded-xl bg-fill border border-hairline px-4 py-3 text-sm text-fg placeholder-fg-faint focus:border-fg/30` | `AuthModal.tsx` `inputCls` (until `Field`, 1.1) |
| Radii | pills and avatars `rounded-full`; inputs, buttons and banners `rounded-xl`; cards and large CTAs `rounded-2xl`; sheets `rounded-t-3xl sm:rounded-3xl` | |
| Overlay | backdrop `bg-scrim/70 backdrop-blur-sm`; sheet `bg-surface border border-hairline` | `Sheet` |
| Icons | Heroicons v2 outline, 24 viewBox, stroke 1.5, `h-5 w-5`, through `Icon`; logos through `BrandIcon` | `src/components/ui/Icon.tsx`, `BrandIcon.tsx` |

**Semantic tints:**

| Tint | Meaning |
|---|---|
| emerald | success, price, "You're going" |
| amber | pending, ask-to-join, host, warnings (iOS orange) |
| red | errors, destructive, ended, removed |
| blue | info, location |
| stone | closed or full |

**No new shadows.** It is the user's standing rule from the iOS app. Get depth from glass, borders and tints. Existing modal shadows stay as they are.

### iOS → web visual mapping

| iOS | Web |
|---|---|
| `blackAndWhite` fill + `testColor` text (primary CTA) | primary button `bg-primary text-on-primary` |
| `.bar` / `.ultraThinMaterial` card, hairline stroke | glass card |
| `main-secondary-color` rows, tags, square buttons | `bg-fill` (hover `bg-fill-hover`), `border-hairline`; round icon buttons `bg-fill-strong` (hover `bg-fill-strong-hover`) |
| `SelectedFilter` / selected tag | `bg-primary text-on-primary` |
| radius 10 (CTA, tag rectangle) | `rounded-xl` |
| radius 14–16 (cards) | `rounded-2xl` |
| `Capsule()` | `rounded-full` |
| `.title` bold (page title) | `text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl` (`h1`) |
| `.title2` semibold or bold (sheet title) | `text-xl font-bold` (`h2`) |
| `.title3` bold (section header) | section eyebrow in cards; `text-lg font-semibold` for headings in running content |
| `.subheadline` semibold (row title, the workhorse) | `text-sm font-semibold text-fg` |
| `.subheadline` secondary | `text-sm text-fg-muted` |
| `.footnote` (metadata) / `.footnote` bold (tags) | `text-xs text-fg-muted` / `text-xs font-semibold` |
| `.title3` bold numbers (totals) | `text-lg font-bold tabular-nums` |
| SF Symbol | the Heroicon with the same meaning |
| `TintedIcon` (symbol on a 12% tint disc) | `flex h-10 w-10 items-center justify-center rounded-full bg-{c}-500/15 text-{c}-300` |
| `PageHeader` (52pt tinted icon, title2, subheadline) | a centered tinted icon, `h2 text-xl font-bold`, `text-sm text-fg-muted` |
| iOS orange / green / red / blue | amber / emerald / red / blue |

## UI primitives (`src/components/ui/`)

Most of the primitives below exist in `src/components/ui/` (tickets 0.1 and 0.6; its README lists them). `Avatar` and `Menu` came with 0.7; `Field`, `Switch` and `Tabs` come with 1.1, and the skeleton shapes with the list tickets. Use the primitive; if old code still has a copy of its own, note it as a follow-up.

- **Look first.** Check `src/components/ui/` for what earlier ports created. Use it, and extend it (a new variant or prop) rather than fork it.
- **Create on first need.** If the feature needs one of the primitives below and it doesn't exist, create it there with the established classes above, then use it.
- **Existing call sites.** Don't move old ones onto new primitives unless the user asks; list them in the report as follow-ups.
- **Moving an existing piece** (such as `ModalSheet` or `Spinner` out of `payment/StripeCheckout.tsx`): keep a re-export at the old path so old imports still compile. Old screens then inherit the new behaviour, so add them to the QA script.

| Primitive | Contract |
|---|---|
| `Sheet` | `src/components/ui/Sheet.tsx`.<br>• Layout: a bottom sheet below `sm`; a centered dialog from `sm` (`max-w-md`, `max-h-[92dvh]`, scrolling body, pinned footer slot).<br>• Semantics: `role="dialog"`, `aria-modal`, `aria-labelledby` on the title.<br>• Closing: Escape and a backdrop click close it; a `dismissible={false}` prop disables both for steps that must not be abandoned.<br>• Focus: moves into the sheet on open, is trapped inside, and returns to the trigger on close.<br>• Body scroll is locked while open.<br>• Close button with `aria-label="Close"`. A drag handle shows on mobile only.<br>• Enter/exit animation (`motion-safe:` slide up on mobile, fade and scale on desktop). |
| `ConfirmDialog` | Built on `Sheet` for iOS `.alert` / `confirmationDialog`: title, message, Cancel (focused first) and a confirm button that is red for destructive actions. Never `window.confirm`. |
| `Button` | Variants `primary`, `secondary`, `ghost`, `danger`, and `tinted` (with a tone). Sizes `lg` (CTA: `rounded-2xl py-4 text-base`), `md` (`rounded-xl py-3 text-sm`) and `sm` (pill). A `loading` prop shows `Spinner`, sets `aria-busy` and disables the button. Always has a `focus-visible` ring. |
| `Spinner` | Moved from `StripeCheckout.tsx`. `role="status"` with an sr-only label when it stands alone. |
| `Icon` | Named Heroicons outline paths (`<Icon name="calendar" className="h-5 w-5" />`), `aria-hidden` by default. Add icons as features need them. |
| `Field` | Label, input, hint and error, wired with `useId`: `htmlFor`, `aria-invalid`, `aria-describedby`. Proper `type`, `autoComplete` and `inputMode`. Errors show under the field and clear as the user fixes them. |
| `Banner` | Tones `error` (`role="alert"`), `warning`, `info`, `success` (`role="status"`). Optional action or dismiss. |
| `Toast` | Provider plus `useToast()`, the web form of iOS `BannerService`: success, error and warning, top-center, 3 s, pauses on hover or focus, in an `aria-live="polite"` region. Mount the provider in `layout.tsx` the first time it is needed. |
| `Card`, `Section` | The glass card (`padding` sm/md/lg/xl, `blur` over a photo, `as`), and a card titled by an eyebrow heading (a real `h2`, or `h3` in a sheet) with an optional `aside` such as a count. |
| `Tag`, `Divider` | A chip (iOS TagStyle capsule); a 1-px `hairline` rule. |
| `NoticeList` | iOS `NoticeList`: a titled list ("Good to know") of tinted icon, title, message and an optional link. |
| `SuccessCheck` | The CSS check that pops in for a finished step (stands in for iOS's Lottie). |
| `BrandIcon` | Logos in their own colours: `google`, `apple`, `google-play`. |
| `Pill` | Tones for status, price, discount and chips. |
| `Stepper` | `QuantityStepper` (`src/components/ui/QuantityStepper.tsx`): −/+ with aria-labels, `tabular-nums` value, `aria-live`, min/max. |
| `Avatar` | `img` with an initial fallback. Sizes follow iOS `ImageSize` (28/32/40/50/60/80). |
| `Skeleton` | `motion-safe:animate-pulse rounded-* bg-fill-strong` blocks shaped like the real content (iOS has a skeleton for every list). |
| `EmptyState` | Icon, title, one line of explanation and an optional action. The copy comes from iOS. |
| `Menu` | Button plus popover for iOS `contextMenu` / ⋯ menus: `aria-haspopup`, `role="menu"` / `menuitem`, arrow keys, Escape, click outside. |

## iOS patterns → web patterns

| iOS | Web | Notes |
|---|---|---|
| `NavigationStack` push (`SelectionPath` case) | **A route** with the id in the path (`src/app/(main)/<kind>/[id]/page.tsx`, like `/event/[eventId]`), its `TopBar` with Back | Back, reload and sharing must work. A shareable page also gets an `/in-app/<kind>` entry in `next.config.js` `rewrites()` so iOS universal links render it in place, and `generateMetadata`. |
| View model shared across pushed screens | Lift the state to the common parent, or a small React context scoped to the flow | Not a global store. Refetch on the second page if it can open on its own (deep link). |
| `.sheet` with detents | `Sheet` | |
| Multi-page sheet (`JoinSheetShell`, paging) | One `Sheet` with internal steps, a back button and a thin progress bar (hidden on one-page flows) | Matches the join-sheet decisions in the iOS memories. Don't split a flow into several sheets. |
| `.fullScreenCover` | A route, or a full-viewport `Sheet` on mobile | |
| `.alert` / `confirmationDialog` | `ConfirmDialog` | |
| `contextMenu`, ⋯ `Menu` | `Menu` | |
| `swipeActions` | Row actions shown on hover and focus on desktop, plus a ⋯ `Menu` that is always visible on touch | Nothing must be reachable only by gesture. |
| Pull to refresh | Refetch on window focus or visibility; `router.refresh()` after mutations | No pull gesture. |
| Infinite `List` (`PagedListViewModel`) | `usePagedList` (`src/hooks/`) behind a "Load more" button that an `IntersectionObserver` also triggers | Same dedupe, keep-rows-until-page-0 and drop-stale rules. A failed page (`pageLoadFailed`) stops the observer and shows "Load more" as a retry. |
| `BannerService` banner | `Toast` | |
| Inline error card (`JoinErrorBanner`) | `Banner` | |
| `LoadingButton` | `Button loading` | |
| Skeleton views | `Skeleton` blocks with the content's real layout | |
| `ExpandableText` ("read more") | Line clamp (`line-clamp-4`) plus a "Read more" button that expands in place | |
| Photo carousel (2:3) | The existing `ImageGallery` | |
| `MapSnapshot` / `MapSlot` | The existing `LocationMap` | |
| Lottie success checkmark | A short CSS/SVG check animation (`motion-safe:`) | No lottie-web without asking. |
| Haptics | Nothing, or a pressed state | |
| `TextField` with a keyboard toolbar | A `<form>` (Enter submits) of `Field`s with labels | |
| PhotosUI and crop | File input plus `react-easy-crop` (see `AuthModal.tsx` cropper), then `/api/uploads/presign` | Validate type and size before upload. |
| Add to calendar (EventKit) | A "Google Calendar" link plus an `.ics` download | |
| `ShareLink` | `navigator.share` when available, else copy the link with a "Link copied" toast | |
| Stripe PaymentSheet | `StripeCheckout` inside the `Sheet` | |
| Tab bar | The app shell (`src/components/layout/`, ticket 0.7): bottom tabs on phones, a rail then a sidebar from 768 px (ARCHITECTURE §8). A page renders `TopBar` (`back`, `close`, `actions`) inside `PageContainer`. | A destination not built yet shows `AppOnlyState`. A fixed bottom bar sits at `bottom-(--tab-bar-height)`. |

**Route or sheet?**
- **A route** for content that can be linked to, shared, bookmarked or reloaded, and for anything long: lists with paging, profiles, settings, edit forms with more than a screen of fields.
- **A sheet** for short, task-scoped steps that return to where the user was: pickers, confirmations, join and checkout steps.

## Layout and responsiveness

- **Design mobile-first** at 390 px, then make desktop good on purpose. A phone column stretched to 1200 px is a failure.
- **Page container:** `mx-auto w-full max-w-300 px-6 lg:px-10`.
  - The event and club pages use a two-column grid from `md` with a sticky image column.
  - Reading-width pages (forms, settings) use `max-w-2xl`.
  - Card lists use `grid gap-4 sm:grid-cols-2 lg:grid-cols-3`.
- **Desktop affordances:**
  - Hover states on everything clickable.
  - Visible keyboard focus.
  - Wider layouts that show more at once (details beside a list), instead of more scrolling.
- **Mobile affordances:**
  - Touch targets of at least 44 px.
  - A sticky bottom CTA bar where iOS has one: `fixed inset-x-0 bottom-0 md:hidden` with `pb-[max(1rem,env(safe-area-inset-bottom))]`.
  - Show or hide by **viewport** (`md:hidden`), not by user-agent sniffing.
- **Units and images:**
  - `dvh`, not `vh`, for full-height layouts.
  - Images: `loading="lazy" decoding="async"`, with explicit `width`/`height` or an aspect-ratio box so nothing shifts while loading.

## Every screen and sheet: states

Before writing UI, list these for each screen in the spec. Each one must be designed, built and checked in the browser.

| State | Web treatment |
|---|---|
| Loading content | `Skeleton` in the real layout (not a full-page spinner) |
| Processing an action | The button's `loading`, with iOS's processing label ("Joining…") |
| Empty | `EmptyState` with iOS's copy |
| Error | A `Banner` with what happened and a Retry where a retry makes sense. A network failure and a backend error both end here; never a blank screen. |
| Success | The UI changes in place (iOS's "done" state), plus a `Toast` where iOS shows a banner |
| Disabled | `disabled` with a reason shown next to it when it's not obvious (sold out, ended, limit reached) |
| Signed out | The action opens `AuthModal`, then resumes |
| Removed or banned / blocked | iOS's Removed tile and caption / sign-out with a message (`web-rules.md` rule 9) |
| Not found | `notFound()` → the segment's `not-found.tsx` |
| Dormant on prod | The feature is absent and the page is unchanged |
| App-only part | `StoreModal` or a "Manage in app" state |

## Accessibility (required, not polish)

- **Structure:** semantic elements (`button` for actions, `a` for navigation, `form`, `h1`–`h3` in order) and one `h1` per page.
- **Names:**
  - Every icon-only button has an `aria-label`.
  - Every input has a label wired with `htmlFor`.
  - Images have alt text: the content's name, or `alt=""` when decorative.
- **Errors and live updates:** `aria-invalid` plus `aria-describedby` on fields. Async results announce through `aria-live` (`Banner`, `Toast`).
- **Focus:** `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus` on every interactive element. Never remove the outline without replacing it.
- **Dialogs:** they follow the `Sheet` contract. The whole flow works with the keyboard alone: Tab, Shift-Tab, Enter, Space, Escape.
- **Contrast:**
  - Small text stays at `text-fg-muted` or lighter on `surface`/`canvas`.
  - `fg-faint` is only for large or non-essential text; `fg-ghost` is never used for text.
- **Motion:** animations use `motion-safe:`, and nothing loops forever without it.

## Copy, formats and performance

- **Copy is iOS's, verbatim:** titles, buttons, captions, errors, notices, empty states. Take it from the Swift source, not from memory.
  - Change wording only where the platform differs ("Tap" → "Select"; describe the control instead of a gesture), and list each change in the spec.
  - Use "…" (U+2026) for processing labels.
- **Money:** match iOS's `formatMoney` / `eventPriceLabel` (`€20`, `€20.50`, `Free`, `€10 – €25`). Reuse `src/lib/format/money.ts`, and extend it rather than adding another formatter.
- **Dates:**
  - Reuse `EventDateFormatter` / `DateFormatter` (en-GB, the viewer's time zone) for event dates, so the site stays consistent.
  - Port iOS's relative labels ("Today", "Tomorrow") and countdowns exactly, with tests.
  - Time-zone-dependent text renders in the browser: reserve its space so nothing shifts while it loads.
- **Performance:**
  - Server components by default; `"use client"` only on the interactive leaves.
  - Independent fetches go through `Promise.all`, not one after another.
  - A fetch used by both `generateMetadata` and the page goes through React `cache()`.
  - Heavy, rarely opened UI (Stripe, the cropper) loads with `next/dynamic`.
- **SEO:** a new public page gets `generateMetadata`: title, description and an Open Graph image from the entity's first photo.
