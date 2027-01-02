/* ============================================================================
   Coach 2027 v2.0 — js/analytics.js (Onglet Progrès & Fierté)
   Vanilla JS · Zero dependencies · Zero build · iOS Safari PWA + Offline
   Exports: window.CoachAnalytics
   ============================================================================ */
(function () {
  'use strict';

  const PHOTO_DB_NAME = 'coach_2027_photos_v1';
  const PHOTO_DB_VERSION = 1;
  const PHOTO_STORE_NAME = 'photos';
  const PHOTO_MAX_WIDTH = 900;
  const PHOTO_MAX_BYTES = 250 * 1024;

  const NUTRITION_KEYS = ['protein', 'noJunk', 'noLiquidCal', 'cleanBreakfast', 'caffeineCutoff'];
  const SUPPLEMENT_KEYS = ['creatine', 'magnesium', 'glycine', 'omega3', 'multivit', 'theanine'];

  const COACH_SITUATIONS = [
    { id: 'crash14h', emoji: '😴', label: 'Coup de mou 14h' },
    { id: 'flemme', emoji: '🛋️', label: "J'ai la flemme" },
    { id: 'baby', emoji: '👶', label: 'Nuit hachée bébé' },
    { id: 'nutella', emoji: '🍫', label: 'Envie de Nutella/sucre' },
    { id: 'lumbar', emoji: '🦴', label: 'Mal aux lombaires' },
    { id: 'audit', emoji: '🔥', label: 'Audit cash de ma semaine' }
  ];

  const RANKS = [
    { minLevel: 15, title: 'Machine', icon: '🔥' },
    { minLevel: 11, title: 'Roc 2027', icon: '🪨' },
    { minLevel: 8, title: 'Athlète', icon: '⚡' },
    { minLevel: 5, title: 'Solide', icon: '🧱' },
    { minLevel: 3, title: 'Soldat', icon: '⚔️' },
    { minLevel: 1, title: 'Recrue', icon: '🪖' }
  ];

  const boundContainers = new WeakSet();

  const uiState = {
    containerEl: null,
    state: null,
    selectedDate: null,
    coachKey: 'audit',
    heatmapDate: null,
    weightWindow: 30,
    journalFilter: 'all',
    journalLimit: 20,
    photoStatus: 'idle', // idle | loading | ready | unavailable | error
    photoError: '',
    photos: [],
    compareA: '',
    compareB: '',
    confirmDeleteId: '',
    uploadingPhoto: false
  };

  /* --------------------------------------------------------------------------
     Safe Store & UI Helpers (zero circular assumptions)
     -------------------------------------------------------------------------- */
  function esc(str) {
    if (window.CoachStore && typeof window.CoachStore.esc === 'function') {
      return window.CoachStore.esc(str);
    }
    if (window.CoachUI && typeof window.CoachUI.esc === 'function') {
      return window.CoachUI.esc(str);
    }
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function val(field, fallback) {
    if (window.CoachStore && typeof window.CoachStore.val === 'function') {
      return window.CoachStore.val(field, fallback);
    }
    if (field === undefined || field === null) return fallback;
    if (typeof field === 'object' && Object.prototype.hasOwnProperty.call(field, 'value')) {
      return field.value === undefined || field.value === null ? fallback : field.value;
    }
    return field;
  }

  function todayDateStr() {
    if (window.CoachStore && typeof window.CoachStore.todayDateStr === 'function') {
      return window.CoachStore.todayDateStr();
    }
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Paris',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(new Date());
      const map = {};
      parts.forEach((p) => { map[p.type] = p.value; });
      return `${map.year}-${map.month}-${map.day}`;
    } catch (_) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function shiftDateStr(dateStr, deltaDays) {
    if (window.CoachStore && typeof window.CoachStore.shiftDateStr === 'function') {
      return window.CoachStore.shiftDateStr(dateStr, deltaDays);
    }
    const p = String(dateStr || todayDateStr()).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
    d.setUTCDate(d.getUTCDate() + deltaDays);
    return d.toISOString().slice(0, 10);
  }

  function isoWeekKey(dateStr) {
    if (window.CoachStore && typeof window.CoachStore.isoWeekKey === 'function') {
      return window.CoachStore.isoWeekKey(dateStr);
    }
    const p = String(dateStr || todayDateStr()).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const wk = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(wk).padStart(2, '0')}`;
  }

  function getDay(state, dateStr) {
    if (!state || !state.days || !dateStr) return null;
    return state.days[dateStr] || null;
  }

  function getNutCount(day) {
    if (!day || !day.nutritionRules || typeof day.nutritionRules !== 'object') return 0;
    let c = 0;
    for (let i = 0; i < NUTRITION_KEYS.length; i++) {
      if (Boolean(val(day.nutritionRules[NUTRITION_KEYS[i]], false))) c++;
    }
    return c;
  }

  function getNutRule(day, key) {
    if (!day || !day.nutritionRules) return false;
    return Boolean(val(day.nutritionRules[key], false));
  }

  function getSuppCount(day) {
    if (!day || !day.supplements || typeof day.supplements !== 'object') return 0;
    let c = 0;
    for (let i = 0; i < SUPPLEMENT_KEYS.length; i++) {
      if (Boolean(val(day.supplements[SUPPLEMENT_KEYS[i]], false))) c++;
    }
    return c;
  }

  function computeDayLevel(day) {
    if (!day) return 'zero';
    const explicit = val(day.dayLevel, null);
    if (explicit && ['zero', 'minimum', 'standard', 'boss'].includes(explicit)) {
      return explicit;
    }
    if (window.CoachStore && typeof window.CoachStore.computeAutoDayLevel === 'function') {
      return window.CoachStore.computeAutoDayLevel(day);
    }
    const workout = val(day.workout, 'non');
    const lumbar = Boolean(val(day.lumbarPrehab, false));
    const pushups = Number(val(day.pushups, 0)) || 0;
    const pullups = Number(val(day.pullups, 0)) || 0;
    const steps = Number(val(day.steps, 0)) || 0;
    const reading = Boolean(val(day.readingOrAudio, false));
    const project = Boolean(val(day.projectDone, false));
    const focusMin = Number(val(day.focusMinutes, 0)) || 0;
    const nut = getNutCount(day);

    const hasWorkout = workout === 'complet' || workout === 'adapte';
    if (hasWorkout && nut >= 4 && (project || focusMin >= 25) && (lumbar || reading)) return 'boss';
    if (hasWorkout || nut >= 4 || (pushups >= 30 && steps >= 5000) || (project && nut >= 3)) return 'standard';
    if (workout === 'mobilite' || lumbar || pushups > 0 || pullups > 0 || steps >= 3000 || nut >= 2 || reading || project || focusMin > 0) return 'minimum';
    return 'zero';
  }

  function isDayLogged(day) {
    if (!day || typeof day !== 'object') return false;
    if (computeDayLevel(day) !== 'zero') return true;
    if (val(day.sleepHours, null) !== null) return true;
    if (val(day.weightKg, null) !== null) return true;
    if (val(day.waistCm, null) !== null) return true;
    if ((Number(val(day.waterMl, 0)) || 0) > 0) return true;
    if ((Number(val(day.caffeineCups, 0)) || 0) > 0) return true;
    if ((Number(val(day.steps, 0)) || 0) > 0) return true;
    if (getNutCount(day) > 0 || getSuppCount(day) > 0) return true;
    if (String(val(day.prideNote, '') || '').trim()) return true;
    return false;
  }

  function toast(msg, kind) {
    if (window.CoachUI && typeof window.CoachUI.toast === 'function') {
      window.CoachUI.toast(msg, kind || 'info');
    }
  }

  function haptic() {
    if (window.CoachUI && typeof window.CoachUI.haptic === 'function') {
      window.CoachUI.haptic();
    } else {
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {}
    }
  }

  function formatDateFr(dateStr) {
    try {
      const p = String(dateStr).split('-').map(Number);
      const d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0));
      return new Intl.DateTimeFormat('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC'
      }).format(d);
    } catch (_) {
      return String(dateStr || '');
    }
  }

  function shortDate(dateStr) {
    if (!dateStr || dateStr.length < 10) return String(dateStr || '');
    return `${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}`;
  }

  function daysBetween(d1, d2) {
    try {
      const a = new Date(d1 + 'T12:00:00Z');
      const b = new Date(d2 + 'T12:00:00Z');
      return Math.round((b - a) / 86400000);
    } catch (_) {
      return 0;
    }
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  /* --------------------------------------------------------------------------
     Scoped Styles Injection (inherits CSS vars from styles.css with fallbacks)
     -------------------------------------------------------------------------- */
  function ensureStyles() {
    if (document.getElementById('coach-analytics-styles')) return;
    const style = document.createElement('style');
    style.id = 'coach-analytics-styles';
    style.textContent = `
      .ca-root { display: flex; flex-direction: column; gap: 12px; max-width: 100%; overflow-x: hidden; }
      .ca-rank-banner {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        padding: 12px; border-radius: var(--radius-sm, 12px);
        background: linear-gradient(135deg, rgba(16,185,129,0.14), rgba(56,189,248,0.10));
        border: 1px solid var(--green-border, rgba(16,185,129,0.35));
      }
      .ca-rank-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
      .ca-rank-icon {
        width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0;
        display: flex; align-items: center; justify-content: center; font-size: 22px;
        background: var(--surface, #1E2534); border: 1px solid var(--border-strong, rgba(255,255,255,0.16));
      }
      .ca-rank-name { font-size: 17px; font-weight: 800; line-height: 1.15; }
      .ca-rank-lvl { font-size: 12px; color: var(--fg-muted, #93A0B8); font-weight: 600; }
      .ca-xp-pill {
        font-size: 12px; font-weight: 800; padding: 5px 10px; border-radius: 999px;
        background: var(--surface, #1E2534); color: var(--green-bright, #34D399);
        border: 1px solid var(--green-border, rgba(16,185,129,0.35));
        white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums;
      }

      /* Coach Cash */
      .ca-coach-chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
      .ca-coach-chip {
        display: flex; align-items: center; gap: 6px; text-align: left;
        padding: 9px 10px; border-radius: var(--radius-sm, 11px);
        background: var(--surface, #1E2534); border: 1px solid var(--border, rgba(255,255,255,0.08));
        color: var(--fg, #F3F5F9); font-size: 12.5px; font-weight: 700; min-height: 40px;
      }
      .ca-coach-chip.active {
        background: var(--orange-soft, rgba(245,158,11,0.15));
        border-color: var(--orange-border, rgba(245,158,11,0.45));
        color: var(--orange-bright, #FBBF24);
      }
      .ca-coach-box {
        padding: 12px; border-radius: var(--radius-sm, 12px);
        background: var(--surface, #1E2534); border: 1px solid var(--border-strong, rgba(255,255,255,0.14));
        display: flex; flex-direction: column; gap: 9px;
      }
      .ca-coach-box.tone-green { border-color: var(--green-border, rgba(16,185,129,0.4)); background: var(--green-soft, rgba(16,185,129,0.09)); }
      .ca-coach-box.tone-orange { border-color: var(--orange-border, rgba(245,158,11,0.42)); background: var(--orange-soft, rgba(245,158,11,0.09)); }
      .ca-coach-box.tone-red { border-color: var(--red-border, rgba(239,68,68,0.42)); background: var(--red-soft, rgba(239,68,68,0.10)); }
      .ca-coach-headline { font-size: 14.5px; font-weight: 800; line-height: 1.3; }
      .ca-coach-body { font-size: 13px; line-height: 1.45; color: var(--fg, #F3F5F9); }
      .ca-coach-metrics { display: flex; flex-wrap: wrap; gap: 5px; }
      .ca-metric-tag {
        font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px;
        background: var(--card, #161B26); border: 1px solid var(--border, rgba(255,255,255,0.1));
        color: var(--fg-muted, #93A0B8); font-variant-numeric: tabular-nums;
      }
      .ca-coach-steps { margin: 0; padding-left: 17px; display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--fg, #F3F5F9); }

      /* 90-day Heatmap */
      .ca-hm-wrap { display: flex; align-items: flex-start; gap: 6px; width: 100%; overflow-x: auto; padding-bottom: 2px; }
      .ca-hm-days {
        display: grid; grid-template-rows: repeat(7, 15px); gap: 3px; flex-shrink: 0;
        font-size: 9px; font-weight: 700; color: var(--fg-dim, #66738B); align-items: center;
      }
      .ca-hm-grid {
        display: grid; grid-template-rows: repeat(7, 15px); grid-auto-flow: column;
        grid-auto-columns: minmax(15px, 1fr); gap: 3px; flex: 1; min-width: 240px;
      }
      .ca-hm-cell {
        width: 100%; height: 15px; border-radius: 3.5px; padding: 0;
        background: var(--surface, #1E2534); border: 1px solid var(--border, rgba(255,255,255,0.06));
        display: block; position: relative;
      }
      .ca-hm-cell.lv-zero { background: var(--surface, #1E2534); }
      .ca-hm-cell.lv-minimum { background: var(--orange, #F59E0B); border-color: transparent; opacity: 0.88; }
      .ca-hm-cell.lv-standard { background: var(--green, #10B981); border-color: transparent; }
      .ca-hm-cell.lv-boss { background: var(--purple, #A855F7); border-color: transparent; }
      .ca-hm-cell.lv-pad { background: transparent; border-color: transparent; pointer-events: none; }
      .ca-hm-cell.selected { outline: 2px solid var(--fg, #F3F5F9); outline-offset: 1px; z-index: 2; }
      .ca-hm-cell.is-today { box-shadow: inset 0 0 0 1.5px rgba(255,255,255,0.7); }
      .ca-hm-legend { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--fg-muted, #93A0B8); }
      .ca-hm-legend-items { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .ca-dot-sq { display: inline-block; width: 10px; height: 10px; border-radius: 2.5px; margin-right: 3px; vertical-align: -1px; }
      .ca-hm-inspector {
        padding: 10px 12px; border-radius: var(--radius-sm, 11px);
        background: var(--surface, #1E2534); border: 1px solid var(--border, rgba(255,255,255,0.1));
        display: flex; flex-direction: column; gap: 7px;
      }

      /* Charts */
      .ca-svg-wrap { width: 100%; overflow: hidden; }
      .ca-svg { width: 100%; height: auto; display: block; }

      /* Badges */
      .ca-badge-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .ca-badge-card {
        padding: 10px; border-radius: var(--radius-sm, 11px);
        background: var(--surface, #1E2534); border: 1px solid var(--border, rgba(255,255,255,0.08));
        display: flex; flex-direction: column; gap: 4px; opacity: 0.68;
      }
      .ca-badge-card.unlocked {
        opacity: 1; background: var(--green-soft, rgba(16,185,129,0.11));
        border-color: var(--green-border, rgba(16,185,129,0.40));
      }
      .ca-badge-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .ca-badge-ico { font-size: 19px; line-height: 1; }
      .ca-badge-state { font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 999px; }
      .ca-badge-state.ok { background: var(--green, #10B981); color: #04120D; }
      .ca-badge-state.lock { background: var(--card, #161B26); color: var(--fg-muted, #93A0B8); }
      .ca-badge-title { font-size: 12.5px; font-weight: 800; line-height: 1.2; }
      .ca-badge-desc { font-size: 11px; color: var(--fg-muted, #93A0B8); line-height: 1.25; }
      .ca-badge-prog { font-size: 11px; font-weight: 700; color: var(--blue, #38BDF8); font-variant-numeric: tabular-nums; margin-top: auto; }
      .ca-badge-card.unlocked .ca-badge-prog { color: var(--green-bright, #34D399); }

      /* Body & Local Photo Vault */
      .ca-privacy-note {
        font-size: 11.5px; padding: 8px 10px; border-radius: var(--radius-sm, 10px);
        background: var(--blue-soft, rgba(56,189,248,0.12));
        border: 1px solid rgba(56,189,248,0.3); color: var(--fg, #F3F5F9);
      }
      .ca-photo-strip {
        display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px;
        -webkit-overflow-scrolling: touch;
      }
      .ca-photo-thumb {
        width: 98px; flex-shrink: 0; border-radius: 10px; overflow: hidden;
        background: var(--surface, #1E2534); border: 1px solid var(--border, rgba(255,255,255,0.1));
        display: flex; flex-direction: column;
      }
      .ca-photo-thumb img { width: 100%; height: 106px; object-fit: cover; display: block; background: #000; }
      .ca-photo-meta { padding: 5px 6px; font-size: 10.5px; line-height: 1.25; }
      .ca-photo-btns { display: flex; gap: 3px; padding: 0 5px 5px; }
      .ca-mini-btn {
        flex: 1; font-size: 10px; font-weight: 800; padding: 3px 4px; border-radius: 6px;
        background: var(--card, #161B26); border: 1px solid var(--border, rgba(255,255,255,0.12));
        color: var(--fg-muted, #93A0B8); text-align: center;
      }
      .ca-mini-btn.sel-a { background: var(--blue-soft, rgba(56,189,248,0.2)); color: var(--blue, #38BDF8); border-color: var(--blue, #38BDF8); }
      .ca-mini-btn.sel-b { background: var(--green-soft, rgba(16,185,129,0.2)); color: var(--green-bright, #34D399); border-color: var(--green, #10B981); }
      .ca-mini-btn.del { color: var(--red-bright, #F87171); flex: 0 0 auto; padding: 3px 6px; }
      .ca-compare-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .ca-compare-slot {
        border-radius: 11px; overflow: hidden;
        background: var(--surface, #1E2534); border: 1px solid var(--border-strong, rgba(255,255,255,0.14));
        display: flex; flex-direction: column;
      }
      .ca-compare-slot img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; background: #000; }
      .ca-compare-cap { padding: 7px 8px; font-size: 11px; display: flex; flex-direction: column; gap: 2px; }

      /* Journal */
      .ca-journal-item {
        padding: 9px 11px; border-radius: var(--radius-sm, 11px);
        background: var(--surface, #1E2534); border: 1px solid var(--border, rgba(255,255,255,0.08));
        display: flex; flex-direction: column; gap: 4px;
      }
      .ca-src-pill {
        display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 800;
        padding: 2px 7px; border-radius: 999px;
      }
      .ca-src-pwa { background: var(--blue-soft, rgba(56,189,248,0.15)); color: var(--blue, #38BDF8); }
      .ca-src-telegram { background: var(--purple-soft, rgba(168,85,247,0.16)); color: var(--purple, #A855F7); }
      .ca-src-coach { background: var(--orange-soft, rgba(245,158,11,0.16)); color: var(--orange-bright, #FBBF24); }
      .ca-rebound-banner {
        padding: 11px 12px; border-radius: var(--radius-sm, 12px);
        background: var(--orange-soft, rgba(245,158,11,0.14));
        border: 1px solid var(--orange-border, rgba(245,158,11,0.42));
      }
    `;
    document.head.appendChild(style);
  }

  /* --------------------------------------------------------------------------
     1. GAMIFICATION AUTHENTIQUE — computeGamification(state)
     -------------------------------------------------------------------------- */
  function levelXpThreshold(level) {
    const n = Math.max(1, level) - 1;
    return Math.round(120 * n + 45 * n * n);
  }

  function rankForLevel(level) {
    for (let i = 0; i < RANKS.length; i++) {
      if (level >= RANKS[i].minLevel) return RANKS[i];
    }
    return RANKS[RANKS.length - 1];
  }

  function computeNoDoubleZeroStats(state, refDate) {
    const days = (state && state.days) || {};
    const loggedDates = Object.keys(days).filter((ds) => isDayLogged(days[ds])).sort();
    if (!loggedDates.length) {
      return { current: 0, best: 0, reboundAlert: false };
    }

    const start = loggedDates[0];
    const end = refDate && refDate > loggedDates[loggedDates.length - 1] ? refDate : loggedDates[loggedDates.length - 1];
    const span = Math.min(400, Math.max(0, daysBetween(start, end)));

    let curStreak = 0;
    let bestStreak = 0;
    let consecZeros = 0;

    for (let i = 0; i <= span; i++) {
      const ds = shiftDateStr(start, i);
      const lvl = computeDayLevel(days[ds]);
      if (lvl !== 'zero') {
        consecZeros = 0;
        curStreak++;
        if (curStreak > bestStreak) bestStreak = curStreak;
      } else {
        consecZeros++;
        if (consecZeros >= 2) {
          curStreak = 0;
        } else {
          // Single zero allowed ("Jamais Deux Zéros"), don't advance best until followed by activity
          // unless we are mid-sequence; wait to update best on active day so idle trailing day doesn't inflate
          curStreak++;
        }
      }
    }

    // Rebound alert: yesterday was zero and today is zero (while user has already started)
    const today = refDate || todayDateStr();
    const yest = shiftDateStr(today, -1);
    const hasStartedBeforeToday = loggedDates.some((d) => d < today);
    const reboundAlert = hasStartedBeforeToday && computeDayLevel(days[yest]) === 'zero' && computeDayLevel(days[today]) === 'zero';

    // For displayed current streak, if today is an unlogged trailing zero and yesterday was active,
    // subtract the un-earned trailing zero so streak shows real earned days.
    const todayLvl = computeDayLevel(days[today]);
    const currentClean = (todayLvl === 'zero' && curStreak > 0) ? curStreak - 1 : curStreak;

    return {
      current: Math.max(0, currentClean),
      best: Math.max(0, bestStreak),
      reboundAlert
    };
  }

  function computeRollingWindowConsistency(state, refDate, windowDays) {
    const days = (state && state.days) || {};
    let active = 0;
    for (let i = 0; i < windowDays; i++) {
      const ds = shiftDateStr(refDate, -i);
      if (computeDayLevel(days[ds]) !== 'zero') active++;
    }
    return {
      active,
      total: windowDays,
      pct: Math.round((active / windowDays) * 100)
    };
  }

  function computeGamification(state) {
    const safeState = state || {};
    const days = safeState.days || {};
    const dateKeys = Object.keys(days).sort();
    const today = todayDateStr();

    let xp = 0;
    let loggedDays = 0;
    let totalPushups = 0;
    let totalPullups = 0;
    let maxPushupsDay = 0;
    let maxPullupsDay = 0;
    let totalLumbar = 0;
    let cleanNoJunkDays = 0;
    let cafeMasteredDays = 0;
    let readingDays = 0;
    let totalFocusMin = 0;
    let hydratedDays = 0;
    let totalWorkouts = 0;
    let cleanNutDays = 0;

    for (let i = 0; i < dateKeys.length; i++) {
      const ds = dateKeys[i];
      const d = days[ds];
      if (!d || typeof d !== 'object') continue;

      if (isDayLogged(d)) loggedDays++;

      const lvl = computeDayLevel(d);
      if (lvl === 'minimum') xp += 15;
      else if (lvl === 'standard') xp += 35;
      else if (lvl === 'boss') xp += 60;

      const workout = val(d.workout, 'non');
      if (workout === 'complet') { xp += 40; totalWorkouts++; }
      else if (workout === 'adapte') { xp += 25; totalWorkouts++; }
      else if (workout === 'mobilite') { xp += 15; }

      const lumbar = Boolean(val(d.lumbarPrehab, false));
      if (lumbar) { xp += 15; totalLumbar++; }

      const nutCount = getNutCount(d);
      if (nutCount >= 4) { xp += 20; cleanNutDays++; }
      if (nutCount === 5) xp += 10;

      if (getNutRule(d, 'noJunk')) cleanNoJunkDays++;

      const cafCutoff = getNutRule(d, 'caffeineCutoff');
      const cafCups = Number(val(d.caffeineCups, 0)) || 0;
      const lastCaf = String(val(d.lastCaffeineHour, '') || '').trim();
      if (cafCutoff || (cafCups > 0 && lastCaf && lastCaf <= '12:00')) {
        cafeMasteredDays++;
      }

      const pushups = Math.max(0, Number(val(d.pushups, 0)) || 0);
      const pullups = Math.max(0, Number(val(d.pullups, 0)) || 0);
      totalPushups += pushups;
      totalPullups += pullups;
      if (pushups > maxPushupsDay) maxPushupsDay = pushups;
      if (pullups > maxPullupsDay) maxPullupsDay = pullups;
      xp += Math.min(25, Math.floor(pushups / 20) * 5 + Math.floor(pullups / 5) * 5);

      const reading = Boolean(val(d.readingOrAudio, false));
      if (reading) { xp += 10; readingDays++; }

      const focusMin = Math.max(0, Number(val(d.focusMinutes, 0)) || 0);
      const projectDone = Boolean(val(d.projectDone, false));
      const effFocus = focusMin > 0 ? focusMin : (projectDone ? 25 : 0);
      if (effFocus > 0) {
        totalFocusMin += effFocus;
        xp += Math.min(60, Math.round(effFocus * 0.8));
      }

      const waterMl = Math.max(0, Number(val(d.waterMl, 0)) || 0);
      if (waterMl >= 2000) { hydratedDays++; xp += 10; }

      const suppCount = getSuppCount(d);
      if (suppCount > 0) xp += suppCount * 3;
    }

    // Include PR records if higher than daily sums
    const prs = safeState.prs || {};
    const prPushDay = Number(val(prs.max_pushups_day, 0)) || 0;
    const prPullDay = Number(val(prs.max_pullups_day, 0)) || 0;
    if (prPushDay > maxPushupsDay) maxPushupsDay = prPushDay;
    if (prPullDay > maxPullupsDay) maxPullupsDay = prPullDay;

    // Books finished
    const books = Array.isArray(safeState.books) ? safeState.books : [];
    const booksFinished = books.filter((b) => b && (b.status === 'done' || Number(b.progressPct) >= 100)).length;
    xp += booksFinished * 150;

    // Weekly reviews
    const reviewsCount = safeState.weeklyReviews && typeof safeState.weeklyReviews === 'object'
      ? Object.keys(safeState.weeklyReviews).length
      : 0;
    xp += reviewsCount * 50;

    // Best 7-day rolling active window across history
    let best7Active = 0;
    if (dateKeys.length) {
      const checkDates = dateKeys.slice();
      if (checkDates.indexOf(today) === -1) checkDates.push(today);
      for (let i = 0; i < checkDates.length; i++) {
        const c7 = computeRollingWindowConsistency(safeState, checkDates[i], 7).active;
        if (c7 > best7Active) best7Active = c7;
      }
    }

    const ndz = computeNoDoubleZeroStats(safeState, today);

    // Compute level
    let level = 1;
    while (xp >= levelXpThreshold(level + 1) && level < 99) {
      level++;
    }
    const currentLevelXp = levelXpThreshold(level);
    const nextLevelXp = levelXpThreshold(level + 1);
    const spanXp = Math.max(1, nextLevelXp - currentLevelXp);
    const progressPct = Math.min(100, Math.max(0, Math.round(((xp - currentLevelXp) / spanXp) * 100)));
    const rank = rankForLevel(level);

    const badges = [
      {
        id: 'premier_pas',
        icon: '👣',
        title: 'Premier Pas',
        desc: '1 jour loggé',
        unlocked: loggedDays >= 1,
        progressText: loggedDays >= 1 ? `${loggedDays} jour(s) loggé(s)` : '0/1 jour'
      },
      {
        id: 'semaine_propre',
        icon: '🗓️',
        title: 'Semaine Propre',
        desc: '6/7 jours actifs',
        unlocked: best7Active >= 6,
        progressText: `${Math.min(best7Active, 6)}/6 j sur 7`
      },
      {
        id: 'jamais_deux_zeros',
        icon: '🛡️',
        title: 'Jamais Deux Zéros',
        desc: '14j sans double-zéro',
        unlocked: ndz.best >= 14,
        progressText: `${Math.min(ndz.best, 14)}/14 j (actuel ${ndz.current}j)`
      },
      {
        id: 'centurion',
        icon: '💯',
        title: 'Centurion',
        desc: '100 pompes en 1 jour',
        unlocked: maxPushupsDay >= 100,
        progressText: `${Math.min(maxPushupsDay, 100)}/100 pompes`
      },
      {
        id: 'roi_barre',
        icon: '🦍',
        title: 'Roi de la Barre',
        desc: '30 tractions en 1 jour',
        unlocked: maxPullupsDay >= 30,
        progressText: `${Math.min(maxPullupsDay, 30)}/30 tractions`
      },
      {
        id: 'mille_pompes',
        icon: '🔥',
        title: '1 000 Pompes',
        desc: '1 000 pompes cumulées',
        unlocked: totalPushups >= 1000,
        progressText: `${Math.min(totalPushups, 1000).toLocaleString('fr-FR')}/1 000`
      },
      {
        id: 'lombaires_acier',
        icon: '🦴',
        title: "Lombaires d'Acier",
        desc: '10 préhabs lombaires',
        unlocked: totalLumbar >= 10,
        progressText: `${Math.min(totalLumbar, 10)}/10 préhabs`
      },
      {
        id: 'zero_nutella',
        icon: '🍫',
        title: 'Zéro Nutella',
        desc: '7j clean sans grignotage',
        unlocked: cleanNoJunkDays >= 7,
        progressText: `${Math.min(cleanNoJunkDays, 7)}/7 j clean`
      },
      {
        id: 'cafe_maitrise',
        icon: '☕',
        title: 'Café Maîtrisé',
        desc: '7j café ≤ 12h00',
        unlocked: cafeMasteredDays >= 7,
        progressText: `${Math.min(cafeMasteredDays, 7)}/7 j ≤12h`
      },
      {
        id: 'esprit_affute',
        icon: '🧠',
        title: 'Esprit Affûté',
        desc: '1er livre fini ou 10j lecture',
        unlocked: booksFinished >= 1 || readingDays >= 10,
        progressText: booksFinished >= 1 ? `${booksFinished} livre fini ✓` : `${Math.min(readingDays, 10)}/10 j lecture`
      },
      {
        id: 'batisseur_cash',
        icon: '💰',
        title: 'Bâtisseur Cash',
        desc: '5h Deep Work Projet Cash',
        unlocked: totalFocusMin >= 300,
        progressText: `${Math.min(totalFocusMin, 300)}/300 min`
      },
      {
        id: 'hydratation_pro',
        icon: '💧',
        title: 'Hydratation Pro',
        desc: '7j ≥ 2L d’eau',
        unlocked: hydratedDays >= 7,
        progressText: `${Math.min(hydratedDays, 7)}/7 j ≥2L`
      }
    ];

    return {
      xp,
      level,
      rankTitle: rank.title,
      rankIcon: rank.icon,
      currentLevelXp,
      nextLevelXp,
      progressPct,
      badges,
      totals: {
        loggedDays,
        totalPushups,
        totalPullups,
        totalWorkouts,
        totalLumbar,
        cleanNutDays,
        totalFocusMin,
        booksFinished,
        currentNoDoubleZero: ndz.current,
        bestNoDoubleZero: ndz.best,
        reboundAlert: ndz.reboundAlert
      }
    };
  }

  /* --------------------------------------------------------------------------
     2. COACH CASH INTÉGRÉ (Moteur Hors-Ligne Intelligent)
     -------------------------------------------------------------------------- */
  function gatherLast7Stats(state, refDate) {
    const end = refDate || todayDateStr();
    const profile = (state && state.profile) || {};
    const targetWeight = Number(profile.targetWeightKg) || 76.0;
    const startWeight = Number(profile.startWeightKg) || 80.0;

    let sleepSum = 0, sleepCount = 0;
    let babyNights = 0;
    let workouts = 0;
    let lumbarCount = 0;
    let cafSum = 0, cafDays = 0, lateCafDays = 0;
    let waterSum = 0, waterDays = 0;
    let nutScoreSum = 0, nutLoggedDays = 0, cleanNutDays = 0, noJunkDays = 0;
    let activeDays = 0;
    let pushups7 = 0, pullups7 = 0, focus7 = 0;
    let heavyChantier = 0;
    const weights7 = [];
    const weightsPrev7 = [];

    for (let i = 0; i < 7; i++) {
      const ds = shiftDateStr(end, -i);
      const d = getDay(state, ds);
      if (!d) continue;

      if (computeDayLevel(d) !== 'zero') activeDays++;

      const sh = val(d.sleepHours, null);
      if (typeof sh === 'number' && sh > 0) { sleepSum += sh; sleepCount++; }
      if (Boolean(val(d.babyDuty, false))) babyNights++;

      const w = val(d.workout, 'non');
      if (w === 'complet' || w === 'adapte') workouts++;
      if (Boolean(val(d.lumbarPrehab, false))) lumbarCount++;

      const cups = Number(val(d.caffeineCups, 0)) || 0;
      const lastCaf = String(val(d.lastCaffeineHour, '') || '').trim();
      const cutoffOk = getNutRule(d, 'caffeineCutoff');
      if (cups > 0) { cafSum += cups; cafDays++; }
      if ((lastCaf && lastCaf > '12:00') || (cups > 0 && !cutoffOk && lastCaf > '12:00') || cups > (Number(profile.caffeineLimitCups) || 3)) {
        lateCafDays++;
      }

      const wm = Number(val(d.waterMl, 0)) || 0;
      if (wm > 0) { waterSum += wm; waterDays++; }

      const nc = getNutCount(d);
      if (isDayLogged(d)) { nutScoreSum += nc; nutLoggedDays++; }
      if (nc >= 4) cleanNutDays++;
      if (getNutRule(d, 'noJunk')) noJunkDays++;

      pushups7 += Number(val(d.pushups, 0)) || 0;
      pullups7 += Number(val(d.pullups, 0)) || 0;
      const fm = Number(val(d.focusMinutes, 0)) || 0;
      focus7 += fm > 0 ? fm : (val(d.projectDone, false) ? 25 : 0);

      if (val(d.chantierLoad, 'repos') === 'lourd') heavyChantier++;

      const wt = val(d.weightKg, null);
      if (typeof wt === 'number' && wt > 30) weights7.push(wt);
    }

    for (let i = 7; i < 14; i++) {
      const ds = shiftDateStr(end, -i);
      const d = getDay(state, ds);
      const wt = d ? val(d.weightKg, null) : null;
      if (typeof wt === 'number' && wt > 30) weightsPrev7.push(wt);
    }

    const avgWeight7 = weights7.length ? round1(weights7.reduce((a, b) => a + b, 0) / weights7.length) : null;
    const avgWeightPrev7 = weightsPrev7.length ? round1(weightsPrev7.reduce((a, b) => a + b, 0) / weightsPrev7.length) : null;
    const latestWeight = weights7.length ? weights7[0] : null;
    const weightDelta = avgWeight7 !== null
      ? round1(avgWeight7 - (avgWeightPrev7 !== null ? avgWeightPrev7 : startWeight))
      : null;

    const todayObj = getDay(state, end);
    const todaySleep = todayObj ? val(todayObj.sleepHours, null) : null;
    const todayBaby = todayObj ? Boolean(val(todayObj.babyDuty, false)) : false;
    const todayWater = todayObj ? (Number(val(todayObj.waterMl, 0)) || 0) : 0;
    const todayCaf = todayObj ? (Number(val(todayObj.caffeineCups, 0)) || 0) : 0;
    const todayLastCaf = todayObj ? String(val(todayObj.lastCaffeineHour, '') || '') : '';
    const todayChantier = todayObj ? val(todayObj.chantierLoad, 'repos') : 'repos';
    const todayWorkout = todayObj ? val(todayObj.workout, 'non') : 'non';

    return {
      end,
      targetWeight,
      startWeight,
      avgSleep: sleepCount ? round1(sleepSum / sleepCount) : null,
      sleepCount,
      babyNights,
      workouts,
      lumbarCount,
      avgCaffeine: cafDays ? round1(cafSum / cafDays) : null,
      lateCafDays,
      avgWater: waterDays ? Math.round(waterSum / waterDays) : null,
      avgNut: nutLoggedDays ? round1(nutScoreSum / nutLoggedDays) : null,
      cleanNutDays,
      noJunkDays,
      activeDays,
      consistency7: Math.round((activeDays / 7) * 100),
      pushups7,
      pullups7,
      focus7,
      heavyChantier,
      avgWeight7,
      latestWeight,
      weightDelta,
      todaySleep,
      todayBaby,
      todayWater,
      todayCaf,
      todayLastCaf,
      todayChantier,
      todayWorkout
    };
  }

  function evaluateCoachCash(state, situationKey, refDate) {
    const s = gatherLast7Stats(state, refDate);
    const metrics = [
      `😴 ${s.avgSleep !== null ? s.avgSleep + 'h/nuit' : 'sommeil n/d'}`,
      `🏋️ ${s.workouts} séance(s)/7j`,
      `🔥 ${s.activeDays}/7 actifs`,
      `🥩 ${s.cleanNutDays}/7 clean`,
      `🦴 ${s.lumbarCount} préhab(s)`
    ];

    if (situationKey === 'crash14h') {
      if ((s.todaySleep !== null && s.todaySleep < 5.6) || (s.avgSleep !== null && s.avgSleep < 5.8)) {
        return {
          toneClass: 'tone-orange',
          toneBadge: '🟠 PROTECTION PHYSIOLOGIQUE',
          headline: `C'est pas un "coup de mou", c'est ta dette de sommeil qui encaisse.`,
          verdict: `Tu tournes à ${s.todaySleep !== null ? s.todaySleep + 'h cette nuit' : s.avgSleep + 'h/nuit sur 7j'}. Forcer au café à 14h va juste massacrer ta nuit prochaine et nourrir la boucle infernale. Ton cerveau demande un reset propre, pas de l'espresso.`,
          metrics,
          steps: [
            'Coupe l’écran 15 min maintenant → lance le chrono NSDR / Micro-sieste dans Outils (jamais après 15h00).',
            `Bois 500 ml d'eau fraîche tout de suite (tu es à ${s.todayWater} ml aujourd'hui).`,
            'Zéro caféine cet aprem : prends 10 min de lumière dehors ou lampe 10 000 lux pour relancer la dopamine.'
          ],
          cta: { label: '⏱️ Ouvrir Micro-Sieste & Eau', tab: 'tools' }
        };
      }
      if (s.todayWater < 1000 || s.todayCaf >= 3 || s.lateCafDays >= 2) {
        return {
          toneClass: 'tone-orange',
          toneBadge: '⚡ CRASH ADÉNOSINE & EAU',
          headline: 'T’es pas fatigué, t’es sec comme un chantier en août.',
          verdict: `Aujourd’hui : ${s.todayWater} ml d’eau et ${s.todayCaf} café(s)${s.todayLastCaf ? ' (dernier à ' + s.todayLastCaf + ')' : ''}. Le crash de 14h vient d’un midi trop lourd en glucides + déshydratation + rebond caféine.`,
          metrics,
          steps: [
            'Descends 500 ml d’eau + une pincée de sel ou citron maintenant.',
            '10 minutes de marche rapide (ou 15 pompes propres) pour faire baisser le pic glycémique.',
            'Demain : retarde le 1er café de 45 min après le réveil et garde un déjeuner riche en protéines.'
          ],
          cta: { label: '💧 Logger Eau & Café dans Outils', tab: 'tools' }
        };
      }
      return {
        toneClass: 'tone-green',
        toneBadge: '🟢 RESET EXPRESS 12 MIN',
        headline: 'Creux circadien normal : ne te couche pas, relance la machine.',
        verdict: `Ton sommeil est correct (${s.avgSleep !== null ? s.avgSleep + 'h/nuit' : 'non saisi'}). Le brouillard de 14h est un creux biologique classique de 20 minutes — si tu scrolle ton téléphone, tu perds 2 heures.`,
        metrics,
        steps: [
          'Lève-toi 10 min : marche dehors ou fais 20 pompes + 5 tractions pour oxygéner le cerveau.',
          '500 ml d’eau + 2 minutes de respiration carrée ou NSDR 12 min si les yeux piquent.',
          'Enchaîne sur UNE seule micro-tâche de 10 min sur ton Projet Cash.'
        ],
        cta: { label: '⏱️ Ouvrir Outils Anti-Crash', tab: 'tools' }
      };
    }

    if (situationKey === 'flemme') {
      const realFatigue =
        (s.todaySleep !== null && s.todaySleep < 5.5) ||
        s.todayBaby ||
        (s.avgSleep !== null && s.avgSleep < 5.5) ||
        s.todayChantier === 'lourd';

      if (realFatigue) {
        return {
          toneClass: 'tone-orange',
          toneBadge: '🛡️ MODE PROTECTION (PAS DE LA FLEMME)',
          headline: 'Stop. Là c’est de la vraie fatigue nerveuse — pas de la faiblesse.',
          verdict: `Les chiffres parlent : ${s.todaySleep !== null ? s.todaySleep + 'h cette nuit' : (s.avgSleep !== null ? s.avgSleep + 'h moy. 7j' : 'nuit courte')}${s.todayBaby ? ' + garde bébé' : ''}${s.todayChantier === 'lourd' ? ' + chantier lourd' : ''}. Le but en 2027 c’est de tenir 52 semaines, pas de jouer au héros cramé.`,
          metrics,
          steps: [
            'Annule la grosse séance sans culpabilité : bascule en Jour Minimum assumé.',
            'Fais juste 5 min de Préhab Lombaires + 10 min de marche souple.',
            'Protège ton coucher ce soir (téléphone coupé dès la fin du film) pour repartir vert demain.'
          ],
          cta: { label: '🦴 Lancer Préhab 5 min', tab: 'workouts' }
        };
      }
      if ((s.avgSleep === null || s.avgSleep >= 7.0) && s.workouts === 0) {
        return {
          toneClass: 'tone-red',
          toneBadge: '🚨 RÉVEIL ULTRA-CASH',
          headline: 'Zéro excuse valide : bouge ton cul MAINTENANT.',
          verdict: `T’as dormi ${s.avgSleep !== null ? s.avgSleep + 'h en moyenne' : 'correctement'}, pas de chantier lourd aujourd’hui, et 0 séance validée sur les 7 derniers jours. Là c’est pas ton corps qui dit non, c’est ton canapé qui négocie ta fierté.`,
          metrics,
          steps: [
            'Contrat 5 minutes : mets-toi au sol et fais 2 séries de pompes + 2 séries de tractions MAINTENANT.',
            'Si après 5 minutes tu veux vraiment arrêter, t’as le droit. Spoiler : tu finiras la séance Orange 20 min.',
            'Une seule victoire physique aujourd’hui retourne toute ta semaine.'
          ],
          cta: { label: '🏋️ Démarrer Séance Express', tab: 'workouts' }
        };
      }
      return {
        toneClass: 'tone-green',
        toneBadge: '⚡ FRICTION DE DÉMARRAGE',
        headline: 'Tu n’attends pas la motivation — tu l’achètes avec 3 minutes d’effort.',
        verdict: `Tu es à ${s.activeDays}/7 jours actifs et ${s.workouts} séance(s) cette semaine (${s.pushups7} pompes, ${s.pullups7} tractions). La flemme, c’est juste le péage d’entrée avant que les endorphines arrivent.`,
        metrics,
        steps: [
          'Baisse la barre d’entrée : lance le mode Orange (20 min chrono) au lieu de tout abandonner.',
          'Pose ton téléphone en mode Avion pendant 20 min et coche tes séries une par une.',
          'Bonus : 1 bloc Focus 10 min derrière = journée sauvée.'
        ],
        cta: { label: '🏋️ Lancer Mode Orange 20 min', tab: 'workouts' }
      };
    }

    if (situationKey === 'baby') {
      return {
        toneClass: 'tone-orange',
        toneBadge: '👶 MODE SURVIE PAPA PRO',
        headline: 'Nuit hachée = stratégie sniper, zéro héroïsme stupide.',
        verdict: `${s.babyNights} nuit(s) de garde sur 7j${s.todaySleep !== null ? ' · ' + s.todaySleep + 'h cette nuit' : ''}. Aujourd’hui le vrai boss n’est pas celui qui force une grosse séance — c’est celui qui ne vrille pas sur le sucre à 16h et qui sauve sa récupération.`,
        metrics,
        steps: [
          'Feu Rouge / Orange assumé : 15 min de marche + 5 min Préhab Lombaires suffisent pour un Jour Minimum propre.',
          'Garde tes protéines hautes + 2 L d’eau : le manque de sommeil fait exploser la ghréline (fausse faim sucrée).',
          'Coupure caféine stricte à 12h00 + bouchons d’oreilles verrouillés sur ta prochaine nuit OFF.'
        ],
        cta: { label: '🧘 Micro-Sieste / Respiration', tab: 'tools' }
      };
    }

    if (situationKey === 'nutella') {
      const gapKg = s.latestWeight !== null ? round1(s.latestWeight - s.targetWeight) : null;
      return {
        toneClass: 'tone-red',
        toneBadge: '🍫 ANTI-CRAQUAGE 90 SECONDES',
        headline: 'Pose la cuillère. C’est pas de la faim, c’est un hold-up à la dopamine.',
        verdict: `Ton cap c’est ${s.targetWeight} kg sec et dense${s.latestWeight !== null ? ` (tu es à ${s.latestWeight} kg, soit ${gapKg > 0 ? '+' + gapKg + ' kg' : gapKg + ' kg'} vs cible)` : ''}. Cette semaine tu as tenu ${s.noJunkDays}/7 jours sans Nutella/grignotage${s.avgSleep !== null && s.avgSleep < 6.2 ? ` — et tes ${s.avgSleep}h de sommeil te poussent vers le sucre rapide` : ''}. Pain de mie + Nutella = 400 kcal de brouillard dans 35 min.`,
        metrics,
        steps: [
          'Bois 500 ml d’eau bien fraîche MAINTENANT et sors de la cuisine 5 minutes.',
          'Si tu as vraiment faim : 200 g de fromage blanc / skyr + 1 fruit (ou 1 poignée de protéines vraies).',
          'Rappel cash : 10 secondes de plaisir en bouche ne valent pas ta fierté de ce soir.'
        ],
        cta: { label: '💧 Ajouter +500 ml d’eau', tab: 'tools' }
      };
    }

    if (situationKey === 'lumbar') {
      const neglect = s.lumbarCount < 3;
      return {
        toneClass: neglect ? 'tone-red' : 'tone-orange',
        toneBadge: neglect ? '🦴 FACTURE POSTURE & CHANTIER' : '🦴 PROTOCOLE DÉCOMPRESSION',
        headline: neglect
          ? `Seulement ${s.lumbarCount} préhab(s) sur 7 jours : ton dos t’envoie la facture.`
          : `${s.lumbarCount} préhab(s) cette semaine : bien, là on décompresse proprement.`,
        verdict: `Assis au PC + ${s.heavyChantier} jour(s) de chantier lourd cette semaine = disques lombaires comprimés et fessiers endormis. Interdiction de faire des crunchs ou du soulevé dos rond aujourd’hui.`,
        metrics,
        steps: [
          'Dead Hang doux sur la barre : 2 × 25–30 s (pieds frôlant le sol si besoin) pour décomprimer.',
          'Enchaîne la Routine McGill Big 3 (Curl-Up + Side Plank + Bird-Dog) sans jamais forcer dans la douleur.',
          '10–15 min de marche souple (si douleur aiguë ou irradiation jambe → repos complet & avis médecin).'
        ],
        cta: { label: '🦴 Ouvrir Routine Lombaires 5 min', tab: 'workouts' }
      };
    }

    // Default: 'audit' (Audit cash de ma semaine)
    let score = 0;
    if (s.activeDays >= 6) score += 3; else if (s.activeDays >= 4) score += 2; else if (s.activeDays >= 2) score += 1;
    if (s.workouts >= 3) score += 3; else if (s.workouts >= 2) score += 2; else if (s.workouts >= 1) score += 1;
    if (s.cleanNutDays >= 5) score += 2; else if (s.cleanNutDays >= 3) score += 1;
    if (s.lumbarCount >= 3) score += 1;
    if (s.focus7 >= 75) score += 1;

    const grade = score >= 9 ? 'S — MACHINE' : score >= 7 ? 'A — SOLIDE' : score >= 5 ? 'B — EN ROUTE' : score >= 3 ? 'C — MOYEN' : 'D — RÉVEIL';
    const toneClass = score >= 7 ? 'tone-green' : score >= 4 ? 'tone-orange' : 'tone-red';

    const strengths = [];
    if (s.activeDays >= 5) strengths.push(`${s.activeDays}/7 jours actifs (${s.consistency7}%)`);
    if (s.workouts >= 2) strengths.push(`${s.workouts} séances validées`);
    if (s.cleanNutDays >= 4) strengths.push(`${s.cleanNutDays}/7 nutrition propre`);
    if (s.lumbarCount >= 3) strengths.push(`${s.lumbarCount} préhabs lombaires`);
    if (s.pushups7 >= 150) strengths.push(`${s.pushups7} pompes + ${s.pullups7} tractions`);
    if (s.focus7 >= 75) strengths.push(`${s.focus7} min Deep Work Projet Cash`);

    const leaks = [];
    if (s.avgSleep !== null && s.avgSleep < 6.2) leaks.push(`Sommeil trop bas (${s.avgSleep}h/nuit — seuil 6.2h)`);
    if (s.workouts < 2) leaks.push(`Volume séances faible (${s.workouts}/7j — vise 3 séances midi)`);
    if (s.cleanNutDays < 4) leaks.push(`Nutrition en dents de scie (${s.cleanNutDays}/7 jours ≥4/5)`);
    if (s.lumbarCount < 3) leaks.push(`Lombaires négligées (${s.lumbarCount} préhab(s) sur 7j)`);
    if (s.lateCafDays >= 2) leaks.push(`Caféine tardive/excessive (${s.lateCafDays} j)`);
    if (s.focus7 < 50) leaks.push(`Projet Cash trop discret (${s.focus7} min sur 7j)`);
    if (s.avgWater !== null && s.avgWater < 1800) leaks.push(`Hydratation légère (${s.avgWater} ml/j)`);

    const weightLine = s.avgWeight7 !== null
      ? `Poids moy. 7j : ${s.avgWeight7} kg (${s.weightDelta !== null ? (s.weightDelta > 0 ? '+' : '') + s.weightDelta + ' kg' : 'départ'} · cible ${s.targetWeight} kg).`
      : `Aucune pesée matin sur 7j — monte sur la balance 2–3×/semaine pour piloter vers ${s.targetWeight} kg.`;

    return {
      toneClass,
      toneBadge: `🔥 NOTE SEMAINE : ${grade}`,
      headline: score >= 7
        ? 'Semaine de patron. Continue à empiler les briques sans te relâcher.'
        : (score >= 4
          ? 'Base correcte, mais tu laisses encore des points faciles sur la table.'
          : 'Semaine trop molle — on arrête le blabla et on verrouille 48h propres.'),
      verdict: `${weightLine} Volume 7j : ${s.pushups7} pompes · ${s.pullups7} tractions · ${s.focus7} min Projet Cash.`,
      metrics,
      steps: [
        `Ce qui claque : ${strengths.length ? strengths.slice(0, 2).join(' · ') : 'Tu ouvres l’app et tu regardes la vérité en face.'}`,
        `Fuite #1 à colmater : ${leaks.length ? leaks[0] : 'Aucune fuite majeure — augmente la charge ou les reps proprement.'}`,
        `Ordre de mission 48h : ${leaks.length > 1 ? leaks[1] : 'Verrouille 2 jours Standard/Boss d’affilée + 2,5 L d’eau/j.'}`
      ],
      cta: null
    };
  }

  /* --------------------------------------------------------------------------
     3. HEATMAP 90 JOURS (style GitHub)
     -------------------------------------------------------------------------- */
  function renderHeatmapSection(state, selectedDate) {
    const today = todayDateStr();
    const end = selectedDate && selectedDate > today ? selectedDate : today;
    const daysCount = 90;
    const start = shiftDateStr(end, -(daysCount - 1));

    // Align start to Monday (ISO day 0 = Mon .. 6 = Sun)
    const startParts = start.split('-').map(Number);
    const startUtc = new Date(Date.UTC(startParts[0], startParts[1] - 1, startParts[2], 12, 0, 0));
    const padBefore = (startUtc.getUTCDay() + 6) % 7;

    let active90 = 0;
    let boss90 = 0;
    let cellsHtml = '';

    for (let p = 0; p < padBefore; p++) {
      cellsHtml += '<span class="ca-hm-cell lv-pad" aria-hidden="true"></span>';
    }

    const activeInspectDate = uiState.heatmapDate || selectedDate || today;

    for (let i = 0; i < daysCount; i++) {
      const ds = shiftDateStr(start, i);
      const d = getDay(state, ds);
      const lvl = computeDayLevel(d);
      if (lvl !== 'zero') active90++;
      if (lvl === 'boss') boss90++;
      const isSel = ds === activeInspectDate;
      const isToday = ds === today;
      const titleTxt = `${ds} · ${lvl}`;
      cellsHtml += `<button type="button" class="ca-hm-cell lv-${lvl}${isSel ? ' selected' : ''}${isToday ? ' is-today' : ''}" data-ca-action="hm-select" data-date="${esc(ds)}" title="${esc(titleTxt)}" aria-label="${esc(titleTxt)}"></button>`;
    }

    // Build inspector card for activeInspectDate
    const inspDay = getDay(state, activeInspectDate);
    const inspLvl = computeDayLevel(inspDay);
    const lvlLabels = {
      zero: { txt: 'Zéro', cls: 'badge-muted' },
      minimum: { txt: 'Minimum', cls: 'badge-orange' },
      standard: { txt: 'Standard', cls: 'badge-green' },
      boss: { txt: 'Boss 🔥', cls: 'badge-green' }
    };
    const lbl = lvlLabels[inspLvl] || lvlLabels.zero;

    const sleepH = inspDay ? val(inspDay.sleepHours, null) : null;
    const workout = inspDay ? val(inspDay.workout, 'non') : 'non';
    const wType = inspDay ? val(inspDay.workoutType, '') : '';
    const pushups = inspDay ? (Number(val(inspDay.pushups, 0)) || 0) : 0;
    const pullups = inspDay ? (Number(val(inspDay.pullups, 0)) || 0) : 0;
    const nutC = getNutCount(inspDay);
    const waterMl = inspDay ? (Number(val(inspDay.waterMl, 0)) || 0) : 0;
    const focusMin = inspDay ? (Number(val(inspDay.focusMinutes, 0)) || 0) : 0;
    const weight = inspDay ? val(inspDay.weightKg, null) : null;
    const waist = inspDay ? val(inspDay.waistCm, null) : null;
    const pride = inspDay ? String(val(inspDay.prideNote, '') || '').trim() : '';

    return `
      <section class="card stack">
        <div class="card-head">
          <div>
            <div class="card-title">🟩 Heatmap 90 Jours</div>
            <div class="card-sub">${active90}/90 jours actifs · ${boss90} jours Boss</div>
          </div>
          <span class="pill mono">${Math.round((active90 / 90) * 100)} %</span>
        </div>

        <div class="ca-hm-wrap">
          <div class="ca-hm-days" aria-hidden="true">
            <span>L</span><span></span><span>M</span><span></span><span>V</span><span></span><span>D</span>
          </div>
          <div class="ca-hm-grid">${cellsHtml}</div>
        </div>

        <div class="ca-hm-legend">
          <span>${esc(shortDate(start))} → ${esc(shortDate(end))}</span>
          <div class="ca-hm-legend-items">
            <span><i class="ca-dot-sq" style="background:var(--surface,#1E2534);border:1px solid var(--border-strong,rgba(255,255,255,0.2))"></i>Zéro</span>
            <span><i class="ca-dot-sq" style="background:var(--orange,#F59E0B)"></i>Min</span>
            <span><i class="ca-dot-sq" style="background:var(--green,#10B981)"></i>Std</span>
            <span><i class="ca-dot-sq" style="background:var(--purple,#A855F7)"></i>Boss</span>
          </div>
        </div>

        <div class="ca-hm-inspector">
          <div class="row-between">
            <div>
              <strong>${esc(formatDateFr(activeInspectDate))}</strong>
              <span class="small muted mono"> · ${esc(activeInspectDate)}</span>
            </div>
            <span class="pill ${lbl.cls}">${lbl.txt}</span>
          </div>
          <div class="ca-coach-metrics">
            <span class="ca-metric-tag">😴 ${sleepH !== null ? sleepH + 'h' : '—'}</span>
            <span class="ca-metric-tag">🏋️ ${workout !== 'non' ? esc(workout + (wType ? ' ' + wType : '')) : 'Repos'}</span>
            <span class="ca-metric-tag">💪 ${pushups}p / ${pullups}t</span>
            <span class="ca-metric-tag">🥩 ${nutC}/5</span>
            ${waterMl > 0 ? `<span class="ca-metric-tag">💧 ${(waterMl / 1000).toFixed(1)}L</span>` : ''}
            ${focusMin > 0 ? `<span class="ca-metric-tag">💰 ${focusMin}m</span>` : ''}
            ${weight !== null ? `<span class="ca-metric-tag">⚖️ ${weight}kg</span>` : ''}
            ${waist !== null ? `<span class="ca-metric-tag">📏 ${waist}cm</span>` : ''}
          </div>
          ${pride ? `<div class="small muted">🏆 « ${esc(pride)} »</div>` : ''}
          <div>
            <button type="button" class="btn btn-secondary btn-sm" data-ca-action="open-day" data-date="${esc(activeInspectDate)}">✏️ Ouvrir ce jour dans Aujourd’hui</button>
          </div>
        </div>
      </section>
    `;
  }

  /* --------------------------------------------------------------------------
     4. COURBES SVG HAUTE LISIBILITÉ (3 graphiques)
     -------------------------------------------------------------------------- */
  function renderWeightChartSvg(state, refDate, windowDays) {
    const profile = (state && state.profile) || {};
    const target = Number(profile.targetWeightKg) || 76.0;
    const startW = Number(profile.startWeightKg) || 80.0;
    const dates = [];
    for (let i = windowDays - 1; i >= 0; i--) {
      dates.push(shiftDateStr(refDate, -i));
    }

    const pts = [];
    const trendPts = [];
    for (let i = 0; i < dates.length; i++) {
      const ds = dates[i];
      const d = getDay(state, ds);
      const w = d ? val(d.weightKg, null) : null;
      if (typeof w === 'number' && w > 30) {
        pts.push({ i, ds, w });
      }
      // Compute 7-day rolling mean ending on ds
      let sum = 0, cnt = 0;
      for (let k = 0; k < 7; k++) {
        const kd = getDay(state, shiftDateStr(ds, -k));
        const kw = kd ? val(kd.weightKg, null) : null;
        if (typeof kw === 'number' && kw > 30) { sum += kw; cnt++; }
      }
      if (cnt > 0 && pts.length > 0) {
        trendPts.push({ i, ds, avg: round1(sum / cnt) });
      }
    }

    const W = 340, H = 148, padL = 36, padR = 12, padT = 16, padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = pts.map((p) => p.w).concat(trendPts.map((p) => p.avg), [target]);
    if (!pts.length) allVals.push(startW);
    const minY = Math.floor(Math.min.apply(null, allVals) - 1);
    const maxY = Math.ceil(Math.max.apply(null, allVals) + 1);
    const span = Math.max(2, maxY - minY);

    const xPos = (idx) => padL + (idx / Math.max(1, dates.length - 1)) * plotW;
    const yPos = (v) => padT + plotH - ((v - minY) / span) * plotH;

    const yTarget = yPos(target);
    const yMid = yPos((minY + maxY) / 2);

    let trendPath = '';
    let areaPath = '';
    if (trendPts.length >= 2) {
      trendPath = trendPts.map((p, k) => `${k === 0 ? 'M' : 'L'} ${xPos(p.i).toFixed(1)} ${yPos(p.avg).toFixed(1)}`).join(' ');
      const firstX = xPos(trendPts[0].i).toFixed(1);
      const lastX = xPos(trendPts[trendPts.length - 1].i).toFixed(1);
      const baseY = (padT + plotH).toFixed(1);
      areaPath = `${trendPath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
    }

    let rawPoly = '';
    if (pts.length >= 2) {
      rawPoly = pts.map((p, k) => `${k === 0 ? 'M' : 'L'} ${xPos(p.i).toFixed(1)} ${yPos(p.w).toFixed(1)}`).join(' ');
    }

    let dots = '';
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k];
      dots += `<circle cx="${xPos(p.i).toFixed(1)}" cy="${yPos(p.w).toFixed(1)}" r="3.2" fill="var(--blue,#38BDF8)" stroke="var(--card,#161B26)" stroke-width="1.4"><title>${esc(p.ds)} : ${p.w} kg</title></circle>`;
    }

    const tickIdx = [0, Math.floor((dates.length - 1) / 3), Math.floor(((dates.length - 1) * 2) / 3), dates.length - 1];
    let xLabels = '';
    tickIdx.forEach((idx) => {
      xLabels += `<text x="${xPos(idx).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9" fill="var(--fg-dim,#66738B)">${shortDate(dates[idx])}</text>`;
    });

    const emptyHint = pts.length === 0
      ? `<text x="${(W / 2).toFixed(1)}" y="${(H / 2).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--fg-muted,#93A0B8)">Logue ta 1re pesée matin dans Aujourd’hui</text>`
      : '';

    return `
      <svg class="ca-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids et tendance 7 jours">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--border,rgba(255,255,255,0.08))" stroke-width="1"/>
        <line x1="${padL}" y1="${yMid.toFixed(1)}" x2="${W - padR}" y2="${yMid.toFixed(1)}" stroke="var(--border,rgba(255,255,255,0.06))" stroke-width="1"/>
        <line x1="${padL}" y1="${yTarget.toFixed(1)}" x2="${W - padR}" y2="${yTarget.toFixed(1)}" stroke="var(--green,#10B981)" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.8"/>
        <text x="2" y="${(yTarget + 3).toFixed(1)}" font-size="9" font-weight="700" fill="var(--green-bright,#34D399)">${target}kg</text>
        <text x="2" y="${padT + 4}" font-size="9" fill="var(--fg-dim,#66738B)">${maxY}kg</text>
        <text x="2" y="${padT + plotH}" font-size="9" fill="var(--fg-dim,#66738B)">${minY}kg</text>
        ${areaPath ? `<path d="${areaPath}" fill="var(--blue,#38BDF8)" opacity="0.10"/>` : ''}
        ${rawPoly ? `<path d="${rawPoly}" fill="none" stroke="var(--blue,#38BDF8)" stroke-width="1.2" opacity="0.45" stroke-dasharray="2 2"/>` : ''}
        ${trendPath ? `<path d="${trendPath}" fill="none" stroke="var(--blue,#38BDF8)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
        ${dots}
        ${emptyHint}
        ${xLabels}
      </svg>
    `;
  }

  function renderSleepChartSvg(state, refDate) {
    const dates = [];
    for (let i = 13; i >= 0; i--) dates.push(shiftDateStr(refDate, -i));

    const W = 340, H = 140, padL = 32, padR = 10, padT = 18, padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxH = 9.5;
    const slotW = plotW / dates.length;
    const barW = Math.max(8, Math.floor(slotW) - 5);

    const yFor = (h) => padT + plotH - (Math.min(maxH, Math.max(0, h)) / maxH) * plotH;
    const yGreen = yFor(6.2);
    const yRed = yFor(5.0);

    let bars = '';
    let labels = '';
    let hasAny = false;

    for (let i = 0; i < dates.length; i++) {
      const ds = dates[i];
      const d = getDay(state, ds);
      const sh = d ? val(d.sleepHours, null) : null;
      const baby = d ? Boolean(val(d.babyDuty, false)) : false;
      const x = padL + i * slotW + (slotW - barW) / 2;

      if (typeof sh === 'number' && sh > 0) {
        hasAny = true;
        const y = yFor(sh);
        const bh = Math.max(3, padT + plotH - y);
        const color = sh >= 6.2 ? 'var(--green,#10B981)' : (sh >= 5.0 ? 'var(--orange,#F59E0B)' : 'var(--red,#EF4444)');
        bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${bh.toFixed(1)}" rx="3.5" fill="${color}" opacity="0.92"><title>${esc(ds)} : ${sh}h${baby ? ' (garde bébé)' : ''}</title></rect>`;
        if (baby) {
          bars += `<circle cx="${(x + barW / 2).toFixed(1)}" cy="${Math.max(8, y - 6).toFixed(1)}" r="3.4" fill="var(--orange-bright,#FBBF24)" stroke="var(--card,#161B26)" stroke-width="1"><title>Garde bébé</title></circle>`;
        }
      } else {
        bars += `<rect x="${x.toFixed(1)}" y="${(padT + plotH - 3).toFixed(1)}" width="${barW}" height="3" rx="1.5" fill="var(--border-strong,rgba(255,255,255,0.16))"/>`;
        if (baby) {
          bars += `<circle cx="${(x + barW / 2).toFixed(1)}" cy="${(padT + plotH - 9).toFixed(1)}" r="3.2" fill="var(--orange-bright,#FBBF24)"/>`;
        }
      }

      if (i === 0 || i === 4 || i === 9 || i === 13) {
        labels += `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9" fill="var(--fg-dim,#66738B)">${shortDate(ds)}</text>`;
      }
    }

    const emptyHint = !hasAny
      ? `<text x="${(W / 2).toFixed(1)}" y="${(H / 2).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--fg-muted,#93A0B8)">Saisis tes heures de sommeil dans Aujourd’hui</text>`
      : '';

    return `
      <svg class="ca-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sommeil 14 jours">
        <line x1="${padL}" y1="${yGreen.toFixed(1)}" x2="${W - padR}" y2="${yGreen.toFixed(1)}" stroke="var(--green,#10B981)" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>
        <text x="2" y="${(yGreen + 3).toFixed(1)}" font-size="9" font-weight="700" fill="var(--green-bright,#34D399)">6.2h</text>
        <line x1="${padL}" y1="${yRed.toFixed(1)}" x2="${W - padR}" y2="${yRed.toFixed(1)}" stroke="var(--red,#EF4444)" stroke-width="1" stroke-dasharray="3 3" opacity="0.55"/>
        <text x="2" y="${(yRed + 3).toFixed(1)}" font-size="9" fill="var(--red-bright,#F87171)">5.0h</text>
        ${bars}
        ${emptyHint}
        ${labels}
      </svg>
    `;
  }

  function renderVolumeChartSvg(state, refDate) {
    const profile = (state && state.profile) || {};
    const pushTarget = Number(profile.pushupTarget) || 100;
    const pullTarget = Number(profile.pullupTarget) || 30;
    const dates = [];
    const rows = [];
    let maxPush = pushTarget;
    let maxPull = pullTarget;
    let totalPush14 = 0;
    let totalPull14 = 0;

    for (let i = 13; i >= 0; i--) {
      const ds = shiftDateStr(refDate, -i);
      const d = getDay(state, ds);
      const push = d ? (Number(val(d.pushups, 0)) || 0) : 0;
      const pull = d ? (Number(val(d.pullups, 0)) || 0) : 0;
      dates.push(ds);
      rows.push({ ds, push, pull });
      if (push > maxPush) maxPush = push;
      if (pull > maxPull) maxPull = pull;
      totalPush14 += push;
      totalPull14 += pull;
    }

    const W = 340, H = 134, padL = 26, padR = 10, padT = 14, padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const slotW = plotW / dates.length;
    const subBarW = Math.max(4, Math.floor((slotW - 6) / 2));

    let bars = '';
    let labels = '';
    const hasAny = totalPush14 > 0 || totalPull14 > 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const baseX = padL + i * slotW + 2;
      const pushH = r.push > 0 ? Math.max(4, (r.push / maxPush) * plotH) : 2;
      const pullH = r.pull > 0 ? Math.max(4, (r.pull / maxPull) * plotH) : 2;
      const yPush = padT + plotH - pushH;
      const yPull = padT + plotH - pullH;

      bars += `<rect x="${baseX.toFixed(1)}" y="${yPush.toFixed(1)}" width="${subBarW}" height="${pushH.toFixed(1)}" rx="2" fill="${r.push > 0 ? 'var(--green,#10B981)' : 'var(--border-strong,rgba(255,255,255,0.14))'}"><title>${esc(r.ds)} : ${r.push} pompes</title></rect>`;
      bars += `<rect x="${(baseX + subBarW + 1.5).toFixed(1)}" y="${yPull.toFixed(1)}" width="${subBarW}" height="${pullH.toFixed(1)}" rx="2" fill="${r.pull > 0 ? 'var(--blue,#38BDF8)' : 'var(--border-strong,rgba(255,255,255,0.14))'}"><title>${esc(r.ds)} : ${r.pull} tractions</title></rect>`;

      if (i === 0 || i === 4 || i === 9 || i === 13) {
        labels += `<text x="${(baseX + subBarW + 1).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9" fill="var(--fg-dim,#66738B)">${shortDate(r.ds)}</text>`;
      }
    }

    const emptyHint = !hasAny
      ? `<text x="${(W / 2).toFixed(1)}" y="${(H / 2).toFixed(1)}" text-anchor="middle" font-size="11" fill="var(--fg-muted,#93A0B8)">Ajoute tes pompes &amp; tractions pour voir ton volume</text>`
      : '';

    return {
      totalPush14,
      totalPull14,
      svg: `
        <svg class="ca-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Volume Pompes et Tractions 14 jours">
          <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--border,rgba(255,255,255,0.08))" stroke-dasharray="3 3"/>
          <text x="2" y="${padT + 4}" font-size="8.5" fill="var(--green-bright,#34D399)">${maxPush}</text>
          <text x="2" y="${padT + 14}" font-size="8.5" fill="var(--blue,#38BDF8)">${maxPull}</text>
          <text x="2" y="${padT + plotH}" font-size="8.5" fill="var(--fg-dim,#66738B)">0</text>
          ${bars}
          ${emptyHint}
          ${labels}
        </svg>
      `
    };
  }

  /* --------------------------------------------------------------------------
     5. PRIVATE LOCAL PHOTO VAULT (IndexedDB — NEVER synced to cloud/Gist)
     -------------------------------------------------------------------------- */
  function openPhotoDb() {
    return new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB indisponible sur ce navigateur (mode privé ?)'));
        return;
      }
      let req;
      try {
        req = window.indexedDB.open(PHOTO_DB_NAME, PHOTO_DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(PHOTO_STORE_NAME)) {
          const store = db.createObjectStore(PHOTO_STORE_NAME, { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Impossible d’ouvrir le coffre-fort photos'));
    });
  }

  function idbGetAllPhotos() {
    return openPhotoDb().then((db) => new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(PHOTO_STORE_NAME, 'readonly');
        const req = tx.objectStore(PHOTO_STORE_NAME).getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.id || '').localeCompare(String(b.id || '')));
          resolve(list);
        };
        req.onerror = () => reject(req.error || new Error('Lecture photos impossible'));
        tx.oncomplete = () => { try { db.close(); } catch (_) {} };
      } catch (err) {
        try { db.close(); } catch (_) {}
        reject(err);
      }
    }));
  }

  function idbPutPhoto(photoObj) {
    return openPhotoDb().then((db) => new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(PHOTO_STORE_NAME, 'readwrite');
        tx.objectStore(PHOTO_STORE_NAME).put(photoObj);
        tx.oncomplete = () => { try { db.close(); } catch (_) {} resolve(photoObj); };
        tx.onerror = () => { try { db.close(); } catch (_) {} reject(tx.error || new Error('Sauvegarde photo échouée')); };
      } catch (err) {
        try { db.close(); } catch (_) {}
        reject(err);
      }
    }));
  }

  function idbDeletePhoto(id) {
    return openPhotoDb().then((db) => new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(PHOTO_STORE_NAME, 'readwrite');
        tx.objectStore(PHOTO_STORE_NAME).delete(id);
        tx.oncomplete = () => { try { db.close(); } catch (_) {} resolve(); };
        tx.onerror = () => { try { db.close(); } catch (_) {} reject(tx.error || new Error('Suppression photo échouée')); };
      } catch (err) {
        try { db.close(); } catch (_) {}
        reject(err);
      }
    }));
  }

  function estimateDataUrlBytes(dataUrl) {
    const idx = dataUrl.indexOf(',');
    const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
    return Math.ceil((b64.length * 3) / 4);
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('Format non supporté : choisis une image (JPG/PNG/HEIC).'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Image illisible sur ce navigateur.'));
        img.onload = () => {
          try {
            let maxW = PHOTO_MAX_WIDTH;
            let quality = 0.78;
            let dataUrl = '';
            let bytes = 0;

            for (let attempt = 0; attempt < 5; attempt++) {
              const scale = img.width > maxW ? (maxW / img.width) : 1;
              const w = Math.max(1, Math.round(img.width * scale));
              const h = Math.max(1, Math.round(img.height * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0, w, h);
              dataUrl = canvas.toDataURL('image/jpeg', quality);
              bytes = estimateDataUrlBytes(dataUrl);
              if (bytes <= PHOTO_MAX_BYTES) break;
              if (quality > 0.56) {
                quality = Number((quality - 0.1).toFixed(2));
              } else {
                maxW = Math.round(maxW * 0.8);
                quality = 0.65;
              }
            }
            resolve({ dataUrl, sizeKb: Math.max(1, Math.round(bytes / 1024)) });
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function syncCompareSelection() {
    const photos = uiState.photos;
    if (!photos.length) {
      uiState.compareA = '';
      uiState.compareB = '';
      return;
    }
    const ids = photos.map((p) => p.id);
    if (!uiState.compareA || ids.indexOf(uiState.compareA) === -1) {
      uiState.compareA = photos[0].id;
    }
    if (!uiState.compareB || ids.indexOf(uiState.compareB) === -1) {
      uiState.compareB = photos[photos.length - 1].id;
    }
  }

  function loadPhotosAsync() {
    if (uiState.photoStatus === 'loading') return;
    uiState.photoStatus = 'loading';
    idbGetAllPhotos()
      .then((list) => {
        uiState.photos = list;
        uiState.photoStatus = 'ready';
        uiState.photoError = '';
        syncCompareSelection();
        patchPhotoVaultDom();
      })
      .catch((err) => {
        uiState.photoStatus = 'unavailable';
        uiState.photoError = (err && err.message) ? err.message : 'Stockage local IndexedDB indisponible (navigation privée ?)';
        patchPhotoVaultDom();
      });
  }

  function safePhotoSrc(url) {
    const s = String(url || '');
    return s.startsWith('data:image/') ? esc(s) : '';
  }

  function renderPhotoVaultInner() {
    if (uiState.photoStatus === 'idle' || uiState.photoStatus === 'loading') {
      return `<div class="small muted" style="padding:10px 0;text-align:center">Chargement du coffre-fort local…</div>`;
    }
    if (uiState.photoStatus === 'unavailable' || uiState.photoStatus === 'error') {
      return `
        <div class="ca-coach-box tone-orange">
          <div class="small"><strong>⚠️ Coffre-fort photos indisponible</strong></div>
          <div class="small muted">${esc(uiState.photoError || 'IndexedDB est bloqué (ex. navigation privée Safari). Ouvre Coach 2027 en navigation normale ou en PWA sur l’écran d’accueil.')}</div>
        </div>
      `;
    }

    const photos = uiState.photos || [];
    syncCompareSelection();
    const photoA = photos.find((p) => p.id === uiState.compareA) || null;
    const photoB = photos.find((p) => p.id === uiState.compareB) || null;

    let compareHtml = '';
    if (photos.length >= 2 && photoA && photoB) {
      const dDays = daysBetween(photoA.date, photoB.date);
      const dWeight = (photoA.weightKg != null && photoB.weightKg != null)
        ? round1(photoB.weightKg - photoA.weightKg)
        : null;
      const dWaist = (photoA.waistCm != null && photoB.waistCm != null)
        ? round1(photoB.waistCm - photoA.waistCm)
        : null;

      compareHtml = `
        <div class="stack">
          <div class="row-between">
            <strong class="small">🪞 Comparateur Avant / Après</strong>
            <span class="small muted mono">${dDays >= 0 ? '+' : ''}${dDays} j</span>
          </div>
          <div class="grid-2">
            <select class="select small" data-ca-change="compare-a" aria-label="Photo Avant">
              ${photos.map((p) => `<option value="${esc(p.id)}" ${p.id === photoA.id ? 'selected' : ''}>A · ${esc(p.date)}${p.weightKg != null ? ' (' + p.weightKg + 'kg)' : ''}</option>`).join('')}
            </select>
            <select class="select small" data-ca-change="compare-b" aria-label="Photo Après">
              ${photos.map((p) => `<option value="${esc(p.id)}" ${p.id === photoB.id ? 'selected' : ''}>B · ${esc(p.date)}${p.weightKg != null ? ' (' + p.weightKg + 'kg)' : ''}</option>`).join('')}
            </select>
          </div>
          <div class="ca-compare-grid">
            <div class="ca-compare-slot">
              <img src="${safePhotoSrc(photoA.dataUrl)}" alt="Photo Avant ${esc(photoA.date)}" loading="lazy">
              <div class="ca-compare-cap">
                <strong>AVANT · ${esc(shortDate(photoA.date))}</strong>
                <span class="muted mono">${photoA.weightKg != null ? photoA.weightKg + ' kg' : '— kg'} · ${photoA.waistCm != null ? photoA.waistCm + ' cm' : '— cm'}</span>
              </div>
            </div>
            <div class="ca-compare-slot">
              <img src="${safePhotoSrc(photoB.dataUrl)}" alt="Photo Après ${esc(photoB.date)}" loading="lazy">
              <div class="ca-compare-cap">
                <strong>APRÈS · ${esc(shortDate(photoB.date))}</strong>
                <span class="muted mono">${photoB.weightKg != null ? photoB.weightKg + ' kg' : '— kg'} · ${photoB.waistCm != null ? photoB.waistCm + ' cm' : '— cm'}</span>
              </div>
            </div>
          </div>
          ${(dWeight !== null || dWaist !== null) ? `
            <div class="ca-coach-metrics">
              ${dWeight !== null ? `<span class="ca-metric-tag">⚖️ Δ Poids : ${dWeight > 0 ? '+' : ''}${dWeight} kg</span>` : ''}
              ${dWaist !== null ? `<span class="ca-metric-tag">📏 Δ Taille : ${dWaist > 0 ? '+' : ''}${dWaist} cm</span>` : ''}
            </div>
          ` : ''}
        </div>
      `;
    } else if (photos.length === 1) {
      const p = photos[0];
      compareHtml = `
        <div class="ca-compare-slot" style="max-width:210px;margin:0 auto">
          <img src="${safePhotoSrc(p.dataUrl)}" alt="Photo ${esc(p.date)}">
          <div class="ca-compare-cap">
            <strong>Point de départ · ${esc(p.date)}</strong>
            <span class="muted mono">${p.weightKg != null ? p.weightKg + ' kg' : '— kg'} · ${p.waistCm != null ? p.waistCm + ' cm' : '— cm'}</span>
          </div>
        </div>
        <div class="small muted" style="text-align:center">Ajoute une 2e photo dans 2–4 semaines pour débloquer le comparateur Avant / Après.</div>
      `;
    } else {
      compareHtml = `<div class="small muted" style="text-align:center;padding:6px 0">Aucune photo enregistrée. Astuce : même lumière, matin à jeun, tous les 14 jours.</div>`;
    }

    const stripHtml = photos.length ? `
      <div class="ca-photo-strip">
        ${photos.slice().reverse().map((p) => {
          const isDelConfirm = uiState.confirmDeleteId === p.id;
          return `
            <div class="ca-photo-thumb">
              <img src="${safePhotoSrc(p.dataUrl)}" alt="Progression ${esc(p.date)}" loading="lazy">
              <div class="ca-photo-meta">
                <div class="mono"><strong>${esc(shortDate(p.date))}</strong></div>
                <div class="muted mono">${p.weightKg != null ? p.weightKg + 'kg' : '—'}${p.waistCm != null ? ' · ' + p.waistCm + 'cm' : ''}</div>
              </div>
              <div class="ca-photo-btns">
                <button type="button" class="ca-mini-btn ${uiState.compareA === p.id ? 'sel-a' : ''}" data-ca-action="pick-a" data-id="${esc(p.id)}">A</button>
                <button type="button" class="ca-mini-btn ${uiState.compareB === p.id ? 'sel-b' : ''}" data-ca-action="pick-b" data-id="${esc(p.id)}">B</button>
                <button type="button" class="ca-mini-btn del" data-ca-action="del-photo" data-id="${esc(p.id)}" title="Supprimer">${isDelConfirm ? 'Confirmer?' : '🗑️'}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    return `
      <div class="stack">
        <div class="row-between">
          <label class="btn btn-primary btn-sm" style="cursor:pointer">
            ${uiState.uploadingPhoto ? '⏳ Compression…' : '📸 Ajouter une photo'}
            <input type="file" accept="image/*" data-ca-change="add-photo" style="display:none" ${uiState.uploadingPhoto ? 'disabled' : ''}>
          </label>
          <span class="small muted mono">${photos.length} photo(s) locale(s)</span>
        </div>
        ${stripHtml}
        ${compareHtml}
      </div>
    `;
  }

  function patchPhotoVaultDom() {
    if (!uiState.containerEl) return;
    const root = uiState.containerEl.querySelector('[data-role="photo-vault-root"]');
    if (root) {
      root.innerHTML = renderPhotoVaultInner();
    }
  }

  function computeWaistSummary(state, selectedDate) {
    const days = (state && state.days) || {};
    const entries = Object.keys(days)
      .sort()
      .map((ds) => ({ ds, waist: val(days[ds].waistCm, null) }))
      .filter((x) => typeof x.waist === 'number' && x.waist >= 40 && x.waist <= 180);

    const todayObj = getDay(state, selectedDate);
    const selectedWaist = todayObj ? val(todayObj.waistCm, null) : null;
    const first = entries.length ? entries[0] : null;
    const latest = entries.length ? entries[entries.length - 1] : null;
    const delta = (first && latest && entries.length >= 2) ? round1(latest.waist - first.waist) : null;
    const heightCm = Number((state && state.profile && state.profile.heightCm) || 180);
    const ratio = latest ? (latest.waist / heightCm).toFixed(2) : null;
    return { selectedWaist, first, latest, delta, ratio, count: entries.length };
  }

  /* --------------------------------------------------------------------------
     MAIN RENDER — renderProgressTab(containerEl, state, selectedDate)
     -------------------------------------------------------------------------- */
  function renderProgressTab(containerEl, state, selectedDate) {
    if (!containerEl) return;
    ensureStyles();

    const safeState = state || (window.CoachStore ? window.CoachStore.getState() : {});
    const today = todayDateStr();
    const selDate = selectedDate || today;

    uiState.containerEl = containerEl;
    uiState.state = safeState;
    uiState.selectedDate = selDate;
    if (!uiState.heatmapDate) uiState.heatmapDate = selDate;

    bindEventsOnce(containerEl);

    // If user is actively typing inside an input/textarea of this tab, avoid destroying focus
    const activeEl = document.activeElement;
    if (activeEl && containerEl.contains(activeEl) && /^(INPUT|TEXTAREA|SELECT)$/.test(activeEl.tagName)) {
      return;
    }

    const gamif = computeGamification(safeState);
    const c14 = computeRollingWindowConsistency(safeState, today, 14);
    const c30 = computeRollingWindowConsistency(safeState, today, 30);
    const last7 = gatherLast7Stats(safeState, selDate);
    const coach = evaluateCoachCash(safeState, uiState.coachKey || 'audit', selDate);
    const volChart = renderVolumeChartSvg(safeState, today);
    const waist = computeWaistSummary(safeState, selDate);
    const weekKey = isoWeekKey(selDate);
    const curRev = (safeState.weeklyReviews && safeState.weeklyReviews[weekKey]) || {};
    const pastReviews = Object.keys(safeState.weeklyReviews || {})
      .map((k) => Object.assign({ week: k }, safeState.weeklyReviews[k]))
      .sort((a, b) => String(b.week || '').localeCompare(String(a.week || '')));

    const unlockedCount = gamif.badges.filter((b) => b.unlocked).length;
    const targetWeight = Number((safeState.profile && safeState.profile.targetWeightKg) || 76.0);

    // Journal filtering
    const rawJournal = Array.isArray(safeState.journal) ? safeState.journal.slice().reverse() : [];
    const filteredJournal = rawJournal.filter((item) => {
      if (!item) return false;
      const src = item.source || 'pwa';
      if (uiState.journalFilter === 'pwa') return src === 'pwa';
      if (uiState.journalFilter === 'telegram') return src === 'telegram';
      if (uiState.journalFilter === 'coach') return src === 'coach';
      if (uiState.journalFilter === 'workout') return item.kind === 'workout';
      return true;
    });
    const visibleJournal = filteredJournal.slice(0, uiState.journalLimit);

    containerEl.innerHTML = `
      <div class="ca-root">
        ${gamif.totals.reboundAlert ? `
          <section class="ca-rebound-banner">
            <div class="row-between mb-8">
              <span class="pill badge-orange">⚡ RÈGLE D’OR</span>
              <span class="small muted">0 streak punitif</span>
            </div>
            <div class="small"><strong>Jamais deux zéros de suite.</strong> Hier était off : valide juste un <strong>Jour Minimum</strong> aujourd’hui (15 min marche + protéines ou préhab 5 min) pour relancer la machine.</div>
          </section>
        ` : ''}

        <!-- 1. GAMIFICATION AUTHENTIQUE : GRADE, XP & CONSTANCE -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">🏆 Identité &amp; Grade 2027</div>
              <div class="card-sub">XP 100 % basé sur tes actions réelles</div>
            </div>
            <span class="pill badge-green mono">${gamif.totals.currentNoDoubleZero}j sans 2×0</span>
          </div>

          <div class="ca-rank-banner">
            <div class="ca-rank-left">
              <div class="ca-rank-icon" aria-hidden="true">${gamif.rankIcon}</div>
              <div>
                <div class="ca-rank-name">${esc(gamif.rankTitle)}</div>
                <div class="ca-rank-lvl">Niveau ${gamif.level} · Prochain palier à ${gamif.nextLevelXp.toLocaleString('fr-FR')} XP</div>
              </div>
            </div>
            <span class="ca-xp-pill">${gamif.xp.toLocaleString('fr-FR')} XP</span>
          </div>

          <div>
            <div class="row-between small muted mb-8">
              <span>Progression Niv. ${gamif.level} → ${gamif.level + 1}</span>
              <span class="mono">${gamif.progressPct} %</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${gamif.progressPct}%"></div>
            </div>
          </div>

          <div class="grid-2">
            <div class="kpi-box">
              <div class="kpi-lbl">Constance 14j</div>
              <div class="kpi-val mono">${c14.pct} %</div>
              <div class="small muted mono">${c14.active} / 14 jours actifs</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">Constance 30j</div>
              <div class="kpi-val mono">${c30.pct} %</div>
              <div class="small muted mono">${c30.active} / 30 jours actifs</div>
            </div>
          </div>
        </section>

        <!-- 2. COACH CASH INTÉGRÉ (HORS-LIGNE) -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">🔥 Coach Cash Intégré</div>
              <div class="card-sub">Moteur hors-ligne calibré sur tes 7 derniers jours</div>
            </div>
            <span class="pill badge-muted">1-tap</span>
          </div>

          <div class="ca-coach-chips">
            ${COACH_SITUATIONS.map((sit) => `
              <button type="button" class="ca-coach-chip ${uiState.coachKey === sit.id ? 'active' : ''}" data-ca-action="coach-sit" data-sit="${sit.id}">
                <span>${sit.emoji}</span>
                <span>${esc(sit.label)}</span>
              </button>
            `).join('')}
          </div>

          <div class="ca-coach-box ${coach.toneClass}">
            <div class="row-between">
              <span class="small" style="font-weight:800">${esc(coach.toneBadge)}</span>
            </div>
            <div class="ca-coach-headline">${esc(coach.headline)}</div>
            <div class="ca-coach-body">${esc(coach.verdict)}</div>
            <div class="ca-coach-metrics">
              ${coach.metrics.map((m) => `<span class="ca-metric-tag">${esc(m)}</span>`).join('')}
            </div>
            <ol class="ca-coach-steps">
              ${coach.steps.map((st) => `<li>${esc(st)}</li>`).join('')}
            </ol>
            ${coach.cta ? `
              <div>
                <button type="button" class="btn btn-primary btn-sm" data-ca-action="jump-tab" data-tab="${esc(coach.cta.tab)}">${esc(coach.cta.label)}</button>
              </div>
            ` : ''}
          </div>
        </section>

        <!-- 3. HEATMAP 90 JOURS -->
        ${renderHeatmapSection(safeState, selDate)}

        <!-- 4. COURBES SVG HAUTE LISIBILITÉ (3 GRAPHIQUES) -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">⚖️ Poids &amp; Tendance 7j</div>
              <div class="card-sub">${last7.avgWeight7 !== null ? `Moy. 7j : ${last7.avgWeight7} kg · ` : ''}Cible ${targetWeight} kg</div>
            </div>
            <div class="row" style="gap:4px">
              <button type="button" class="chip ${uiState.weightWindow === 14 ? 'active' : ''}" data-ca-action="weight-win" data-win="14">14j</button>
              <button type="button" class="chip ${uiState.weightWindow === 30 ? 'active' : ''}" data-ca-action="weight-win" data-win="30">30j</button>
            </div>
          </div>
          <div class="ca-svg-wrap">${renderWeightChartSvg(safeState, today, uiState.weightWindow)}</div>
          <div class="row-between small muted">
            <span>━━ Courbe = moyenne glissante 7j</span>
            <span>┄┄ Cible ${targetWeight} kg</span>
          </div>
        </section>

        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">😴 Sommeil — 14 Jours</div>
              <div class="card-sub">${last7.avgSleep !== null ? `Moy. 7j : ${last7.avgSleep} h` : 'Seuil vert ≥ 6.2 h'} · ● orange = garde bébé</div>
            </div>
            <span class="pill ${last7.avgSleep !== null ? (last7.avgSleep >= 6.2 ? 'badge-green' : (last7.avgSleep >= 5.0 ? 'badge-orange' : 'badge-red')) : 'badge-muted'} mono">${last7.avgSleep !== null ? last7.avgSleep + 'h' : '—'}</span>
          </div>
          <div class="ca-svg-wrap">${renderSleepChartSvg(safeState, today)}</div>
        </section>

        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">💪 Volume Pompes + Tractions — 14j</div>
              <div class="card-sub">Vert : Pompes · Bleu : Tractions (normalisé vs cible)</div>
            </div>
            <span class="pill badge-muted mono">${volChart.totalPush14}p · ${volChart.totalPull14}t</span>
          </div>
          <div class="ca-svg-wrap">${volChart.svg}</div>
        </section>

        <!-- 5. SUIVI CORPOREL & COFFRE-FORT PHOTOS (100% LOCAL INDEXEDDB) -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">📏 Tour de Taille &amp; Coffre-Fort Photos</div>
              <div class="card-sub">Preuve visuelle vers ${targetWeight} kg sec &amp; dense</div>
            </div>
            ${waist.latest ? `<span class="pill badge-green mono">${waist.latest.waist} cm</span>` : ''}
          </div>

          <div class="stack">
            <div class="row-between">
              <div>
                <div class="small"><strong>Tour de taille au nombril (${esc(shortDate(selDate))})</strong></div>
                <div class="small muted">
                  ${waist.delta !== null ? `Évolution : ${waist.delta > 0 ? '+' : ''}${waist.delta} cm depuis le ${esc(shortDate(waist.first.ds))}` : 'Mesure le matin à jeun 1×/semaine'}
                  ${waist.ratio ? ` · Ratio taille/hauteur : ${waist.ratio}` : ''}
                </div>
              </div>
            </div>
            <div class="row" style="gap:8px;align-items:center">
              <button type="button" class="btn btn-secondary btn-sm" data-ca-action="waist-step" data-delta="-0.5">−0.5</button>
              <input type="number" inputmode="decimal" step="0.5" min="50" max="160" class="input mono" style="text-align:center" placeholder="ex. 86.5 cm" value="${waist.selectedWaist !== null ? esc(waist.selectedWaist) : ''}" data-ca-change="waist-input" aria-label="Tour de taille en cm">
              <button type="button" class="btn btn-secondary btn-sm" data-ca-action="waist-step" data-delta="0.5">+0.5</button>
            </div>
          </div>

          <div class="divider"></div>

          <div class="ca-privacy-note">
            🔒 <strong>100 % stocké sur ton iPhone — jamais synchronisé sur le cloud</strong> (IndexedDB local uniquement, compressé &lt; 250 Ko, exclu du Gist et des exports).
          </div>

          <div data-role="photo-vault-root">${renderPhotoVaultInner()}</div>
        </section>

        <!-- 6A. VITRINE DES 12 BADGES DE PREUVES RÉELLES -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">🏅 12 Badges de Preuves Réelles</div>
              <div class="card-sub">Zéro gadget : chaque badge = une vraie preuve</div>
            </div>
            <span class="pill badge-green mono">${unlockedCount} / 12</span>
          </div>
          <div class="ca-badge-grid">
            ${gamif.badges.map((b) => `
              <div class="ca-badge-card ${b.unlocked ? 'unlocked' : ''}">
                <div class="ca-badge-top">
                  <span class="ca-badge-ico">${b.icon}</span>
                  <span class="ca-badge-state ${b.unlocked ? 'ok' : 'lock'}">${b.unlocked ? 'ACQUIS ✓' : 'EN COURS'}</span>
                </div>
                <div class="ca-badge-title">${esc(b.title)}</div>
                <div class="ca-badge-desc">${esc(b.desc)}</div>
                <div class="ca-badge-prog">${esc(b.progressText)}</div>
              </div>
            `).join('')}
          </div>
        </section>

        <!-- 6B. REVUE HEBDOMADAIRE DU DIMANCHE -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">🗓️ Revue du Dimanche (${esc(weekKey)})</div>
              <div class="card-sub">10 min chrono · +50 XP</div>
            </div>
            <span class="pill badge-muted mono">${last7.consistency7}% / 7j</span>
          </div>
          <form class="stack" data-ca-submit="weekly-review">
            <div>
              <label class="small muted" for="ca-rev-win">Preuve de fierté #1 de la semaine</label>
              <input id="ca-rev-win" name="topWin" class="input mt-8" placeholder="Ex : 6/7 actifs, 3 séances midi tenues, 0 Nutella" value="${esc(curRev.topWin || '')}">
            </div>
            <div>
              <label class="small muted" for="ca-rev-adj">1 seul ajustement pour la semaine prochaine</label>
              <input id="ca-rev-adj" name="oneAdjustment" class="input mt-8" placeholder="Ex : Coupure tél 21h30 + dernier café 11h30" value="${esc(curRev.oneAdjustment || '')}">
            </div>
            <button type="submit" class="btn btn-primary btn-block">💾 Enregistrer la revue ${esc(weekKey)}</button>
          </form>
          ${pastReviews.length ? `
            <div class="divider"></div>
            <div class="stack">
              ${pastReviews.slice(0, 4).map((r) => `
                <div class="ca-journal-item">
                  <div class="row-between small">
                    <strong>${esc(r.week)}</strong>
                    <span class="muted mono">${r.consistencyPct != null ? r.consistencyPct + '% constance' : ''}${r.avgSleep != null ? ' · ' + r.avgSleep + 'h' : ''}${r.avgWeight != null ? ' · ' + r.avgWeight + 'kg' : ''}</span>
                  </div>
                  <div class="small">🏆 ${esc(r.topWin || '—')}</div>
                  <div class="small muted">🎯 Ajustement : ${esc(r.oneAdjustment || '—')}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </section>

        <!-- 6C. JOURNAL UNIFIÉ -->
        <section class="card stack">
          <div class="card-head">
            <div>
              <div class="card-title">📝 Journal Unifié</div>
              <div class="card-sub">PWA, Telegram &amp; Coach fusionnés</div>
            </div>
            <span class="pill badge-muted mono">${rawJournal.length} entrées</span>
          </div>

          <form class="row" style="gap:6px" data-ca-submit="quick-journal">
            <input name="note" class="input" placeholder="Ajouter une note / victoire rapide…" autocomplete="off">
            <button type="submit" class="btn btn-secondary btn-sm">+ Log</button>
          </form>

          <div class="chip-grid" style="display:flex;flex-wrap:wrap;gap:6px">
            ${[
              { id: 'all', lbl: 'Tout' },
              { id: 'pwa', lbl: '📱 PWA' },
              { id: 'telegram', lbl: '✈️ Telegram' },
              { id: 'coach', lbl: '🔥 Coach' },
              { id: 'workout', lbl: '🏋️ Séances' }
            ].map((f) => `
              <button type="button" class="chip ${uiState.journalFilter === f.id ? 'active' : ''}" data-ca-action="journal-filter" data-val="${f.id}">${f.lbl}</button>
            `).join('')}
          </div>

          ${visibleJournal.length ? `
            <div class="stack">
              ${visibleJournal.map((entry) => {
                const src = entry.source || 'pwa';
                const srcLabel = src === 'telegram' ? '✈️ Telegram' : (src === 'coach' ? '🔥 Coach' : '📱 PWA');
                const srcCls = src === 'telegram' ? 'ca-src-telegram' : (src === 'coach' ? 'ca-src-coach' : 'ca-src-pwa');
                const timePart = entry.ts ? String(entry.ts).slice(11, 16) : '';
                return `
                  <div class="ca-journal-item">
                    <div class="row-between">
                      <span class="ca-src-pill ${srcCls}">${srcLabel}</span>
                      <span class="small muted mono">${esc(entry.date || '')}${timePart ? ' · ' + esc(timePart) : ''}</span>
                    </div>
                    <div class="small">${esc(entry.text || '')}</div>
                  </div>
                `;
              }).join('')}
            </div>
            ${filteredJournal.length > visibleJournal.length ? `
              <button type="button" class="btn btn-ghost btn-sm btn-block" data-ca-action="journal-more">Voir plus (${filteredJournal.length - visibleJournal.length} restants)</button>
            ` : ''}
          ` : `<div class="small muted" style="text-align:center;padding:10px 0">Aucune entrée pour ce filtre.</div>`}
        </section>
      </div>
    `;

    // Kick off async IndexedDB photo load on first render
    if (uiState.photoStatus === 'idle') {
      loadPhotosAsync();
    }
  }

  /* --------------------------------------------------------------------------
     CLEAN EVENT DELEGATION (attached once per containerEl)
     -------------------------------------------------------------------------- */
  function bindEventsOnce(containerEl) {
    if (boundContainers.has(containerEl)) return;
    boundContainers.add(containerEl);

    containerEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-ca-action]');
      if (!btn || !containerEl.contains(btn)) return;
      const action = btn.getAttribute('data-ca-action');

      if (action === 'coach-sit') {
        uiState.coachKey = btn.getAttribute('data-sit') || 'audit';
        haptic();
        renderProgressTab(uiState.containerEl, uiState.state, uiState.selectedDate);
        return;
      }

      if (action === 'jump-tab') {
        const tab = btn.getAttribute('data-tab');
        haptic();
        if (tab && window.CoachUI && typeof window.CoachUI.setTab === 'function') {
          window.CoachUI.setTab(tab);
        }
        return;
      }

      if (action === 'hm-select') {
        const ds = btn.getAttribute('data-date');
        if (ds) {
          uiState.heatmapDate = ds;
          haptic();
          renderProgressTab(uiState.containerEl, uiState.state, uiState.selectedDate);
        }
        return;
      }

      if (action === 'open-day') {
        const ds = btn.getAttribute('data-date');
        haptic();
        if (window.CoachUI) {
          if (ds && typeof window.CoachUI.selectDate === 'function') window.CoachUI.selectDate(ds);
          if (typeof window.CoachUI.setTab === 'function') window.CoachUI.setTab('today');
        }
        return;
      }

      if (action === 'weight-win') {
        uiState.weightWindow = Number(btn.getAttribute('data-win')) === 14 ? 14 : 30;
        haptic();
        renderProgressTab(uiState.containerEl, uiState.state, uiState.selectedDate);
        return;
      }

      if (action === 'waist-step') {
        const delta = Number(btn.getAttribute('data-delta')) || 0;
        const d = getDay(uiState.state, uiState.selectedDate);
        const cur = d ? val(d.waistCm, null) : null;
        const base = typeof cur === 'number' ? cur : (computeWaistSummary(uiState.state, uiState.selectedDate).latest?.waist || 86.0);
        const nextVal = Math.min(160, Math.max(50, round1(base + delta)));
        if (window.CoachStore && typeof window.CoachStore.setDayField === 'function') {
          window.CoachStore.setDayField(uiState.selectedDate, 'waistCm', nextVal);
          haptic();
          toast(`Tour de taille : ${nextVal} cm`, 'ok');
        }
        return;
      }

      if (action === 'pick-a') {
        uiState.compareA = btn.getAttribute('data-id') || '';
        uiState.confirmDeleteId = '';
        haptic();
        patchPhotoVaultDom();
        return;
      }

      if (action === 'pick-b') {
        uiState.compareB = btn.getAttribute('data-id') || '';
        uiState.confirmDeleteId = '';
        haptic();
        patchPhotoVaultDom();
        return;
      }

      if (action === 'del-photo') {
        const id = btn.getAttribute('data-id');
        if (!id) return;
        if (uiState.confirmDeleteId !== id) {
          uiState.confirmDeleteId = id;
          patchPhotoVaultDom();
          return;
        }
        uiState.confirmDeleteId = '';
        idbDeletePhoto(id)
          .then(() => {
            uiState.photos = uiState.photos.filter((p) => p.id !== id);
            syncCompareSelection();
            haptic();
            toast('Photo supprimée de ton iPhone', 'info');
            patchPhotoVaultDom();
          })
          .catch(() => toast('Erreur lors de la suppression', 'err'));
        return;
      }

      if (action === 'journal-filter') {
        uiState.journalFilter = btn.getAttribute('data-val') || 'all';
        uiState.journalLimit = 20;
        haptic();
        renderProgressTab(uiState.containerEl, uiState.state, uiState.selectedDate);
        return;
      }

      if (action === 'journal-more') {
        uiState.journalLimit += 25;
        renderProgressTab(uiState.containerEl, uiState.state, uiState.selectedDate);
      }
    });

    containerEl.addEventListener('change', (ev) => {
      const target = ev.target;
      const mode = target && target.getAttribute ? target.getAttribute('data-ca-change') : null;
      if (!mode) return;

      if (mode === 'waist-input') {
        const raw = String(target.value || '').trim().replace(',', '.');
        if (!raw) {
          if (window.CoachStore && typeof window.CoachStore.setDayField === 'function') {
            window.CoachStore.setDayField(uiState.selectedDate, 'waistCm', null);
          }
          return;
        }
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 45 || num > 180) {
          toast('Saisis une valeur entre 45 et 180 cm', 'warn');
          return;
        }
        const rounded = round1(num);
        if (window.CoachStore && typeof window.CoachStore.setDayField === 'function') {
          window.CoachStore.setDayField(uiState.selectedDate, 'waistCm', rounded);
          haptic();
          toast(`Tour de taille enregistré : ${rounded} cm`, 'ok');
        }
        return;
      }

      if (mode === 'compare-a') {
        uiState.compareA = target.value;
        patchPhotoVaultDom();
        return;
      }

      if (mode === 'compare-b') {
        uiState.compareB = target.value;
        patchPhotoVaultDom();
        return;
      }

      if (mode === 'add-photo') {
        const file = target.files && target.files[0];
        if (!file) return;
        uiState.uploadingPhoto = true;
        patchPhotoVaultDom();

        compressImageFile(file)
          .then(({ dataUrl, sizeKb }) => {
            const ds = uiState.selectedDate || todayDateStr();
            const d = getDay(uiState.state, ds);
            const wt = d ? val(d.weightKg, null) : null;
            const wst = d ? val(d.waistCm, null) : null;
            const record = {
              id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              date: ds,
              weightKg: typeof wt === 'number' ? wt : null,
              waistCm: typeof wst === 'number' ? wst : null,
              dataUrl,
              sizeKb
            };
            return idbPutPhoto(record).then(() => record);
          })
          .then((record) => {
            uiState.uploadingPhoto = false;
            uiState.photos.push(record);
            uiState.photos.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)));
            uiState.compareB = record.id;
            if (!uiState.compareA && uiState.photos.length) uiState.compareA = uiState.photos[0].id;
            haptic();
            toast(`📸 Photo enregistrée en local (${record.sizeKb} Ko)`, 'ok');
            patchPhotoVaultDom();
          })
          .catch((err) => {
            uiState.uploadingPhoto = false;
            toast((err && err.message) ? err.message : 'Erreur ajout photo', 'err');
            patchPhotoVaultDom();
          });
      }
    });

    containerEl.addEventListener('submit', (ev) => {
      const form = ev.target.closest('[data-ca-submit]');
      if (!form || !containerEl.contains(form)) return;
      ev.preventDefault();
      const kind = form.getAttribute('data-ca-submit');

      if (kind === 'weekly-review') {
        const fd = new FormData(form);
        const topWin = String(fd.get('topWin') || '').trim();
        const oneAdjustment = String(fd.get('oneAdjustment') || '').trim();
        if (!topWin && !oneAdjustment) {
          toast('Note au moins ta victoire #1 ou ton ajustement !', 'warn');
          return;
        }
        const wk = isoWeekKey(uiState.selectedDate || todayDateStr());
        const l7 = gatherLast7Stats(uiState.state, uiState.selectedDate || todayDateStr());
        const payload = {
          week: wk,
          topWin,
          oneAdjustment,
          consistencyPct: l7.consistency7,
          avgSleep: l7.avgSleep,
          avgWeight: l7.avgWeight7
        };
        if (window.CoachStore && typeof window.CoachStore.saveWeeklyReview === 'function') {
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
          window.CoachStore.saveWeeklyReview(wk, payload);
          haptic();
          toast(`Revue ${wk} enregistrée ! (+50 XP)`, 'ok');
        }
        return;
      }

      if (kind === 'quick-journal') {
        const fd = new FormData(form);
        const note = String(fd.get('note') || '').trim();
        if (!note) return;
        if (window.CoachStore && typeof window.CoachStore.addJournalEntry === 'function') {
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
          form.reset();
          window.CoachStore.addJournalEntry(note, 'note', uiState.selectedDate || todayDateStr());
          haptic();
          toast('Note ajoutée au journal', 'ok');
        }
      }
    });
  }

  window.CoachAnalytics = {
    computeGamification,
    evaluateCoachCash,
    renderProgressTab
  };
})();
