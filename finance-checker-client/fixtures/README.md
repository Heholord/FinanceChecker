# Fixtures

Real-shaped data, anonymized, used to prove the parsers and the store logic
still behave. Nothing here is anyone's actual transaction history.

## `george-export.json`

- **Source:** the current George (Austria) export format — a JSON array of
  transactions, as delivered by the app's own export.
- **Provenance:** supplied by the project owner, already anonymized, from a
  2025 export. 278 transactions covering 2025-01 to 2025-06.
- **Parsed by:** `src/plugin/parser/austria.george.json.js`. Verified: 275
  entries produced (3 dropped by the existing zero/NaN-amount filter),
  6 months, 83 days, ~11 ms.
- **Anonymization verified on receipt:**
  - no IBANs, card numbers, receiver/sender account numbers (0 non-empty)
  - `ownerAccountNumber` is a single dummy value repeated in every row
  - `ownerAccountTitle` is a single dummy value
  - `partnerName` is synthetic (94 distinct, all uppercase token forms with
    digits, e.g. `PREFIX_1234`)
  - no email addresses present

- **Filename:** deliberately not `data*.json`. The repo-root `.gitignore`
  ignores `data*.json`, so a fixture named that way would silently never commit.

## Outdated formats

The HTML parsers (`austria.george.html.js`, `international.paypal.html.js`)
target export formats that are no longer current. No fixtures are kept for
them; whether they are deleted is a product decision, not a testing one.
