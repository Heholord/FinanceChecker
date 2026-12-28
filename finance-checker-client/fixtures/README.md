# Fixtures

Real-shaped data used to prove the parsers, the store logic and the converter
still behave. Nothing here is anyone's private transaction history.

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

## `store-sample.json`

- **Source:** a **snapshot copy** of `src/assets/data.demo.json`, the dataset
  the app ships as its demo, public in this repository since 2019.
- **Why a copy:** tests must not silently change when the demo is edited.
  The demo is a product artefact; this is a frozen fixture. **Do not replace
  this file with an import of the demo** — copy it deliberately, and re-derive
  the expectations in the tests when you do.
- **Shape:** a complete v2 envelope — `{version: "v2", categories, data}`.
  `convert()` is a structural no-op on it (verified).
- **Contents:** 962 entries, 48 month buckets, 550 day buckets, 4 years
  (2015–2018). Two roots (`in`, `out`), category tree depth 6, 103 distinct
  description strings, of which **101 are listed in the category tree** — the
  remaining 2 are uncovered on purpose and are the natural case for
  categorisation tests.
- **Amounts** are strings as stored by the app; 830 negative, 132 positive.

## Filenames

None of these are named `data*.json`. The repo-root `.gitignore` ignores
`data*.json`, so a fixture named that way would silently never commit.

## Outdated formats

The HTML parsers (`austria.george.html.js`, `international.paypal.html.js`)
have been **deleted** — their export formats are no longer current. No fixtures
are kept for them.
