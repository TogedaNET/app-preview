/**
 * How long a description may be, in one copy: the field counts against it, the route's zod schema
 * checks it again, and a rename refuses to push the text past it.
 *
 * iOS raised every description and bio to 5,000 in commit `a854da2` ("new text limit of 5000 chars
 * for all bio and description") and keeps the number in each field
 * (`DescriptionView.swift:21`, `LinkDescriptionField.swift:20`).
 *
 * **The backend enforces nothing here.** `UserExtraDetailsDto.bio` and `PostDto.description` have no
 * `maxLength` in the spec at all, so this is the only limit either platform has: the web's job is to
 * agree with the phone, not to be the stricter of the two.
 */
export const MAX_DESCRIPTION = 5000;
