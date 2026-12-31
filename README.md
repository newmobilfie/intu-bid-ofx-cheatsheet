# `intu-bid-ofx-cheatsheet`

An open, zero-dependency reference for QuickBooks/Quicken Web Connect **`<INTU.BID>`** institution codes, a static **OFX 1.02 SGML / `.QBO` / `.QFX` header & syntax linter CLI**, and **12 CC0-1.0 synthetic bank statement test fixtures** (`.QBO`, `.OFX`, `.QFX`, `.CSV`, `BAI2`, and ISO 20022 `CAMT.053 v08`).

If you prefer a browser-based, zero-upload visual diagnostic or converter instead of editing SGML by hand, try the free interactive tools at [Fix QBO `<INTU.BID>` Error](https://statementfeed.com/tools/fix-qbo-intu-bid-error) or the [QBO / OFX File Viewer](https://statementfeed.com/tools/qbo-ofx-file-viewer).

---

## Quick Start (Zero Dependencies, Node >= 18)

```bash
# Run directly via npx (no global install needed)
npx intu-bid-ofx-cheatsheet path/to/statement.qbo

# Or install globally as `ofx-qbo-lint`
npm install -g intu-bid-ofx-cheatsheet
ofx-qbo-lint --json path/to/statement.qbo

# Local repository test suite
npm test

# Lint a clean QFX/OFX sample fixture
node bin/ofx-qbo-lint.mjs fixtures/qbo_ofx_qfx/spec2026__ca__td_canada_trust_2.qfx

# Inspect a broken .QBO file in JSON mode (exits 1 on errors)
node bin/ofx-qbo-lint.mjs --json fixtures/negative_error_vectors/broken_unescaped_ampersand_ol222.qbo
```

### What `ofx-qbo-lint` Checks
| Check Code | Trigger | Web Connect Error |
| :--- | :--- | :--- |
| `HEADER_CONFLICT` | Mixes SGML `OFXHEADER:100` with `<?xml ...?>` | `OL-222` |
| `INTU_BID_MISSING` / `INTU_BID_FORMAT` | Missing or non-numeric `<INTU.BID>` on `.QBO`/`.QFX` | `OLSU-1013` |
| `INTU_BID_UNKNOWN` | Numeric BID not in curated directory (verify `fidir.txt`) | `OLSU-1013` |
| `CURDEF_MISSING` / `CURDEF_INVALID` | Missing or invalid 3-letter ISO-4217 `<CURDEF>` | `OL-232` |
| `ACCTID_TOO_LONG` / `ACCTID_INVALID_CHARS` | `<ACCTID>` > 22 chars or contains spaces/slashes | `OL-221` / `OL-222` |
| `CREDITCARD_BANKID` | `<BANKID>` erroneously emitted in `<CREDITCARDMSGSRSV1>` | `OL-221` |
| `LEDGERBAL_MISSING` | Missing `<LEDGERBAL><BALAMT>` closing balance | `OL-221` |
| `UNESCAPED_AMPERSAND` | Bare `&` inside `<NAME>` or `<MEMO>` (e.g. `AT&T`) | `OL-222` |
| `NAME_TOO_LONG` | `<NAME>` exceeds 32 chars (silent truncation in QuickBooks) | Warning |
| `DUPLICATE_FITID` | Duplicate `<FITID>` within the same file | `OL-301` |

---

## Common `<INTU.BID>` Quick Reference

Full machine-readable directory (36 entries + 6 error code definitions): [`data/intu-bid-directory.json`](data/intu-bid-directory.json).

| Institution | Region | Primary `<INTU.BID>` | Alternates / Notes |
| :--- | :---: | :---: | :--- |
| **Universal Safe Fallback** (Wells Fargo) | US / Global | `3000` | Widely accepted fallback for generic banks & neobanks |
| JPMorgan Chase Bank | US | `10898` | Personal, Business & Credit Cards |
| Bank of America | US | `2430` | Alt: `6550`, `5959`, `6812` |
| Citibank | US | `24909` | Alt: `2430` |
| Capital One | US | `12368` | Alt: `15573`, `1009`, `01236` |
| American Express | US | `3101` | Alt: `3106`; use `<CREDITCARDMSGSRSV1>` (no `<BANKID>`) |
| TD Bank (US) | US | `9900` | Alt: `12103` (`USD`) |
| TD Canada Trust | CA | `2` | Pair with `<CURDEF>CAD` |
| BMO Bank of Montreal | CA | `1` | US BMO N.A. often uses fallback `3000` |
| RBC Royal Bank | CA | `15` | Pair with `<CURDEF>CAD` |
| Scotiabank | CA | `25` | Pair with `<CURDEF>CAD` |
| CIBC | CA | `5` | Pair with `<CURDEF>CAD` |
| PNC Bank | US | `7138` | Alt: `6209` |
| U.S. Bank | US | `1402` | — |
| Discover / USAA | US | `3000` | Legacy lists note `7101` / `5949`; `3000` is safest fallback |
| Mercury / Relay / Brex / Ramp / Apple Card / Wise | US / Global | `3000` | Fintechs without native `fidir.txt` IDs |

> Always confirm against your installed QuickBooks Desktop `fidir.txt` (`C:\ProgramData\Intuit\QuickBooks <Year>\Components\OLB\branding\filist\fidir.txt`) when troubleshooting `OLSU-1013`.

---

## Troubleshooting `OLSU-1013` & `OL-222` (Before vs After)

### 1. Missing `<INTU.BID>` (`OLSU-1013`)
```sgml
<!-- BEFORE: rejected with OLSU-1013 -->
<FI><ORG>EXAMPLE BANK</ORG><FID>0000</FID></FI>

<!-- AFTER: accepted Web Connect header -->
<FI><ORG>EXAMPLE BANK</ORG><FID>3000</FID></FI>
<INTU.BID>3000</INTU.BID>
```

### 2. Unescaped `&` & Header Conflict (`OL-222`)
```sgml
<!-- BEFORE: crashes QuickBooks SGML parser -->
<?xml version="1.0" encoding="UTF-8"?>
OFXHEADER:100
<NAME>AT&T BUSINESS FIBER INTERNET</NAME>

<!-- AFTER: valid OFX 1.02 SGML, escaped entity, <= 32 char NAME -->
OFXHEADER:100
<NAME>AT&amp;T BUSINESS FIBER INTERNET</NAME>
```

*(Note: `spec2026__us__chase_checking_10898.qbo` and `spec2026__us__td_bank_us_9900.qbo` intentionally retain a raw `AT&T` line to demonstrate real-world `UNESCAPED_AMPERSAND` detection in `npm test`.)*

---

## CC0-1.0 Anonymized Multi-Format Fixtures

All 12 positive fixtures inside `fixtures/` are 100% synthetic specification vectors paired with `.expected.json` ground-truth balances (see [`NOTICE.md`](NOTICE.md)):

- **`fixtures/qbo_ofx_qfx/`** (6 files): Chase `.QBO` (`10898`), TD US `.QBO` (`9900`), TD Canada `.QFX` (`2`), [Apple Card `.OFX` (`3000`, credit card envelope)](https://statementfeed.com/banks/apple-card-statement-to-qbo), Barclays UK `.OFX` (`GBP`), CommBank AU `.OFX` (`AUD`).
- **`fixtures/csv/`** (4 files): Chase Business CSV, Mercury Business CSV, Wise Multi-Currency CSV, CommBank headerless AU CSV.
- **`fixtures/treasury_camt_bai2/`** (2 files): Bank of America CashPro `BAI2`, HSBCnet UK ISO 20022 `CAMT.053 v08` XML.
- **`fixtures/negative_error_vectors/`** (2 files): Intentional `OLSU-1013` and `OL-222` broken `.QBO` vectors.

---

## Related Local-First Conversion Tools

If you need zero-upload, in-browser conversion or diagnostics:
- [CSV to QBO Converter](https://statementfeed.com/csv-to-qbo) — Build QuickBooks-ready OFX 1.02 `.QBO` files with integer-cent reconciliation.
- [QBO to CSV Converter](https://statementfeed.com/qbo-to-csv) — Export `.QBO` / `.OFX` transactions to clean spreadsheets.
- [OFX to QBO Converter](https://statementfeed.com/ofx-to-qbo) — Upgrade generic `.OFX` feeds with verified `<INTU.BID>` headers.
- [CAMT.053 to CSV Converter](https://statementfeed.com/camt-053-to-csv) — Parse ISO 20022 `camt.053` corporate XML locally.
- [BAI2 to CSV Converter](https://statementfeed.com/bai2-to-csv) — Extract BAI2 treasury records locally.
- [Apple Card Statement to QBO](https://statementfeed.com/banks/apple-card-statement-to-qbo) — Normalize Apple Card credit-card polarity with verified `<INTU.BID>3000`.
- [Fix QBO `<INTU.BID>` Error](https://statementfeed.com/tools/fix-qbo-intu-bid-error) & [QBO / OFX File Viewer](https://statementfeed.com/tools/qbo-ofx-file-viewer)

---

## License & Disclaimer

- CLI, directory data, tests, and documentation: **MIT License** ([`LICENSE`](LICENSE)).
- Synthetic fixtures under `fixtures/`: **CC0-1.0 Universal (Public Domain)**.
- **Independent Disclaimer**: Not affiliated with, endorsed by, or sponsored by Intuit Inc., QuickBooks, Quicken, Xero Limited, or any bank referenced in the lookup table. All trademarks belong to their respective owners and appear solely for technical compatibility reference.
