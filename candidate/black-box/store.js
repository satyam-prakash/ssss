/**
 * PROJECT ATLAS — Persistent Engineering Black Box Store (Level 2)
 *
 * Persists verified workcell facts, debunked/outdated claims, citations,
 * and dynamic engineering entries to `candidate/black-box/handover.json`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HANDOVER_JSON_PATH = path.join(__dirname, 'handover.json');
const HANDOVER_MD_PATH = path.join(__dirname, 'handover.md');

export const BLACK_BOX_STATUS = {
  implemented: true,
  storagePath: 'candidate/black-box/handover.json',
  briefingPath: 'candidate/black-box/handover.md',
  message: 'Persistent Black Box handover active with verified facts, debunked claims, and shift-record citations.',
};

function readStore() {
  if (!fs.existsSync(HANDOVER_JSON_PATH)) {
    return {
      schemaVersion: '1.0.0',
      workcell: 'ATLAS-6R Cell 04',
      verifiedFacts: [],
      debunkedClaims: [],
      workcellChanges: [],
      keyFiles: [],
      nextActions: [],
      customEntries: [],
    };
  }
  return JSON.parse(fs.readFileSync(HANDOVER_JSON_PATH, 'utf8'));
}

function writeStore(data) {
  data.updatedAt = new Date().toISOString();
  fs.writeFileSync(HANDOVER_JSON_PATH, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

/**
 * Save a contextual engineering record persistently to disk.
 * @param {object} entry
 */
export async function saveEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return { ok: false, implemented: true, message: 'saveEntry requires an object.' };
  }
  const store = readStore();
  if (!Array.isArray(store.customEntries)) {
    store.customEntries = [];
  }
  const record = {
    id: entry.id || `CUSTOM-${store.customEntries.length + 1}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    ...entry,
  };
  store.customEntries.push(record);
  writeStore(store);
  return { ok: true, implemented: true, entry: record };
}

/**
 * List all stored engineering context entries (verified facts, debunked claims, and custom entries).
 */
export async function listEntries() {
  const store = readStore();
  const entries = [
    ...(store.verifiedFacts || []).map((f) => ({ category: 'verified_fact', ...f })),
    ...(store.debunkedClaims || []).map((d) => ({ category: 'debunked_claim', ...d })),
    ...(store.customEntries || []).map((c) => ({ category: 'custom_entry', ...c })),
  ];
  return {
    ok: true,
    implemented: true,
    count: entries.length,
    entries,
  };
}

/**
 * Query relevant context entries by keyword, status, or file/record citation.
 * @param {{ keyword?: string, status?: string, category?: string }} [query]
 */
export async function queryEntries(query = {}) {
  const { entries } = await listEntries();
  const kw = typeof query.keyword === 'string' ? query.keyword.toLowerCase().trim() : '';
  const status = typeof query.status === 'string' ? query.status.toLowerCase().trim() : '';
  const category = typeof query.category === 'string' ? query.category.toLowerCase().trim() : '';

  const matched = entries.filter((item) => {
    if (status && String(item.status || '').toLowerCase() !== status) return false;
    if (category && String(item.category || '').toLowerCase() !== category) return false;
    if (kw && !JSON.stringify(item).toLowerCase().includes(kw)) return false;
    return true;
  });

  return {
    ok: true,
    implemented: true,
    count: matched.length,
    entries: matched,
  };
}

/**
 * Generate a concise shift-handover summary for a fresh engineering / AI agent session.
 */
export async function exportHandover() {
  const store = readStore();
  const markdown = fs.existsSync(HANDOVER_MD_PATH)
    ? fs.readFileSync(HANDOVER_MD_PATH, 'utf8')
    : '';
  return {
    ok: true,
    implemented: true,
    workcell: store.workcell,
    updatedAt: store.updatedAt,
    verifiedFacts: store.verifiedFacts || [],
    debunkedClaims: store.debunkedClaims || [],
    workcellChanges: store.workcellChanges || [],
    keyFiles: store.keyFiles || [],
    nextActions: store.nextActions || [],
    briefingMarkdown: markdown,
  };
}
