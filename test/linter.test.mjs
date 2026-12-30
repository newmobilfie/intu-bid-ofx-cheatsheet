import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { lintOfxQboContent, loadDirectory } from '../bin/ofx-qbo-lint.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FIXTURES = path.join(ROOT, 'fixtures');
const CLI_PATH = path.join(ROOT, 'bin/ofx-qbo-lint.mjs');

describe('intu-bid-directory.json', () => {
  it('contains >= 30 institutions and core Web Connect error codes', () => {
    const { raw, knownBids } = loadDirectory();
    assert.ok(raw.institutions.length >= 30, `expected >=30 institutions, got ${raw.institutions.length}`);
    assert.equal(raw.defaultSafeFallbackBid, '3000');
    for (const bid of ['10898', '2430', '3000', '24909', '12368', '3101', '9900', '2', '1', '25', '7138', '1402']) {
      assert.ok(knownBids.has(bid), `missing expected BID ${bid}`);
    }
    const errCodes = new Set(raw.errorCodes.map((e) => e.code));
    for (const c of ['OLSU-1013', 'OL-222', 'OL-221', 'OL-301']) {
      assert.ok(errCodes.has(c), `missing error code ${c}`);
    }
  });
});

describe('CC0-1.0 synthetic fixture inventory & balance invariants', () => {
  it('has 12 positive spec2026 fixtures with paired .expected.json and balanced sums', () => {
    const dirs = ['qbo_ofx_qfx', 'csv', 'treasury_camt_bai2'];
    let count = 0;
    for (const dir of dirs) {
      const full = path.join(FIXTURES, dir);
      const entries = fs.readdirSync(full);
      const expectedFiles = entries.filter((f) => f.endsWith('.expected.json'));
      for (const ef of expectedFiles) {
        count += 1;
        const exp = JSON.parse(fs.readFileSync(path.join(full, ef), 'utf8'));
        assert.equal(exp.provenance, 'synthesized_from_official_2026_spec');
        if (exp.openingBalanceMinor !== undefined && exp.closingBalanceMinor !== undefined) {
          assert.equal(
            BigInt(exp.openingBalanceMinor) + BigInt(exp.netDeltaMinor),
            BigInt(exp.closingBalanceMinor),
            `balance mismatch in ${ef}`
          );
        }
        const stem = ef.replace(/\.expected\.json$/, '');
        const paired = entries.find((f) => f !== ef && f.startsWith(`${stem}.`));
        assert.ok(paired, `missing paired data file for ${ef}`);
      }
    }
    assert.equal(count, 12);
  });
});

describe('ofx-qbo-lint static checks', () => {
  const dir = loadDirectory();

  it('passes clean QFX and OFX fixtures with 0 errors', () => {
    const cleanFiles = [
      'qbo_ofx_qfx/spec2026__ca__td_canada_trust_2.qfx',
      'qbo_ofx_qfx/spec2026__us__apple_card_3000.ofx',
      'qbo_ofx_qfx/spec2026__gb__barclays_uk_xero.ofx',
      'qbo_ofx_qfx/spec2026__au__commbank_netbank_xero.ofx',
    ];
    for (const rel of cleanFiles) {
      const filePath = path.join(FIXTURES, rel);
      const res = lintOfxQboContent(fs.readFileSync(filePath, 'utf8'), { filePath, directory: dir });
      assert.equal(res.ok, true, `${rel} failed: ${JSON.stringify(res.findings)}`);
      assert.equal(res.stats.errors, 0);
    }
  });

  it('detects bare "&" in AT&T inside Chase & TD US .qbo samples and passes once escaped', () => {
    for (const rel of [
      'qbo_ofx_qfx/spec2026__us__chase_checking_10898.qbo',
      'qbo_ofx_qfx/spec2026__us__td_bank_us_9900.qbo',
    ]) {
      const filePath = path.join(FIXTURES, rel);
      const raw = fs.readFileSync(filePath, 'utf8');
      const res = lintOfxQboContent(raw, { filePath, directory: dir });
      assert.equal(res.ok, false);
      assert.ok(res.findings.every((f) => f.code === 'UNESCAPED_AMPERSAND'));
      const fixed = raw.replace(/AT&T/g, 'AT&amp;T');
      const fixedRes = lintOfxQboContent(fixed, { filePath, directory: dir });
      assert.equal(fixedRes.ok, true);
      assert.equal(fixedRes.stats.warnings, 0);
    }
  });

  it('flags missing INTU.BID, bad ACCTID, and missing LEDGERBAL (OLSU-1013 vector)', () => {
    const filePath = path.join(FIXTURES, 'negative_error_vectors/broken_missing_intubid_olsu1013.qbo');
    const proc = spawnSync(process.execPath, [CLI_PATH, '--json', filePath], { encoding: 'utf8' });
    assert.equal(proc.status, 1);
    const out = JSON.parse(proc.stdout);
    const codes = new Set(out.findings.map((f) => f.code));
    assert.ok(codes.has('INTU_BID_MISSING'));
    assert.ok(codes.has('ACCTID_TOO_LONG'));
    assert.ok(codes.has('ACCTID_INVALID_CHARS'));
    assert.ok(codes.has('LEDGERBAL_MISSING'));
  });

  it('flags header conflict, CURDEF, CREDITCARD BANKID, bare "&", long NAME, and duplicate FITID (OL-222 vector)', () => {
    const filePath = path.join(FIXTURES, 'negative_error_vectors/broken_unescaped_ampersand_ol222.qbo');
    const proc = spawnSync(process.execPath, [CLI_PATH, '--json', filePath], { encoding: 'utf8' });
    assert.equal(proc.status, 1);
    const out = JSON.parse(proc.stdout);
    const codes = new Set(out.findings.map((f) => f.code));
    for (const expected of [
      'HEADER_CONFLICT',
      'CURDEF_INVALID',
      'CREDITCARD_BANKID',
      'UNESCAPED_AMPERSAND',
      'NAME_TOO_LONG',
      'DUPLICATE_FITID',
    ]) {
      assert.ok(codes.has(expected), `expected finding ${expected}, got ${[...codes].join(', ')}`);
    }
  });
});
