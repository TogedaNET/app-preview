# `src/components/ui`

Primitives with fixed contracts (see `.claude/skills/port-from-ios/references/ui-adaptation.md`). Colours come from the tokens in `src/styles/globals.css` (ARCHITECTURE §8); `src/test/design-system.test.ts` fails on raw `stone-*`, `white` or `black` and on an `<svg>` outside `Icon`, `BrandIcon` and `Spinner`.

Here today: `ActionRow` (an icon disc, a title and subtitle and a chevron: a link, a download or a button), `Avatar` (iOS `ImageSize`, initial fallback), `Banner`, `BrandIcon`, `Button` (with `buttonClasses()` for the few places the thing is really a link, and `softDisabled` for iOS's dimmed-but-tappable buttons), `Field` (label, hint and error wired with `useId`), `Card`, `ConfirmDialog`, `Divider`, `EmptyState`, `Icon`, `Menu` (menu button: arrows, Escape, click outside; `menu-keys.ts` + test), `NoticeList`, `PageHeader` (with `SheetFooter`), `Pill`, `QuantityStepper`, `RichText`, `Section`, `Sheet`, `Skeleton`, `Spinner`, `SuccessCheck`, `Tabs` (segmented control, arrow keys, roving tabindex), `Tag`, `Toast`, and `tint.ts` (the icon-disc tints).

Built by the ticket that first uses them: `TextArea` (1.6, the appeal box), `Switch` (1.5, `visibleGender`), skeleton shapes for cards, rows and the hero (2.1, 3.1, 3.3).

1.1 built `Field` and `Tabs` only: neither `TextArea` nor `Switch` has a caller in the sign-in pages — every input there is single-line, and the email-updates control is a checkbox, as on iOS.
