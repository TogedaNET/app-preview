"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Banner } from "~/components/ui/Banner";
import { Button } from "~/components/ui/Button";
import { Checkbox } from "~/components/ui/Checkbox";
import { ConfirmDialog } from "~/components/ui/ConfirmDialog";
import { Field } from "~/components/ui/Field";
import { OccupationField } from "~/components/entity/OccupationField";
import { TopBar } from "~/components/layout/TopBar";
import { PageContainer } from "~/components/layout/PageContainer";
import { PhotoPicker } from "~/features/media/components/PhotoPicker";
import { usePhotoSlots } from "~/features/media/hooks/usePhotoSlots";
import { usersApi } from "~/lib/app-api/users";
import { EDUCATION_LEVELS, PERSONALITY_TYPES, RELATIONSHIP_STATUSES, WORKOUT_FREQUENCIES } from "~/lib/catalog/about-me";
import { DIRECT_MARKETING_AGREEMENT } from "~/lib/links/legal";
import { heightLabel } from "~/lib/format/numbers";
import { PHOTO_BUCKETS } from "~/lib/media/photos";
import { linkedinUrlToName } from "../logic/socials";
import { MAX_PHOTOS } from "~/lib/validation/profile";
import { DescriptionEditor } from "~/features/links/components/DescriptionEditor";
import {
  canSave,
  fieldIssues,
  interestsSummary,
  sameProfile,
  seedBio,
  trimOnSave,
  type EditableProfile,
  type FieldIssue,
} from "../logic/edit-form";
import { EditDisabledRow, EditLinkRow, EditSection, EditStaticRow, EditValueRow } from "./EditRows";
import { ChoiceSheet, CitySheet, GenderSheet, HeightSheet, InterestsSheet, SocialSheet, type SocialKind } from "./EditSheets";

/** iOS's own warning strings (`EditProfileView.swift`), one per rule. */
const MESSAGES: Record<FieldIssue, string> = {
  firstNameTooShort: "The field should contain at least 3 letters.",
  firstNameNotLetters: "Please use only letters for your name.",
  lastNameTooShort: "The field should contain at least 3 letters.",
  lastNameNotLetters: "Please use only letters for your name.",
  occupationTooShort: "The field should contain at least 3 letters.",
  occupationTooLong: "Occupation name cannot exceed 50 characters.",
  tooFewInterests: "You need to pick at least 5 interests.",
  noPhotos: "You must have at least one photo.",
  invalidHeight: "Invalid height.",
};

type OpenSheet =
  | { kind: "gender" }
  | { kind: "city" }
  | { kind: "interests" }
  | { kind: "height" }
  | { kind: "social"; social: SocialKind }
  | { kind: "choice"; fact: "education" | "workout" | "relationshipStatus" | "personalityType" };

const FACTS = {
  education: { title: "What's the level of your education?", options: EDUCATION_LEVELS, label: "Education", icon: "academic-cap" },
  workout: { title: "How often do you workout?", options: WORKOUT_FREQUENCIES, label: "Workout", icon: "bolt" },
  relationshipStatus: { title: "Whats your relationship status?", options: RELATIONSHIP_STATUSES, label: "Relationship Status", icon: "heart" },
  personalityType: { title: "What's your personality type?", options: PERSONALITY_TYPES, label: "Personality type", icon: "puzzle-piece" },
} as const;

const SOCIAL_ROWS = [
  { kind: "instagram", label: "Instagram" },
  { kind: "tiktok", label: "TikTok" },
  { kind: "x", label: "X Profile" },
  { kind: "linkedin", label: "Linkedin" },
] as const;

/**
 * Edit Profile (iOS `EditProfileView`). One screen, one Save, nothing written until it is pressed.
 *
 * Warnings stay hidden until a disabled Save is pressed, which is iOS's `showError`
 * (`EditProfileView.swift:735-739`): a screen that opened covered in red would be hostile, and
 * someone who has typed two letters of their name is not yet wrong. Pressing it also moves the
 * focus to the first field at fault, so the keyboard path gets the same help the eye does.
 */
export function EditProfileForm({
  initial,
  email,
  birthdayAlreadyEdited,
}: {
  initial: EditableProfile;
  email: string;
  birthdayAlreadyEdited: boolean;
}) {
  const router = useRouter();
  const photos = usePhotoSlots(PHOTO_BUCKETS.profile);
  // A link the author typed is shown as the plain URL it is, not as the markdown wrapping it
  // (`features/links/logic/editor.ts`). Both the draft and the baseline are unwrapped, so a bio
  // nobody has touched is not dirty.
  const seeded = useMemo(() => seedBio(initial), [initial]);
  const [draft, setDraft] = useState(seeded);
  const [showError, setShowError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);

  // The picker owns the photo list once it has reported, so the draft follows it — including down
  // to none, which is why this waits on `ready` rather than on a non-empty list. An empty list
  // means two different things: nothing picked, or an upload still in flight. Keyed on the length
  // alone, removing every photo looked like the second, the draft kept the old URLs, and Save put
  // the photos back instead of refusing with "You must have at least one photo."
  useEffect(() => {
    if (photos.ready) setDraft((d) => ({ ...d, profilePhotos: photos.urls }));
  }, [photos.ready, photos.urls]);

  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const issues = fieldIssues(draft);
  const has = (issue: FieldIssue) => showError && issues.includes(issue);
  const dirty = !sameProfile(draft, seeded) || photos.changed;
  const saveable = canSave(draft, seeded) || (issues.length === 0 && photos.changed);

  /**
   * A reload or a tab close is the browser's to confirm, not ours: `beforeunload` is the only hook
   * there is, and it shows the browser's own wording. iOS has no guard at all — its Cancel discards
   * silently — but a long form behind a back gesture loses real work (SPEC D3).
   */
  useEffect(() => {
    if (!dirty || saving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  const update = (patch: Partial<EditableProfile>) => setDraft((d) => ({ ...d, ...patch }));
  const detail = (patch: Partial<EditableProfile["details"]>) =>
    setDraft((d) => ({ ...d, details: { ...d.details, ...patch } }));

  function onSaveBlocked() {
    setShowError(true);
    // Send the focus where the first problem is, so Tab order and the warning agree.
    if (issues.includes("firstNameTooShort") || issues.includes("firstNameNotLetters")) firstNameRef.current?.focus();
    else if (issues.includes("lastNameTooShort") || issues.includes("lastNameNotLetters")) lastNameRef.current?.focus();
  }

  async function save() {
    // iOS added this guard for a real crash: a second save went back past the start of its
    // navigation stack (`EditProfileView.swift:764-766`).
    if (saving) return;
    if (!saveable) {
      onSaveBlocked();
      return;
    }
    // Nothing changed: iOS skips the request entirely and just leaves (`:808-816`).
    if (!dirty) {
      router.push("/profile");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      // `null` stays null on the wire: it is how the browser says "clear this field", and the route
      // turns it into an absent key where the backend wants one (logic/edit-form.ts).
      const res = await usersApi.saveProfileEdits(trimOnSave(draft));
      if (!res.ok) {
        setError(res.data.error ?? "Couldn't save your profile. Please try again.");
        return;
      }
      router.push("/profile");
      router.refresh();
    } catch {
      setError("Couldn't save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    if (dirty) {
      setLeaving(true);
      return;
    }
    router.push("/profile");
  }

  const actions = (
    <div className="ml-auto flex items-center gap-1.5">
      <Button variant="ghost" size="sm" onClick={cancel} disabled={saving}>
        Cancel
      </Button>
      <Button size="sm" onClick={() => void save()} loading={saving} disabled={photos.busy}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </div>
  );

  return (
    <>
      <TopBar title="Edit Profile" leading={undefined} actions={actions} />
      <PageContainer className="max-w-2xl py-6">
        <div className="flex flex-col gap-7 pb-24 md:pb-6">
          {error && (
            <Banner tone="error" action={<Button size="sm" variant="secondary" onClick={() => void save()}>Try again</Button>}>
              {error}
            </Banner>
          )}

          <EditSection title="Profile Photos">
            <PhotoPicker
              slots={MAX_PHOTOS}
              existingUrls={initial.profilePhotos}
              disabled={saving}
              onChange={photos.onPickerChange}
            />
            {photos.uploading && (
              <p aria-live="polite" className="text-sm text-fg-muted">
                Uploading photos…
              </p>
            )}
            {photos.failed && (
              <Banner tone="error" action={<Button size="sm" variant="secondary" onClick={() => void photos.retry()}>Try again</Button>}>
                Couldn&apos;t upload your photos.
              </Banner>
            )}
            {has("noPhotos") && <Banner tone="error">{MESSAGES.noPhotos}</Banner>}
          </EditSection>

          <EditSection title="Profile Info">
            <Field
              ref={firstNameRef}
              label="First Name"
              placeholder="First Name"
              autoComplete="given-name"
              value={draft.firstName}
              disabled={saving}
              error={has("firstNameTooShort") ? MESSAGES.firstNameTooShort : has("firstNameNotLetters") ? MESSAGES.firstNameNotLetters : undefined}
              onChange={(event) => update({ firstName: event.target.value })}
            />
            <Field
              ref={lastNameRef}
              label="Last Name"
              placeholder="Last Name"
              autoComplete="family-name"
              value={draft.lastName}
              disabled={saving}
              error={has("lastNameTooShort") ? MESSAGES.lastNameTooShort : has("lastNameNotLetters") ? MESSAGES.lastNameNotLetters : undefined}
              onChange={(event) => update({ lastName: event.target.value })}
            />
            <OccupationField
              value={draft.occupation}
              disabled={saving}
              error={has("occupationTooShort") ? MESSAGES.occupationTooShort : has("occupationTooLong") ? MESSAGES.occupationTooLong : undefined}
              onChange={(occupation) => update({ occupation })}
            />
            <EditValueRow
              label="City"
              icon="map-pin"
              value={[draft.location.city, draft.location.country].filter(Boolean).join(", ") || null}
              disabled={saving}
              onClick={() => setSheet({ kind: "city" })}
            />
            <EditValueRow
              label="Gender"
              icon="user"
              value={draft.gender === "FEMALE" ? "Female" : "Male"}
              disabled={saving}
              onClick={() => setSheet({ kind: "gender" })}
            />
            <EditValueRow
              label="Interests"
              icon="sparkles"
              value={interestsSummary(draft.interests)}
              disabled={saving}
              onClick={() => setSheet({ kind: "interests" })}
            />
            {has("tooFewInterests") && <Banner tone="error">{MESSAGES.tooFewInterests}</Banner>}
            <EditStaticRow label="Email" value={email} icon="envelope" />
            <EditLinkRow label="Change Password" href="/settings/password" icon="lock-closed" />
            {birthdayAlreadyEdited ? (
              <EditDisabledRow label="Birthday" icon="cake" reason="Already changed" />
            ) : (
              <EditLinkRow label="Birthday" href="/profile/edit/birthday" icon="cake" />
            )}
            <DescriptionEditor
              label="Bio"
              placeholder="Bio"
              rows={4}
              value={draft.details.bio ?? ""}
              disabled={saving}
              onChange={(bio) => detail({ bio: bio === "" ? null : bio })}
            />
          </EditSection>

          <EditSection title="About Me">
            {(Object.keys(FACTS) as Array<keyof typeof FACTS>).map((fact) => (
              <EditValueRow
                key={fact}
                label={FACTS[fact].label}
                icon={FACTS[fact].icon}
                value={draft.details[fact]}
                disabled={saving}
                onClick={() => setSheet({ kind: "choice", fact })}
              />
            ))}
            <EditValueRow
              label="Height"
              icon="arrows-up-down"
              value={draft.details.height === null ? null : heightLabel(draft.details.height)}
              disabled={saving}
              onClick={() => setSheet({ kind: "height" })}
            />
            {has("invalidHeight") && <Banner tone="error">{MESSAGES.invalidHeight}</Banner>}
            {SOCIAL_ROWS.map(({ kind, label }) => (
              <EditValueRow
                key={kind}
                label={label}
                brand={kind}
                disabled={saving}
                value={
                  kind === "linkedin" && draft.details.linkedin
                    ? (linkedinUrlToName(draft.details.linkedin) ?? draft.details.linkedin)
                    : draft.details[kind]
                }
                onClick={() => setSheet({ kind: "social", social: kind })}
              />
            ))}
            <div className="rounded-2xl border border-hairline bg-glass px-4 py-3.5">
              <Checkbox checked={draft.subToEmail} onChange={(next) => update({ subToEmail: next })} disabled={saving}>
                <span className="text-xs font-semibold text-fg-muted">
                  I agree to receive email updates from Togeda about events, products, apps, news, and other
                  information included in our{" "}
                  <a
                    href={DIRECT_MARKETING_AGREEMENT}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="font-medium text-fg-soft underline underline-offset-2 hover:text-fg"
                  >
                    Direct Marketing Agreement
                  </a>
                  .
                </span>
              </Checkbox>
            </div>
          </EditSection>
        </div>
      </PageContainer>

      {/* iOS puts Save and Cancel in its nav bar; a phone reaches a bottom bar far more easily. */}
      {/* The safe-area inset has the tab bar's own height taken off it, as the event and club
          bottom bars do: the bar already sits above the tab bar, so counting the full inset again
          would leave a gap on a device with a home bar. Sheets are at z-9999 and stay on top. */}
      <div className="fixed inset-x-0 bottom-(--tab-bar-height) z-40 border-t border-hairline bg-canvas/95 backdrop-blur-md md:hidden">
        <div className="mx-auto flex w-full max-w-2xl gap-2 px-6 pt-3 pb-[max(1rem,calc(env(safe-area-inset-bottom)-var(--tab-bar-height)))]">
          <Button variant="secondary" fullWidth onClick={cancel} disabled={saving}>
            Cancel
          </Button>
          <Button fullWidth onClick={() => void save()} loading={saving} disabled={photos.busy}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {sheet?.kind === "city" && (
        <CitySheet
          initialQuery={draft.location.name}
          onPick={(location) => update({ location })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "gender" && (
        <GenderSheet
          gender={draft.gender}
          visible={draft.visibleGender}
          onChange={({ gender, visible }) => update({ gender, visibleGender: visible })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "interests" && (
        <InterestsSheet
          value={draft.interests}
          onChange={(interests) => update({ interests })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "height" && (
        <HeightSheet
          value={draft.details.height}
          onChange={(height) => detail({ height })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "social" && (
        <SocialSheet
          kind={sheet.social}
          value={draft.details[sheet.social]}
          onChange={(next) => detail({ [sheet.social]: next })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "choice" && (
        <ChoiceSheet
          title={FACTS[sheet.fact].title}
          options={FACTS[sheet.fact].options}
          value={draft.details[sheet.fact]}
          onPick={(next) => detail({ [sheet.fact]: next })}
          onClose={() => setSheet(null)}
        />
      )}

      {leaving && (
        <ConfirmDialog
          title="Discard your changes?"
          message="The edits you've made won't be saved."
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          destructive
          onConfirm={() => router.push("/profile")}
          onCancel={() => setLeaving(false)}
        />
      )}
    </>
  );
}
