---
name: update-openapi
description: Refresh openapi/openapi.yaml (the openapi-typescript input for app-preview's typed backend client) from the backend's live spec, either prod (api.togeda.net) or dev (the Elastic Beanstalk test env). Use when the user asks to update, refresh, pull or sync the OpenAPI yaml, API spec or api-docs.
argument-hint: "[prod|dev]"
---

# Update openapi.yaml from prod or dev

Environments (the script holds these URLs):
- **prod**: https://api.togeda.net/v3/api-docs.yaml
- **dev**: http://test-env-11.eba-mjv4k9hc.eu-central-1.elasticbeanstalk.com/v3/api-docs.yaml

The checked-in spec is dev's for now, until multi-ticketing and the ban/block error codes reach prod (CLAUDE.md, rule 5). After that it is prod's again, and a dev run is only for a look.

## Steps

1. **Pick the environment.** If the skill was called with exactly `prod` or `dev` as its argument, use that. Otherwise, always ask with AskUserQuestion (header "Environment", options "Prod" and "Dev", neither marked recommended). Never guess or reuse the choice from an earlier run.

2. **Download and diff.** Run the script from the repo root:
   ```bash
   bash "$(git rev-parse --show-toplevel)/.claude/skills/update-openapi/scripts/update_openapi.sh" <prod|dev>
   ```
   It downloads the YAML to a temp dir and checks for HTTP 200, a first line starting with `openapi:`, and YAML that parses. Only then does it overwrite `openapi/openapi.yaml`, and it prints a structural summary of added, removed and changed operations and schemas.
   - If it prints `No changes`, report that and stop.
   - If it fails, the files are left untouched: report the error and stop.

3. **Regenerate.** Run `npm run api:generate`, which rewrites `src/lib/api/generated/schema.d.ts`. If the generator fails, report the error and offer the restore command from step 7.

4. **Type check.** Run `npm run typecheck`. A non-zero exit is a result to report, not a reason to stop. Every error is a place the change breaks: list each `path(line,col): error TS…` as a `[path:line](path#Lline)` link with its message.

5. **Map the diff to the code.** Service functions are named after operationIds. Exclude `src/lib/api/generated/` from every grep.
   - For each removed or changed operation:
     `grep -rnw "<operationId>" src/lib/api/services/`
   - For each removed or changed schema:
     `grep -rnF 'Schemas["<Name>"]' src/ --exclude-dir=generated`
     Then find the aliases in `src/lib/api/types.ts` that point at it. Include second-level aliases, such as `ParticipantStatus = Post["currentUserStatus"]` for `PostResponseDto`. Grep for each one:
     `grep -rnw "<Alias>" src/ --exclude-dir=generated`

   List the hits. Point out changes that still type-check but matter, such as a new optional field the UI may want, or a new enum value that a `switch` or comparison doesn't handle.

6. **Report** in a few lines:
   - the environment
   - the diff summary
   - the type errors, or "type check clean"
   - the affected services and types
   - how many of the added operations the app doesn't wrap yet (a count, not a list)

   Mention that the raw `git diff` of the YAML is large mainly because the server reorders its output, so the structural summary is the real change list.

7. **If it was `prod` and the type check fails because dev-only types are gone:** say so, and point to CLAUDE.md rule 5. While the checked-in spec is dev's, ask whether to restore the files (the command below).
   **If it was `dev`:** say which spec CLAUDE.md rule 5 says to keep checked in. Ask with AskUserQuestion whether to keep the files or restore them:
   ```bash
   git checkout -- openapi/openapi.yaml src/lib/api/generated/schema.d.ts
   ```

## Don'ts

- Don't fix type errors or edit app code. Report them and let the user decide.
- Don't hand-edit `openapi/openapi.yaml` or `src/lib/api/generated/schema.d.ts`.
- Don't run `npm run build` or the dev server.
- Don't commit the change unless asked.
