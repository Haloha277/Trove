import Papa from 'papaparse';

/* ============================================================================
 * Encoding & Text Decoding (UTF-8 / UTF-16 BOM + Control-Byte Safety)
 * ============================================================================ */

export function decodeBytesToText(bytes) {
  if (!bytes || bytes.byteLength === 0) {
    return { text: '', encoding: 'utf-8', isLikelyBinary: false };
  }

  // UTF-8 BOM (EF BB BF)
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return {
      text: new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(3)),
      encoding: 'utf-8-bom',
      isLikelyBinary: false,
    };
  }
  // UTF-16LE BOM (FF FE)
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return {
      text: new TextDecoder('utf-16le', { fatal: false }).decode(bytes.subarray(2)),
      encoding: 'utf-16le',
      isLikelyBinary: false,
    };
  }
  // UTF-16BE BOM (FE FF)
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return {
      text: new TextDecoder('utf-16be', { fatal: false }).decode(bytes.subarray(2)),
      encoding: 'utf-16be',
      isLikelyBinary: false,
    };
  }

  // Check if binary (NUL bytes or excessive non-printable control chars)
  const sampleLen = Math.min(bytes.length, 4096);
  let controlCount = 0;
  let nulCount = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b === 0) nulCount++;
    else if (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) controlCount++;
  }
  const isLikelyBinary = nulCount > 0 || controlCount / sampleLen > 0.05;

  return {
    text: new TextDecoder('utf-8', { fatal: false }).decode(bytes),
    encoding: 'utf-8',
    isLikelyBinary,
  };
}

/* ============================================================================
 * Smart Type Detection & Date Normalization
 * ============================================================================ */

const ISO_DATE_RE =
  /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;
const SLASH_DATE_RE = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[,\s]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\s*(AM|PM))?)?$/i;
const MONTH_NAME_DATE_RE = /^(?:[A-Za-z]{3},\s*)?\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}(?:\s+\d{2}:\d{2}(?::\d{2})?)?/;
const STRICT_NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export function looksLikeDateString(val) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (s.length < 8 || s.length > 48) return false;
  if (ISO_DATE_RE.test(s)) return true;
  if (SLASH_DATE_RE.test(s)) return true;
  if (MONTH_NAME_DATE_RE.test(s)) return !Number.isNaN(Date.parse(s));
  return false;
}

export function parseFlexibleDate(val, keyHint = '') {
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Only interpret epoch timestamps when key name clearly refers to time/date
    if (/(date|time|timestamp|created|updated|at$|_ts$|utc)/i.test(keyHint)) {
      if (val >= 1e9 && val < 1e11) return new Date(val * 1000);
      if (val >= 1e12 && val < 1e14) return new Date(val);
    }
    return null;
  }
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (!s) return null;

  if (ISO_DATE_RE.test(s)) {
    const normalized = s.includes(' ') && !s.includes('T') ? s.replace(' ', 'T') : s;
    const d = new Date(normalized);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const slash = SLASH_DATE_RE.exec(s);
  if (slash) {
    let p1 = Number(slash[1]);
    let p2 = Number(slash[2]);
    let yr = Number(slash[3]);
    if (yr < 100) yr += 2000;
    // Heuristic: if p1 > 12 -> DD/MM/YYYY, else if p2 > 12 -> MM/DD/YYYY, else default DD/MM/YYYY (standard ID/intl)
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      month = p1;
      day = p2;
    }
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    let hr = slash[4] ? Number(slash[4]) : 0;
    const min = slash[5] ? Number(slash[5]) : 0;
    const sec = slash[6] ? Number(slash[6]) : 0;
    const ampm = (slash[7] || '').toUpperCase();
    if (ampm === 'PM' && hr < 12) hr += 12;
    if (ampm === 'AM' && hr === 12) hr = 0;
    const d = new Date(Date.UTC(yr, month - 1, day, hr, min, sec));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (MONTH_NAME_DATE_RE.test(s)) {
    const parsed = Date.parse(s);
    if (!Number.isNaN(parsed)) return new Date(parsed);
  }

  return null;
}

export function formatDateInTimezone(dateObj, timezone = 'UTC') {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return null;
  if (!timezone || timezone === 'UTC') {
    return dateObj.toISOString();
  }

  const tz = timezone === 'local' ? Intl.DateTimeFormat().resolvedOptions().timeZone : timezone;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(dateObj);

    const get = (t) => parts.find((p) => p.type === t)?.value || '00';
    const hour = get('hour') === '24' ? '00' : get('hour');
    const base = `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}:${get('second')}`;

    // Compute offset string (e.g. +07:00)
    const utcStr = dateObj.toLocaleString('en-US', { timeZone: 'UTC' });
    const tzStr = dateObj.toLocaleString('en-US', { timeZone: tz });
    const offsetMin = Math.round((new Date(tzStr).getTime() - new Date(utcStr).getTime()) / 60000);
    if (offsetMin === 0) return `${base}Z`;
    const sign = offsetMin >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMin);
    const oh = String(Math.floor(abs / 60)).padStart(2, '0');
    const om = String(abs % 60).padStart(2, '0');
    return `${base}${sign}${oh}:${om}`;
  } catch {
    return dateObj.toISOString();
  }
}

export function inferScalarValue(raw, { emptyAsNull = false, parseEmbeddedJson = true, inferTypes = true } = {}) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') return raw;

  const trimmed = raw.trim();
  if (trimmed === '') return emptyAsNull ? null : '';

  if (!inferTypes) return raw;

  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'nil' || lower === 'none') return null;
  if (lower === 'true') return true;
  if (lower === 'false') return false;

  if (STRICT_NUMBER_RE.test(trimmed) && trimmed.length <= 16) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && Number.isSafeInteger(Math.trunc(num))) {
      return num;
    }
  }

  if (parseEmbeddedJson && ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']')))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      // leave as string
    }
  }

  return raw;
}

export function detectValueType(val) {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

export function countRecordsInData(data) {
  if (Array.isArray(data)) return data.length;
  if (data && typeof data === 'object') {
    let maxArr = 0;
    let totalNested = 0;
    for (const val of Object.values(data)) {
      if (Array.isArray(val)) {
        maxArr = Math.max(maxArr, val.length);
        totalNested += val.length;
      } else if (val && typeof val === 'object') {
        totalNested += countRecordsInData(val);
      }
    }
    return totalNested > 0 ? totalNested : Object.keys(data).length > 0 ? 1 : 0;
  }
  return data !== null && data !== undefined && data !== '' ? 1 : 0;
}

/* ============================================================================
 * Recursive Post-Processing Transforms (All User-Controlled, Non-Destructive)
 * ============================================================================ */

export function normalizeDatesInData(data, timezone = 'UTC', keyHint = '') {
  if (Array.isArray(data)) {
    return data.map((item) => normalizeDatesInData(item, timezone, keyHint));
  }
  if (data && typeof data === 'object' && !(data instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      out[k] = normalizeDatesInData(v, timezone, k);
    }
    return out;
  }
  if (typeof data === 'string' || typeof data === 'number') {
    const parsed = parseFlexibleDate(data, keyHint);
    if (parsed) {
      return formatDateInTimezone(parsed, timezone) || data;
    }
  }
  return data;
}

export function applyKeyRenames(data, renameRules = []) {
  const map = new Map();
  for (const r of renameRules) {
    const from = String(r?.from || '').trim();
    const to = String(r?.to || '').trim();
    if (from && to && from !== to) {
      map.set(from, to);
    }
  }
  if (map.size === 0) return data;

  const walk = (node) => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        const nextKey = map.get(k) || k;
        out[nextKey] = walk(v);
      }
      return out;
    }
    return node;
  };
  return walk(data);
}

const EMAIL_RE = /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const PHONE_RE = /(?:\+?\d[\d\s\-()]{7,}\d)/g;
const IPV4_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const TOKEN_KEY_RE = /(password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|auth|cookie|session|nik|ssn|ktp|pin|cvv|credit[_-]?card)/i;

export function redactSensitiveData(
  data,
  { maskEmails = true, maskPhones = true, maskIps = true, maskTokens = true, customSensitiveKeys = '' } = {}
) {
  const customKeys = new Set(
    String(customSensitiveKeys || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );

  const redactString = (str) => {
    let out = str;
    if (maskTokens) out = out.replace(JWT_RE, '[REDACTED_TOKEN]');
    if (maskEmails) out = out.replace(EMAIL_RE, '$1***$2');
    if (maskIps) out = out.replace(IPV4_RE, '[REDACTED_IP]');
    if (maskPhones) {
      out = out.replace(PHONE_RE, (match) => {
        const digits = match.replace(/\D/g, '');
        if (digits.length < 8 || digits.length > 15) return match;
        // Skip ISO date-like patterns
        if (/^\d{4}[-/]\d{2}[-/]\d{2}/.test(match.trim())) return match;
        return `${match.slice(0, 3)}***${match.slice(-2)}`;
      });
    }
    return out;
  };

  const walk = (node, keyName = '') => {
    const keyLower = String(keyName || '').toLowerCase();
    const isSensitiveKey =
      (maskTokens && TOKEN_KEY_RE.test(keyName)) || (customKeys.size > 0 && customKeys.has(keyLower));

    if (isSensitiveKey && node !== null && node !== undefined && typeof node !== 'object') {
      return '[REDACTED]';
    }
    if (Array.isArray(node)) return node.map((it) => walk(it, keyName));
    if (node && typeof node === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = walk(v, k);
      }
      return out;
    }
    if (typeof node === 'string') return redactString(node);
    return node;
  };

  return walk(data, '');
}

/* ============================================================================
 * Duplicate Detection & Removal
 * ============================================================================ */

function canonicalHash(val) {
  if (val === null) return 'null';
  if (typeof val !== 'object') return `${typeof val}:${String(val)}`;
  if (Array.isArray(val)) return `[${val.map(canonicalHash).join(',')}]`;
  const keys = Object.keys(val).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalHash(val[k])}`).join(',')}}`;
}

export function detectDuplicatesInData(data) {
  const analyzeArray = (arr, pathLabel) => {
    const seen = new Map();
    let dupCount = 0;
    const duplicateIndices = [];
    arr.forEach((item, idx) => {
      const h = canonicalHash(item);
      if (seen.has(h)) {
        dupCount++;
        duplicateIndices.push(idx);
      } else {
        seen.set(h, idx);
      }
    });
    return { path: pathLabel, total: arr.length, unique: seen.size, duplicates: dupCount, duplicateIndices };
  };

  if (Array.isArray(data)) {
    const res = analyzeArray(data, '(root)');
    return {
      totalDuplicates: res.duplicates,
      groups: res.duplicates > 0 ? [res] : [],
    };
  }

  if (data && typeof data === 'object') {
    const groups = [];
    let totalDuplicates = 0;
    const walkObj = (obj, prefix) => {
      for (const [k, v] of Object.entries(obj)) {
        const p = prefix ? `${prefix}.${k}` : k;
        if (Array.isArray(v) && v.length > 1) {
          const res = analyzeArray(v, p);
          if (res.duplicates > 0) {
            groups.push(res);
            totalDuplicates += res.duplicates;
          }
        } else if (v && typeof v === 'object' && !Array.isArray(v)) {
          walkObj(v, p);
        }
      }
    };
    walkObj(data, '');
    return { totalDuplicates, groups };
  }

  return { totalDuplicates: 0, groups: [] };
}

export function removeDuplicatesFromData(data) {
  const dedupeArr = (arr) => {
    const seen = new Set();
    const out = [];
    let removed = 0;
    for (const item of arr) {
      const h = canonicalHash(item);
      if (seen.has(h)) {
        removed++;
      } else {
        seen.add(h);
        out.push(item);
      }
    }
    return { out, removed };
  };

  if (Array.isArray(data)) {
    const { out, removed } = dedupeArr(data);
    return { data: out, removedCount: removed };
  }

  if (data && typeof data === 'object') {
    let removedCount = 0;
    const walkObj = (obj) => {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        if (Array.isArray(v)) {
          const res = dedupeArr(v);
          out[k] = res.out;
          removedCount += res.removed;
        } else if (v && typeof v === 'object') {
          out[k] = walkObj(v);
        } else {
          out[k] = v;
        }
      }
      return out;
    };
    return { data: walkObj(data), removedCount };
  }

  return { data, removedCount: 0 };
}

/* ============================================================================
 * Search & Filter
 * ============================================================================ */

export function collectFieldKeys(data, maxKeys = 60) {
  const keys = new Set();
  const scanRecord = (rec) => {
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
    for (const k of Object.keys(rec)) {
      keys.add(k);
      if (keys.size >= maxKeys) return;
    }
  };

  if (Array.isArray(data)) {
    data.slice(0, 100).forEach(scanRecord);
  } else if (data && typeof data === 'object') {
    for (const v of Object.values(data)) {
      if (Array.isArray(v)) v.slice(0, 50).forEach(scanRecord);
      else if (v && typeof v === 'object') scanRecord(v);
      if (keys.size >= maxKeys) break;
    }
  }
  return Array.from(keys);
}

export function searchAndFilterData(data, { query = '', filterKey = '', filterOp = 'contains', filterValue = '', dateFrom = '', dateTo = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const fk = String(filterKey || '').trim();
  const fv = String(filterValue || '').trim().toLowerCase();
  const fromTs = dateFrom ? Date.parse(dateFrom) : NaN;
  const toTs = dateTo ? Date.parse(`${dateTo}T23:59:59.999Z`) : NaN;

  const hasActiveFilter = Boolean(q || fk || !Number.isNaN(fromTs) || !Number.isNaN(toTs));
  if (!hasActiveFilter) return data;

  const matchesRecord = (item) => {
    if (q) {
      const serialized = typeof item === 'string' ? item : JSON.stringify(item);
      if (!serialized.toLowerCase().includes(q)) return false;
    }

    if (fk && item && typeof item === 'object' && !Array.isArray(item)) {
      const rawVal = item[fk];
      const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal);
      if (filterOp === 'is_empty') {
        if (strVal.trim() !== '') return false;
      } else if (filterOp === 'not_empty') {
        if (strVal.trim() === '') return false;
      } else if (filterOp === 'equals') {
        if (strVal.toLowerCase() !== fv) return false;
      } else if (filterOp === 'contains') {
        if (fv && !strVal.toLowerCase().includes(fv)) return false;
      } else if (filterOp === 'gt' || filterOp === 'lt') {
        const numA = Number(rawVal);
        const numB = Number(filterValue);
        if (!Number.isFinite(numA) || !Number.isFinite(numB)) return false;
        if (filterOp === 'gt' && !(numA > numB)) return false;
        if (filterOp === 'lt' && !(numA < numB)) return false;
      }
    } else if (fk && (typeof item !== 'object' || item === null)) {
      return false;
    }

    if (!Number.isNaN(fromTs) || !Number.isNaN(toTs)) {
      let matchedDate = false;
      const checkVal = (val, kHint = '') => {
        const d = parseFlexibleDate(val, kHint);
        if (!d) return false;
        const t = d.getTime();
        if (!Number.isNaN(fromTs) && t < fromTs) return false;
        if (!Number.isNaN(toTs) && t > toTs) return false;
        return true;
      };
      if (fk && item && typeof item === 'object') {
        matchedDate = checkVal(item[fk], fk);
      } else if (item && typeof item === 'object') {
        for (const [k, v] of Object.entries(item)) {
          if ((typeof v === 'string' || typeof v === 'number') && checkVal(v, k)) {
            matchedDate = true;
            break;
          }
        }
      } else {
        matchedDate = checkVal(item);
      }
      if (!matchedDate) return false;
    }

    return true;
  };

  if (Array.isArray(data)) {
    return data.filter(matchesRecord);
  }

  if (data && typeof data === 'object') {
    const filterObj = (obj) => {
      const out = {};
      for (const [k, v] of Object.entries(obj)) {
        if (Array.isArray(v)) {
          out[k] = v.filter(matchesRecord);
        } else if (v && typeof v === 'object') {
          out[k] = filterObj(v);
        } else if (!q || String(k).toLowerCase().includes(q) || String(v).toLowerCase().includes(q)) {
          out[k] = v;
        }
      }
      return out;
    };
    return filterObj(data);
  }

  return data;
}

/* ============================================================================
 * JSON Schema Generator (Draft 2020-12)
 * ============================================================================ */

export function generateJsonSchema(data, title = 'Trove Generated Schema') {
  const inferSchema = (val, depth = 0) => {
    if (depth > 16) return {};
    if (val === null) return { type: 'null' };
    if (typeof val === 'boolean') return { type: 'boolean' };
    if (typeof val === 'number') return { type: Number.isInteger(val) ? 'integer' : 'number' };
    if (typeof val === 'string') {
      const schema = { type: 'string' };
      if (ISO_DATE_RE.test(val)) schema.format = 'date-time';
      else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) schema.format = 'email';
      else if (/^https?:\/\/\S+$/i.test(val)) schema.format = 'uri';
      return schema;
    }
    if (Array.isArray(val)) {
      if (val.length === 0) return { type: 'array', items: {} };
      const sample = val.slice(0, 120);
      const itemSchemas = sample.map((item) => inferSchema(item, depth + 1));
      const allObjects = itemSchemas.every((s) => s.type === 'object');
      if (allObjects) {
        const mergedProps = {};
        const keyCounts = new Map();
        itemSchemas.forEach((s) => {
          for (const [pk, ps] of Object.entries(s.properties || {})) {
            keyCounts.set(pk, (keyCounts.get(pk) || 0) + 1);
            if (!mergedProps[pk]) {
              mergedProps[pk] = ps;
            } else if (mergedProps[pk].type !== ps.type) {
              const existingTypes = Array.isArray(mergedProps[pk].type)
                ? mergedProps[pk].type
                : [mergedProps[pk].type];
              const nextTypes = Array.isArray(ps.type) ? ps.type : [ps.type];
              mergedProps[pk] = {
                type: Array.from(new Set([...existingTypes, ...nextTypes].filter(Boolean))),
              };
            }
          }
        });
        const required = [];
        keyCounts.forEach((cnt, pk) => {
          if (cnt === sample.length) required.push(pk);
        });
        return {
          type: 'array',
          items: {
            type: 'object',
            properties: mergedProps,
            ...(required.length > 0 ? { required } : {}),
          },
        };
      }
      const uniqueByType = new Map();
      itemSchemas.forEach((s) => {
        const key = JSON.stringify(s);
        if (!uniqueByType.has(key)) uniqueByType.set(key, s);
      });
      const variants = Array.from(uniqueByType.values());
      return {
        type: 'array',
        items: variants.length === 1 ? variants[0] : { anyOf: variants.slice(0, 6) },
      };
    }
    if (typeof val === 'object') {
      const properties = {};
      const required = [];
      for (const [k, v] of Object.entries(val)) {
        properties[k] = inferSchema(v, depth + 1);
        required.push(k);
      }
      return {
        type: 'object',
        properties,
        ...(required.length > 0 ? { required } : {}),
      };
    }
    return {};
  };

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title,
    ...inferSchema(data, 0),
  };
}

/* ============================================================================
 * JSONL & CSV Exporters
 * ============================================================================ */

export function convertJsonToJsonl(data) {
  if (Array.isArray(data)) {
    return data.map((row) => JSON.stringify(row)).join('\n');
  }
  if (data && typeof data === 'object') {
    // If single wrapper object with one primary array (or files map), export rows cleanly when appropriate
    const entries = Object.entries(data);
    if (entries.length === 1 && Array.isArray(entries[0][1])) {
      return entries[0][1].map((row) => JSON.stringify(row)).join('\n');
    }
    return JSON.stringify(data);
  }
  return JSON.stringify(data);
}

function flattenObject(obj, prefix = '', out = {}) {
  if (obj === null || obj === undefined) {
    if (prefix) out[prefix] = '';
    return out;
  }
  if (Array.isArray(obj)) {
    out[prefix || 'value'] = JSON.stringify(obj);
    return out;
  }
  if (typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length === 0 && prefix) {
      out[prefix] = '{}';
      return out;
    }
    for (const k of keys) {
      const path = prefix ? `${prefix}.${k}` : k;
      const val = obj[k];
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        flattenObject(val, path, out);
      } else if (Array.isArray(val)) {
        out[path] = JSON.stringify(val);
      } else {
        out[path] = val ?? '';
      }
    }
    return out;
  }
  if (prefix) out[prefix] = obj;
  return out;
}

export function extractTabularRows(data) {
  let targetArr = null;
  if (Array.isArray(data)) {
    targetArr = data;
  } else if (data && typeof data === 'object') {
    // Find an array property if the root object wraps a single array (or datasets)
    const arrayEntries = Object.entries(data).filter(([, v]) => Array.isArray(v) && v.length > 0);
    if (arrayEntries.length === 1) {
      targetArr = arrayEntries[0][1];
    } else if (Object.keys(data).length > 0) {
      targetArr = [data];
    }
  }

  if (!targetArr || targetArr.length === 0) {
    return null;
  }

  const rows = targetArr.map((item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      return flattenObject(item);
    }
    return { value: item ?? '' };
  });

  return rows;
}

export function convertJsonToCsv(data) {
  const rows = extractTabularRows(data);
  if (!rows || rows.length === 0) {
    throw new Error(
      'Struktur JSON tidak kompatibel untuk ekspor CSV tunggal (kosong atau bukan daftar record). Gunakan JSON atau JSONL.'
    );
  }
  return Papa.unparse(rows);
}
