# `src/components/ui`

Primitives with fixed contracts (see `.claude/skills/port-from-ios/references/ui-adaptation.md`). Colours come from the tokens in `src/styles/globals.css` (ARCHITECTURE §8); `src/test/design-system.test.ts` fails on raw `stone-*`, `white` or `black` and on an `<svg>` outside `Icon`, `BrandIcon` and `Spinner`.

Here today: `Banner`, `BrandIcon`, `Button`, `Card`, `ConfirmDialog`, `Divider`, `EmptyState`, `Icon`, `NoticeList`, `PageHeader` (with `SheetFooter`), `Pill`, `QuantityStepper`, `RichText`, `Section`, `Sheet`, `Skeleton`, `Spinner`, `SuccessCheck`, `Tag`, `Toast`, and `tint.ts` (the icon-disc tints).

Built by the ticket that first uses them: `Avatar` and `Menu` (0.7), `Field`/`TextArea`, `Switch` and `Tabs` (1.1), skeleton shapes for cards, rows and the hero (2.1, 3.1, 3.3).
