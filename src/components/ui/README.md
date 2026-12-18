# `src/components/ui`

Primitives with fixed contracts (see `.claude/skills/port-from-ios/references/ui-adaptation.md`). Colours come from the tokens in `src/styles/globals.css` (ARCHITECTURE §8); `src/test/design-system.test.ts` fails on raw `stone-*`, `white` or `black` and on an `<svg>` outside `Icon`, `BrandIcon` and `Spinner`.

Here today: `Avatar` (iOS `ImageSize`, initial fallback), `Banner`, `BrandIcon`, `Button` (with `buttonClasses()` for the few places the thing is really a link, and `softDisabled` for iOS's dimmed-but-tappable buttons), `Field` (label, hint and error wired with `useId`), `Card`, `ConfirmDialog` (with `secondLabel` for iOS's two-ways-to-say-yes dialogs: "Remove and Ban" or "Remove Only"), `Divider`, `EmptyState`, `Icon`, `Menu` (menu button: arrows, Escape, click outside; `menu-keys.ts` + test), `NoticeList`, `PageHeader` (with `SheetFooter`), `Pill`, `QuantityStepper`, `RichText`, `RoleSeal` (the Ambassador and Partner seals; it moved here from `features/profile` in 3.3, because `PersonRow` draws it on every people list), `Section`, `Sheet`, `Skeleton` (`delay` and `width` stagger and vary a list of them), `Spinner`, `SuccessCheck`, `Tabs` (segmented control, arrow keys, roving tabindex), `Tag`, `Toast`, and `tint.ts` (the icon-disc tints).

Built by the ticket that first uses them: `TextArea` (1.6, the appeal box), `Switch` (1.5, `visibleGender`), skeleton shapes for cards and the hero (2.1, 3.1); the people-row skeleton is `components/lists/PersonRowSkeleton` (3.3).

1.1 built `Field` and `Tabs` only: neither `TextArea` nor `Switch` has a caller in the sign-in pages — every input there is single-line, and the email-updates control is a checkbox, as on iOS.
