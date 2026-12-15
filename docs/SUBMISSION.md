# Submitting the IPWho.org app to Zapier

For Saif, who owns the Zapier developer account. Written 15 Dec 2026 (LDEV-502). The Zapier rules below come from Zapier's own developer docs (docs.zapier.com, "Integration publishing requirements", "Publish a public integration", "Integration checks reference"), read on 15 Dec. Zapier changes these pages, so check them again on the day.

## State of the app

* Built with Zapier Platform CLI / core 19.4.0 (Node 22). Unit tests (mocked), a live end-to-end test against the real API, and Zapier's own checks have been run (see the PR for results).
* **Not done:** nothing has been pushed to Zapier. There is no Zapier login on the build machine, and the developer account is yours. So the "private test in the Zap editor" is your first step below.

## What Zapier needs from Ross and Gyanaa (before you submit)

1. **A test account that never expires**, on IPWho.org, for Zapier's reviewers, under `integration-testing@zapier.com`. Zapier's rules for it: it must not expire; Zapier support must be able to change its password; every feature the Zap steps use must be on, with no trial limits; avoid giving it admin or super-admin rights. Someone chooses its plan: its lookups use that plan's daily quota. (Requirement 7.1.)
2. **An admin on the Zapier integration with an email on the homepage's domain.** The listing's homepage is https://www.ipwho.org, so Zapier's check (M005) looks for a team admin with an `@ipwho.org` address. Ross to confirm that a mailbox on ipwho.org exists, or say which homepage domain to use. (Requirement 7.2.)

## Steps

1. **Check for a reply first.** Your 2 Nov report mentions an earlier Zapier support request. Read any reply before you start.
2. **Set up.** On your machine (Node 22):
   ```sh
   git clone https://github.com/lavrox/ipwho-zapier-app.git && cd ipwho-zapier-app
   npm ci
   npx zapier-platform login
   ```
3. **Register and push a private version.**
   ```sh
   npx zapier-platform register "IPWho.org"
   npx zapier-platform push
   ```
   `register` writes a `.zapierapprc` file with the app's id; it holds no secret. Send it to Claude or commit it in a PR so everyone points at the same app.
4. **Test it in a real Zap** (private integrations are available to you and anyone you invite, up to 100 people by email). Use a free key from https://www.ipwho.org/free-plan. Check:
   * Connecting with a good key works; connecting with a wrong key shows "IPWho.org rejected your API key...".
   * "Find IP Address Details" with `8.8.8.8` and with an IPv6 address such as `2001:4860:4860::8888`.
   * "Look Up Multiple IP Addresses" with a list of 3 addresses, and with one text item holding several addresses separated by commas.
   * Zapier's check T001 asks for at least one successful Zap run of every visible step before publishing, so run both.
5. **Fill in the listing** in the Developer Platform from `listing/LISTING.md`: name, short and long description, category, homepage, logo (`listing/logo-512.png`).
6. **Run Zapier's publishing checks:** `npx zapier-platform validate --fail-for-publishing`. On 15 Dec this gave 0 failed and 0 publishing warnings. One general warning (D003) is expected: Zapier suggests a variable in the connection label; we use a fixed label so no part of the key shows. Zapier's checks also say not to put secrets in labels.
7. **Submit for review:** Integration Home > Publish > Submit for Review. Zapier says a developer contacts you "in 1 week or less" (first contact, not an approval time).
8. **Beta, then public.** Zapier says an approved app is in Beta for 90 days. Its check S001 mentions at least 3 users with a live Zap. One thing to watch: the requirements page (item 5.1) says the app must be publicly launched, not "beta", at submission, which looks at odds with the Beta period described on the publish page. If the review mentions it, ask them.
9. **When it is live,** tell Ross and the SEO Machine Build Steward, which takes over the listing page (submit, check, keep correct).

## Facts that must stay true in anything written about the app

* Name: "IPWho.org" everywhere. Never the short form without ".org".
* Security fields are basic signals (VPN, Tor, low/medium/high threat level). Never call them a fraud score, a risk score or datacenter detection.
* Free key: 2,000 lookups a day (per the IPWho.org docs). Each address in a bulk call counts as one lookup.
* The app sends the key in a header only. It never puts it in a URL.

## Upkeep

When the API changes (new fields, auth, limits), update `src/lib/fields.js` and the tests, run `npm test` and `npm run test:live`, bump `version` in `package.json`, `npx zapier-platform push`, and, for a published app, promote and migrate users (`promote`, `migrate`) as Zapier's docs describe.
