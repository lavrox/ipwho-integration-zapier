# IPWho.org for Zapier

The [IPWho.org](https://www.ipwho.org) app for [Zapier](https://zapier.com): look up one IP address, or up to 100 at once, and use the location, timezone, currency, network and basic security signals in any Zap.

## What it does

| Step | Type | What it does |
|---|---|---|
| **Find IP Address Details** | Search | Looks up one IPv4 or IPv6 address (`GET /ip/{ip}`). A valid address the API has no data for (a private or reserved range) returns nothing, so the Zap can stop or carry on. |
| **Look Up Multiple IP Addresses** | Action | Looks up up to 100 addresses in one call (`GET /bulk/{ips}`). Returns `total` (addresses looked up, after repeats are removed), `found`, `failed`, a `results` list (one item per address) and a `failures` list (address and reason) so one bad address does not lose the rest. |

**Sign-in:** an IPWho.org API key. A free key (2,000 lookups a day) is at <https://www.ipwho.org/free-plan>. The key is sent in the `X-API-Key` header, never in the URL.

Each address looked up counts as one lookup against the plan's daily quota. The connection test is one lookup too.

## Output

The fields are the API's own `data` object with its real keys (`geoLocation`, `timezone`, `flag`, `currency`, `connection`, `security`), mixed case included (`postal_Code`, `flag_Icon`, `asn_number`, `isThreat`). Zapier shows nested keys as `geoLocation__country`. Notes that matter:

* Many fields can be empty (region, city, postal code, domain).
* `connection.connection_type` is `Cable/DSL`, `Cellular`, `Corporate`, `Satellite` or empty. It is not datacenter detection.
* `security` holds three basic signals: `isVpn`, `isTor` and `isThreat` (`low`, `medium`, `high`). They are simple signals, not a fraud score.
* `userAgent` is left out on purpose: the API fills it in for the machine that made the request (Zapier's server), not for the address that was looked up.

## Develop

Needs Node 22.

```sh
npm ci
npm test            # unit tests, no network (mocked)
npm run check       # repo checks: no keys, name is "IPWho.org", no fraud-score wording
npm run validate    # Zapier's structure check
npx zapier-platform validate --fail-for-publishing   # Zapier's publishing checks (asks Zapier's servers)

# End-to-end against the real API, through Zapier's own runtime. Uses real lookups (about 13).
IPWHO_API_KEY_FILE=/path/to/file-holding-a-key npm run test:live
```

The code: `index.js` (app, header middleware), `src/authentication.js`, `src/searches/find_ip_location.js`, `src/creates/lookup_ips.js`, `src/lib/` (API helpers, output fields, sample data).

## Publish

The app is submitted from the IPWho.org Zapier developer account. Steps, listing text and what Zapier needs: [docs/SUBMISSION.md](docs/SUBMISSION.md) and [listing/LISTING.md](listing/LISTING.md).

## Licence

MIT. See [LICENSE](LICENSE).
