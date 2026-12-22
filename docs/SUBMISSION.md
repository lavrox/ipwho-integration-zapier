# Submitting the IPWho.org app to Zapier

How to test the app in Zapier and submit it for review. The Zapier rules below come from Zapier's developer docs (docs.zapier.com: "Integration publishing requirements", "Publish a public integration", "Integration checks reference"), read on 15 Dec 2026. Zapier changes these pages, so check them again on the day.

## State of the app

* Built with Zapier Platform CLI / core 19.4.0 (Node 22). It has mocked unit tests, a live end-to-end test against the real API (`npm run test:live`), and passes Zapier's own checks (`npx zapier-platform validate --fail-for-publishing`).
* Nothing has been pushed to Zapier from this repository's build machine. The first run in the Zap editor happens from the developer account (steps 3 and 4).

## What Zapier needs before submission

1. **A test account that never expires**, on IPWho.org, for Zapier's reviewers, under `integration-testing@zapier.com`. Zapier's rules for it (requirement 7.1): it must not expire; Zapier support must be able to change its password; every feature the Zap steps use must be on, with no trial limits; avoid admin or super-admin rights. Its lookups use its plan's daily quota.
2. **An admin on the Zapier integration with an email on the homepage's domain.** The listing's homepage is https://www.ipwho.org, so Zapier's check M005 looks for a team admin with an `@ipwho.org` address (requirement 7.2).

## Steps

1. **Set up.** Node 22:
   ```sh
   git clone https://github.com/lavrox/ipwho-integration-zapier.git && cd ipwho-integration-zapier
   npm ci
   npx zapier-platform login
   ```
2. **Register and push a private version.**
   ```sh
   npx zapier-platform register "IPWho.org"
   npx zapier-platform push
   ```
   `register` writes a `.zapierapprc` file with the app's id; it holds no secret. Commit it in a PR so everyone points at the same app.
3. **Test it in a real Zap.** Private integrations are available to the owner and to anyone invited (up to 100 people by email). Use a free key from https://www.ipwho.org/free-plan. Check:
   * Connecting with a good key works; connecting with a wrong key shows "IPWho.org rejected your API key...".
   * "Find IP Address Details" with `8.8.8.8` and with an IPv6 address such as `2001:4860:4860::8888`.
   * "Look Up Multiple IP Addresses" with a list of 3 addresses, and with one text item holding several addresses separated by commas.
   * Zapier's check T001 asks for at least one successful Zap run of every visible step before publishing, so run both.
4. **Fill in the listing** in the Developer Platform from `listing/LISTING.md`: name, short and long description, category, homepage, logo (`listing/logo-512.png`).
5. **Run Zapier's publishing checks:** `npx zapier-platform validate --fail-for-publishing`. On 15 Dec this gave 0 failed and 0 publishing warnings and 1 general warning (D003: Zapier suggests a variable in the connection label; the app uses a fixed label so no part of the key shows, and Zapier's checks say not to put secrets in labels).
6. **Submit for review:** Integration Home > Publish > Submit for Review. Zapier says a developer contacts the submitter "in 1 week or less" (first contact, not an approval time).
7. **Beta, then public.** Zapier says an approved app is in Beta for 90 days; its check S001 mentions at least 3 users with a live Zap. One thing to watch: the requirements page (item 5.1) says the app must be publicly launched, not "beta", at submission, which looks at odds with the Beta period on the publish page. If the review mentions it, ask Zapier.

## Facts that must stay true in anything written about the app

* Name: "IPWho.org" everywhere, never the short form without ".org".
* Security fields are basic signals (VPN, Tor, low/medium/high threat level). They are not a fraud score, a risk score or datacenter detection.
* Free key: 2,000 lookups a day, no credit card (per the IPWho.org docs). Each address in a bulk call counts as one lookup.
* The app sends the key in a header only, never in a URL.
* A 401 marks the Zapier connection as expired only when the API says `invalid_api_key`; other 401s are plain errors.

## Upkeep

When the API changes (new fields, auth, limits), update `src/lib/fields.js` and the tests, run `npm test` and `npm run test:live`, bump `version` in `package.json` and `npx zapier-platform push`. For a published app, promote the new version and migrate users (`promote`, `migrate`) as Zapier's docs describe.
