# `src/components/app-store`

The native app, from the web: `StoreModal` ("Open in Togeda" for actions the web can't do, with the store link for the visitor's phone) and `AppRedirect` (opens the installed app from an `/in-app` link). Ticket 0.7 adds the Get-the-app banner. The user agent is read here only to pick the store link, never to choose a layout.
