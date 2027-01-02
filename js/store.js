/* ==========================================================================
   Coach 2027 v2.0 — Core Store, Deterministic LWW Merge & GitHub Gist Sync
   Zero dependencies, zero build, 100% Safari iOS PWA + Offline compatible.
   Parity contract: gemibot/src/gemibot/coach_store.py (remote wins on tie).
   ========================================================================== */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 2;
  const STORAGE_KEY = 'coach_2027_v1';
  const LEGACY_STORAGE_KEY = 'coach_2027_data_v1';
  const SYNC_KEY = 'coach_2027_sync_v1';
  const PREFS_KEY = 'coach_2027_prefs_v1';
  const GIST_API = 'https://api.github.com/gists';
  const GIST_FILENAME = 'coach-2027-data.json';
  const APP_PUBLIC_URL = 'https://mbineau.github.io/coach-2027/';

  const MAX_JOURNAL_ENTRIES = 500;
  const MAX_WORKOUT_LOGS = 400;
  const MAX_IDEAS = 200;

  const SCALAR_DAY_FIELDS = [
    // v1 fields (100% intact)
    'sleepHours', 'sleepQuality', 'babyDuty', 'chantierLoad', 'dayLevel',
    'workout', 'workoutType', 'lumbarPrehab', 'pushups', 'pullups',
    'steps', 'readingOrAudio', 'projectDone', 'weightKg', 'prideNote',
    // v2 fields
    'waterMl', 'caffeineCups', 'lastCaffeineHour', 'focusMinutes',
    'waistCm', 'energyMood'
  ];

  const NUTRITION_KEYS = [
    'protein', 'noJunk', 'noLiquidCal', 'cleanBreakfast', 'caffeineCutoff'
  ];

  const SUPPLEMENT_KEYS = [
    'creatine', 'magnesium', 'glycine', 'omega3', 'multivit', 'theanine'
  ];

  const NUTRITION_META = [
    { key: 'protein', label: 'Protéines OK', hint: '1 grosse portion/repas (~150–165 g/j)' },
    { key: 'noJunk', label: '0 Nutella / grignotage', hint: 'Arrêt net pain de mie + Nutella 16h' },
    { key: 'noLiquidCal', label: '0 soda / bière / vin sem.', hint: 'Eau/thé sem. · vigilance bières & vin WE' },
    { key: 'cleanBreakfast', label: 'Fromage blanc / 0 cajou', hint: 'Fromage blanc/skyr matin ou café noir' },
    { key: 'caffeineCutoff', label: 'Café ≤ 12h00', hint: '2–3 tasses max avant midi', full: true }
  ];

  const SUPPLEMENT_META = [
    {
      key: 'multivit',
      label: 'Multivitamines / Vit D3',
      dose: '1 prise (vérif. ≥ 1000–2000 UI D3)',
      timing: 'matin',
      icon: '☀️',
      why: 'Base micronutritionnelle hiver + vitamine D3 (énergie, immunité, hormones).'
    },
    {
      key: 'theanine',
      label: 'L-Théanine',
      dose: '200 mg',
      timing: 'matin',
      icon: '🎯',
      why: 'Synergie avec le café du matin : focus calme, zéro nervosité ni crash.'
    },
    {
      key: 'creatine',
      label: 'Créatine monohydrate',
      dose: '5 g / jour',
      timing: 'midi',
      icon: '⚡',
      why: 'Force, densité musculaire ET soutien cognitif prouvé après mauvaise nuit.'
    },
    {
      key: 'omega3',
      label: 'Oméga-3 (EPA/DHA)',
      dose: '2–3 gél. au repas',
      timing: 'midi',
      icon: '🐟',
      why: 'Anti-inflammatoire (articulations/chantier), humeur et santé cardiovasculaire.'
    },
    {
      key: 'magnesium',
      label: 'Magnésium bisglycinate',
      dose: '300 mg',
      timing: 'soir',
      icon: '🌙',
      why: 'Détente neuromusculaire le soir, réduit le stress et améliore la profondeur du sommeil.'
    },
    {
      key: 'glycine',
      label: 'Glycine',
      dose: '3 g dans un verre d’eau',
      timing: 'soir',
      icon: '💤',
      why: 'Abaisse légèrement la température corporelle : endormissement plus rapide, réveil moins pâteux (zéro mélatonine).'
    }
  ];

  const DEFAULT_PROFILE = {
    name: 'Maxime',
    startDate: '2027-01-03',
    heightCm: 180,
    startWeightKg: 80.0,
    targetWeightKg: 76.0,
    tone: 'cash',
    equipment: ['barre_traction', 'poids_corps'],
    equipmentTier: 'bar',
    focusProject: 'À verrouiller (1 seul projet cash Q1 2027)',
    pushupTarget: 100,
    pullupTarget: 30,
    stepsTarget: 7500,
    waterTargetMl: 2500,
    caffeineLimitCups: 3,
    focusTargetMin: 25,
    updatedAt: ''
  };

  const DEFAULT_BOOKS = [
    {
      id: 'book-atomic-habits',
      title: 'Atomic Habits (Un rien peut tout changer)',
      author: 'James Clear',
      format: 'audio',
      progressPct: 0,
      status: 'active',
      takeaway: '',
      updatedAt: ''
    },
    {
      id: 'book-make-time',
      title: 'Make Time',
      author: 'Jake Knapp & John Zeratsky',
      format: 'papier',
      progressPct: 0,
      status: 'queued',
      takeaway: '',
      updatedAt: ''
    },
    {
      id: 'book-mom-test',
      title: 'The Mom Test',
      author: 'Rob Fitzpatrick',
      format: 'papier',
      progressPct: 0,
      status: 'queued',
      takeaway: '',
      updatedAt: ''
    }
  ];

  /* ========================================================================
     UTILITIES (UTC ISO, Europe/Paris Date, Base64Url, HTML Escape)
     ======================================================================== */
  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(deepClone);
    const out = {};
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      out[keys[i]] = deepClone(obj[keys[i]]);
    }
    return out;
  }

  function tsStr(v) {
    return typeof v === 'string' ? v.trim() : '';
  }

  function maxIso() {
    let best = '';
    for (let i = 0; i < arguments.length; i++) {
      const s = tsStr(arguments[i]);
      if (s > best) best = s;
    }
    return best;
  }

  function nowIso() {
    return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  function todayDateStr(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Paris',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(d);
    } catch (e) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }

  function shiftDateStr(dateStr, deltaDays) {
    const parts = String(dateStr || todayDateStr()).split('-').map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Number(deltaDays || 0)));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDateFr(dateStr) {
    const parts = String(dateStr || todayDateStr()).split('-').map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
    try {
      return new Intl.DateTimeFormat('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC'
      }).format(dt);
    } catch (e) {
      return String(dateStr || '');
    }
  }

  function isoWeekKey(dateStr) {
    const parts = String(dateStr || todayDateStr()).split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shortUid() {
    return Math.random().toString(36).slice(2, 8);
  }

  function toBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function fromBase64Url(b64) {
    let s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function hasLocalStorage() {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch (e) {
      return false;
    }
  }

  /* ========================================================================
     CANONICAL SCHEMA, NORMALIZATION & DETERMINISTIC LWW MERGE
     (Exact bit-for-bit parity with gemibot/src/gemibot/coach_store.py)
     ======================================================================== */
  function emptyDay(dateStr) {
    return {
      date: String(dateStr || todayDateStr()),
      updatedAt: ''
    };
  }

  function defaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      profile: deepClone(DEFAULT_PROFILE),
      days: {},
      journal: [],
      weeklyReviews: {},
      workoutLogs: [],
      prs: {},
      books: deepClone(DEFAULT_BOOKS),
      ideaParking: [],
      updatedAt: ''
    };
  }

  function val(field, fallback) {
    if (field === null || field === undefined) return fallback;
    if (typeof field === 'object' && 'value' in field) {
      return (field.value === null || field.value === undefined) ? fallback : field.value;
    }
    return field;
  }

  function getDay(stateObj, dateStr) {
    if (typeof stateObj === 'string' && dateStr === undefined) {
      dateStr = stateObj;
      stateObj = getState();
    }
    const ds = String(dateStr || todayDateStr());
    const days = stateObj && stateObj.days;
    return (days && days[ds]) ? days[ds] : emptyDay(ds);
  }

  function getFieldVal(dayObj, field, fallback) {
    if (!dayObj || typeof dayObj !== 'object') return fallback;
    return val(dayObj[field], fallback);
  }

  function getNutVal(dayObj, key) {
    if (!dayObj || !dayObj.nutritionRules || typeof dayObj.nutritionRules !== 'object') return false;
    return Boolean(val(dayObj.nutritionRules[key], false));
  }

  function getSupVal(dayObj, key) {
    if (!dayObj || !dayObj.supplements || typeof dayObj.supplements !== 'object') return false;
    return Boolean(val(dayObj.supplements[key], false));
  }

  function wrapField(entry, fallbackTs) {
    const fb = tsStr(fallbackTs);
    if (entry === null || entry === undefined) return null;
    if (typeof entry === 'object' && !Array.isArray(entry) && 'value' in entry) {
      return {
        value: deepClone(entry.value),
        updatedAt: tsStr(entry.updatedAt) || fb
      };
    }
    return {
      value: deepClone(entry),
      updatedAt: fb
    };
  }

  function pickLwwField(localField, remoteField, localFb, remoteFb) {
    const lf = wrapField(localField, localFb);
    const rf = wrapField(remoteField, remoteFb);
    if (lf === null && rf === null) return null;
    if (lf === null) return deepClone(rf);
    if (rf === null) return deepClone(lf);
    const lts = tsStr(lf.updatedAt);
    const rts = tsStr(rf.updatedAt);
    // Tie-breaker: remote wins on equal updatedAt!
    return rts >= lts ? deepClone(rf) : deepClone(lf);
  }

  function compareStr(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    return sa < sb ? -1 : (sa > sb ? 1 : 0);
  }

  function normalizeBook(item) {
    const id = String(item.id || '').trim();
    const fmt = item.format === 'audio' ? 'audio' : 'papier';
    const st = (item.status === 'active' || item.status === 'done' || item.status === 'queued')
      ? item.status
      : 'queued';
    const pctNum = Number(item.progressPct);
    const pct = Number.isFinite(pctNum) ? Math.max(0, Math.min(100, Math.round(pctNum))) : 0;
    return {
      id: id,
      title: String(item.title || '').trim(),
      author: String(item.author || '').trim(),
      format: fmt,
      progressPct: pct,
      status: st,
      takeaway: String(item.takeaway || ''),
      updatedAt: tsStr(item.updatedAt)
    };
  }

  function normalizeIdea(item) {
    const id = String(item.id || '').trim();
    const cat = (item.category === 'cash' || item.category === 'tech' || item.category === 'maison' || item.category === 'autre')
      ? item.category
      : 'autre';
    const ts = tsStr(item.ts);
    const upd = tsStr(item.updatedAt) || ts;
    return {
      id: id,
      text: String(item.text || '').trim(),
      category: cat,
      archived: Boolean(item.archived),
      ts: ts,
      updatedAt: upd
    };
  }

  function normalizePrEntry(item) {
    if (!item || typeof item !== 'object') return null;
    const rawVal = Number(item.value);
    if (!Number.isFinite(rawVal)) return null;
    return {
      value: rawVal,
      date: String(item.date || '').trim(),
      updatedAt: tsStr(item.updatedAt)
    };
  }

  function normalizeWorkoutLog(item) {
    const id = String(item.id || '').trim();
    const exercises = Array.isArray(item.exercises)
      ? item.exercises
        .filter((e) => e && typeof e === 'object')
        .map((e) => ({
          name: String(e.name || '').trim(),
          sets: Number(e.sets) || 0,
          reps: Number(e.reps) || 0,
          loadKg: Number(e.loadKg) || 0
        }))
      : [];
    return {
      id: id,
      ts: tsStr(item.ts),
      date: String(item.date || '').trim(),
      workoutType: String(item.workoutType || '').trim(),
      mode: String(item.mode || 'green').trim(),
      tier: String(item.tier || 'bar').trim(),
      durationMin: Number(item.durationMin) || 0,
      totalReps: Number(item.totalReps) || 0,
      exercises: exercises,
      note: String(item.note || '')
    };
  }

  function normalizeCoachData(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object') return base;

    base.schemaVersion = Math.max(SCHEMA_VERSION, Number(raw.schemaVersion) || SCHEMA_VERSION);

    // 1. profile
    if (raw.profile && typeof raw.profile === 'object') {
      const prof = deepClone(DEFAULT_PROFILE);
      const keys = Object.keys(raw.profile);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (raw.profile[k] !== null && raw.profile[k] !== undefined) {
          prof[k] = deepClone(raw.profile[k]);
        }
      }
      prof.updatedAt = tsStr(prof.updatedAt);
      base.profile = prof;
    }

    // 2. days
    if (raw.days && typeof raw.days === 'object') {
      const daysOut = {};
      const dKeys = Object.keys(raw.days).sort(compareStr);
      for (let i = 0; i < dKeys.length; i++) {
        const dk = dKeys[i];
        const dv = raw.days[dk];
        if (!dv || typeof dv !== 'object') continue;
        const dFb = tsStr(dv.updatedAt);
        const dayObj = { date: String(dv.date || dk) };
        let maxTs = dFb;

        for (let f = 0; f < SCALAR_DAY_FIELDS.length; f++) {
          const fk = SCALAR_DAY_FIELDS[f];
          if (fk in dv) {
            const wrapped = wrapField(dv[fk], dFb);
            if (wrapped !== null) {
              dayObj[fk] = wrapped;
              if (wrapped.updatedAt > maxTs) maxTs = wrapped.updatedAt;
            }
          }
        }

        if (dv.nutritionRules && typeof dv.nutritionRules === 'object') {
          const nutOut = {};
          let hasNut = false;
          for (let n = 0; n < NUTRITION_KEYS.length; n++) {
            const nk = NUTRITION_KEYS[n];
            if (nk in dv.nutritionRules) {
              const wrapped = wrapField(dv.nutritionRules[nk], dFb);
              if (wrapped !== null) {
                nutOut[nk] = wrapped;
                hasNut = true;
                if (wrapped.updatedAt > maxTs) maxTs = wrapped.updatedAt;
              }
            }
          }
          if (hasNut) dayObj.nutritionRules = nutOut;
        }

        if (dv.supplements && typeof dv.supplements === 'object') {
          const supOut = {};
          let hasSup = false;
          for (let s = 0; s < SUPPLEMENT_KEYS.length; s++) {
            const sk = SUPPLEMENT_KEYS[s];
            if (sk in dv.supplements) {
              const wrapped = wrapField(dv.supplements[sk], dFb);
              if (wrapped !== null) {
                supOut[sk] = wrapped;
                hasSup = true;
                if (wrapped.updatedAt > maxTs) maxTs = wrapped.updatedAt;
              }
            }
          }
          if (hasSup) dayObj.supplements = supOut;
        }

        dayObj.updatedAt = maxTs;
        daysOut[dk] = dayObj;
      }
      base.days = daysOut;
    }

    // 3. journal
    if (Array.isArray(raw.journal)) {
      const byId = new Map();
      for (let i = 0; i < raw.journal.length; i++) {
        const item = raw.journal[i];
        if (!item || typeof item !== 'object') continue;
        const eid = String(item.id || '').trim();
        if (!eid) continue;
        const prev = byId.get(eid);
        if (!prev || tsStr(item.ts) >= tsStr(prev.ts)) {
          byId.set(eid, deepClone(item));
        }
      }
      base.journal = Array.from(byId.values())
        .sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id))
        .slice(-MAX_JOURNAL_ENTRIES);
    }

    // 4. weeklyReviews
    if (raw.weeklyReviews && typeof raw.weeklyReviews === 'object') {
      const revOut = {};
      const wkKeys = Object.keys(raw.weeklyReviews).sort(compareStr);
      for (let i = 0; i < wkKeys.length; i++) {
        const wk = wkKeys[i];
        const rv = raw.weeklyReviews[wk];
        if (!rv || typeof rv !== 'object') continue;
        const item = deepClone(rv);
        if (!item.week) item.week = wk;
        item.updatedAt = tsStr(item.updatedAt);
        revOut[wk] = item;
      }
      base.weeklyReviews = revOut;
    }

    // 5. workoutLogs (v2)
    if (Array.isArray(raw.workoutLogs)) {
      const byId = new Map();
      for (let i = 0; i < raw.workoutLogs.length; i++) {
        const item = raw.workoutLogs[i];
        if (!item || typeof item !== 'object') continue;
        const wid = String(item.id || '').trim();
        if (!wid) continue;
        const norm = normalizeWorkoutLog(item);
        const prev = byId.get(wid);
        if (!prev || tsStr(norm.ts) >= tsStr(prev.ts)) {
          byId.set(wid, norm);
        }
      }
      base.workoutLogs = Array.from(byId.values())
        .sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id))
        .slice(-MAX_WORKOUT_LOGS);
    }

    // 6. prs (v2)
    if (raw.prs && typeof raw.prs === 'object') {
      const prsOut = {};
      const pKeys = Object.keys(raw.prs).sort(compareStr);
      for (let i = 0; i < pKeys.length; i++) {
        const pk = pKeys[i];
        const norm = normalizePrEntry(raw.prs[pk]);
        if (norm !== null) prsOut[pk] = norm;
      }
      base.prs = prsOut;
    }

    // 7. books (v2 — preserve explicit array if present; default 3 books if absent/v1)
    if (Array.isArray(raw.books)) {
      const byId = new Map();
      for (let i = 0; i < raw.books.length; i++) {
        const item = raw.books[i];
        if (!item || typeof item !== 'object') continue;
        const bid = String(item.id || '').trim();
        if (!bid) continue;
        const norm = normalizeBook(item);
        const prev = byId.get(bid);
        if (!prev || tsStr(norm.updatedAt) >= tsStr(prev.updatedAt)) {
          byId.set(bid, norm);
        }
      }
      base.books = Array.from(byId.values()).sort((a, b) => compareStr(a.id, b.id));
    }

    // 8. ideaParking (v2)
    if (Array.isArray(raw.ideaParking)) {
      const byId = new Map();
      for (let i = 0; i < raw.ideaParking.length; i++) {
        const item = raw.ideaParking[i];
        if (!item || typeof item !== 'object') continue;
        const iid = String(item.id || '').trim();
        if (!iid) continue;
        const norm = normalizeIdea(item);
        const prev = byId.get(iid);
        const rKey = norm.updatedAt || norm.ts;
        const lKey = prev ? (prev.updatedAt || prev.ts) : '';
        if (!prev || rKey >= lKey) {
          byId.set(iid, norm);
        }
      }
      base.ideaParking = Array.from(byId.values())
        .sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id))
        .slice(-MAX_IDEAS);
    }

    // 9. root updatedAt
    let rootMax = tsStr(raw.updatedAt);
    rootMax = maxIso(rootMax, base.profile.updatedAt);
    const dayVals = Object.values(base.days);
    for (let i = 0; i < dayVals.length; i++) rootMax = maxIso(rootMax, dayVals[i].updatedAt);
    const revVals = Object.values(base.weeklyReviews);
    for (let i = 0; i < revVals.length; i++) rootMax = maxIso(rootMax, revVals[i].updatedAt);
    const prVals = Object.values(base.prs);
    for (let i = 0; i < prVals.length; i++) rootMax = maxIso(rootMax, prVals[i].updatedAt);
    for (let i = 0; i < base.books.length; i++) rootMax = maxIso(rootMax, base.books[i].updatedAt);
    for (let i = 0; i < base.ideaParking.length; i++) {
      rootMax = maxIso(rootMax, base.ideaParking[i].updatedAt, base.ideaParking[i].ts);
    }
    for (let i = 0; i < base.workoutLogs.length; i++) rootMax = maxIso(rootMax, base.workoutLogs[i].ts);
    base.updatedAt = rootMax;
    return base;
  }

  function mergeCoachData(localRaw, remoteRaw) {
    const loc = normalizeCoachData(localRaw);
    const rem = normalizeCoachData(remoteRaw);

    // 1. schemaVersion
    const schemaVersion = Math.max(
      SCHEMA_VERSION,
      Number(loc.schemaVersion) || 1,
      Number(rem.schemaVersion) || 1
    );

    // 2. profile (LWW by profile.updatedAt; remote wins on tie)
    const locProf = loc.profile || {};
    const remProf = rem.profile || {};
    const locPts = tsStr(locProf.updatedAt);
    const remPts = tsStr(remProf.updatedAt);
    const primaryProf = remPts >= locPts ? remProf : locProf;
    const secondaryProf = remPts >= locPts ? locProf : remProf;
    const mergedProf = deepClone(DEFAULT_PROFILE);
    const profKeySet = new Set([
      ...Object.keys(DEFAULT_PROFILE),
      ...Object.keys(secondaryProf),
      ...Object.keys(primaryProf)
    ]);
    profKeySet.forEach((key) => {
      if (key in primaryProf && primaryProf[key] !== null && primaryProf[key] !== undefined) {
        mergedProf[key] = deepClone(primaryProf[key]);
      } else if (key in secondaryProf && secondaryProf[key] !== null && secondaryProf[key] !== undefined) {
        mergedProf[key] = deepClone(secondaryProf[key]);
      }
    });
    mergedProf.updatedAt = maxIso(locPts, remPts);

    // 3. days (union of YYYY-MM-DD, per-field LWW including nutritionRules & supplements)
    const locDays = loc.days || {};
    const remDays = rem.days || {};
    const dayKeys = Array.from(new Set([...Object.keys(locDays), ...Object.keys(remDays)])).sort(compareStr);
    const mergedDays = {};
    let maxDayTs = '';

    for (let i = 0; i < dayKeys.length; i++) {
      const dk = dayKeys[i];
      const ld = locDays[dk] || {};
      const rd = remDays[dk] || {};
      const ldFb = tsStr(ld.updatedAt);
      const rdFb = tsStr(rd.updatedAt);
      const dayOut = { date: dk };
      let fieldMax = '';

      for (let f = 0; f < SCALAR_DAY_FIELDS.length; f++) {
        const fk = SCALAR_DAY_FIELDS[f];
        const chosen = pickLwwField(ld[fk], rd[fk], ldFb, rdFb);
        if (chosen !== null) {
          dayOut[fk] = chosen;
          if (chosen.updatedAt > fieldMax) fieldMax = chosen.updatedAt;
        }
      }

      const lNut = (ld.nutritionRules && typeof ld.nutritionRules === 'object') ? ld.nutritionRules : {};
      const rNut = (rd.nutritionRules && typeof rd.nutritionRules === 'object') ? rd.nutritionRules : {};
      const nutOut = {};
      let hasNut = false;
      for (let n = 0; n < NUTRITION_KEYS.length; n++) {
        const nk = NUTRITION_KEYS[n];
        const chosen = pickLwwField(lNut[nk], rNut[nk], ldFb, rdFb);
        if (chosen !== null) {
          nutOut[nk] = chosen;
          hasNut = true;
          if (chosen.updatedAt > fieldMax) fieldMax = chosen.updatedAt;
        }
      }
      if (hasNut) dayOut.nutritionRules = nutOut;

      const lSup = (ld.supplements && typeof ld.supplements === 'object') ? ld.supplements : {};
      const rSup = (rd.supplements && typeof rd.supplements === 'object') ? rd.supplements : {};
      const supOut = {};
      let hasSup = false;
      for (let s = 0; s < SUPPLEMENT_KEYS.length; s++) {
        const sk = SUPPLEMENT_KEYS[s];
        const chosen = pickLwwField(lSup[sk], rSup[sk], ldFb, rdFb);
        if (chosen !== null) {
          supOut[sk] = chosen;
          hasSup = true;
          if (chosen.updatedAt > fieldMax) fieldMax = chosen.updatedAt;
        }
      }
      if (hasSup) dayOut.supplements = supOut;

      dayOut.updatedAt = fieldMax || maxIso(ldFb, rdFb);
      maxDayTs = maxIso(maxDayTs, dayOut.updatedAt);
      mergedDays[dk] = dayOut;
    }

    // 4. journal (dedup by id, remote wins on tie, asc by (ts, id), cap 500)
    const journalById = new Map();
    const locJournal = loc.journal || [];
    const remJournal = rem.journal || [];
    for (let i = 0; i < locJournal.length; i++) {
      const e = locJournal[i];
      const eid = String(e.id || '').trim();
      if (eid) journalById.set(eid, deepClone(e));
    }
    for (let i = 0; i < remJournal.length; i++) {
      const e = remJournal[i];
      const eid = String(e.id || '').trim();
      if (!eid) continue;
      const prev = journalById.get(eid);
      if (!prev || tsStr(e.ts) >= tsStr(prev.ts)) {
        journalById.set(eid, deepClone(e));
      }
    }
    const mergedJournal = Array.from(journalById.values())
      .sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id))
      .slice(-MAX_JOURNAL_ENTRIES);

    // 5. weeklyReviews (union of YYYY-Www, LWW by updatedAt, remote wins on tie)
    const locRev = loc.weeklyReviews || {};
    const remRev = rem.weeklyReviews || {};
    const revKeys = Array.from(new Set([...Object.keys(locRev), ...Object.keys(remRev)])).sort(compareStr);
    const mergedRev = {};
    let maxRevTs = '';
    for (let i = 0; i < revKeys.length; i++) {
      const wk = revKeys[i];
      const lr = locRev[wk];
      const rr = remRev[wk];
      let chosen = null;
      if (!lr) chosen = deepClone(rr);
      else if (!rr) chosen = deepClone(lr);
      else chosen = tsStr(rr.updatedAt) >= tsStr(lr.updatedAt) ? deepClone(rr) : deepClone(lr);
      if (chosen) {
        chosen.week = chosen.week || wk;
        chosen.updatedAt = tsStr(chosen.updatedAt);
        mergedRev[wk] = chosen;
        maxRevTs = maxIso(maxRevTs, chosen.updatedAt);
      }
    }

    // 6. workoutLogs (dedup by id, remote wins on tie, asc by (ts, id), cap 400)
    const wlogById = new Map();
    const locWlogs = loc.workoutLogs || [];
    const remWlogs = rem.workoutLogs || [];
    for (let i = 0; i < locWlogs.length; i++) {
      const e = locWlogs[i];
      const wid = String(e.id || '').trim();
      if (wid) wlogById.set(wid, deepClone(e));
    }
    for (let i = 0; i < remWlogs.length; i++) {
      const e = remWlogs[i];
      const wid = String(e.id || '').trim();
      if (!wid) continue;
      const prev = wlogById.get(wid);
      if (!prev || tsStr(e.ts) >= tsStr(prev.ts)) {
        wlogById.set(wid, deepClone(e));
      }
    }
    const mergedWorkoutLogs = Array.from(wlogById.values())
      .sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id))
      .slice(-MAX_WORKOUT_LOGS);
    let maxWlogTs = '';
    for (let i = 0; i < mergedWorkoutLogs.length; i++) {
      maxWlogTs = maxIso(maxWlogTs, mergedWorkoutLogs[i].ts);
    }

    // 7. prs (LWW per exerciseId by updatedAt; remote wins on tie)
    const locPrs = loc.prs || {};
    const remPrs = rem.prs || {};
    const prKeys = Array.from(new Set([...Object.keys(locPrs), ...Object.keys(remPrs)])).sort(compareStr);
    const mergedPrs = {};
    let maxPrTs = '';
    for (let i = 0; i < prKeys.length; i++) {
      const pk = prKeys[i];
      const lp = locPrs[pk];
      const rp = remPrs[pk];
      let chosen = null;
      if (!lp) chosen = deepClone(rp);
      else if (!rp) chosen = deepClone(lp);
      else chosen = tsStr(rp.updatedAt) >= tsStr(lp.updatedAt) ? deepClone(rp) : deepClone(lp);
      if (chosen) {
        mergedPrs[pk] = chosen;
        maxPrTs = maxIso(maxPrTs, chosen.updatedAt);
      }
    }

    // 8. books (dedup by id, LWW by updatedAt, remote wins on tie, sorted by id)
    const bookById = new Map();
    const locBooks = loc.books || [];
    const remBooks = rem.books || [];
    for (let i = 0; i < locBooks.length; i++) {
      const b = locBooks[i];
      const bid = String(b.id || '').trim();
      if (bid) bookById.set(bid, deepClone(b));
    }
    for (let i = 0; i < remBooks.length; i++) {
      const b = remBooks[i];
      const bid = String(b.id || '').trim();
      if (!bid) continue;
      const prev = bookById.get(bid);
      if (!prev || tsStr(b.updatedAt) >= tsStr(prev.updatedAt)) {
        bookById.set(bid, deepClone(b));
      }
    }
    const mergedBooks = Array.from(bookById.values()).sort((a, b) => compareStr(a.id, b.id));
    let maxBookTs = '';
    for (let i = 0; i < mergedBooks.length; i++) {
      maxBookTs = maxIso(maxBookTs, mergedBooks[i].updatedAt);
    }

    // 9. ideaParking (dedup by id, LWW by updatedAt||ts, remote wins on tie, asc by (ts, id), cap 200)
    const ideaById = new Map();
    const locIdeas = loc.ideaParking || [];
    const remIdeas = rem.ideaParking || [];
    for (let i = 0; i < locIdeas.length; i++) {
      const item = locIdeas[i];
      const iid = String(item.id || '').trim();
      if (iid) ideaById.set(iid, deepClone(item));
    }
    for (let i = 0; i < remIdeas.length; i++) {
      const item = remIdeas[i];
      const iid = String(item.id || '').trim();
      if (!iid) continue;
      const prev = ideaById.get(iid);
      const rKey = tsStr(item.updatedAt) || tsStr(item.ts);
      const lKey = prev ? (tsStr(prev.updatedAt) || tsStr(prev.ts)) : '';
      if (!prev || rKey >= lKey) {
        ideaById.set(iid, deepClone(item));
      }
    }
    const mergedIdeas = Array.from(ideaById.values())
      .sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id))
      .slice(-MAX_IDEAS);
    let maxIdeaTs = '';
    for (let i = 0; i < mergedIdeas.length; i++) {
      maxIdeaTs = maxIso(maxIdeaTs, mergedIdeas[i].updatedAt, mergedIdeas[i].ts);
    }

    // 10. root updatedAt
    const updatedAt = maxIso(
      loc.updatedAt,
      rem.updatedAt,
      mergedProf.updatedAt,
      maxDayTs,
      maxRevTs,
      maxWlogTs,
      maxPrTs,
      maxBookTs,
      maxIdeaTs
    );

    return {
      schemaVersion: schemaVersion,
      profile: mergedProf,
      days: mergedDays,
      journal: mergedJournal,
      weeklyReviews: mergedRev,
      workoutLogs: mergedWorkoutLogs,
      prs: mergedPrs,
      books: mergedBooks,
      ideaParking: mergedIdeas,
      updatedAt: updatedAt
    };
  }

  /* ========================================================================
     TRAFFIC LIGHT, AUTO DAY LEVEL & ROLLING STATS
     ======================================================================== */
  function computeTrafficLight(stateObj, dateStr) {
    const st = stateObj || getState();
    const ds = String(dateStr || todayDateStr());
    const days = (st && st.days) || {};
    const today = days[ds] || null;
    const prev1 = days[shiftDateStr(ds, -1)] || null;
    const prev2 = days[shiftDateStr(ds, -2)] || null;

    const s0 = getFieldVal(today, 'sleepHours', null);
    const s1 = getFieldVal(prev1, 'sleepHours', null);
    const s2 = getFieldVal(prev2, 'sleepHours', null);
    const chantier = String(getFieldVal(today, 'chantierLoad', 'repos') || 'repos').toLowerCase();
    const babyDuty = Boolean(getFieldVal(today, 'babyDuty', false));
    const workout = String(getFieldVal(today, 'workout', 'non') || 'non').toLowerCase();

    const num0 = typeof s0 === 'number' && Number.isFinite(s0) ? s0 : null;
    const num1 = typeof s1 === 'number' && Number.isFinite(s1) ? s1 : null;
    const num2 = typeof s2 === 'number' && Number.isFinite(s2) ? s2 : null;

    const twoBadNights =
      (num0 !== null && num1 !== null && num0 < 6.0 && num1 < 6.0) ||
      (num0 === null && num1 !== null && num2 !== null && num1 < 6.0 && num2 < 6.0);

    if ((num0 !== null && num0 < 5.0) || twoBadNights) {
      const reason = (num0 !== null && num0 < 5.0)
        ? `Nuit ${num0.toFixed(1)}h (< 5h)`
        : '2 nuits consécutives < 6h';
      const shortDirective = '0 muscu lourde · 15–20 min marche + 5 min lombaires + dodo tôt';
      const quote = (babyDuty || (num0 !== null && num0 < 5.0))
        ? 'Nuit flinguée. Ton ego veut forcer, ta biologie dit non : 15 min de marche, 5 min lombaires, zéro déficit brutal et tu te couches tôt. Survie intelligente.'
        : 'Deux nuits sous 6h d’affilée : tu ne joues pas au héros aujourd’hui. Marche 20 min, décompresse les lombaires à la barre, protéines OK et au lit avant 22h.';
      return {
        color: 'red',
        label: 'FEU ROUGE',
        emoji: '🔴',
        reason: reason,
        shortDirective: shortDirective,
        directive: shortDirective,
        quote: quote,
        sub: 'Un Jour Minimum aujourd’hui valide ta discipline sans te blesser.'
      };
    }

    if ((num0 !== null && num0 >= 5.0 && num0 < 6.2) || chantier === 'lourd') {
      const reasons = [];
      if (num0 !== null && num0 >= 5.0 && num0 < 6.2) reasons.push(`Sommeil ${num0.toFixed(1)}h`);
      if (chantier === 'lourd') reasons.push('Chantier lourd');
      const reason = reasons.join(' + ') || 'Récupération partielle';
      const shortDirective = 'Séance adaptée 20 min (2 séries, RIR 2–3) ou marche + lombaires';
      const quote = chantier === 'lourd'
        ? 'Chantier lourd au menu : t’es pas un robot. Garde tes lombaires intactes — séance courte 20 min ou marche + préhab, protéines à bloc et glucides propres.'
        : `Nuit moyenne (${num0.toFixed(1)}h). Pas d’excuse pour rien branler, mais pas de bêtise : passe en mode Orange 20 min à 12h15, 0 Nutella à 16h, et coupe les écrans ce soir.`;
      return {
        color: 'orange',
        label: 'FEU ORANGE',
        emoji: '🟠',
        reason: reason,
        shortDirective: shortDirective,
        directive: shortDirective,
        quote: quote,
        sub: 'Objectif : protéger l’élan sans creuser la dette de fatigue.'
      };
    }

    const reason = num0 !== null ? `Sommeil ${num0.toFixed(1)}h` : 'Sommeil non saisi (par défaut)';
    const shortDirective = 'Pleine puissance · Séance A/B/C 30–35 min + Défi + Projet Cash';
    let quote;
    let sub;
    if (num0 === null) {
      quote = 'Pose ton sommeil en 2 secondes. Si t’as dormi ≥ 6h15 : zéro blabla, à 12h15 tu bouges ton cul sur la barre de traction.';
      sub = 'Rappel : 31 ans, pas 75. Le Nutella ne construit pas tes épaules.';
    } else if (workout === 'complet') {
      quote = 'Séance pliée, t’as fait le boulot. Verrouille tes 5 règles nutrition, ton bloc Projet Cash 25 min et lâche l’écran ce soir pour garder l’avance.';
      sub = 'C’est comme ça qu’on verrouille les 76 kg secs et denses.';
    } else {
      quote = `T’as dormi (${num0.toFixed(1)}h) et pas de gros œuvre : zéro excuse valable. 12h15 séance complète, pompes/tractions propres, 0 cajou, 0 Nutella.`;
      sub = 'Bouge ton cul — 30 minutes à midi et tu te sens fier toute la soirée.';
    }
    return {
      color: 'green',
      label: 'FEU VERT',
      emoji: '🟢',
      reason: reason,
      shortDirective: shortDirective,
      directive: shortDirective,
      quote: quote,
      sub: sub
    };
  }

  function computeAutoDayLevel(dayObj, profileOverride) {
    if (!dayObj || typeof dayObj !== 'object') return 'zero';
    const prof = profileOverride || (_state && _state.profile) || DEFAULT_PROFILE;
    const workout = String(getFieldVal(dayObj, 'workout', 'non') || 'non').toLowerCase();
    const chantier = String(getFieldVal(dayObj, 'chantierLoad', 'repos') || 'repos').toLowerCase();
    const lumbar = Boolean(getFieldVal(dayObj, 'lumbarPrehab', false));
    const pushups = Number(getFieldVal(dayObj, 'pushups', 0)) || 0;
    const pullups = Number(getFieldVal(dayObj, 'pullups', 0)) || 0;
    const steps = Number(getFieldVal(dayObj, 'steps', 0)) || 0;
    const reading = Boolean(getFieldVal(dayObj, 'readingOrAudio', false));
    const project = Boolean(getFieldVal(dayObj, 'projectDone', false));
    const focusMin = Number(getFieldVal(dayObj, 'focusMinutes', 0)) || 0;
    const projectOk = project || focusMin >= 20;

    let nutCount = 0;
    for (let i = 0; i < NUTRITION_KEYS.length; i++) {
      if (getNutVal(dayObj, NUTRITION_KEYS[i])) nutCount++;
    }

    const pushTarget = Number(prof.pushupTarget) || 100;
    const pullTarget = Number(prof.pullupTarget) || 30;
    const stepsTarget = Number(prof.stepsTarget) || 7500;

    const highBody = workout === 'complet' || (workout === 'adapte' && chantier === 'lourd');
    const medBody = workout !== 'non' || steps >= stepsTarget || chantier === 'lourd' || chantier === 'moyen' || pushups >= 50 || pullups >= 12;
    const minBody = workout !== 'non' || lumbar || steps >= 3000 || pushups >= 20 || pullups >= 5 || chantier !== 'repos';
    const challengeHit = pushups >= Math.round(pushTarget * 0.5) || pullups >= Math.round(pullTarget * 0.5) || steps >= stepsTarget;

    if (highBody && nutCount >= 4 && projectOk && reading && challengeHit) return 'boss';
    if (medBody && nutCount >= 3 && (projectOk || reading)) return 'standard';
    if (minBody || nutCount >= 2 || reading || projectOk) return 'minimum';
    return 'zero';
  }

  function computeStats(stateObj, windowDays, refDateStr) {
    const st = stateObj || getState();
    const totalDays = Math.max(1, Math.round(Number(windowDays) || 14));
    const endDate = String(refDateStr || todayDateStr());
    const days = (st && st.days) || {};
    const prof = (st && st.profile) || DEFAULT_PROFILE;

    const dateKeys = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      dateKeys.push(shiftDateStr(endDate, -i));
    }

    let activeDays = 0;
    let loggedDays = 0;
    let sleepSum = 0, sleepN = 0;
    let weightSum = 0, weightN = 0;
    let latestWeight = null;
    let latestWaist = null;
    let totalPushups = 0;
    let totalPullups = 0;
    let totalWorkouts = 0;
    let totalFocusMin = 0;
    let waterSum = 0, waterN = 0;
    let cleanNutritionDays = 0;
    let stepsSum = 0, stepsN = 0;
    let lumbarDays = 0;
    let projectDays = 0;
    let readingDays = 0;
    let cafSum = 0, cafN = 0;

    for (let i = 0; i < dateKeys.length; i++) {
      const d = days[dateKeys[i]];
      if (!d || typeof d !== 'object') continue;
      loggedDays++;

      const lvl = String(getFieldVal(d, 'dayLevel', computeAutoDayLevel(d, prof)) || 'zero').toLowerCase();
      if (lvl === 'minimum' || lvl === 'standard' || lvl === 'boss') activeDays++;

      const sl = getFieldVal(d, 'sleepHours', null);
      if (typeof sl === 'number' && Number.isFinite(sl) && sl > 0) {
        sleepSum += sl;
        sleepN++;
      }

      const wt = getFieldVal(d, 'weightKg', null);
      if (typeof wt === 'number' && Number.isFinite(wt) && wt > 0) {
        weightSum += wt;
        weightN++;
        latestWeight = Math.round(wt * 10) / 10;
      }

      const ws = getFieldVal(d, 'waistCm', null);
      if (typeof ws === 'number' && Number.isFinite(ws) && ws > 0) {
        latestWaist = Math.round(ws * 10) / 10;
      }

      const pu = Number(getFieldVal(d, 'pushups', 0)) || 0;
      if (pu > 0) totalPushups += pu;

      const pl = Number(getFieldVal(d, 'pullups', 0)) || 0;
      if (pl > 0) totalPullups += pl;

      const wk = String(getFieldVal(d, 'workout', 'non') || 'non').toLowerCase();
      if (wk === 'mobilite' || wk === 'adapte' || wk === 'complet') totalWorkouts++;

      const fm = Number(getFieldVal(d, 'focusMinutes', 0)) || 0;
      if (fm > 0) totalFocusMin += fm;

      const wm = Number(getFieldVal(d, 'waterMl', 0)) || 0;
      if (wm > 0) {
        waterSum += wm;
        waterN++;
      }

      const stp = Number(getFieldVal(d, 'steps', 0)) || 0;
      if (stp > 0) {
        stepsSum += stp;
        stepsN++;
      }

      const caf = getFieldVal(d, 'caffeineCups', null);
      if (typeof caf === 'number' && Number.isFinite(caf) && caf >= 0) {
        cafSum += caf;
        cafN++;
      }

      let nutOk = 0;
      for (let n = 0; n < NUTRITION_KEYS.length; n++) {
        if (getNutVal(d, NUTRITION_KEYS[n])) nutOk++;
      }
      if (nutOk >= 4) cleanNutritionDays++;

      if (getFieldVal(d, 'lumbarPrehab', false)) lumbarDays++;
      if (getFieldVal(d, 'projectDone', false) || fm >= 20) projectDays++;
      if (getFieldVal(d, 'readingOrAudio', false)) readingDays++;
    }

    // Fallback latestWeight & latestWaist across full history if absent in sliding window
    const allSortedDates = Object.keys(days).sort(compareStr);
    if (latestWeight === null || latestWaist === null) {
      for (let i = allSortedDates.length - 1; i >= 0; i--) {
        const dk = allSortedDates[i];
        if (dk > endDate) continue;
        const d = days[dk];
        if (latestWeight === null) {
          const wt = getFieldVal(d, 'weightKg', null);
          if (typeof wt === 'number' && Number.isFinite(wt) && wt > 0) {
            latestWeight = Math.round(wt * 10) / 10;
          }
        }
        if (latestWaist === null) {
          const ws = getFieldVal(d, 'waistCm', null);
          if (typeof ws === 'number' && Number.isFinite(ws) && ws > 0) {
            latestWaist = Math.round(ws * 10) / 10;
          }
        }
        if (latestWeight !== null && latestWaist !== null) break;
      }
    }

    // Compute currentStreakNoDoubleZero (days back from endDate without two consecutive 'zero' days)
    let currentStreakNoDoubleZero = 0;
    const earliestLogged = allSortedDates.length ? allSortedDates[0] : null;
    if (earliestLogged && earliestLogged <= endDate) {
      const todayObj = days[endDate];
      const todayLvl = todayObj ? String(getFieldVal(todayObj, 'dayLevel', computeAutoDayLevel(todayObj, prof)) || 'zero').toLowerCase() : null;
      // If today has not been logged at all yet, start checking from yesterday so morning doesn't falsely break streak
      let cursor = (todayLvl === null) ? shiftDateStr(endDate, -1) : endDate;
      let consecutiveZeros = 0;
      let guard = 0;
      while (cursor >= earliestLogged && guard < 400) {
        const d = days[cursor];
        const lvl = d ? String(getFieldVal(d, 'dayLevel', computeAutoDayLevel(d, prof)) || 'zero').toLowerCase() : 'zero';
        if (lvl === 'zero') {
          consecutiveZeros++;
          if (consecutiveZeros >= 2) {
            // Subtract the first trailing zero from the streak because it formed a double-zero
            currentStreakNoDoubleZero = Math.max(0, currentStreakNoDoubleZero - 1);
            break;
          }
          currentStreakNoDoubleZero++;
        } else {
          consecutiveZeros = 0;
          currentStreakNoDoubleZero++;
        }
        cursor = shiftDateStr(cursor, -1);
        guard++;
      }
    }

    const yestObj = days[shiftDateStr(endDate, -1)];
    const yestLvl = yestObj ? String(getFieldVal(yestObj, 'dayLevel', computeAutoDayLevel(yestObj, prof)) || 'zero') : 'zero';
    const curObj = days[endDate];
    const curLvl = curObj ? String(getFieldVal(curObj, 'dayLevel', computeAutoDayLevel(curObj, prof)) || 'zero') : 'zero';

    return {
      activeDays: activeDays,
      totalDays: totalDays,
      loggedDays: loggedDays,
      consistencyPct: Math.round((activeDays / totalDays) * 100),
      avgSleep: sleepN ? Math.round((sleepSum / sleepN) * 10) / 10 : null,
      avgWeight: weightN ? Math.round((weightSum / weightN) * 10) / 10 : null,
      latestWeight: latestWeight,
      latestWaist: latestWaist,
      totalPushups: totalPushups,
      totalPullups: totalPullups,
      totalWorkouts: totalWorkouts,
      totalFocusMin: totalFocusMin,
      totalWaterAvg: waterN ? Math.round(waterSum / waterN) : null,
      cleanNutritionDays: cleanNutritionDays,
      currentStreakNoDoubleZero: currentStreakNoDoubleZero,
      // Bonus stats for analytics / coach engine
      avgSteps: stepsN ? Math.round(stepsSum / stepsN) : null,
      avgCaffeine: cafN ? Math.round((cafSum / cafN) * 10) / 10 : null,
      lumbarDays: lumbarDays,
      projectDays: projectDays,
      readingDays: readingDays,
      reboundAlert: Boolean(yestObj && yestLvl === 'zero' && curLvl === 'zero')
    };
  }

  /* ========================================================================
     REACTIVE STORE, LOCAL STORAGE & PREFS
     ======================================================================== */
  let _state = null;
  let _syncCfg = null;
  let _prefs = null;
  const _listeners = new Set();
  let _syncInFlight = false;
  let _pushTimer = null;
  let _lastAutoPullAt = 0;

  function loadPrefs() {
    const def = { theme: 'auto', manualLevelDates: {} };
    if (!hasLocalStorage()) {
      _prefs = def;
      return _prefs;
    }
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        _prefs = Object.assign(def, parsed);
        if (!_prefs.manualLevelDates || typeof _prefs.manualLevelDates !== 'object') {
          _prefs.manualLevelDates = {};
        }
        return _prefs;
      }
    } catch (e) {}
    _prefs = def;
    return _prefs;
  }

  function savePrefs(patch) {
    const cur = _prefs || loadPrefs();
    if (patch && typeof patch === 'object') {
      Object.assign(cur, patch);
    }
    _prefs = cur;
    if (hasLocalStorage()) {
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(_prefs)); } catch (e) {}
    }
    return _prefs;
  }

  function loadState() {
    if (!hasLocalStorage()) {
      _state = defaultState();
      return _state;
    }
    try {
      const rawV2 = localStorage.getItem(STORAGE_KEY);
      const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (rawV2) {
        const parsedV2 = JSON.parse(rawV2);
        _state = normalizeCoachData(parsedV2);
        return _state;
      }
      if (rawV1) {
        // Seamless v1 -> v2 migration
        const parsedV1 = JSON.parse(rawV1);
        _state = normalizeCoachData(parsedV1);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(_state)); } catch (e) {}
        return _state;
      }
    } catch (e) {}
    _state = defaultState();
    return _state;
  }

  function getState() {
    if (!_state) loadState();
    return _state;
  }

  function notify(meta) {
    const st = getState();
    _listeners.forEach((fn) => {
      try {
        fn(st, meta || { type: 'state' });
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error('[CoachStore] subscriber error:', err);
        }
      }
    });
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    _listeners.add(fn);
    return function unsubscribe() {
      _listeners.delete(fn);
    };
  }

  function saveState(nextState, opts) {
    const options = opts || {};
    if (nextState && typeof nextState === 'object') {
      _state = normalizeCoachData(nextState);
    } else if (!_state) {
      _state = defaultState();
    }
    if (!options.skipTimestamp) {
      _state.updatedAt = maxIso(_state.updatedAt, nowIso());
    }
    if (hasLocalStorage()) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(_state)); } catch (e) {}
    }

    const cfg = loadSyncConfig();
    if (!options.skipSync && cfg.enabled && cfg.token && cfg.gistId) {
      cfg.dirty = true;
      cfg.status = 'dirty';
      saveSyncConfig(cfg, { silent: true });
      scheduleSyncPush();
    }

    if (!options.silent) {
      notify({ type: options.eventType || 'state' });
    }
    return _state;
  }

  /* ========================================================================
     ATOMIC MUTATIONS
     ======================================================================== */
  function ensureDayMutable(dateStr) {
    const st = getState();
    const ds = String(dateStr || todayDateStr());
    if (!st.days || typeof st.days !== 'object') st.days = {};
    if (!st.days[ds] || typeof st.days[ds] !== 'object') {
      st.days[ds] = emptyDay(ds);
    }
    return st.days[ds];
  }

  function maybeAutoUpdateDayLevel(ds, day, ts) {
    const prefs = _prefs || loadPrefs();
    if (prefs.manualLevelDates && prefs.manualLevelDates[ds]) return;
    const autoLvl = computeAutoDayLevel(day, getState().profile);
    const curLvl = getFieldVal(day, 'dayLevel', null);
    if (curLvl !== autoLvl) {
      day.dayLevel = { value: autoLvl, updatedAt: ts };
    }
  }

  function maybeUpdatePrIfHigher(prKey, candidateVal, dateStr, ts) {
    const st = getState();
    if (!st.prs || typeof st.prs !== 'object') st.prs = {};
    const num = Number(candidateVal);
    if (!Number.isFinite(num) || num <= 0) return false;
    const cur = st.prs[prKey];
    if (!cur || num > Number(cur.value || 0)) {
      st.prs[prKey] = { value: num, date: String(dateStr || todayDateStr()), updatedAt: ts };
      return true;
    }
    return false;
  }

  function setDayField(dateStr, field, value, opts) {
    const ds = String(dateStr || todayDateStr());
    const ts = nowIso();
    const day = ensureDayMutable(ds);
    day[field] = { value: value, updatedAt: ts };
    day.updatedAt = maxIso(day.updatedAt, ts);

    const prefs = _prefs || loadPrefs();
    if (field === 'dayLevel') {
      if (opts && opts.resetAuto) {
        delete prefs.manualLevelDates[ds];
        savePrefs(prefs);
        const autoLvl = computeAutoDayLevel(day, getState().profile);
        day.dayLevel = { value: autoLvl, updatedAt: ts };
      } else if (!opts || opts.manual !== false) {
        prefs.manualLevelDates[ds] = true;
        savePrefs(prefs);
      }
    } else {
      maybeAutoUpdateDayLevel(ds, day, ts);
    }

    if (field === 'pushups') maybeUpdatePrIfHigher('max_pushups_day', value, ds, ts);
    if (field === 'pullups') maybeUpdatePrIfHigher('max_pullups_day', value, ds, ts);

    saveState(null, { eventType: 'day:' + field });
    return day;
  }

  function incDayField(dateStr, field, delta, min, max) {
    const ds = String(dateStr || todayDateStr());
    const minVal = (typeof min === 'number') ? min : 0;
    const maxVal = (typeof max === 'number') ? max : 99999;
    const day = getDay(getState(), ds);
    const cur = Number(getFieldVal(day, field, 0)) || 0;
    const rawNext = cur + Number(delta || 0);
    const clamped = Math.min(maxVal, Math.max(minVal, rawNext));
    const rounded = Number.isInteger(delta) && Number.isInteger(cur)
      ? Math.round(clamped)
      : Math.round(clamped * 100) / 100;
    setDayField(ds, field, rounded);
    return rounded;
  }

  function setNutritionRule(dateStr, key, boolVal) {
    if (NUTRITION_KEYS.indexOf(key) === -1) return null;
    const ds = String(dateStr || todayDateStr());
    const ts = nowIso();
    const day = ensureDayMutable(ds);
    if (!day.nutritionRules || typeof day.nutritionRules !== 'object') {
      day.nutritionRules = {};
    }
    day.nutritionRules[key] = { value: Boolean(boolVal), updatedAt: ts };
    day.updatedAt = maxIso(day.updatedAt, ts);
    maybeAutoUpdateDayLevel(ds, day, ts);
    saveState(null, { eventType: 'nutrition:' + key });
    return day.nutritionRules[key];
  }

  function setSupplement(dateStr, key, boolVal) {
    if (SUPPLEMENT_KEYS.indexOf(key) === -1) return null;
    const ds = String(dateStr || todayDateStr());
    const ts = nowIso();
    const day = ensureDayMutable(ds);
    if (!day.supplements || typeof day.supplements !== 'object') {
      day.supplements = {};
    }
    day.supplements[key] = { value: Boolean(boolVal), updatedAt: ts };
    day.updatedAt = maxIso(day.updatedAt, ts);
    saveState(null, { eventType: 'supplement:' + key });
    return day.supplements[key];
  }

  function updateProfile(patch) {
    if (!patch || typeof patch !== 'object') return getState().profile;
    const st = getState();
    const ts = nowIso();
    const nextProf = Object.assign({}, DEFAULT_PROFILE, st.profile || {}, deepClone(patch));
    nextProf.updatedAt = ts;
    st.profile = nextProf;
    saveState(null, { eventType: 'profile' });
    return st.profile;
  }

  function addJournalEntry(text, kind, dateStr, source) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const st = getState();
    const ts = nowIso();
    const ds = String(dateStr || todayDateStr());
    const src = (source === 'telegram' || source === 'coach' || source === 'pwa') ? source : 'pwa';
    const knd = String(kind || 'note');
    const entry = {
      id: `${ts}-${src.slice(0, 2)}-${shortUid()}`,
      ts: ts,
      date: ds,
      source: src,
      kind: knd,
      text: clean.slice(0, 400)
    };
    if (!Array.isArray(st.journal)) st.journal = [];
    st.journal.push(entry);
    st.journal.sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id));
    if (st.journal.length > MAX_JOURNAL_ENTRIES) {
      st.journal = st.journal.slice(-MAX_JOURNAL_ENTRIES);
    }
    saveState(null, { eventType: 'journal' });
    return entry;
  }

  function updatePr(key, value, dateStr) {
    const k = String(key || '').trim();
    const num = Number(value);
    if (!k || !Number.isFinite(num) || num < 0) return null;
    const st = getState();
    const ts = nowIso();
    const ds = String(dateStr || todayDateStr());
    if (!st.prs || typeof st.prs !== 'object') st.prs = {};
    st.prs[k] = { value: num, date: ds, updatedAt: ts };
    saveState(null, { eventType: 'pr:' + k });
    return st.prs[k];
  }

  function addWorkoutLog(logObj) {
    if (!logObj || typeof logObj !== 'object') return null;
    const st = getState();
    const ts = tsStr(logObj.ts) || nowIso();
    const ds = String(logObj.date || todayDateStr());
    const normalized = normalizeWorkoutLog(Object.assign({}, logObj, {
      id: String(logObj.id || '').trim() || `wk-${ts}-${shortUid()}`,
      ts: ts,
      date: ds,
      tier: logObj.tier || (st.profile && st.profile.equipmentTier) || 'bar'
    }));

    if (!Array.isArray(st.workoutLogs)) st.workoutLogs = [];
    const idx = st.workoutLogs.findIndex((w) => w.id === normalized.id);
    if (idx >= 0) st.workoutLogs[idx] = normalized;
    else st.workoutLogs.push(normalized);
    st.workoutLogs.sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id));
    if (st.workoutLogs.length > MAX_WORKOUT_LOGS) {
      st.workoutLogs = st.workoutLogs.slice(-MAX_WORKOUT_LOGS);
    }

    // Auto-update days[date]
    const day = ensureDayMutable(ds);
    const modeLow = String(normalized.mode || 'green').toLowerCase();
    const wkVal = (modeLow === 'red' || modeLow === 'rouge')
      ? 'mobilite'
      : ((modeLow === 'orange' || modeLow === 'adapte') ? 'adapte' : 'complet');
    const prevWk = String(getFieldVal(day, 'workout', 'non') || 'non').toLowerCase();
    if (prevWk !== 'complet' || wkVal === 'complet') {
      day.workout = { value: wkVal, updatedAt: ts };
    }
    if (normalized.workoutType) {
      day.workoutType = { value: normalized.workoutType, updatedAt: ts };
    }

    // Infer pushups/pullups & set PRs from explicit counts or exercises list
    let addedPushups = Number(logObj.pushups) || 0;
    let addedPullups = Number(logObj.pullups) || 0;
    let bestPushSet = Number(logObj.maxPushupsSet) || 0;
    let bestPullSet = Number(logObj.maxPullupsSet) || 0;
    let bestHangSec = Number(logObj.deadHangSec) || 0;

    if (addedPushups === 0 && addedPullups === 0 && Array.isArray(normalized.exercises)) {
      for (let i = 0; i < normalized.exercises.length; i++) {
        const ex = normalized.exercises[i];
        const nm = String(ex.name || '').toLowerCase();
        const repsTotal = (Number(ex.sets) || 0) * (Number(ex.reps) || 0);
        if (/pompe|push-?up/.test(nm)) {
          addedPushups += repsTotal;
          if (Number(ex.reps) > bestPushSet) bestPushSet = Number(ex.reps);
        } else if (/traction|pull-?up|chin-?up/.test(nm) && !/australienne/.test(nm)) {
          addedPullups += repsTotal;
          if (Number(ex.reps) > bestPullSet) bestPullSet = Number(ex.reps);
        } else if (/dead\s*hang|suspension/.test(nm)) {
          if (Number(ex.reps) > bestHangSec) bestHangSec = Number(ex.reps);
        }
      }
    }

    const brokenPrs = [];
    if (addedPushups > 0) {
      const nextPu = (Number(getFieldVal(day, 'pushups', 0)) || 0) + addedPushups;
      day.pushups = { value: nextPu, updatedAt: ts };
      if (maybeUpdatePrIfHigher('max_pushups_day', nextPu, ds, ts)) brokenPrs.push('max_pushups_day');
    }
    if (addedPullups > 0) {
      const nextPl = (Number(getFieldVal(day, 'pullups', 0)) || 0) + addedPullups;
      day.pullups = { value: nextPl, updatedAt: ts };
      if (maybeUpdatePrIfHigher('max_pullups_day', nextPl, ds, ts)) brokenPrs.push('max_pullups_day');
    }
    if (bestPushSet > 0 && maybeUpdatePrIfHigher('max_pushups_set', bestPushSet, ds, ts)) {
      brokenPrs.push('max_pushups_set');
    }
    if (bestPullSet > 0 && maybeUpdatePrIfHigher('max_pullups_set', bestPullSet, ds, ts)) {
      brokenPrs.push('max_pullups_set');
    }
    if (bestHangSec > 0 && maybeUpdatePrIfHigher('dead_hang_sec', bestHangSec, ds, ts)) {
      brokenPrs.push('dead_hang_sec');
    }

    day.updatedAt = maxIso(day.updatedAt, ts);
    maybeAutoUpdateDayLevel(ds, day, ts);

    // Append concise workout journal entry
    const summaryParts = [
      `Séance ${normalized.workoutType || wkVal} (${normalized.mode}/${normalized.tier})`,
      normalized.durationMin ? `${normalized.durationMin} min` : '',
      normalized.totalReps ? `${normalized.totalReps} reps` : '',
      addedPushups ? `+${addedPushups} pompes` : '',
      addedPullups ? `+${addedPullups} tractions` : '',
      normalized.note ? `— ${normalized.note}` : ''
    ].filter(Boolean);
    if (!Array.isArray(st.journal)) st.journal = [];
    st.journal.push({
      id: `${ts}-pw-${shortUid()}`,
      ts: ts,
      date: ds,
      source: 'pwa',
      kind: 'workout',
      text: summaryParts.join(' · ').slice(0, 400)
    });
    if (st.journal.length > MAX_JOURNAL_ENTRIES) {
      st.journal = st.journal.slice(-MAX_JOURNAL_ENTRIES);
    }

    saveState(null, { eventType: 'workoutLog' });
    return { log: normalized, brokenPrs: brokenPrs };
  }

  function upsertBook(bookObj) {
    if (!bookObj || typeof bookObj !== 'object') return null;
    const st = getState();
    const ts = nowIso();
    if (!Array.isArray(st.books)) st.books = [];
    const id = String(bookObj.id || '').trim() || `book-${ts}-${shortUid()}`;
    const existing = st.books.find((b) => b.id === id) || {};
    const merged = normalizeBook(Object.assign({}, existing, bookObj, { id: id, updatedAt: ts }));
    if (merged.progressPct >= 100 && bookObj.status === undefined) {
      merged.status = 'done';
    } else if (merged.progressPct > 0 && merged.status === 'queued' && bookObj.status === undefined) {
      merged.status = 'active';
    }
    const idx = st.books.findIndex((b) => b.id === id);
    if (idx >= 0) st.books[idx] = merged;
    else st.books.push(merged);
    st.books.sort((a, b) => compareStr(a.id, b.id));
    saveState(null, { eventType: 'books' });
    return merged;
  }

  function deleteBook(id) {
    const bid = String(id || '').trim();
    if (!bid) return false;
    const st = getState();
    if (!Array.isArray(st.books)) return false;
    const before = st.books.length;
    st.books = st.books.filter((b) => b.id !== bid);
    if (st.books.length !== before) {
      saveState(null, { eventType: 'books' });
      return true;
    }
    return false;
  }

  function addIdea(text, category) {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const st = getState();
    const ts = nowIso();
    const idea = normalizeIdea({
      id: `idea-${ts}-${shortUid()}`,
      text: clean.slice(0, 240),
      category: category || 'cash',
      archived: false,
      ts: ts,
      updatedAt: ts
    });
    if (!Array.isArray(st.ideaParking)) st.ideaParking = [];
    st.ideaParking.push(idea);
    st.ideaParking.sort((a, b) => compareStr(tsStr(a.ts), tsStr(b.ts)) || compareStr(a.id, b.id));
    if (st.ideaParking.length > MAX_IDEAS) {
      st.ideaParking = st.ideaParking.slice(-MAX_IDEAS);
    }
    saveState(null, { eventType: 'ideas' });
    return idea;
  }

  function toggleArchiveIdea(id) {
    const iid = String(id || '').trim();
    if (!iid) return null;
    const st = getState();
    if (!Array.isArray(st.ideaParking)) return null;
    const target = st.ideaParking.find((x) => x.id === iid);
    if (!target) return null;
    target.archived = !target.archived;
    target.updatedAt = nowIso();
    saveState(null, { eventType: 'ideas' });
    return target;
  }

  function saveWeeklyReview(weekKey, reviewObj) {
    const wk = String(weekKey || isoWeekKey(todayDateStr())).trim();
    const st = getState();
    const ts = nowIso();
    if (!st.weeklyReviews || typeof st.weeklyReviews !== 'object') st.weeklyReviews = {};
    const prev = st.weeklyReviews[wk] || {};
    st.weeklyReviews[wk] = Object.assign({}, prev, deepClone(reviewObj || {}), {
      week: wk,
      updatedAt: ts
    });
    saveState(null, { eventType: 'weeklyReview' });
    return st.weeklyReviews[wk];
  }

  /* ========================================================================
     GITHUB GIST SYNC & #sync= PAIRING (100% v1 COMPATIBLE)
     ======================================================================== */
  function defaultSyncConfig() {
    return {
      token: '',
      gistId: '',
      filename: GIST_FILENAME,
      enabled: false,
      lastSyncAt: '',
      dirty: false,
      status: 'idle',
      lastError: ''
    };
  }

  function loadSyncConfig() {
    if (_syncCfg) return _syncCfg;
    const def = defaultSyncConfig();
    if (hasLocalStorage()) {
      try {
        const raw = localStorage.getItem(SYNC_KEY);
        if (raw) _syncCfg = Object.assign(def, JSON.parse(raw));
      } catch (e) {}
    }
    if (!_syncCfg) _syncCfg = def;
    return _syncCfg;
  }

  function saveSyncConfig(cfg, opts) {
    const cur = Object.assign(defaultSyncConfig(), _syncCfg || {}, cfg || {});
    cur.token = String(cur.token || '').trim();
    cur.gistId = String(cur.gistId || '').trim();
    cur.filename = String(cur.filename || GIST_FILENAME).trim() || GIST_FILENAME;
    _syncCfg = cur;
    if (hasLocalStorage()) {
      try { localStorage.setItem(SYNC_KEY, JSON.stringify(_syncCfg)); } catch (e) {}
    }
    if (!opts || !opts.silent) notify({ type: 'sync' });
    return _syncCfg;
  }

  function clearSyncConfig() {
    clearTimeout(_pushTimer);
    _syncCfg = defaultSyncConfig();
    if (hasLocalStorage()) {
      try { localStorage.removeItem(SYNC_KEY); } catch (e) {}
    }
    notify({ type: 'sync' });
    return _syncCfg;
  }

  function getSyncStatus() {
    const cfg = loadSyncConfig();
    const online = (typeof navigator !== 'undefined' && navigator.onLine === false) ? false : true;
    return {
      enabled: Boolean(cfg.enabled && cfg.token && cfg.gistId),
      status: !online ? (cfg.dirty ? 'dirty' : 'offline') : (cfg.status || 'idle'),
      dirty: Boolean(cfg.dirty),
      lastSyncAt: cfg.lastSyncAt || '',
      lastError: cfg.lastError || '',
      gistId: cfg.gistId || '',
      filename: cfg.filename || GIST_FILENAME,
      online: online
    };
  }

  function gistHeaders(token) {
    return {
      'Accept': 'application/vnd.github+json',
      'Authorization': 'Bearer ' + String(token || '').trim(),
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }

  async function readGistPayload(gist, filename) {
    const fname = filename || GIST_FILENAME;
    const files = gist && gist.files;
    const file = files ? (files[fname] || files[GIST_FILENAME]) : null;
    if (!file) return null;
    let content = file.content;
    if (file.truncated && file.raw_url) {
      const r = await fetch(file.raw_url, { cache: 'no-store' });
      if (!r.ok) throw new Error('Erreur lecture Gist (' + r.status + ')');
      content = await r.text();
    }
    if (!content) return null;
    const parsed = JSON.parse(content);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('JSON Gist invalide');
    }
    return parsed;
  }

  function scheduleSyncPush() {
    clearTimeout(_pushTimer);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const cfg = loadSyncConfig();
    if (!cfg.enabled || !cfg.token || !cfg.gistId) return;
    _pushTimer = setTimeout(function () {
      syncNow('push');
    }, 1800);
  }

  async function syncNow(reason) {
    const mode = String(reason || 'manual');
    const cfg = loadSyncConfig();
    if (!cfg.enabled || !cfg.token || !cfg.gistId) {
      return { ok: false, skipped: true, reason: 'unconfigured' };
    }
    if (_syncInFlight) {
      return { ok: false, skipped: true, reason: 'in_flight' };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      cfg.status = cfg.dirty ? 'dirty' : 'idle';
      saveSyncConfig(cfg);
      return { ok: false, skipped: true, reason: 'offline' };
    }

    _syncInFlight = true;
    cfg.status = 'syncing';
    cfg.lastError = '';
    saveSyncConfig(cfg);

    try {
      const fname = cfg.filename || GIST_FILENAME;
      const getRes = await fetch(GIST_API + '/' + encodeURIComponent(cfg.gistId), {
        headers: gistHeaders(cfg.token),
        cache: 'no-store'
      });
      if (!getRes.ok) throw new Error('GitHub HTTP ' + getRes.status);
      const gist = await getRes.json();
      const remoteRaw = await readGistPayload(gist, fname);

      const localNorm = normalizeCoachData(getState());
      const localJson = JSON.stringify(localNorm);
      const remoteNorm = remoteRaw ? normalizeCoachData(remoteRaw) : null;
      const remoteJson = remoteNorm ? JSON.stringify(remoteNorm) : '';
      const merged = remoteNorm ? mergeCoachData(localNorm, remoteNorm) : localNorm;
      const mergedJson = JSON.stringify(merged);

      _state = merged;
      saveState(_state, { skipSync: true, skipTimestamp: true, silent: true });

      const needsPush = mode === 'push' || cfg.dirty || !remoteNorm || mergedJson !== remoteJson;
      if (needsPush) {
        const patchRes = await fetch(GIST_API + '/' + encodeURIComponent(cfg.gistId), {
          method: 'PATCH',
          headers: gistHeaders(cfg.token),
          body: JSON.stringify({
            files: {
              [fname]: { content: JSON.stringify(_state, null, 2) }
            }
          })
        });
        if (!patchRes.ok) throw new Error('GitHub PATCH HTTP ' + patchRes.status);
      }

      cfg.dirty = false;
      cfg.status = 'ok';
      cfg.lastSyncAt = nowIso();
      cfg.lastError = '';
      saveSyncConfig(cfg, { silent: true });
      _syncInFlight = false;
      notify({ type: 'sync', changed: mergedJson !== localJson, pushed: needsPush, reason: mode });

      return {
        ok: true,
        changed: mergedJson !== localJson,
        pushed: needsPush,
        state: _state
      };
    } catch (err) {
      cfg.status = 'error';
      cfg.lastError = (err && err.message) ? err.message : 'Erreur réseau';
      saveSyncConfig(cfg, { silent: true });
      _syncInFlight = false;
      notify({ type: 'sync', error: cfg.lastError, reason: mode });
      return { ok: false, error: cfg.lastError };
    }
  }

  async function activateSync(tokenInput, gistIdInput) {
    const token = String(tokenInput || '').trim();
    let gistId = String(gistIdInput || '').trim();
    if (!token) throw new Error('Token GitHub requis (scope gist)');

    const cfg = saveSyncConfig({
      token: token,
      gistId: gistId,
      filename: GIST_FILENAME,
      status: 'syncing',
      lastError: ''
    });

    try {
      if (!gistId) {
        const listRes = await fetch(GIST_API + '?per_page=30', {
          headers: gistHeaders(token),
          cache: 'no-store'
        });
        if (!listRes.ok) throw new Error('Token refusé (HTTP ' + listRes.status + ')');
        const gists = await listRes.json();
        const existing = Array.isArray(gists) && gists.find((g) => g.files && g.files[GIST_FILENAME]);
        if (existing) {
          saveSyncConfig({ gistId: existing.id, enabled: true, status: 'syncing' });
          const res = await syncNow('manual');
          return Object.assign({ ok: true, created: false, gistId: existing.id }, res);
        }

        const createRes = await fetch(GIST_API, {
          method: 'POST',
          headers: gistHeaders(token),
          body: JSON.stringify({
            description: 'Coach 2027 — Données personnelles synchronisées (PWA ↔ Telegram)',
            public: false,
            files: {
              [GIST_FILENAME]: { content: JSON.stringify(getState(), null, 2) }
            }
          })
        });
        if (!createRes.ok) throw new Error('Création Gist refusée (HTTP ' + createRes.status + ')');
        const created = await createRes.json();
        saveSyncConfig({
          gistId: created.id,
          enabled: true,
          dirty: false,
          status: 'ok',
          lastSyncAt: nowIso(),
          lastError: ''
        });
        return { ok: true, created: true, gistId: created.id };
      }

      saveSyncConfig({ gistId: gistId, enabled: true, status: 'syncing' });
      const res = await syncNow('manual');
      return Object.assign({ ok: Boolean(res.ok), created: false, gistId: gistId }, res);
    } catch (err) {
      cfg.enabled = false;
      cfg.status = 'error';
      cfg.lastError = (err && err.message) ? err.message : 'Erreur de connexion';
      saveSyncConfig(cfg);
      return { ok: false, error: cfg.lastError };
    }
  }

  function buildPairingLink() {
    const cfg = loadSyncConfig();
    if (!cfg.token || !cfg.gistId) return '';
    const payloadObj = {
      token: cfg.token,
      gistId: cfg.gistId,
      filename: cfg.filename || GIST_FILENAME
    };
    const encoded = toBase64Url(JSON.stringify(payloadObj));
    const base = (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:'))
      ? (location.origin + location.pathname)
      : APP_PUBLIC_URL;
    return base + '#sync=' + encoded;
  }

  function consumeHashSync() {
    if (typeof location === 'undefined') return false;
    try {
      if (!location.hash || !location.hash.startsWith('#sync=')) return false;
      const encoded = location.hash.slice(6);
      const decoded = JSON.parse(fromBase64Url(encoded));
      const token = decoded && (decoded.token || decoded.t);
      const gistId = decoded && (decoded.gistId || decoded.g);
      const filename = (decoded && (decoded.filename || decoded.f)) || GIST_FILENAME;
      if (token && gistId) {
        saveSyncConfig({
          token: String(token).trim(),
          gistId: String(gistId).trim(),
          filename: String(filename).trim() || GIST_FILENAME,
          enabled: true,
          dirty: false,
          status: 'syncing',
          lastError: ''
        });
        if (typeof history !== 'undefined' && history.replaceState) {
          history.replaceState(null, '', location.pathname + location.search);
        } else {
          location.hash = '';
        }
        syncNow('pairing');
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* ========================================================================
     SAFE JSON EXPORT / IMPORT (ZERO TOKENS, ZERO PHOTOS)
     ======================================================================== */
  function exportJsonString() {
    const clean = normalizeCoachData(getState());
    return JSON.stringify(clean, null, 2);
  }

  function importJsonString(raw) {
    let parsed;
    try {
      parsed = JSON.parse(String(raw || ''));
    } catch (e) {
      throw new Error('JSON invalide : ' + e.message);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Format Coach 2027 invalide (objet JSON attendu)');
    }
    if (!parsed.days && !parsed.profile && !parsed.journal && !parsed.workoutLogs) {
      throw new Error('Ce fichier ne semble pas être un export Coach 2027');
    }
    const merged = mergeCoachData(getState(), parsed);
    saveState(merged, { eventType: 'import' });
    return { ok: true, state: merged };
  }

  /* ========================================================================
     AUTO-PULL LIFECYCLE LISTENERS (ONLINE / FOCUS / VISIBILITYCHANGE)
     ======================================================================== */
  function triggerThrottledPull(reason) {
    const cfg = loadSyncConfig();
    if (!cfg.enabled || !cfg.token || !cfg.gistId) return;
    const now = Date.now();
    if (reason !== 'online' && (now - _lastAutoPullAt) < 15000) return;
    _lastAutoPullAt = now;
    syncNow(reason);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', function () {
      triggerThrottledPull('online');
    });
    window.addEventListener('focus', function () {
      triggerThrottledPull('focus');
    });
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        triggerThrottledPull('visibility');
      }
    });
  }

  /* ========================================================================
     PUBLIC API — window.CoachStore
     ======================================================================== */
  const CoachStore = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    LEGACY_STORAGE_KEY: LEGACY_STORAGE_KEY,
    SYNC_KEY: SYNC_KEY,
    GIST_FILENAME: GIST_FILENAME,
    SCALAR_DAY_FIELDS: SCALAR_DAY_FIELDS,
    NUTRITION_KEYS: NUTRITION_KEYS,
    SUPPLEMENT_KEYS: SUPPLEMENT_KEYS,
    DEFAULT_PROFILE: DEFAULT_PROFILE,
    NUTRITION_META: NUTRITION_META,
    SUPPLEMENT_META: SUPPLEMENT_META,
    DEFAULT_BOOKS: DEFAULT_BOOKS,

    nowIso: nowIso,
    todayDateStr: todayDateStr,
    shiftDateStr: shiftDateStr,
    formatDateFr: formatDateFr,
    isoWeekKey: isoWeekKey,
    esc: esc,

    defaultState: defaultState,
    emptyDay: emptyDay,
    getDay: getDay,
    val: val,
    getFieldVal: getFieldVal,
    getNutVal: getNutVal,
    getSupVal: getSupVal,

    normalizeCoachData: normalizeCoachData,
    mergeCoachData: mergeCoachData,
    computeTrafficLight: computeTrafficLight,
    computeAutoDayLevel: computeAutoDayLevel,
    computeStats: computeStats,

    loadState: loadState,
    saveState: saveState,
    getState: getState,
    subscribe: subscribe,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,

    setDayField: setDayField,
    incDayField: incDayField,
    setNutritionRule: setNutritionRule,
    setSupplement: setSupplement,
    updateProfile: updateProfile,
    addJournalEntry: addJournalEntry,
    addWorkoutLog: addWorkoutLog,
    updatePr: updatePr,
    upsertBook: upsertBook,
    deleteBook: deleteBook,
    addIdea: addIdea,
    toggleArchiveIdea: toggleArchiveIdea,
    saveWeeklyReview: saveWeeklyReview,

    loadSyncConfig: loadSyncConfig,
    saveSyncConfig: saveSyncConfig,
    clearSyncConfig: clearSyncConfig,
    consumeHashSync: consumeHashSync,
    activateSync: activateSync,
    syncNow: syncNow,
    scheduleSyncPush: scheduleSyncPush,
    buildPairingLink: buildPairingLink,
    getSyncStatus: getSyncStatus,
    exportJsonString: exportJsonString,
    importJsonString: importJsonString
  };

  if (typeof root !== 'undefined') {
    root.CoachStore = CoachStore;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CoachStore;
  }
})(typeof window !== 'undefined' ? window : globalThis);
