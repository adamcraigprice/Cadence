// Lenient parser for Flo data exports (and similar CSVs).
//
// Flo has no export button: the data arrives as a JSON file after a
// support request, with no published schema, and field names change. So
// nothing here assumes one exact shape. We walk every object, recognise
// date fields and flow / symptom / mood values by key and value patterns,
// and drop anything we aren't sure about. A blank flow is better than a
// wrong one that skews predictions. Runs in the browser, so the file never
// leaves the device until the person confirms the preview.

import { addDays, diffDays } from "./dates";
import {
  MOOD_OPTIONS,
  SYMPTOM_OPTIONS,
  type Flow,
} from "./log-options";

export interface ParsedPeriod {
  start: string;
  end: string;
  /** Flow levels the file gave for specific days of this period. */
  flows: Record<string, Flow>;
}

export interface ParsedDay {
  date: string;
  flow: Flow | null;
  symptoms: string[];
  mood: string[];
}

export interface ParseResult {
  format: "json" | "csv";
  periods: ParsedPeriod[];
  /** Days with symptoms or moods (and any flow) found in the file. */
  days: ParsedDay[];
  recordsSeen: number;
  /** Values we saw but couldn't map, shown so nothing is silently lost. */
  unrecognized: string[];
  warnings: string[];
}

const MAX_PERIOD_DAYS = 14;
const EARLIEST = "1990-01-01";

// ---------------------------------------------------------------- dates ----

/**
 * Parse a date-ish value to a YYYY-MM-DD key, or null when unsure.
 * Accepts ISO strings (with or without time), epoch seconds or milliseconds,
 * and slash dates only when the day/month order is unambiguous.
 */
export function parseDateValue(value: unknown, todayKey: string): string | null {
  let key: string | null = null;
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value > 1e11 ? value : value * 1000;
    if (ms > 0) key = new Date(ms).toISOString().slice(0, 10);
  } else if (typeof value === "string") {
    const s = value.trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
    if (m) {
      // A timestamp with a zone is a moment in time; use its calendar day in
      // that zone (the leading date part), which is what the person saw.
      key = `${m[1]}-${m[2]}-${m[3]}`;
    } else if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s))) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      if (a > 12 && b <= 12) key = `${m[3]}-${pad(b)}-${pad(a)}`;
      else if (b > 12 && a <= 12) key = `${m[3]}-${pad(a)}-${pad(b)}`;
      else if (a === b) key = `${m[3]}-${pad(a)}-${pad(b)}`;
      else return null; // 03/05/2024: March 5 or May 3? Don't guess.
    } else if (/^\d{10,13}$/.test(s)) {
      return parseDateValue(Number(s), todayKey);
    }
  }
  if (!key) return null;
  const check = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== key) return null;
  if (key < EARLIEST || key > addDays(todayKey, 1)) return null;
  return key;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

// --------------------------------------------------------------- values ----

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/[^a-z ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const FLOW_WORDS: [RegExp, Flow][] = [
  [/^(spotting|spot|spots|brown discharge)$/, "spotting"],
  [/^(heavy|high|strong|very heavy|super heavy)( flow)?$/, "heavy"],
  [/^(medium|moderate|normal|average|mid)( flow)?$/, "medium"],
  [/^(light|low|weak|very light)( flow)?$/, "light"],
];

export function matchFlow(value: string): Flow | null {
  const v = norm(value).replace(/^(period|flow|menstrual flow|bleeding) /, "");
  for (const [re, flow] of FLOW_WORDS) if (re.test(v)) return flow;
  return null;
}

const SYMPTOM_SYNONYMS: Record<string, (typeof SYMPTOM_OPTIONS)[number]> = {
  cramps: "cramps",
  cramp: "cramps",
  "abdominal cramps": "cramps",
  "menstrual cramps": "cramps",
  "pelvic pain": "cramps",
  headache: "headache",
  headaches: "headache",
  migraine: "headache",
  bloating: "bloating",
  bloated: "bloating",
  fatigue: "fatigue",
  tiredness: "fatigue",
  exhaustion: "fatigue",
  backache: "backache",
  "back pain": "backache",
  "lower back pain": "backache",
  nausea: "nausea",
  nauseous: "nausea",
  "tender breasts": "tender breasts",
  "breast tenderness": "tender breasts",
  "sore breasts": "tender breasts",
  "breast pain": "tender breasts",
  acne: "acne",
  pimples: "acne",
  breakouts: "acne",
  cravings: "cravings",
  "food cravings": "cravings",
  craving: "cravings",
  insomnia: "insomnia",
  "trouble sleeping": "insomnia",
};

const MOOD_SYNONYMS: Record<string, (typeof MOOD_OPTIONS)[number]> = {
  calm: "calm",
  relaxed: "calm",
  happy: "happy",
  good: "happy",
  energetic: "energetic",
  "full of energy": "energetic",
  tired: "tired",
  sleepy: "tired",
  sad: "sad",
  down: "sad",
  depressed: "sad",
  irritable: "irritable",
  irritated: "irritable",
  angry: "irritable",
  anxious: "anxious",
  anxiety: "anxious",
  stressed: "anxious",
  moody: "moody",
  "mood swings": "moody",
};

export function matchSymptom(value: string): string | null {
  return SYMPTOM_SYNONYMS[norm(value)] ?? null;
}

export function matchMood(value: string): string | null {
  return MOOD_SYNONYMS[norm(value)] ?? null;
}

// ----------------------------------------------------------------- keys ----

const isStartKey = (k: string) => /(^|_)(start|begin|started|from)(_|$)|start_?(date|day|at)|begin_?date/.test(k);
const isEndKey = (k: string) => /(^|_)(end|finish|stop|ended|to)(_|$)|end_?(date|day|at)|finish_?date/.test(k);
const isDateKey = (k: string) => /(^|_)(date|day|time|timestamp|ts|logged|created)(_|$)|(date|day|_at|time)$/.test(k);
/** Prefer a field that names the day over one that names when a row was written. */
const dateKeyScore = (k: string) => (/(^|_)(date|day)(_|$)|(date|day)$/.test(k) ? 0 : /created|updated|logged/.test(k) ? 2 : 1);
const isFlowKey = (k: string) => /(flow|intensity|bleeding|menstrual)/.test(k);
const isSymptomKey = (k: string) => /symptom/.test(k);
const isMoodKey = (k: string) => /(mood|emotion|feeling)/.test(k);
const isLabelKey = (k: string) => /^(category|subcategory|sub_category|type|name|value|event|kind|label|title)$/.test(k);

const keyOf = (k: string) => k.toLowerCase().replace(/[\s-]+/g, "_");

// --------------------------------------------------------------- parsing ---

interface Collector {
  periods: { start: string; end: string | null }[];
  days: Map<string, ParsedDay>;
  recordsSeen: number;
  unrecognized: Set<string>;
}

function day(c: Collector, date: string): ParsedDay {
  let d = c.days.get(date);
  if (!d) {
    d = { date, flow: null, symptoms: [], mood: [] };
    c.days.set(date, d);
  }
  return d;
}

function addValueList(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.flatMap(addValueList);
  if (typeof raw === "string") return raw.split(/[;,|]/).map((s) => s.trim()).filter(Boolean);
  if (raw && typeof raw === "object") {
    return Object.values(raw as Record<string, unknown>).flatMap(addValueList);
  }
  return [];
}

/** Interpret one flat record (a JSON object's own fields or a CSV row). */
function readRecord(
  rec: Record<string, unknown>,
  c: Collector,
  todayKey: string,
): void {
  const entries = Object.entries(rec).map(([k, v]) => [keyOf(k), v] as const);

  // A start/end pair is a period range.
  const startEntry = entries.find(([k, v]) => isStartKey(k) && parseDateValue(v, todayKey));
  if (startEntry) {
    const start = parseDateValue(startEntry[1], todayKey)!;
    const endEntry = entries.find(([k, v]) => isEndKey(k) && parseDateValue(v, todayKey));
    const end = endEntry ? parseDateValue(endEntry[1], todayKey) : null;
    const looksLikePeriod = entries.some(([k]) => /period|menstru|bleed|cycle/.test(k));
    if (looksLikePeriod || endEntry) {
      c.recordsSeen++;
      c.periods.push({ start, end: end && end >= start ? end : null });
      return;
    }
  }

  const dateEntry = entries
    .filter(([k, v]) => isDateKey(k) && parseDateValue(v, todayKey))
    .sort((a, b) => dateKeyScore(a[0]) - dateKeyScore(b[0]))[0];
  if (!dateEntry) return;
  const date = parseDateValue(dateEntry[1], todayKey)!;
  let touched = false;

  for (const [k, v] of entries) {
    if (k === dateEntry[0]) continue;
    if (isFlowKey(k) && !isSymptomKey(k)) {
      for (const s of addValueList(v)) {
        const f = matchFlow(s);
        if (f) {
          day(c, date).flow = f;
          touched = true;
        } else if (!/^(true|false|\d+)$/i.test(s)) c.unrecognized.add(s);
      }
    } else if (isSymptomKey(k)) {
      for (const s of addValueList(v)) {
        const m = matchSymptom(s);
        if (m) {
          const d = day(c, date);
          if (!d.symptoms.includes(m)) d.symptoms.push(m);
          touched = true;
        } else c.unrecognized.add(s);
      }
    } else if (isMoodKey(k)) {
      for (const s of addValueList(v)) {
        const m = matchMood(s);
        if (m) {
          const d = day(c, date);
          if (!d.mood.includes(m)) d.mood.push(m);
          touched = true;
        } else c.unrecognized.add(s);
      }
    }
  }

  // Event-style records: {date, category: "Symptoms", subcategory: "Cramps"}.
  const labels = entries
    .filter(([k, v]) => isLabelKey(k) && typeof v === "string")
    .map(([, v]) => v as string);
  if (labels.length > 0) {
    const context = labels.map(norm).join(" ");
    for (const label of labels) {
      const flow = matchFlow(label);
      if (flow && /period|flow|menstru|bleed|spot/.test(context + " " + norm(label))) {
        day(c, date).flow = flow;
        touched = true;
        continue;
      }
      const s = matchSymptom(label);
      if (s) {
        const d = day(c, date);
        if (!d.symptoms.includes(s)) d.symptoms.push(s);
        touched = true;
        continue;
      }
      const m = matchMood(label);
      if (m) {
        const d = day(c, date);
        if (!d.mood.includes(m)) d.mood.push(m);
        touched = true;
      }
    }
    if (!touched) {
      const last = labels[labels.length - 1];
      if (last && !/^(symptoms?|moods?|period|flow|events?)$/i.test(last.trim())) {
        c.unrecognized.add(last);
      }
    }
  }
  if (touched) c.recordsSeen++;
}

function walk(node: unknown, c: Collector, todayKey: string, depth = 0): void {
  if (depth > 12 || node === null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, c, todayKey, depth + 1);
    return;
  }
  const obj = node as Record<string, unknown>;
  const flat: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || typeof v !== "object" || (Array.isArray(v) && v.every((x) => typeof x !== "object"))) {
      flat[k] = v;
    } else if (!Array.isArray(v) && Object.values(v).every((x) => typeof x !== "object")) {
      // Small value objects like {"symptoms": {"cramps": true}} stay with the record.
      flat[k] = Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x === true || typeof x === "string")
        .map(([key, x]) => (x === true ? key : String(x)));
    }
  }
  readRecord(flat, c, todayKey);
  for (const v of Object.values(obj)) {
    if (v && typeof v === "object") walk(v, c, todayKey, depth + 1);
  }
}

/** Minimal RFC 4180 CSV reader (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

// ------------------------------------------------------------- assembly ----

function assemble(c: Collector): { periods: ParsedPeriod[]; days: ParsedDay[]; warnings: string[] } {
  const warnings: string[] = [];
  // 1. Explicit ranges from the file.
  const ranges = c.periods
    .map((p) => {
      let end = p.end ?? p.start;
      if (diffDays(end, p.start) + 1 > MAX_PERIOD_DAYS) {
        warnings.push(`A period starting ${p.start} looked longer than ${MAX_PERIOD_DAYS} days, so it was cut to its start day. Check its end date.`);
        end = p.start;
      }
      return { start: p.start, end, open: p.end === null };
    })
    .sort((a, b) => a.start.localeCompare(b.start));

  // 2. Runs of bleeding days logged as point events (no range given).
  const bleedDays = [...c.days.values()]
    .filter((d) => d.flow && d.flow !== "spotting")
    .map((d) => d.date)
    .sort();
  for (const date of bleedDays) {
    const inRange = ranges.find((r) => date >= r.start && date <= addDays(r.end, 1));
    if (inRange) {
      if (date > inRange.end && diffDays(date, inRange.start) < MAX_PERIOD_DAYS) inRange.end = date;
      continue;
    }
    const near = ranges.find((r) => date < r.start && diffDays(r.start, date) <= 2);
    if (near) {
      near.start = date;
      continue;
    }
    ranges.push({ start: date, end: date, open: false });
    ranges.sort((a, b) => a.start.localeCompare(b.start));
  }

  // 3. Merge overlaps (duplicates are common when a file lists both cycles
  //    and daily period events).
  const merged: { start: string; end: string; open: boolean }[] = [];
  for (const r of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && r.start <= addDays(prev.end, 1)) {
      if (r.end > prev.end) prev.end = r.end;
    } else merged.push({ ...r });
  }

  const periods: ParsedPeriod[] = merged.map((r) => {
    const flows: Record<string, Flow> = {};
    for (let d = r.start; d <= r.end; d = addDays(d, 1)) {
      const f = c.days.get(d)?.flow;
      if (f) flows[d] = f;
    }
    return { start: r.start, end: r.end, flows };
  });

  const days = [...c.days.values()]
    .filter((d) => d.symptoms.length > 0 || d.mood.length > 0 || d.flow === "spotting")
    .sort((a, b) => a.date.localeCompare(b.date));
  return { periods, days, warnings };
}

export function parseFloExport(
  text: string,
  filename: string,
  todayKey: string,
): ParseResult {
  const c: Collector = { periods: [], days: new Map(), recordsSeen: 0, unrecognized: new Set() };
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  let format: "json" | "csv";

  if (/\.json$/i.test(filename) || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    format = "json";
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      return {
        format,
        periods: [],
        days: [],
        recordsSeen: 0,
        unrecognized: [],
        warnings: ["This file isn't valid JSON, so nothing could be read from it."],
      };
    }
    walk(data, c, todayKey);
  } else {
    format = "csv";
    const rows = parseCsv(trimmed);
    const [header, ...body] = rows;
    if (!header) {
      return { format, periods: [], days: [], recordsSeen: 0, unrecognized: [], warnings: ["This file is empty."] };
    }
    for (const r of body) {
      const rec: Record<string, unknown> = {};
      header.forEach((h, i) => {
        if (r[i] !== undefined && r[i].trim() !== "") rec[h.trim() || `col${i}`] = r[i].trim();
      });
      readRecord(rec, c, todayKey);
    }
  }

  const { periods, days, warnings } = assemble(c);
  if (periods.length === 0) {
    warnings.push("No period dates were found. You can still add past periods by hand in Settings.");
  }
  return {
    format,
    periods,
    days,
    recordsSeen: c.recordsSeen,
    unrecognized: [...c.unrecognized].slice(0, 20),
    warnings,
  };
}
