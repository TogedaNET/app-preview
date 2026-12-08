// Togeda's public agreements, from iOS `TogedaLinks` (`Constants/GeneralData.swift:26-31`).
// Off-platform links the app *renders* go through the guard in `lib/config`; these are our own.

export const TERMS_OF_USE =
  "https://docs.google.com/document/d/16SNvY5euyNNG-T2rWSSz2TpNaMl47Cth0OAvQ5pTpb4/edit?usp=sharing";

export const PRIVACY_POLICY =
  "https://docs.google.com/document/d/1oRpJoIQubBcoijDzwCbFjZ7miOjf9su_85TAnATsK2I/edit?usp=sharing";

export const DIRECT_MARKETING_AGREEMENT =
  "https://docs.google.com/document/d/1tN3NsCXIetenGJTRmf_2ffzJ8n65WV5flUuBSgtD4QY/edit?usp=sharing";

/** Togeda's own pages, from iOS `TogedaLinks` (`Constants/GeneralData.swift:33-34`). */
export const WEBSITE = "https://www.togeda.net/";

export const INSTAGRAM = "https://www.instagram.com/togeda_net/";

/**
 * Where Contact us and App Feedback write (iOS `UserSettingsView.swift:268-273`, and the address in
 * its no-mail-account alert). iOS opens a mail composer; the web has only `mailto:`.
 */
export const SUPPORT_EMAIL = "info@togeda.net";

/** iOS's App Feedback subject (`UserSettingsView.swift:272`). Contact us sends none, as iOS does. */
export const APP_FEEDBACK_SUBJECT = "App Feedback from the Togeda App";
