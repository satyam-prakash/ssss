/**
 * PROJECT ATLAS — Persistent Engineering Black Box Store (Level 2)
 *
 * Isomorphic ES module (works identically in headless Node.js and the Vite browser dashboard).
 * Persists verified workcell facts, debunked/outdated claims, citations, and custom entries
 * to `candidate/black-box/handover.json` (Node) and `/api/black-box` (`data.json` in browser).
 */

const IS_NODE =
  typeof process !== 'undefined' &&
  Boolean(process.versions && process.versions.node) &&
  typeof window === 'undefined';

export const BLACK_BOX_STATUS = {
  implemented: true,
  storagePath: 'candidate/black-box/handover.json',
  briefingPath: 'candidate/black-box/handover.md',
  message: 'Persistent Black Box handover active with verified facts, debunked claims, and shift-record citations.',
};

async function getNodePaths() {
  const fsMod = 'node:fs';
  const pathMod = 'node:path';
  const urlMod = 'node:url';
  const fs = await import(/* @vite-ignore */ fsMod);
  const path = await import(/* @vite-ignore */ pathMod);
  const { fileURLToPath } = await import(/* @vite-ignore */ urlMod);
  const dir = path.dirname(fileURLToPath(import.meta.url));
  return {
    fs,
    handoverJsonPath: path.join(dir, 'handover.json'),
    handoverDataPath: path.join(dir, 'data.json'),
    handoverMdPath: path.join(dir, 'handover.md'),
  };
}

async function readStore() {
  if (IS_NODE) {
    const { fs, handoverJsonPath } = await getNodePaths();
    if (!fs.existsSync(handoverJsonPath)) {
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
    return JSON.parse(fs.readFileSync(handoverJsonPath, 'utf8'));
  }

  const res = await fetch('/api/black-box');
  const json = await res.json();
  return (
    json.data || {
      schemaVersion: '1.0.0',
      workcell: 'ATLAS-6R Cell 04',
      verifiedFacts: [],
      debunkedClaims: [],
      workcellChanges: [],
      keyFiles: [],
      nextActions: [],
      customEntries: [],
    }
  );
}

async function writeStore(data) {
  data.updatedAt = new Date().toISOString();
  if (IS_NODE) {
    const { fs, handoverJsonPath, handoverDataPath } = await getNodePaths();
    const text = JSON.stringify(data, null, 2) + '\n';
    fs.writeFileSync(handoverJsonPath, text, 'utf8');
    fs.writeFileSync(handoverDataPath, text, 'utf8');
    return;
  }

  await fetch('/api/black-box', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

/**
 * Save a contextual engineering record persistently to disk.
 * @param {object} entry
 */
export async function saveEntry(entry) {
  if (!entry || typeof entry !== 'object') {
    return { ok: false, implemented: true, message: 'saveEntry requires an object.' };
  }
  const store = await readStore();
  if (!Array.isArray(store.customEntries)) {
    store.customEntries = [];
  }
  const record = {
    id: entry.id || `CUSTOM-${store.customEntries.length + 1}`,
    timestamp: entry.timestamp || new Date().toISOString(),
    ...entry,
  };
  store.customEntries.push(record);
  await writeStore(store);
  return { ok: true, implemented: true, entry: record };
}

/**
 * List all stored engineering context entries (verified facts, debunked claims, and custom entries).
 */
export async function listEntries() {
  const store = await readStore();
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
  const store = await readStore();
  let markdown = '';
  if (IS_NODE) {
    const { fs, handoverMdPath } = await getNodePaths();
    if (fs.existsSync(handoverMdPath)) {
      markdown = fs.readFileSync(handoverMdPath, 'utf8');
    }
  }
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
    ...(markdown ? { briefingMarkdown: markdown } : {}),
  };
}
