# `reviews`

The rating flow after an event (stars, comment, like participants) and a person's reputation.

- **Routes:** `/event/[eventId]/review` (in `(focus)`), `/user/[userId]/reviews`
- **Our `/api`:** `events/[eventId]/review`, `users/[userId]/{reputation,likes,ratings}`
- **iOS:** `Core/NotificationView/View/Rating/*`, `RatingViewModel.swift`, `ReviewProfileView`
- **Tickets:** 3.6 (`docs/web-app/ROADMAP.md`), spec in `ios-port/reviews/SPEC.md`

What lives where:

- `logic/finish.ts` — **the ordering**: `ratePostParticipant` per like → `ratePost` (not the host) →
  `removeNotificationForRatePost`. Pure, over three injected callers, because the route runs it on
  the server: an ordering the browser could change is not enforced.
- `logic/entry.ts` — who may review, and which step they start on (`reviewAccess`); `reviewRefusal`
  is the half a route can check without the participant count. The event page's Review button asks
  `canReview`.
- `logic/likes.ts` — the like toggle. A like is `{liked: true}` or absent; un-liking takes the
  comment with it, as iOS does.
- `logic/stars.ts` — the 1-5 rule, iOS's rounding, and the "Please select a rating!" latch.
- `logic/received.ts` — the reputation rows, and the rule that only reviews with a comment are drawn.
- `server/review-subject.ts` — the event the flow is about, read as the person about to review it.
- `components/` — `ReviewFlow` (the two steps, the step in the address), `RateEventStep`,
  `RateParticipantsStep` (3.3's `PeopleList`, not a second list), `ParticipantLikeRow`, `Reputation`,
  `Stars` and `StarPicker`.

Not here: the review deep link (broken in iOS), `ReviewMemoriesView` (dead in iOS), and Report on a
participant row (ticket 2.5 owns `ReportSheet`).

Layout: `components/` · `hooks/` (TanStack Query) · `logic/` (pure TS + `*.test.ts`) · `server/`
(`server-only` loaders). Route input schemas live in `src/lib/app-api/schemas/`. See
`docs/web-app/ARCHITECTURE.md` §3 for the import rules.
