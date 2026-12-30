#!/usr/bin/env node
/**
 * Zero-dependency static syntax linter for OFX 1.02 SGML / .QBO / .QFX files.
 * Checks common triggers behind QuickBooks Web Connect OLSU-1013, OL-222, OL-221, and OL-301 errors.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_DIRECTORY_PATH = path.resolve(__dirname, '../data/intu-bid-directory.json');

const BARE_AMP_RE = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;
const SAFE_ACCTID_RE = /^[A-Za-z0-9._-]+$/;
const ISO_4217_SAMPLE = new Set([
  'USD', 'CAD', 'GBP', 'EUR', 'AUD', 'NZD', 'JPY', 'CHF', 'CNY', 'HKD',
  'SGD', 'SEK', 'NOK', 'DKK', 'MXN', 'BRL', 'INR', 'ZAR', 'KRW', 'TWD',
  'PLN', 'CZK', 'HUF', 'ILS', 'AED', 'SAR', 'TRY', 'THB', 'MYR', 'PHP',
  'IDR', 'VND', 'CLP', 'COP', 'PEN', 'ARS', 'RON', 'BGN', 'ISK', 'KES',
]);

export function loadDirectory(directoryPath = DEFAULT_DIRECTORY_PATH) {
  const raw = JSON.parse(fs.readFileSync(directoryPath, 'utf8'));
  const knownBids = new Map();
  for (const inst of raw.institutions || []) {
    if (inst.bid && !knownBids.has(String(inst.bid))) {
      knownBids.set(String(inst.bid), inst.name);
    }
    for (const alt of inst.alternateBids || []) {
      if (!knownBids.has(String(alt))) {
        knownBids.set(String(alt), `${inst.name} (alternate)`);
      }
    }
  }
  return { raw, knownBids };
}

function readTagValue(text, tagName) {
  const re = new RegExp(`<${tagName}>([^<\\r\\n]*)`, 'i');
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

export function lintOfxQboContent(content, options = {}) {
  const filePath = options.filePath || '<stdin>';
  const ext = path.extname(filePath).toLowerCase();
  const requireIntuBid = options.requireIntuBid ?? (ext === '.qbo' || ext === '.qfx');
  const { knownBids } = options.directory || loadDirectory(options.directoryPath);

  const findings = [];
  const add = (severity, code, message, hint = '') => {
    findings.push({ severity, code, message, ...(hint ? { hint } : {}) });
  };

  const text = String(content || '');
  const hasSgmlHeader = /^OFXHEADER:\s*100\b/im.test(text);
  const hasXmlDecl = /<\?xml\b/i.test(text);
  const hasOfxRoot = /<OFX[\s>]/i.test(text);

  if (!hasOfxRoot) {
    add('error', 'OFX_ROOT_MISSING', 'Missing <OFX> root tag.', 'Verify the file is an OFX/QBO/QFX statement.');
  }
  if (hasSgmlHeader && hasXmlDecl) {
    add(
      'error',
      'HEADER_CONFLICT',
      'Conflicting SGML OFXHEADER:100 and XML <?xml ...?> declaration in the same file (OL-222 risk).',
      'Remove <?xml ...?> for OFX 1.02 SGML .QBO files.'
    );
  } else if (!hasSgmlHeader && !hasXmlDecl) {
    add(
      'warning',
      'HEADER_MISSING',
      'Missing both OFXHEADER:100 SGML header and <?xml ...?> declaration (OL-209 risk).'
    );
  }

  // <INTU.BID> check (OLSU-1013)
  const intuBid = readTagValue(text, 'INTU\\.BID');
  if (!intuBid) {
    add(
      requireIntuBid ? 'error' : 'info',
      'INTU_BID_MISSING',
      'Missing <INTU.BID> tag inside <SONRS> (OLSU-1013 for QuickBooks .QBO / Quicken .QFX).',
      'Add <INTU.BID>3000</INTU.BID> or the institution BID from your fidir.txt directory.'
    );
  } else if (!/^\d{1,6}$/.test(intuBid)) {
    add(
      'error',
      'INTU_BID_FORMAT',
      `Invalid non-numeric <INTU.BID> value "${intuBid}" (OLSU-1013).`,
      'Use a 1-6 digit numeric BID such as 3000 or 10898.'
    );
  } else if (!knownBids.has(intuBid)) {
    add(
      'warning',
      'INTU_BID_UNKNOWN',
      `<INTU.BID> "${intuBid}" is not listed in the curated directory (verify against local fidir.txt).`,
      'If OLSU-1013 occurs, try universal fallback 3000.'
    );
  }

  // <CURDEF> ISO-4217 validation
  const curdef = readTagValue(text, 'CURDEF');
  if (!curdef) {
    add('error', 'CURDEF_MISSING', 'Missing <CURDEF> currency code.');
  } else if (!/^[A-Z]{3}$/.test(curdef)) {
    add(
      'error',
      'CURDEF_INVALID',
      `Invalid <CURDEF> "${curdef}" (must be a 3-letter uppercase ISO-4217 code, e.g. USD, CAD, GBP, AUD).`
    );
  } else if (!ISO_4217_SAMPLE.has(curdef)) {
    add('warning', 'CURDEF_UNCOMMON', `Uncommon <CURDEF> "${curdef}" — double-check ISO-4217 code.`);
  }

  // <ACCTID> length & character validation
  const acctId = readTagValue(text, 'ACCTID');
  if (!acctId) {
    add('error', 'ACCTID_MISSING', 'Missing <ACCTID> account identifier (OL-221).');
  } else {
    if (acctId.length > 22) {
      add(
        'error',
        'ACCTID_TOO_LONG',
        `<ACCTID> length is ${acctId.length} characters (maximum allowed is 22; OL-221/OL-222).`
      );
    }
    if (!SAFE_ACCTID_RE.test(acctId)) {
      add(
        'error',
        'ACCTID_INVALID_CHARS',
        `<ACCTID> "${acctId}" contains spaces or disallowed symbols.`,
        'Use ASCII letters, digits, ".", "_", or "-" only.'
      );
    }
  }

  // Credit card envelope must not emit <BANKID>
  const ccBlock = text.match(/<CREDITCARDMSGSRSV1>[\s\S]*?<\/CREDITCARDMSGSRSV1>/i)?.[0] || '';
  if (ccBlock && /<BANKID>/i.test(ccBlock)) {
    add(
      'error',
      'CREDITCARD_BANKID',
      'Found <BANKID> inside <CREDITCARDMSGSRSV1> (OL-221 rejection risk on credit card imports).',
      'Remove <BANKID> from credit card statements.'
    );
  }

  // <LEDGERBAL> presence check
  const hasLedgerBal = /<LEDGERBAL>[\s\S]*?<BALAMT>[^<\r\n]+[\s\S]*?<\/LEDGERBAL>/i.test(text);
  if (!hasLedgerBal) {
    add(
      'error',
      'LEDGERBAL_MISSING',
      'Missing <LEDGERBAL> with <BALAMT> closing balance (OL-221 / reconciliation gap risk).'
    );
  }

  // Transaction checks: <NAME> length, bare '&' (OL-222), duplicate <FITID> (OL-301)
  const txBlocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) || [];
  const seenFitids = new Set();
  const dupFitids = new Set();

  txBlocks.forEach((block, idx) => {
    const rowNum = idx + 1;
    const name = readTagValue(block, 'NAME') ?? '';
    const memo = readTagValue(block, 'MEMO') ?? '';
    const fitid = readTagValue(block, 'FITID') ?? '';

    if (name.length > 32) {
      add(
        'warning',
        'NAME_TOO_LONG',
        `Transaction #${rowNum} <NAME> is ${name.length} chars (QuickBooks truncates at 32 chars).`
      );
    }
    if (BARE_AMP_RE.test(name)) {
      add(
        'error',
        'UNESCAPED_AMPERSAND',
        `Transaction #${rowNum} <NAME> contains an unescaped "&" ("${name}") — OL-222 risk.`,
        'Replace bare "&" with "&amp;".'
      );
    }
    if (BARE_AMP_RE.test(memo)) {
      add(
        'error',
        'UNESCAPED_AMPERSAND',
        `Transaction #${rowNum} <MEMO> contains an unescaped "&" ("${memo}") — OL-222 risk.`,
        'Replace bare "&" with "&amp;".'
      );
    }
    if (!fitid) {
      add('warning', 'FITID_MISSING', `Transaction #${rowNum} is missing <FITID>.`);
    } else if (seenFitids.has(fitid)) {
      dupFitids.add(fitid);
    } else {
      seenFitids.add(fitid);
    }
  });

  for (const dup of dupFitids) {
    add(
      'error',
      'DUPLICATE_FITID',
      `Duplicate <FITID> "${dup}" detected inside file (OL-301 / silent transaction drop risk).`
    );
  }

  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;

  return {
    file: filePath,
    ok: errorCount === 0,
    stats: {
      intuBid: intuBid || null,
      intuBidName: intuBid && knownBids.has(intuBid) ? knownBids.get(intuBid) : null,
      curdef: curdef || null,
      acctIdLength: acctId ? acctId.length : 0,
      transactions: txBlocks.length,
      errors: errorCount,
      warnings: warningCount,
      infos: infoCount,
    },
    findings,
  };
}

function runCli() {
  const args = process.argv.slice(2);
  let jsonOut = false;
  let strict = false;
  let directoryPath = DEFAULT_DIRECTORY_PATH;
  const files = [];

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--help' || a === '-h') {
      console.log('Usage: ofx-qbo-lint [--json] [--strict] [--directory <path>] <file.qbo|ofx|qfx> [...]');
      process.exit(0);
    } else if (a === '--json') {
      jsonOut = true;
    } else if (a === '--strict') {
      strict = true;
    } else if (a === '--directory' && args[i + 1]) {
      directoryPath = args[i + 1];
      i += 1;
    } else {
      files.push(a);
    }
  }

  if (files.length === 0) {
    console.error('Error: provide at least one .qbo, .ofx, or .qfx file path (use --help for usage).');
    process.exit(2);
  }

  const directory = loadDirectory(directoryPath);
  const results = files.map((filePath) => {
    const content = fs.readFileSync(filePath, 'utf8');
    return lintOfxQboContent(content, { filePath, directory });
  });

  if (jsonOut) {
    console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  } else {
    for (const r of results) {
      const bidLabel = r.stats.intuBid
        ? `${r.stats.intuBid}${r.stats.intuBidName ? ` (${r.stats.intuBidName})` : ' (unlisted)'}`
        : 'missing';
      console.log(`\n${r.ok ? 'PASS' : 'FAIL'}  ${r.file}`);
      console.log(
        `  BID: ${bidLabel} | CURDEF: ${r.stats.curdef || 'missing'} | TX: ${r.stats.transactions} | Errors: ${r.stats.errors} | Warnings: ${r.stats.warnings}`
      );
      for (const f of r.findings) {
        const tag = f.severity.toUpperCase().padEnd(7);
        console.log(`  [${tag}] ${f.code}: ${f.message}`);
        if (f.hint) console.log(`            Hint: ${f.hint}`);
      }
    }
  }

  const failed = results.some((r) => r.stats.errors > 0 || (strict && r.stats.warnings > 0));
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runCli();
}
