# NOTICE & Attribution

## Test Fixtures Provenance (`CC0-1.0`)

Every file under `fixtures/` (12 positive multi-format vectors plus paired `.expected.json` files and 2 negative error vectors) is a **100% synthetic, anonymized specification vector** authored from public format specifications with fictional account identifiers, fictional routing numbers, and fictional merchants. Zero real customer statements, zero PII, and zero GPL/AGPL-licensed samples are included.

| Folder | Fixture | Format | Provenance / Spec Basis | License |
| :--- | :--- | :--- | :--- | :--- |
| `fixtures/qbo_ofx_qfx/` | `spec2026__us__chase_checking_10898.qbo` | OFX 1.02 SGML (`.QBO`) | FDX / OFX 1.02 public spec (includes intentional raw `AT&T` bare ampersand sample for lint detection) | CC0-1.0 |
| `fixtures/qbo_ofx_qfx/` | `spec2026__us__td_bank_us_9900.qbo` | OFX 1.02 SGML (`.QBO`) | FDX / OFX 1.02 public spec (includes intentional raw `AT&T` bare ampersand sample for lint detection) | CC0-1.0 |
| `fixtures/qbo_ofx_qfx/` | `spec2026__ca__td_canada_trust_2.qfx` | OFX 1.02 SGML (`.QFX`) | FDX / OFX 1.02 public spec (CAD, BID `2`) | CC0-1.0 |
| `fixtures/qbo_ofx_qfx/` | `spec2026__us__apple_card_3000.ofx` | OFX 1.02 SGML (`.OFX`) | FDX / OFX 1.02 credit card envelope (`CREDITCARDMSGSRSV1`, BID `3000`) | CC0-1.0 |
| `fixtures/qbo_ofx_qfx/` | `spec2026__gb__barclays_uk_xero.ofx` | OFX 1.02 SGML (`.OFX`) | FDX / OFX 1.02 generic UK checking (`GBP`) | CC0-1.0 |
| `fixtures/qbo_ofx_qfx/` | `spec2026__au__commbank_netbank_xero.ofx` | OFX 1.02 SGML (`.OFX`) | FDX / OFX 1.02 generic AU checking (`AUD`) | CC0-1.0 |
| `fixtures/csv/` | `spec2026__us__chase_business_checking.csv` | CSV | Synthetic Chase Business column layout | CC0-1.0 |
| `fixtures/csv/` | `spec2026__us__mercury_2026_business.csv` | CSV | Synthetic modern fintech checking layout | CC0-1.0 |
| `fixtures/csv/` | `spec2026__gb__wise_business_2026_multiccy.csv` | CSV | Synthetic multi-currency CSV layout | CC0-1.0 |
| `fixtures/csv/` | `spec2026__au__commbank_netbank_headerless.csv` | CSV (headerless) | Synthetic 4-column headerless AU layout | CC0-1.0 |
| `fixtures/treasury_camt_bai2/` | `spec2026__us__bofa_cashpro_treasury.bai2` | BAI2 | BAI2 public treasury reporting specification | CC0-1.0 |
| `fixtures/treasury_camt_bai2/` | `spec2026__gb__hsbcnet_uk_camt053_v08.xml` | ISO 20022 CAMT.053 v08 | ISO 20022 `camt.053.001.08` public XML schema | CC0-1.0 |
| `fixtures/negative_error_vectors/` | `broken_missing_intubid_olsu1013.qbo` | Broken `.QBO` | Synthetic OLSU-1013 / invalid `<ACCTID>` / missing `<LEDGERBAL>` fixture | CC0-1.0 |
| `fixtures/negative_error_vectors/` | `broken_unescaped_ampersand_ol222.qbo` | Broken `.QBO` | Synthetic OL-222 XML+SGML header conflict / bare `&` / `<NAME>` overflow / duplicate `<FITID>` fixture | CC0-1.0 |

## Independent Third-Party Disclaimer

This project is an independent open-source reference and static syntax linter. It is **not** affiliated with, endorsed by, sponsored by, or authorized by Intuit Inc., QuickBooks, Quicken, Xero Limited, JPMorgan Chase, Bank of America, Wells Fargo, Citibank, Capital One, American Express, TD Bank, HSBC, Barclays, Commonwealth Bank, or any other financial institution. All bank, software, and format names are trademarks of their respective owners and are referenced solely for technical interoperability documentation.
