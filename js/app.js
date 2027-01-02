/* ============================================================================
   COACH 2027 v2.0 — UI CONTROLLER & APP SHELL (js/app.js)
   Exports: window.CoachUI ({ toast, setTab, selectDate, haptic, esc, render })
   Owns: Header, Date Navigator, Tab Routing, Aujourd'hui, Réglages, SW lifecycle
   ============================================================================ */
(() => {
  'use strict';

  const PREFS_KEY = 'coach_2027_prefs_v1';
  const GIST_API = 'https://api.github.com/gists';
  const APP_PUBLIC_URL = 'https://mbineau.github.io/coach-2027/';

  const FALLBACK_NUTRITION_META = [
    { key: 'protein', label: 'Protéines OK', hint: '1 grosse portion/repas' },
    { key: 'noJunk', label: '0 Nutella / grignotage', hint: 'Arrêt net pain de mie + Nutella 16h' },
    { key: 'noLiquidCal', label: '0 soda / bière / vin sem.', hint: 'Eau/thé sem. · vigilance WE' },
    { key: 'cleanBreakfast', label: 'Fromage blanc / 0 cajou', hint: 'Skyr/FB matin ou café noir' },
    { key: 'caffeineCutoff', label: 'Café ≤ 12h00', hint: '2–3 tasses max avant midi', full: true }
  ];

  const FALLBACK_SUPPLEMENT_KEYS = [
    'creatine', 'magnesium', 'glycine', 'omega3', 'multivit', 'theanine'
  ];

  const VALID_TABS = ['today', 'workouts', 'tools', 'progress', 'settings'];

  /* --------------------------------------------------------------------------
     Safe Store Accessors & Formatting Helpers
     -------------------------------------------------------------------------- */
  function Store() {
    return window.CoachStore || null;
  }

  function esc(str) {
    if (Store() && typeof Store().esc === 'function') {
      return Store().esc(str);
    }
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayStr() {
    if (Store() && typeof Store().todayDateStr === 'function') {
      return Store().todayDateStr();
    }
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Paris',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (e) {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }

  function shiftDate(dateStr, deltaDays) {
    if (Store() && typeof Store().shiftDateStr === 'function') {
      return Store().shiftDateStr(dateStr, deltaDays);
    }
    const p = String(dateStr).split('-').map(Number);
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + deltaDays));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }

  function currentParisHHMM() {
    try {
      return new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Europe/Paris',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(new Date());
    } catch (e) {
      const d = new Date();
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
  }

  function formatDateShortFr(dateStr) {
    const p = String(dateStr).split('-').map(Number);
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0));
    try {
      const s = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC'
      }).format(dt);
      return s.replace(/^\w/, c => c.toUpperCase());
    } catch (e) {
      return dateStr;
    }
  }

  function fieldVal(dayObj, key, fallback) {
    if (!dayObj || dayObj[key] == null) return fallback;
    if (Store() && typeof Store().val === 'function') {
      return Store().val(dayObj[key], fallback);
    }
    const f = dayObj[key];
    if (typeof f === 'object' && 'value' in f) {
      return f.value === undefined || f.value === null ? fallback : f.value;
    }
    return f;
  }

  function nestedBool(dayObj, groupKey, subKey) {
    if (!dayObj || !dayObj[groupKey] || !dayObj[groupKey][subKey]) return false;
    return Boolean(fieldVal(dayObj[groupKey], subKey, false));
  }

  function getNutritionMeta() {
    const S = Store();
    if (S && Array.isArray(S.NUTRITION_META) && S.NUTRITION_META.length) {
      return S.NUTRITION_META;
    }
    return FALLBACK_NUTRITION_META;
  }

  function getSupplementKeys() {
    const S = Store();
    if (S && Array.isArray(S.SUPPLEMENT_META) && S.SUPPLEMENT_META.length) {
      return S.SUPPLEMENT_META.map(item => item.key);
    }
    if (S && S.SUPPLEMENT_META && typeof S.SUPPLEMENT_META === 'object') {
      return Object.keys(S.SUPPLEMENT_META);
    }
    return FALLBACK_SUPPLEMENT_KEYS;
  }

  /* --------------------------------------------------------------------------
     Local UI Preferences (Theme + Manual Day Level Flags)
     -------------------------------------------------------------------------- */
  function getPrefs() {
    const S = Store();
    if (S && typeof S.loadPrefs === 'function') {
      const p = S.loadPrefs() || {};
      if (!p.manualLevelDates || typeof p.manualLevelDates !== 'object') p.manualLevelDates = {};
      if (!p.theme) p.theme = 'dark';
      return p;
    }
    const def = { theme: 'dark', manualLevelDates: {} };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign(def, parsed, {
          manualLevelDates: (parsed && parsed.manualLevelDates && typeof parsed.manualLevelDates === 'object')
            ? parsed.manualLevelDates : {}
        });
      }
    } catch (e) {}
    return def;
  }

  function persistPrefs(nextPrefs) {
    const S = Store();
    if (S && typeof S.savePrefs === 'function') {
      S.savePrefs(nextPrefs);
      return;
    }
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(nextPrefs));
    } catch (e) {}
  }

  let prefs = getPrefs();

  const ui = {
    tab: 'today',
    selectedDate: todayStr(),
    showToken: false,
    showPairingBox: false,
    swStatus: 'vérification…',
    swWaiting: null,
    deferredRender: false,
    deferredTimer: null,
    toastTimer: null
  };

  /* --------------------------------------------------------------------------
     Theme & Haptics & Toast
     -------------------------------------------------------------------------- */
  function isEffectiveLight() {
    if (prefs.theme === 'light') return true;
    if (prefs.theme === 'dark') return false;
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
  }

  function applyTheme() {
    if (prefs.theme === 'light') {
      document.body.setAttribute('data-theme', 'light');
    } else if (prefs.theme === 'dark') {
      document.body.setAttribute('data-theme', 'dark');
    } else {
      document.body.removeAttribute('data-theme');
    }
    const meta = document.getElementById('meta-theme-color');
    if (meta) {
      meta.setAttribute('content', isEffectiveLight() ? '#F3F5F9' : '#0B0D12');
    }
  }

  function haptic(ms) {
    try {
      if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
        navigator.vibrate(typeof ms === 'number' ? ms : 12);
      }
    } catch (e) {}
  }

  function toast(msg, kind) {
    const el = document.getElementById('toast');
    if (!el) return;
    const k = kind || 'info';
    el.textContent = String(msg || '');
    el.className = `toast toast-${k} show`;
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 2600);
  }

  /* --------------------------------------------------------------------------
     Traffic Light & Ultra-Cash Dynamic Quote
     -------------------------------------------------------------------------- */
  function getNormalizedTrafficLight(state, dateStr) {
    const S = Store();
    const day = (S && typeof S.getDay === 'function')
      ? S.getDay(state, dateStr)
      : ((state && state.days && state.days[dateStr]) || {});

    const raw = (S && typeof S.computeTrafficLight === 'function')
      ? S.computeTrafficLight(state, dateStr)
      : { color: 'green', label: 'FEU VERT', emoji: '🟢', reason: '', shortDirective: 'Pleine puissance' };

    const rawColor = String(raw.color || 'green').toLowerCase();
    const color = (rawColor === 'red' || rawColor === 'rouge')
      ? 'red'
      : (rawColor === 'orange' ? 'orange' : 'green');

    const emoji = raw.emoji || (color === 'green' ? '🟢' : (color === 'orange' ? '🟠' : '🔴'));
    const label = raw.label || (color === 'green' ? 'FEU VERT' : (color === 'orange' ? 'FEU ORANGE' : 'FEU ROUGE'));
    const shortDirective = raw.shortDirective || raw.directive || (
      color === 'green'
        ? 'Séance complète 30–35 min + Projet Cash'
        : (color === 'orange'
          ? 'Séance adaptée 20 min (RIR 2–3) ou marche + lombaires'
          : '0 muscu lourde · 15–20 min marche + 5 min lombaires + dodo tôt')
    );

    const sleepH = fieldVal(day, 'sleepHours', null);
    const babyDuty = Boolean(fieldVal(day, 'babyDuty', false));
    const chantier = fieldVal(day, 'chantierLoad', 'repos');
    const workout = fieldVal(day, 'workout', 'non');
    const targetW = Number(state && state.profile && state.profile.targetWeightKg) || 76;

    let quote = raw.quote || '';
    let sub = raw.reason || raw.sub || '';

    if (!quote) {
      if (color === 'red') {
        quote = (babyDuty || (typeof sleepH === 'number' && sleepH < 5.0))
          ? 'Nuit flinguée. Ton ego veut forcer, ta biologie dit non : 15 min de marche, 5 min lombaires, zéro déficit brutal et tu te couches tôt. Survie intelligente.'
          : 'Deux nuits sous 6h d’affilée : tu ne joues pas au héros aujourd’hui. Marche 20 min, décompresse les lombaires à la barre, protéines OK et au lit tôt.';
        if (!sub) sub = 'Un Jour Minimum aujourd’hui valide ta discipline sans te blesser.';
      } else if (color === 'orange') {
        quote = chantier === 'lourd'
          ? 'Chantier lourd au menu : t’es pas un robot. Protège tes lombaires — séance courte 20 min ou marche + préhab, protéines à bloc et hydratation.'
          : `Nuit moyenne${typeof sleepH === 'number' ? ' (' + sleepH.toFixed(1) + 'h)' : ''}. Pas d’excuse pour rien branler, mais pas de bêtise : mode Orange 20 min à 12h15, 0 Nutella à 16h et coupe les écrans ce soir.`;
        if (!sub) sub = 'Objectif : garder l’élan sans creuser la dette de fatigue.';
      } else {
        if (typeof sleepH !== 'number') {
          quote = 'Pose ton sommeil ci-dessous en 2 secondes. Si t’as dormi ≥ 6h15 : zéro blabla, à 12h15 tu bouges ton cul sur la barre de traction.';
          if (!sub) sub = 'Rappel : 31 ans, pas 75. Le Nutella ne construit pas tes épaules.';
        } else if (workout === 'complet') {
          quote = `Séance pliée, t’as fait le boulot. Verrouille tes 5 règles nutrition, ton bloc Projet Cash et coupe l’écran ce soir pour garder l’avance vers ${targetW} kg.`;
          if (!sub) sub = 'C’est comme ça qu’on forge un physique sec et dense.';
        } else {
          quote = `T’as dormi (${sleepH.toFixed(1)}h) et pas de gros œuvre : zéro excuse valable. 12h15 séance complète, pompes/tractions propres, 0 cajou, 0 Nutella.`;
          if (!sub) sub = 'Bouge ton cul — 30 minutes à midi et tu te sens fier toute la soirée.';
        }
      }
    }

    return { color, emoji, label, shortDirective, quote, sub };
  }

  function getDayLevelInfo(level) {
    switch (level) {
      case 'boss': return { label: 'Boss 🏆', badgeCls: 'badge-purple' };
      case 'standard': return { label: 'Standard', badgeCls: 'badge-green' };
      case 'minimum': return { label: 'Minimum', badgeCls: 'badge-orange' };
      default: return { label: 'Zéro', badgeCls: 'badge-muted' };
    }
  }

  function computeFallbackGamification(state) {
    const days = (state && state.days) || {};
    let xp = 0;
    Object.values(days).forEach(d => {
      const lvl = fieldVal(d, 'dayLevel', 'zero');
      if (lvl === 'minimum') xp += 25;
      else if (lvl === 'standard') xp += 55;
      else if (lvl === 'boss') xp += 100;
      if (fieldVal(d, 'workout', 'non') !== 'non') xp += 30;
      if (fieldVal(d, 'lumbarPrehab', false)) xp += 15;
    });
    const level = Math.max(1, Math.floor(xp / 250) + 1);
    const titles = ['Recrue', 'Soldat', 'Solide', 'Athlète', 'Roc 2027', 'Machine'];
    return { xp, level, rankTitle: titles[Math.min(titles.length - 1, level - 1)] };
  }

  function getGamification(state) {
    try {
      if (window.CoachAnalytics && typeof window.CoachAnalytics.computeGamification === 'function') {
        const g = window.CoachAnalytics.computeGamification(state);
        if (g && typeof g.level === 'number') return g;
      }
    } catch (e) {}
    return computeFallbackGamification(state);
  }

  /* --------------------------------------------------------------------------
     Header, Sync Pill & Date Navigator Rendering
     -------------------------------------------------------------------------- */
  function readSyncInfo() {
    const S = Store();
    const cfg = (S && typeof S.loadSyncConfig === 'function') ? (S.loadSyncConfig() || {}) : {};
    const stRaw = (S && typeof S.getSyncStatus === 'function') ? S.getSyncStatus() : null;
    const stObj = (stRaw && typeof stRaw === 'object') ? stRaw : (typeof stRaw === 'string' ? { status: stRaw } : {});
    return {
      enabled: Boolean(stObj.enabled !== undefined ? stObj.enabled : (cfg.enabled || (cfg.token && cfg.gistId))),
      token: cfg.token || '',
      gistId: cfg.gistId || stObj.gistId || '',
      filename: cfg.filename || (S && S.GIST_FILENAME) || 'coach-2027-data.json',
      status: stObj.status || cfg.status || 'idle',
      dirty: Boolean(stObj.dirty !== undefined ? stObj.dirty : cfg.dirty),
      lastSyncAt: stObj.lastSyncAt || cfg.lastSyncAt || '',
      lastError: stObj.lastError || cfg.lastError || ''
    };
  }

  function renderSyncPill() {
    const el = document.getElementById('sync-pill');
    if (!el) return;
    const info = readSyncInfo();
    if (!info.enabled) {
      el.className = 'sync-pill';
      el.textContent = '☁️ Local';
      return;
    }
    if (navigator.onLine === false) {
      el.className = 'sync-pill dirty';
      el.textContent = '✈️ Offline';
      return;
    }
    switch (info.status) {
      case 'syncing':
        el.className = 'sync-pill syncing';
        el.textContent = '🔄 Sync…';
        break;
      case 'dirty':
        el.className = 'sync-pill dirty';
        el.textContent = '⏳ Envoi…';
        break;
      case 'error':
        el.className = 'sync-pill error';
        el.textContent = '⚠️ Erreur';
        break;
      default:
        el.className = 'sync-pill ok';
        el.textContent = '☁️ Sync';
    }
  }

  function renderHeader(state) {
    const tStr = todayStr();
    const sub = document.getElementById('header-sub');
    if (sub) {
      const tl = getNormalizedTrafficLight(state, tStr);
      const name = (state && state.profile && state.profile.name) || 'Maxime';
      sub.textContent = `${name} · ${tl.emoji} ${tl.label}`;
    }

    const xpBtn = document.getElementById('xp-badge');
    const xpTxt = document.getElementById('xp-badge-text');
    if (xpTxt) {
      const g = getGamification(state);
      xpTxt.textContent = `Nv.${g.level}`;
      if (xpBtn) xpBtn.title = `${g.rankTitle || 'Coach'} · ${g.xp || 0} XP`;
    }

    const dateLabel = document.getElementById('date-label');
    const dateTodayBtn = document.getElementById('date-today-btn');
    const dateNextBtn = document.getElementById('date-next');
    const isToday = ui.selectedDate === tStr;
    const isYesterday = ui.selectedDate === shiftDate(tStr, -1);

    if (dateLabel) {
      const shortFr = formatDateShortFr(ui.selectedDate);
      if (isToday) {
        dateLabel.textContent = `Aujourd’hui · ${shortFr}`;
      } else if (isYesterday) {
        dateLabel.textContent = `Hier · ${shortFr}`;
      } else {
        dateLabel.textContent = `${shortFr} · ${ui.selectedDate.slice(0, 4)}`;
      }
    }
    if (dateTodayBtn) {
      dateTodayBtn.classList.toggle('hidden', isToday);
    }
    if (dateNextBtn) {
      dateNextBtn.disabled = ui.selectedDate >= tStr;
    }

    renderSyncPill();
  }

  /* --------------------------------------------------------------------------
     TAB 1 — AUJOURD'HUI (< 45s Ultra-Fast Daily Check-In)
     -------------------------------------------------------------------------- */
  function renderTodayTab(containerEl, state, ds) {
    const S = Store();
    const day = (S && typeof S.getDay === 'function')
      ? S.getDay(state, ds)
      : ((state.days && state.days[ds]) || {});
    const p = state.profile || {};
    const tl = getNormalizedTrafficLight(state, ds);

    const sleepH = fieldVal(day, 'sleepHours', null);
    const sleepQ = Number(fieldVal(day, 'sleepQuality', 0)) || 0;
    const babyDuty = Boolean(fieldVal(day, 'babyDuty', false));
    const energyMood = Number(fieldVal(day, 'energyMood', 0)) || 0;

    const chantier = fieldVal(day, 'chantierLoad', 'repos');
    const workout = fieldVal(day, 'workout', 'non');
    const workoutType = fieldVal(day, 'workoutType', '');
    const lumbar = Boolean(fieldVal(day, 'lumbarPrehab', false));

    const pushups = Number(fieldVal(day, 'pushups', 0)) || 0;
    const pullups = Number(fieldVal(day, 'pullups', 0)) || 0;
    const steps = Number(fieldVal(day, 'steps', 0)) || 0;

    const waterMl = Number(fieldVal(day, 'waterMl', 0)) || 0;
    const caffeineCups = Number(fieldVal(day, 'caffeineCups', 0)) || 0;
    const lastCaf = String(fieldVal(day, 'lastCaffeineHour', '') || '');
    const focusMin = Number(fieldVal(day, 'focusMinutes', 0)) || 0;

    const reading = Boolean(fieldVal(day, 'readingOrAudio', false));
    const projectDone = Boolean(fieldVal(day, 'projectDone', false));
    const weightKg = fieldVal(day, 'weightKg', null);
    const waistCm = fieldVal(day, 'waistCm', null);
    const prideNote = String(fieldVal(day, 'prideNote', '') || '');

    const autoLevel = (S && typeof S.computeAutoDayLevel === 'function')
      ? S.computeAutoDayLevel(day, p)
      : 'zero';
    const dayLevel = fieldVal(day, 'dayLevel', autoLevel) || autoLevel;
    const lvlInfo = getDayLevelInfo(dayLevel);
    prefs = getPrefs();

    const pushTarget = Number(p.pushupTarget) || 100;
    const pullTarget = Number(p.pullupTarget) || 30;
    const stepsTarget = Number(p.stepsTarget) || 7500;
    const waterTarget = Number(p.waterTargetMl) || 2500;
    const cafLimit = Number(p.caffeineLimitCups) || 3;
    const focusTarget = Number(p.focusTargetMin) || 25;
    const targetWeight = Number(p.targetWeightKg) || 76.0;

    const pushPct = Math.min(100, Math.round((pushups / pushTarget) * 100));
    const pullPct = Math.min(100, Math.round((pullups / pullTarget) * 100));
    const stepsPct = Math.min(100, Math.round((steps / stepsTarget) * 100));
    const waterPct = Math.min(100, Math.round((waterMl / waterTarget) * 100));

    const nutMeta = getNutritionMeta();
    const nutCount = nutMeta.reduce((acc, item) => acc + (nestedBool(day, 'nutritionRules', item.key) ? 1 : 0), 0);

    const suppKeys = getSupplementKeys();
    const suppDone = suppKeys.reduce((acc, k) => acc + (nestedBool(day, 'supplements', k) ? 1 : 0), 0);
    const suppTotal = suppKeys.length || 6;

    const cafAfterNoon = Boolean(lastCaf && lastCaf > '12:00');
    const cafTileCls = (caffeineCups > cafLimit || cafAfterNoon)
      ? 'danger'
      : (caffeineCups === cafLimit ? 'warn' : '');
    const waterTileCls = waterMl >= waterTarget ? 'ok' : '';
    const suppTileCls = suppDone >= suppTotal ? 'ok' : (suppDone >= 3 ? 'warn' : '');

    const moodChoices = [
      { v: 1, l: '1 🪫', cls: 'active-red' },
      { v: 2, l: '2 😕', cls: 'active-orange' },
      { v: 3, l: '3 😐', cls: 'active' },
      { v: 4, l: '4 💪', cls: 'active-green' },
      { v: 5, l: '5 🔥', cls: 'active-purple' }
    ];

    containerEl.innerHTML = `
      <!-- Traffic Light Banner + Ultra-Cash Quote + Day Level -->
      <section class="traffic-banner ${tl.color}">
        <div class="traffic-top">
          <span class="traffic-badge">${esc(tl.emoji)} ${esc(tl.label)}</span>
          <span class="${lvlInfo.badgeCls}">${esc(lvlInfo.label)}</span>
        </div>
        <p class="traffic-quote">${esc(tl.quote)}</p>
        <div class="traffic-sub"><strong>Cap :</strong> ${esc(tl.shortDirective)}${tl.sub ? ' · ' + esc(tl.sub) : ''}</div>
      </section>

      <!-- 1. SOMMEIL, BÉBÉ & ÉNERGIE -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">😴 Sommeil &amp; Énergie</div>
          <div class="card-meta num">${typeof sleepH === 'number' ? sleepH.toFixed(1) + ' h' : 'Non saisi'}</div>
        </div>

        <div class="row-between">
          <div>
            <div class="label-main">Heures dormies</div>
            <div class="label-sub">Seuil Feu Vert ≥ 6,2 h</div>
          </div>
          <div class="stepper">
            <button type="button" class="step-btn" data-action="sleep-delta" data-val="-0.5" aria-label="Retirer 30 min">−</button>
            <span class="step-val num">${typeof sleepH === 'number' ? sleepH.toFixed(1) + 'h' : '—'}</span>
            <button type="button" class="step-btn" data-action="sleep-delta" data-val="0.5" aria-label="Ajouter 30 min">+</button>
          </div>
        </div>

        <div class="quick-pills">
          ${[5.0, 6.0, 6.5, 7.0, 7.5, 8.0].map(h => `
            <button type="button" class="pill num ${sleepH === h ? (h < 5.0 ? 'active-red' : h < 6.2 ? 'active-orange' : 'active') : ''}" data-action="sleep-set" data-val="${h}">${h.toFixed(1)}h</button>
          `).join('')}
        </div>

        <div class="grid-2">
          <div>
            <div class="label-sub mb-8" style="margin-bottom:5px">Qualité réveil (1–5)</div>
            <div class="seg seg-5">
              ${[1, 2, 3, 4, 5].map(q => `
                <button type="button" class="seg-btn num ${sleepQ === q ? (q <= 2 ? 'active-red' : q === 3 ? 'active-orange' : 'active-green') : ''}" data-action="set-num-field" data-field="sleepQuality" data-val="${q}">${q}</button>
              `).join('')}
            </div>
          </div>
          <div>
            <div class="label-sub mb-8" style="margin-bottom:5px">Énergie / Humeur</div>
            <div class="seg seg-5">
              ${moodChoices.map(m => `
                <button type="button" class="seg-btn ${energyMood === m.v ? m.cls : ''}" data-action="set-num-field" data-field="energyMood" data-val="${m.v}" title="Énergie ${m.v}/5">${m.v}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <button type="button" class="toggle-row ${babyDuty ? 'on-orange' : ''}" data-action="toggle-field" data-field="babyDuty">
          <div>
            <div class="label-main">👶 Tour de garde bébé cette nuit</div>
            <div class="label-sub">${babyDuty ? 'Nuit ON (garde active)' : 'Nuit OFF · bouchons OK ✓ (bloc profond protégé)'}</div>
          </div>
          <span class="switch" aria-hidden="true"></span>
        </button>
      </section>

      <!-- 2. CORPS, CHANTIER & DÉFI -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">💪 Corps, Chantier &amp; Défi</div>
          <button type="button" class="btn btn-primary btn-sm" data-action="goto-tab" data-target="workouts">▶ Lancer Séance</button>
        </div>

        <div>
          <div class="label-sub" style="margin-bottom:5px">Charge chantier maison</div>
          <div class="seg seg-4">
            ${[
              { v: 'repos', l: 'Repos' },
              { v: 'leger', l: 'Léger' },
              { v: 'moyen', l: 'Moyen' },
              { v: 'lourd', l: 'Lourd 🧱' }
            ].map(o => `
              <button type="button" class="seg-btn ${chantier === o.v ? (o.v === 'lourd' ? 'active-orange' : 'active') : ''}" data-action="set-field" data-field="chantierLoad" data-val="${o.v}">${o.l}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <div class="label-sub" style="margin-bottom:5px">Statut séance (12h15 pause déj)</div>
          <div class="seg seg-4">
            ${[
              { v: 'non', l: 'Non' },
              { v: 'mobilite', l: 'Mobilité' },
              { v: 'adapte', l: 'Adapté' },
              { v: 'complet', l: 'Complet' }
            ].map(o => `
              <button type="button" class="seg-btn ${workout === o.v ? (o.v === 'complet' ? 'active-green' : o.v === 'adapte' || o.v === 'mobilite' ? 'active-orange' : 'active') : ''}" data-action="set-field" data-field="workout" data-val="${o.v}">${o.l}</button>
            `).join('')}
          </div>
        </div>

        <div class="quick-pills">
          ${[
            { v: 'A', l: 'Séance A' },
            { v: 'B', l: 'Séance B' },
            { v: 'C', l: 'Séance C' },
            { v: 'marche', l: 'Marche' },
            { v: 'defi', l: 'Défi' }
          ].map(o => `
            <button type="button" class="pill ${workoutType === o.v ? 'active-blue' : ''}" data-action="set-workout-type" data-val="${o.v}">${o.l}</button>
          `).join('')}
        </div>

        <button type="button" class="toggle-row ${lumbar ? 'on' : ''}" data-action="toggle-field" data-field="lumbarPrehab">
          <div>
            <div class="label-main">🦴 Préhab Lombaires 5 min</div>
            <div class="label-sub">McGill Big 3 + Dead Hang barre de traction</div>
          </div>
          <span class="switch" aria-hidden="true"></span>
        </button>

        <!-- Pompes -->
        <div class="counter-box">
          <div class="counter-head">
            <span class="label-main">🔥 Pompes</span>
            <span><span class="counter-val num">${pushups}</span> <span class="counter-target num">/ ${pushTarget}</span></span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pushPct}%"></div></div>
          <div class="counter-actions">
            <button type="button" class="cbtn" data-action="counter-delta" data-field="pushups" data-val="-10">−10</button>
            <button type="button" class="cbtn pos" data-action="counter-delta" data-field="pushups" data-val="10">+10</button>
            <button type="button" class="cbtn pos" data-action="counter-delta" data-field="pushups" data-val="25">+25</button>
            <input type="number" inputmode="numeric" class="input input-sm num" value="${pushups}" min="0" max="1000" data-input-field="pushups" aria-label="Nombre de pompes">
          </div>
        </div>

        <!-- Tractions -->
        <div class="counter-box">
          <div class="counter-head">
            <span class="label-main">💪 Tractions</span>
            <span><span class="counter-val num">${pullups}</span> <span class="counter-target num">/ ${pullTarget}</span></span>
          </div>
          <div class="progress-track"><div class="progress-fill blue" style="width:${pullPct}%"></div></div>
          <div class="counter-actions">
            <button type="button" class="cbtn" data-action="counter-delta" data-field="pullups" data-val="-1">−1</button>
            <button type="button" class="cbtn pos" data-action="counter-delta" data-field="pullups" data-val="1">+1</button>
            <button type="button" class="cbtn pos" data-action="counter-delta" data-field="pullups" data-val="5">+5</button>
            <input type="number" inputmode="numeric" class="input input-sm num" value="${pullups}" min="0" max="500" data-input-field="pullups" aria-label="Nombre de tractions">
          </div>
        </div>

        <!-- Pas / Marche -->
        <div class="counter-box">
          <div class="counter-head">
            <span class="label-main">🚶 Pas / Marche</span>
            <span><span class="counter-val num">${steps.toLocaleString('fr-FR')}</span> <span class="counter-target num">/ ${stepsTarget.toLocaleString('fr-FR')}</span></span>
          </div>
          <div class="progress-track"><div class="progress-fill orange" style="width:${stepsPct}%"></div></div>
          <div class="counter-actions">
            <button type="button" class="cbtn" data-action="counter-delta" data-field="steps" data-val="-1000">−1k</button>
            <button type="button" class="cbtn pos" data-action="counter-delta" data-field="steps" data-val="1000">+1k</button>
            <button type="button" class="cbtn pos" data-action="counter-delta" data-field="steps" data-val="2500">+2.5k</button>
            <input type="number" inputmode="numeric" class="input input-sm num" value="${steps}" min="0" max="60000" step="500" data-input-field="steps" aria-label="Nombre de pas">
          </div>
        </div>
      </section>

      <!-- 3. 5 RÈGLES NUTRITION (ZÉRO PESÉE) -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">🥩 5 Règles Nutrition (0 pesée)</div>
          <button type="button" class="pill ${nutCount === nutMeta.length ? 'active' : ''}" data-action="nut-all-clean">${nutCount}/${nutMeta.length} · Tout ✓</button>
        </div>
        <div class="nut-grid">
          ${nutMeta.map(item => {
            const on = nestedBool(day, 'nutritionRules', item.key);
            return `
              <button type="button" class="nut-chip ${on ? 'on' : ''} ${item.full ? 'full' : ''}" data-action="toggle-nut" data-key="${esc(item.key)}">
                <span class="nut-check">${on ? '✓' : ''}</span>
                <div class="flex-1">
                  <div>${esc(item.label)}</div>
                  ${item.hint ? `<div class="label-sub" style="font-weight:500">${esc(item.hint)}</div>` : ''}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <!-- 4. QUICK 1-TAP: EAU + CAFÉINE + COMPLÉMENTS (JUMP OUTILS) -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">⚡ Hydratation, Café &amp; Stack</div>
          <button type="button" class="pill active-blue" data-action="goto-tab" data-target="tools">⏱ Outils →</button>
        </div>

        <div class="vital-strip">
          <!-- Eau -->
          <div class="vital-tile ${waterTileCls}">
            <div class="vital-head">
              <span>💧 Eau</span>
              <span class="num">${waterPct}%</span>
            </div>
            <div class="vital-val">${(waterMl / 1000).toFixed(2)}<span class="small muted">L</span></div>
            <div class="progress-track"><div class="progress-fill blue" style="width:${waterPct}%"></div></div>
            <div class="vital-btns">
              <button type="button" class="vital-btn" data-action="water-add" data-val="250">+250</button>
              <button type="button" class="vital-btn" data-action="water-add" data-val="500">+500</button>
            </div>
          </div>

          <!-- Caféine -->
          <div class="vital-tile ${cafTileCls}">
            <div class="vital-head">
              <span>☕ Café</span>
              <span class="num">${lastCaf || '≤12h'}</span>
            </div>
            <div class="vital-val">${caffeineCups}<span class="small muted">/${cafLimit}</span></div>
            <div class="small muted" style="font-size:10.5px">${cafAfterNoon ? '⚠️ Après 12h' : (caffeineCups > cafLimit ? '⚠️ Limite' : 'OK matin')}</div>
            <div class="vital-btns">
              <button type="button" class="vital-btn" data-action="caffeine-add" data-val="-1">−1</button>
              <button type="button" class="vital-btn" data-action="caffeine-add" data-val="1">+1 ☕</button>
            </div>
          </div>

          <!-- Compléments -->
          <div class="vital-tile ${suppTileCls}">
            <div class="vital-head">
              <span>💊 Stack</span>
              <span>0 Whey</span>
            </div>
            <div class="vital-val">${suppDone}<span class="small muted">/${suppTotal}</span></div>
            <div class="small muted" style="font-size:10.5px">${suppDone >= suppTotal ? 'Complet ✓' : 'Matin/Soir'}</div>
            <div class="vital-btns">
              <button type="button" class="vital-btn" data-action="goto-tab" data-target="tools">Cocher →</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. MENTAL, PROJET CASH, POIDS, TAILLE & FIERTÉ -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">🧠 Mental, Projet Cash &amp; Fierté</div>
          <button type="button" class="pill" data-action="goto-tab" data-target="tools">⏱ Pomodoro${focusMin ? ' · ' + focusMin + 'm' : ''}</button>
        </div>

        <button type="button" class="toggle-row ${reading ? 'on' : ''}" data-action="toggle-field" data-field="readingOrAudio">
          <div>
            <div class="label-main">📚 Lecture (10 p.) / Audio chantier</div>
            <div class="label-sub">Zéro zapping · 1 livre ou podcast de fond</div>
          </div>
          <span class="switch" aria-hidden="true"></span>
        </button>

        <button type="button" class="toggle-row ${projectDone ? 'on' : ''}" data-action="toggle-field" data-field="projectDone">
          <div>
            <div class="label-main">💰 Bloc Projet Cash (${focusTarget} min)</div>
            <div class="label-sub">${esc(p.focusProject || '1 seul projet cash Q1')}${focusMin ? ' · ' + focusMin + ' min loggées' : ''}</div>
          </div>
          <span class="switch" aria-hidden="true"></span>
        </button>

        <div class="grid-2">
          <!-- Poids matin -->
          <div class="counter-box">
            <div class="label-sub">⚖️ Poids matin (cible ${targetWeight.toFixed(1)} kg)</div>
            <div class="row" style="justify-content:space-between;gap:4px">
              <button type="button" class="step-btn" style="min-width:32px;height:34px" data-action="weight-delta" data-val="-0.1">−</button>
              <input type="number" inputmode="decimal" step="0.1" min="45" max="150" class="input input-sm num" style="flex:1;width:auto;min-width:0" placeholder="kg" value="${weightKg !== null ? esc(weightKg) : ''}" data-input-field="weightKg" aria-label="Poids en kg">
              <button type="button" class="step-btn" style="min-width:32px;height:34px" data-action="weight-delta" data-val="0.1">+</button>
            </div>
          </div>

          <!-- Tour de taille cm optionnel -->
          <div class="counter-box">
            <div class="label-sub">📏 Tour de taille (cm, opt.)</div>
            <div class="row" style="justify-content:space-between;gap:4px">
              <button type="button" class="step-btn" style="min-width:32px;height:34px" data-action="waist-delta" data-val="-0.5">−</button>
              <input type="number" inputmode="decimal" step="0.5" min="55" max="150" class="input input-sm num" style="flex:1;width:auto;min-width:0" placeholder="cm" value="${waistCm !== null ? esc(waistCm) : ''}" data-input-field="waistCm" aria-label="Tour de taille en cm">
              <button type="button" class="step-btn" style="min-width:32px;height:34px" data-action="waist-delta" data-val="0.5">+</button>
            </div>
          </div>
        </div>

        <div>
          <div class="row-between" style="margin-bottom:5px">
            <span class="label-sub">Niveau du jour ${prefs.manualLevelDates[ds] ? '(manuel)' : '(auto : ' + esc(autoLevel) + ')'}</span>
            ${prefs.manualLevelDates[ds] ? '<button type="button" class="small muted" data-action="reset-auto-level" style="text-decoration:underline">Repasser en Auto</button>' : ''}
          </div>
          <div class="seg seg-4">
            ${[
              { v: 'zero', l: 'Zéro', cls: 'active-red' },
              { v: 'minimum', l: 'Minimum', cls: 'active-orange' },
              { v: 'standard', l: 'Standard', cls: 'active-green' },
              { v: 'boss', l: 'Boss 🏆', cls: 'active-purple' }
            ].map(o => `
              <button type="button" class="seg-btn ${dayLevel === o.v ? o.cls : ''}" data-action="set-level" data-val="${o.v}">${o.l}</button>
            `).join('')}
          </div>
        </div>

        <div>
          <label class="field-label" for="pride-input">Preuve de fierté du jour (1 ligne)</label>
          <input id="pride-input" type="text" class="input" maxlength="200" placeholder="Ex : Séance A pliée à midi + 0 Nutella" value="${esc(prideNote)}" data-input-field="prideNote">
        </div>

        <button type="button" class="btn btn-primary btn-block" data-action="save-checkin">
          ✅ Valider le check-in &amp; journaliser
        </button>
      </section>
    `;
  }

  /* --------------------------------------------------------------------------
     TAB 5 — RÉGLAGES (Profil, Thème, Gist Sync + #sync=, Export/Import, SW)
     -------------------------------------------------------------------------- */
  function buildPairingUrlSafe() {
    const S = Store();
    if (S && typeof S.buildPairingLink === 'function') {
      const link = S.buildPairingLink();
      if (link) return link;
    }
    const info = readSyncInfo();
    if (!info.token || !info.gistId) return '';
    const payload = JSON.stringify({
      token: info.token,
      gistId: info.gistId,
      filename: info.filename
    });
    const bytes = new TextEncoder().encode(payload);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    const base = (location.protocol === 'http:' || location.protocol === 'https:')
      ? (location.origin + location.pathname)
      : APP_PUBLIC_URL;
    return base + '#sync=' + b64;
  }

  function renderSettingsTab(containerEl, state) {
    const p = state.profile || {};
    const info = readSyncInfo();
    const targetW = p.targetWeightKg != null ? p.targetWeightKg : 76.0;
    const eqTier = p.equipmentTier || 'bar';

    const syncStatusTxt = !info.enabled
      ? 'Non configurée (stockage 100 % local sur cet appareil)'
      : (info.status === 'error'
        ? 'Erreur : ' + (info.lastError || 'inconnue')
        : 'Connectée au Gist ' + String(info.gistId).slice(0, 8) + '…' +
          (info.lastSyncAt ? ' · Dernière synchro ' + String(info.lastSyncAt).replace('T', ' ').slice(0, 16) + ' UTC' : ''));

    containerEl.innerHTML = `
      <!-- 1. PROFIL & OBJECTIFS 2027 -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">🎯 Profil &amp; Objectifs 2027</div>
          <span class="badge-green">v2.0</span>
        </div>

        <form id="profile-form" class="stack">
          <div class="field-grid">
            <div>
              <label class="field-label" for="prof-name">Prénom</label>
              <input id="prof-name" name="name" class="input" value="${esc(p.name || 'Maxime')}">
            </div>
            <div>
              <label class="field-label" for="prof-start">Date départ</label>
              <input id="prof-start" name="startDate" type="date" class="input" value="${esc(p.startDate || '2027-01-03')}">
            </div>
          </div>

          <div class="field-grid">
            <div>
              <label class="field-label" for="prof-sw">Poids départ (kg)</label>
              <input id="prof-sw" name="startWeightKg" type="number" step="0.1" class="input num" value="${esc(p.startWeightKg != null ? p.startWeightKg : 80.0)}">
            </div>
            <div>
              <label class="field-label" for="prof-tw">Poids cible (kg)</label>
              <input id="prof-tw" name="targetWeightKg" type="number" step="0.1" class="input num" value="${esc(targetW)}">
            </div>
          </div>

          <div>
            <label class="field-label" for="prof-tier">Niveau matériel maison</label>
            <select id="prof-tier" name="equipmentTier" class="select">
              <option value="bar" ${eqTier === 'bar' ? 'selected' : ''}>Barre de traction + Poids du corps</option>
              <option value="rings" ${eqTier === 'rings' ? 'selected' : ''}>Anneaux de gymnastique (~25 € sur barre)</option>
              <option value="weights" ${eqTier === 'weights' ? 'selected' : ''}>Haltères réglables &amp; Sac lesté</option>
            </select>
          </div>

          <div>
            <label class="field-label" for="prof-proj">Projet Phare Q1 (WIP = 1)</label>
            <input id="prof-proj" name="focusProject" class="input" value="${esc(p.focusProject || '')}" placeholder="1 seul projet cash Q1 2027">
          </div>

          <div class="grid-3">
            <div>
              <label class="field-label" for="prof-push">Pompes/j</label>
              <input id="prof-push" name="pushupTarget" type="number" class="input num" value="${esc(p.pushupTarget != null ? p.pushupTarget : 100)}">
            </div>
            <div>
              <label class="field-label" for="prof-pull">Tractions/j</label>
              <input id="prof-pull" name="pullupTarget" type="number" class="input num" value="${esc(p.pullupTarget != null ? p.pullupTarget : 30)}">
            </div>
            <div>
              <label class="field-label" for="prof-steps">Pas/j</label>
              <input id="prof-steps" name="stepsTarget" type="number" step="500" class="input num" value="${esc(p.stepsTarget != null ? p.stepsTarget : 7500)}">
            </div>
          </div>

          <div class="grid-3">
            <div>
              <label class="field-label" for="prof-water">Eau (ml/j)</label>
              <input id="prof-water" name="waterTargetMl" type="number" step="250" class="input num" value="${esc(p.waterTargetMl != null ? p.waterTargetMl : 2500)}">
            </div>
            <div>
              <label class="field-label" for="prof-caf">Max cafés/j</label>
              <input id="prof-caf" name="caffeineLimitCups" type="number" min="1" max="8" class="input num" value="${esc(p.caffeineLimitCups != null ? p.caffeineLimitCups : 3)}">
            </div>
            <div>
              <label class="field-label" for="prof-focus">Bloc focus (m)</label>
              <input id="prof-focus" name="focusTargetMin" type="number" step="5" min="10" max="120" class="input num" value="${esc(p.focusTargetMin != null ? p.focusTargetMin : 25)}">
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block">💾 Sauvegarder le profil</button>
        </form>
      </section>

      <!-- 2. THÈME D'AFFICHAGE -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">🎨 Apparence</div>
          <span class="card-meta">${prefs.theme === 'auto' ? 'Auto iOS' : (prefs.theme === 'light' ? 'Clair' : 'Sombre')}</span>
        </div>
        <div class="seg seg-3">
          <button type="button" class="seg-btn ${prefs.theme === 'auto' ? 'active-green' : ''}" data-action="set-theme" data-val="auto">⚙️ Auto</button>
          <button type="button" class="seg-btn ${prefs.theme === 'dark' ? 'active-green' : ''}" data-action="set-theme" data-val="dark">🌙 Sombre</button>
          <button type="button" class="seg-btn ${prefs.theme === 'light' ? 'active-green' : ''}" data-action="set-theme" data-val="light">☀️ Clair</button>
        </div>
      </section>

      <!-- 3. SYNCHRO GITHUB GIST SECRET -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">☁️ Synchro GitHub Gist Secret</div>
          <span class="${info.enabled ? (info.status === 'error' ? 'badge-red' : 'badge-green') : 'badge-muted'}">${info.enabled ? 'LWW Actif' : 'Hors-ligne'}</span>
        </div>

        <div class="tip-strip">
          Fichier partagé : <code>${esc(info.filename)}</code>. Fusion LWW automatique par champ (<strong>zéro conflit</strong> PWA ↔ Telegram). Les photos locales IndexedDB ne quittent jamais l’iPhone.
        </div>

        <div class="small ${info.status === 'error' ? '' : 'muted'}" style="${info.status === 'error' ? 'color:var(--red-bright);font-weight:700' : ''}">${esc(syncStatusTxt)}</div>

        <form id="sync-form" class="stack">
          <div>
            <label class="field-label" for="sync-token">Token GitHub PAT (scope <code>gist</code>)</label>
            <div class="row">
              <input id="sync-token" name="token" type="${ui.showToken ? 'text' : 'password'}" class="input flex-1" autocomplete="off" placeholder="ghp_… ou github_pat_…" value="${esc(info.token)}">
              <button type="button" class="btn" style="padding:0 12px" data-action="toggle-show-token" aria-label="Afficher ou masquer le token">${ui.showToken ? '🙈' : '👁️'}</button>
            </div>
          </div>
          <div>
            <label class="field-label" for="sync-gist-id">Gist ID (vide = auto-détection ou création)</label>
            <input id="sync-gist-id" name="gistId" type="text" class="input mono" autocomplete="off" placeholder="Optionnel : ID du Gist secret" value="${esc(info.gistId)}">
          </div>
          <div class="row">
            <button type="submit" class="btn btn-primary flex-1">🔗 ${info.enabled ? 'Mettre à jour &amp; Tester' : 'Activer la synchro'}</button>
            ${info.enabled ? '<button type="button" class="btn btn-secondary" data-action="sync-now">🔄 Sync</button>' : ''}
          </div>
        </form>

        ${info.enabled && info.token && info.gistId ? `
          <div class="divider"></div>
          <div class="stack">
            <div class="label-main">📲 Appairage 1-clic (PC ↔ iPhone)</div>
            <div class="label-sub">Copie le lien <code>#sync=</code> et ouvre-le dans Safari iPhone : la PWA s’appaire et efface immédiatement le hash de l’URL.</div>
            <div class="row">
              <button type="button" class="btn btn-primary flex-1" data-action="copy-pairing">📋 Copier lien #sync=</button>
              <button type="button" class="btn" data-action="toggle-pairing-box">${ui.showPairingBox ? 'Masquer' : 'Afficher'}</button>
            </div>
            ${ui.showPairingBox ? `<textarea class="textarea small mono" rows="3" readonly>${esc(buildPairingUrlSafe())}</textarea>` : ''}
            <button type="button" class="btn btn-danger btn-block" data-action="disable-sync">Déconnecter la synchro Gist sur cet appareil</button>
          </div>
        ` : ''}
      </section>

      <!-- 4. SAUVEGARDE JSON & SERVICE WORKER -->
      <section class="card stack">
        <div class="card-head" style="margin-bottom:0">
          <div class="card-title">💾 Export / Import &amp; PWA Hors-Ligne</div>
          <span class="card-meta">${esc(ui.swStatus)}</span>
        </div>

        <div class="row">
          <button type="button" class="btn flex-1" data-action="export-json">⬇️ Export JSON</button>
          <label class="btn flex-1" style="cursor:pointer">
            ⬆️ Importer (Fusion)
            <input type="file" accept="application/json,.json" id="import-file-input" class="hidden">
          </label>
        </div>

        <div class="row">
          <button type="button" class="btn btn-secondary flex-1" data-action="sw-check">🔄 Vérifier mise à jour PWA</button>
          <button type="button" class="btn btn-danger" data-action="reset-local">🗑️ Reset</button>
        </div>
      </section>
    `;
  }

  /* --------------------------------------------------------------------------
     Gist Activation Helper (handles auto-detect or auto-create when gistId blank)
     -------------------------------------------------------------------------- */
  async function activateSyncConfig(tokenRaw, gistIdRaw) {
    const S = Store();
    if (!S) {
      toast('Module CoachStore indisponible', 'err');
      return;
    }
    const token = String(tokenRaw || '').trim();
    let gistId = String(gistIdRaw || '').trim();
    const filename = S.GIST_FILENAME || 'coach-2027-data.json';

    if (!token) {
      toast('Saisis un token GitHub PAT (scope gist)', 'warn');
      return;
    }

    toast('Connexion au Gist GitHub…', 'info');

    try {
      if (typeof S.activateSync === 'function') {
        await S.activateSync(token, gistId);
        toast('Synchro Gist activée et fusionnée ✓', 'ok');
        render(true);
        return;
      }

      if (!gistId) {
        const headers = {
          'Accept': 'application/vnd.github+json',
          'Authorization': 'Bearer ' + token,
          'Content-Type': 'application/json'
        };
        const listRes = await fetch(GIST_API + '?per_page=30', { headers, cache: 'no-store' });
        if (!listRes.ok) throw new Error('Token refusé (HTTP ' + listRes.status + ')');
        const gists = await listRes.json();
        const existing = Array.isArray(gists) && gists.find(g => g && g.files && g.files[filename]);
        if (existing && existing.id) {
          gistId = existing.id;
        } else {
          const payloadStr = typeof S.exportJsonString === 'function'
            ? S.exportJsonString()
            : JSON.stringify(S.getState(), null, 2);
          const createRes = await fetch(GIST_API, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              description: 'Coach 2027 — Données personnelles synchronisées (PWA ↔ Telegram)',
              public: false,
              files: {
                [filename]: { content: payloadStr }
              }
            })
          });
          if (!createRes.ok) throw new Error('Création Gist refusée (HTTP ' + createRes.status + ')');
          const created = await createRes.json();
          gistId = created.id;
        }
      }

      if (typeof S.saveSyncConfig === 'function') {
        S.saveSyncConfig({
          token,
          gistId,
          filename,
          enabled: true
        });
      }

      if (typeof S.syncNow === 'function') {
        const res = await S.syncNow('manual');
        if (res === false || (res && res.ok === false)) {
          const errMsg = (res && res.error) || readSyncInfo().lastError || 'Erreur synchro';
          toast('Erreur synchro : ' + errMsg, 'err');
        } else {
          toast('Synchro Gist activée et fusionnée ✓', 'ok');
        }
      } else {
        toast('Configuration Gist enregistrée ✓', 'ok');
      }
      render(true);
    } catch (err) {
      toast('Erreur Gist : ' + (err && err.message ? err.message : 'connexion impossible'), 'err');
      renderSyncPill();
    }
  }

  /* --------------------------------------------------------------------------
     Focus-Safe Rendering Engine
     -------------------------------------------------------------------------- */
  function isEditableInput(el) {
    if (!el || el === document.body) return false;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      const type = String(el.type || 'text').toLowerCase();
      return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range'].includes(type);
    }
    return Boolean(el.isContentEditable);
  }

  function isEditingInActivePanel() {
    const active = document.activeElement;
    if (!isEditableInput(active)) return false;
    const panel = document.getElementById('tab-' + ui.tab);
    return Boolean(panel && panel.contains(active));
  }

  function syncTabPanelsVisibility() {
    VALID_TABS.forEach(t => {
      const panel = document.getElementById('tab-' + t);
      if (panel) panel.classList.toggle('hidden', t !== ui.tab);
    });
    const tabBtns = document.querySelectorAll('#tabbar .tab-btn');
    tabBtns.forEach(b => {
      const active = b.getAttribute('data-tab') === ui.tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function renderActiveTabPanel(state) {
    const panel = document.getElementById('tab-' + ui.tab);
    if (!panel) return;

    try {
      if (ui.tab === 'today') {
        renderTodayTab(panel, state, ui.selectedDate);
      } else if (ui.tab === 'workouts') {
        if (window.CoachWorkouts && typeof window.CoachWorkouts.renderWorkoutsTab === 'function') {
          window.CoachWorkouts.renderWorkoutsTab(panel, state, ui.selectedDate);
        } else {
          panel.innerHTML = `<section class="card"><div class="card-title">🏋️ Séances</div><p class="small muted mt-8">Module Séances en cours de chargement…</p></section>`;
        }
      } else if (ui.tab === 'tools') {
        if (window.CoachTools && typeof window.CoachTools.renderToolsTab === 'function') {
          window.CoachTools.renderToolsTab(panel, state, ui.selectedDate);
        } else {
          panel.innerHTML = `<section class="card"><div class="card-title">⏱ Outils</div><p class="small muted mt-8">Module Outils en cours de chargement…</p></section>`;
        }
      } else if (ui.tab === 'progress') {
        if (window.CoachAnalytics && typeof window.CoachAnalytics.renderProgressTab === 'function') {
          window.CoachAnalytics.renderProgressTab(panel, state, ui.selectedDate);
        } else {
          panel.innerHTML = `<section class="card"><div class="card-title">📈 Progrès</div><p class="small muted mt-8">Module Progrès en cours de chargement…</p></section>`;
        }
      } else {
        renderSettingsTab(panel, state);
      }
    } catch (err) {
      panel.innerHTML = `<section class="card"><div class="card-title">⚠️ Erreur d’affichage</div><p class="small muted mt-8">${esc(err && err.message ? err.message : String(err))}</p></section>`;
    }
  }

  function render(force) {
    const S = Store();
    if (!S) return;
    const state = S.getState();

    syncTabPanelsVisibility();
    renderHeader(state);

    if (!force && isEditingInActivePanel()) {
      ui.deferredRender = true;
      return;
    }

    ui.deferredRender = false;
    clearTimeout(ui.deferredTimer);
    renderActiveTabPanel(state);
  }

  function setTab(tabId) {
    const target = VALID_TABS.includes(tabId) ? tabId : 'today';
    if (ui.tab !== target) {
      ui.tab = target;
      haptic(8);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    render(true);
  }

  function selectDate(dateStr, switchToTodayTab) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
    const tStr = todayStr();
    ui.selectedDate = dateStr > tStr ? tStr : dateStr;
    if (switchToTodayTab) {
      ui.tab = 'today';
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    haptic(8);
    render(true);
  }

  /* --------------------------------------------------------------------------
     Auto-DayLevel Sync Helper (store.js already auto-computes dayLevel)
     -------------------------------------------------------------------------- */
  function syncAutoDayLevelIfNeeded() {
    // CoachStore.setDayField / setNutritionRule / incDayField maintain dayLevel automatically.
    prefs = getPrefs();
  }

  /* --------------------------------------------------------------------------
     Event Delegation (Header, Tabbar, Today, Settings — isolated from peer tabs)
     -------------------------------------------------------------------------- */
  function handleGlobalActionClick(e) {
    // Bottom tab navigation
    const tabBtn = e.target.closest('#tabbar [data-tab]');
    if (tabBtn) {
      setTab(tabBtn.getAttribute('data-tab'));
      return;
    }

    // Only intercept data-action inside header, sw-banner, today, or settings
    const inOwnedZone = Boolean(
      e.target.closest('#app-header') ||
      e.target.closest('#sw-update-banner') ||
      e.target.closest('#tab-today') ||
      e.target.closest('#tab-settings')
    );
    if (!inOwnedZone) return;

    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;

    const S = Store();
    if (!S) return;

    const action = actEl.getAttribute('data-action');
    const ds = ui.selectedDate;
    const state = S.getState();
    const day = typeof S.getDay === 'function' ? S.getDay(state, ds) : ((state.days && state.days[ds]) || {});

    switch (action) {
      case 'goto-progress':
        setTab('progress');
        break;

      case 'goto-tab':
        setTab(actEl.getAttribute('data-target') || 'today');
        break;

      case 'prev-day':
        selectDate(shiftDate(ds, -1));
        break;

      case 'next-day': {
        const nxt = shiftDate(ds, 1);
        if (nxt <= todayStr()) selectDate(nxt);
        break;
      }

      case 'goto-today':
        selectDate(todayStr());
        break;

      case 'sync-now': {
        const info = readSyncInfo();
        if (!info.enabled) {
          setTab('settings');
          toast('Configure ton Gist GitHub dans Réglages', 'info');
        } else if (typeof S.syncNow === 'function') {
          haptic(10);
          toast('Synchronisation…', 'info');
          Promise.resolve(S.syncNow('manual')).then((res) => {
            if (res === false || (res && res.ok === false)) {
              toast('Erreur synchro : ' + ((res && res.error) || readSyncInfo().lastError || 'réseau'), 'err');
            } else {
              toast('Synchro Gist à jour ✓', 'ok');
            }
            renderHeader(S.getState());
          });
        }
        break;
      }

      case 'sw-reload':
        if (ui.swWaiting) {
          ui.swWaiting.postMessage({ type: 'SKIP_WAITING' });
        }
        window.location.reload();
        break;

      case 'sw-check':
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistration().then(reg => {
            if (!reg) {
              toast('Service Worker non actif en local', 'info');
              return;
            }
            return reg.update().then(() => {
              if (reg.waiting) {
                ui.swWaiting = reg.waiting;
                const b = document.getElementById('sw-update-banner');
                if (b) b.classList.remove('hidden');
                toast('Nouvelle version trouvée !', 'ok');
              } else {
                toast('PWA déjà à jour ✓', 'ok');
              }
            });
          }).catch(() => toast('Impossible de vérifier la mise à jour', 'warn'));
        } else {
          toast('Service Worker non supporté', 'warn');
        }
        break;

      /* --- Today tab actions --- */
      case 'sleep-delta': {
        const delta = Number(actEl.getAttribute('data-val')) || 0;
        const cur = fieldVal(day, 'sleepHours', 7.0);
        const next = Math.max(4.0, Math.min(10.0, Math.round((Number(cur) + delta) * 2) / 2));
        S.setDayField(ds, 'sleepHours', next);
        syncAutoDayLevelIfNeeded(ds);
        haptic(8);
        render(true);
        break;
      }

      case 'sleep-set': {
        const val = Number(actEl.getAttribute('data-val'));
        if (!Number.isNaN(val)) {
          S.setDayField(ds, 'sleepHours', val);
          syncAutoDayLevelIfNeeded(ds);
          haptic(8);
          render(true);
        }
        break;
      }

      case 'set-num-field': {
        const field = actEl.getAttribute('data-field');
        const val = Number(actEl.getAttribute('data-val'));
        if (field && !Number.isNaN(val)) {
          S.setDayField(ds, field, val);
          syncAutoDayLevelIfNeeded(ds);
          haptic(8);
          render(true);
        }
        break;
      }

      case 'toggle-field': {
        const field = actEl.getAttribute('data-field');
        if (field) {
          const cur = Boolean(fieldVal(day, field, false));
          S.setDayField(ds, field, !cur);
          syncAutoDayLevelIfNeeded(ds);
          haptic(10);
          render(true);
        }
        break;
      }

      case 'set-field': {
        const field = actEl.getAttribute('data-field');
        const val = actEl.getAttribute('data-val');
        if (field) {
          S.setDayField(ds, field, val);
          syncAutoDayLevelIfNeeded(ds);
          haptic(8);
          render(true);
        }
        break;
      }

      case 'set-workout-type': {
        const val = actEl.getAttribute('data-val');
        const cur = fieldVal(day, 'workoutType', '');
        const next = cur === val ? '' : val;
        S.setDayField(ds, 'workoutType', next);
        if (next && fieldVal(day, 'workout', 'non') === 'non') {
          S.setDayField(ds, 'workout', next === 'marche' ? 'mobilite' : 'complet');
        }
        syncAutoDayLevelIfNeeded(ds);
        haptic(8);
        render(true);
        break;
      }

      case 'counter-delta': {
        const field = actEl.getAttribute('data-field');
        const delta = Number(actEl.getAttribute('data-val')) || 0;
        if (field) {
          if (typeof S.incDayField === 'function') {
            S.incDayField(ds, field, delta, 0, 99999);
          } else {
            const cur = Number(fieldVal(day, field, 0)) || 0;
            S.setDayField(ds, field, Math.max(0, cur + delta));
          }
          syncAutoDayLevelIfNeeded(ds);
          haptic(8);
          render(true);
        }
        break;
      }

      case 'water-add': {
        const delta = Number(actEl.getAttribute('data-val')) || 250;
        if (typeof S.incDayField === 'function') {
          S.incDayField(ds, 'waterMl', delta, 0, 10000);
        } else {
          const cur = Number(fieldVal(day, 'waterMl', 0)) || 0;
          S.setDayField(ds, 'waterMl', Math.max(0, Math.min(10000, cur + delta)));
        }
        haptic(8);
        toast(`+${delta} ml d’eau 💧`, 'ok');
        render(true);
        break;
      }

      case 'caffeine-add': {
        const delta = Number(actEl.getAttribute('data-val')) || 1;
        const cur = Number(fieldVal(day, 'caffeineCups', 0)) || 0;
        const next = Math.max(0, Math.min(15, cur + delta));
        S.setDayField(ds, 'caffeineCups', next);
        if (delta > 0) {
          const hhmm = currentParisHHMM();
          S.setDayField(ds, 'lastCaffeineHour', hhmm);
          if (hhmm > '12:00') {
            toast(`Café #${next} à ${hhmm} ⚠️ (après 12h = impact sommeil)`, 'warn');
          } else {
            toast(`Café #${next} noté (${hhmm}) ☕`, 'info');
          }
        } else if (next === 0) {
          S.setDayField(ds, 'lastCaffeineHour', '');
        }
        haptic(8);
        render(true);
        break;
      }

      case 'weight-delta': {
        const delta = Number(actEl.getAttribute('data-val')) || 0;
        const fallbackW = Number(state.profile && state.profile.startWeightKg) || 80.0;
        const cur = Number(fieldVal(day, 'weightKg', fallbackW));
        const next = Math.max(45, Math.min(150, +(cur + delta).toFixed(1)));
        S.setDayField(ds, 'weightKg', next);
        haptic(6);
        render(true);
        break;
      }

      case 'waist-delta': {
        const delta = Number(actEl.getAttribute('data-val')) || 0;
        const cur = Number(fieldVal(day, 'waistCm', 86.0));
        const next = Math.max(55, Math.min(150, +(cur + delta).toFixed(1)));
        S.setDayField(ds, 'waistCm', next);
        haptic(6);
        render(true);
        break;
      }

      case 'toggle-nut': {
        const key = actEl.getAttribute('data-key');
        if (key) {
          S.setNutritionRule(ds, key, !nestedBool(day, 'nutritionRules', key));
          syncAutoDayLevelIfNeeded(ds);
          haptic(8);
          render(true);
        }
        break;
      }

      case 'nut-all-clean': {
        const meta = getNutritionMeta();
        const allOn = meta.every(m => nestedBool(day, 'nutritionRules', m.key));
        meta.forEach(m => S.setNutritionRule(ds, m.key, !allOn));
        syncAutoDayLevelIfNeeded(ds);
        haptic(12);
        toast(!allOn ? '5/5 règles nutrition cochées 💪' : 'Règles nutrition réinitialisées', !allOn ? 'ok' : 'info');
        render(true);
        break;
      }

      case 'set-level': {
        const lvl = actEl.getAttribute('data-val');
        if (lvl) {
          prefs = getPrefs();
          prefs.manualLevelDates[ds] = true;
          persistPrefs(prefs);
          S.setDayField(ds, 'dayLevel', lvl, { manual: true });
          haptic(10);
          render(true);
        }
        break;
      }

      case 'reset-auto-level': {
        prefs = getPrefs();
        delete prefs.manualLevelDates[ds];
        persistPrefs(prefs);
        const autoLvl = typeof S.computeAutoDayLevel === 'function' ? S.computeAutoDayLevel(day, state.profile) : 'zero';
        S.setDayField(ds, 'dayLevel', autoLvl, { resetAuto: true, manual: false });
        haptic(8);
        render(true);
        break;
      }

      case 'save-checkin': {
        const freshState = S.getState();
        const freshDay = typeof S.getDay === 'function' ? S.getDay(freshState, ds) : ((freshState.days && freshState.days[ds]) || {});
        const autoLvl = typeof S.computeAutoDayLevel === 'function' ? S.computeAutoDayLevel(freshDay, freshState.profile) : 'minimum';
        const lvl = fieldVal(freshDay, 'dayLevel', autoLvl) || autoLvl;
        prefs = getPrefs();
        S.setDayField(ds, 'dayLevel', lvl, { manual: Boolean(prefs.manualLevelDates[ds]) });

        const sh = fieldVal(freshDay, 'sleepHours', null);
        const w = fieldVal(freshDay, 'workout', 'non');
        const wt = fieldVal(freshDay, 'workoutType', '');
        const water = Number(fieldVal(freshDay, 'waterMl', 0)) || 0;
        const nc = getNutritionMeta().reduce((a, m) => a + (nestedBool(freshDay, 'nutritionRules', m.key) ? 1 : 0), 0);
        const note = String(fieldVal(freshDay, 'prideNote', '') || '').trim();

        const parts = [
          `Niveau ${String(lvl).toUpperCase()}`,
          typeof sh === 'number' ? `sommeil ${sh}h` : null,
          w !== 'non' ? `séance ${w}${wt ? ' (' + wt + ')' : ''}` : null,
          `nutrition ${nc}/5`,
          water > 0 ? `eau ${(water / 1000).toFixed(1)}L` : null,
          note ? `Fierté : ${note}` : null
        ].filter(Boolean);

        if (typeof S.addJournalEntry === 'function') {
          S.addJournalEntry(parts.join(' · '), 'checkin', ds);
        }
        haptic(18);
        toast('Check-in enregistré & journalisé ✅', 'ok');
        render(true);
        break;
      }

      /* --- Settings tab actions --- */
      case 'set-theme': {
        prefs = getPrefs();
        prefs.theme = actEl.getAttribute('data-val') || 'dark';
        persistPrefs(prefs);
        applyTheme();
        haptic(8);
        render(true);
        break;
      }

      case 'toggle-show-token':
        ui.showToken = !ui.showToken;
        render(true);
        break;

      case 'toggle-pairing-box':
        ui.showPairingBox = !ui.showPairingBox;
        render(true);
        break;

      case 'copy-pairing': {
        const url = buildPairingUrlSafe();
        if (!url) {
          toast('Active la synchro Gist d’abord', 'warn');
          break;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => {
            haptic(12);
            toast('Lien #sync= copié dans le presse-papiers 📋', 'ok');
          }).catch(() => {
            ui.showPairingBox = true;
            render(true);
            toast('Copie le lien affiché ci-dessous', 'info');
          });
        } else {
          ui.showPairingBox = true;
          render(true);
          toast('Copie le lien affiché ci-dessous', 'info');
        }
        break;
      }

      case 'disable-sync':
        if (window.confirm('Déconnecter la synchro Gist sur cet appareil ? (Tes données locales restent intactes.)')) {
          if (typeof S.clearSyncConfig === 'function') {
            S.clearSyncConfig();
          } else if (typeof S.saveSyncConfig === 'function') {
            S.saveSyncConfig({ token: '', gistId: '', enabled: false });
          }
          ui.showPairingBox = false;
          toast('Synchro Gist déconnectée', 'info');
          render(true);
        }
        break;

      case 'export-json': {
        const jsonStr = typeof S.exportJsonString === 'function'
          ? S.exportJsonString()
          : JSON.stringify(S.getState(), null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `coach-2027-backup-${todayStr()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        haptic(10);
        toast('Export JSON téléchargé ⬇️', 'ok');
        break;
      }

      case 'reset-local':
        if (window.confirm('Effacer toutes les données locales Coach 2027 sur cet appareil ?')) {
          prefs = getPrefs();
          prefs.manualLevelDates = {};
          persistPrefs(prefs);
          if (typeof S.defaultState === 'function' && typeof S.saveState === 'function') {
            S.saveState(S.defaultState(), { skipSync: true });
          }
          toast('Données locales réinitialisées', 'warn');
          render(true);
        }
        break;
    }
  }

  function handleOwnedChange(e) {
    const el = e.target;
    const S = Store();
    if (!S) return;

    // JSON Import in Settings
    if (el.id === 'import-file-input' && el.files && el.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const raw = String(reader.result || '');
          if (typeof S.importJsonString === 'function') {
            const ok = S.importJsonString(raw);
            if (ok === false) throw new Error('Import refusé');
          } else {
            const parsed = JSON.parse(raw);
            const merged = S.mergeCoachData(S.getState(), parsed);
            S.saveState(merged);
          }
          haptic(15);
          toast('Import fusionné avec succès ✅', 'ok');
          render(true);
        } catch (err) {
          toast('Fichier JSON invalide', 'err');
        }
      };
      reader.readAsText(el.files[0]);
      el.value = '';
      return;
    }

    // Today tab direct numeric/text fields
    if (!el.closest('#tab-today')) return;
    const field = el.getAttribute('data-input-field');
    if (!field) return;

    const ds = ui.selectedDate;
    if (field === 'prideNote') {
      S.setDayField(ds, 'prideNote', String(el.value || '').trim());
      return;
    }
    if (field === 'weightKg') {
      const raw = String(el.value || '').replace(',', '.').trim();
      if (!raw) {
        S.setDayField(ds, 'weightKg', null);
        return;
      }
      const val = Number(raw);
      if (!Number.isNaN(val) && val >= 40 && val <= 180) {
        S.setDayField(ds, 'weightKg', +val.toFixed(1));
      }
      return;
    }
    if (field === 'waistCm') {
      const raw = String(el.value || '').replace(',', '.').trim();
      if (!raw) {
        S.setDayField(ds, 'waistCm', null);
        return;
      }
      const val = Number(raw);
      if (!Number.isNaN(val) && val >= 50 && val <= 180) {
        S.setDayField(ds, 'waistCm', +val.toFixed(1));
      }
      return;
    }

    const numVal = Math.max(0, Math.round(Number(el.value) || 0));
    S.setDayField(ds, field, numVal);
    syncAutoDayLevelIfNeeded(ds);
  }

  function handleOwnedSubmit(e) {
    const form = e.target;
    const S = Store();
    if (!S) return;

    if (form.id === 'sync-form') {
      e.preventDefault();
      activateSyncConfig(form.token.value, form.gistId.value);
      return;
    }

    if (form.id === 'profile-form') {
      e.preventDefault();
      const patch = {
        name: String(form.name.value || '').trim() || 'Maxime',
        startDate: form.startDate.value || '2027-01-03',
        startWeightKg: Number(form.startWeightKg.value) || 80.0,
        targetWeightKg: Number(form.targetWeightKg.value) || 76.0,
        equipmentTier: form.equipmentTier.value || 'bar',
        focusProject: String(form.focusProject.value || '').trim() || 'À verrouiller (1 seul projet cash Q1 2027)',
        pushupTarget: Math.max(10, Math.round(Number(form.pushupTarget.value) || 100)),
        pullupTarget: Math.max(1, Math.round(Number(form.pullupTarget.value) || 30)),
        stepsTarget: Math.max(1000, Math.round(Number(form.stepsTarget.value) || 7500)),
        waterTargetMl: Math.max(1000, Math.round(Number(form.waterTargetMl.value) || 2500)),
        caffeineLimitCups: Math.max(1, Math.min(10, Math.round(Number(form.caffeineLimitCups.value) || 3))),
        focusTargetMin: Math.max(10, Math.min(120, Math.round(Number(form.focusTargetMin.value) || 25)))
      };
      if (typeof S.updateProfile === 'function') {
        S.updateProfile(patch);
      }
      haptic(12);
      toast('Profil mis à jour ✅', 'ok');
      render(true);
    }
  }

  /* --------------------------------------------------------------------------
     Service Worker Registration & Update Detection
     -------------------------------------------------------------------------- */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      ui.swStatus = 'Non supporté';
      return;
    }
    const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!isSecure) {
      ui.swStatus = 'Mode fichier local';
      return;
    }

    navigator.serviceWorker.register('./sw.js').then((reg) => {
      ui.swStatus = 'Hors-ligne prêt ✓';

      const notifyUpdate = (worker) => {
        ui.swWaiting = worker;
        const banner = document.getElementById('sw-update-banner');
        if (banner) banner.classList.remove('hidden');
        toast('Mise à jour Coach 2027 prête 🚀', 'info');
      };

      if (reg.waiting) {
        notifyUpdate(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            notifyUpdate(nw);
          }
        });
      });
    }).catch(() => {
      ui.swStatus = 'SW inactif';
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }

  /* --------------------------------------------------------------------------
     Export Public API (window.CoachUI)
     -------------------------------------------------------------------------- */
  window.CoachUI = {
    toast,
    setTab,
    selectDate,
    haptic,
    esc,
    render,
    getSelectedDate: () => ui.selectedDate,
    getActiveTab: () => ui.tab
  };

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function boot() {
    applyTheme();

    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      if (mq && typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', () => {
          if (prefs.theme === 'auto') applyTheme();
        });
      }
    }

    document.addEventListener('click', handleGlobalActionClick);
    document.addEventListener('change', handleOwnedChange);
    document.addEventListener('submit', handleOwnedSubmit);

    // Flush deferred render smoothly once user leaves an input (without swallowing button clicks)
    document.addEventListener('focusout', () => {
      if (!ui.deferredRender) return;
      clearTimeout(ui.deferredTimer);
      ui.deferredTimer = setTimeout(() => {
        if (ui.deferredRender && !isEditingInActivePanel()) {
          render(true);
        }
      }, 140);
    });

    const S = Store();
    if (!S) {
      toast('Erreur critique : js/store.js non chargé', 'err');
      return;
    }

    // Consume #sync= pairing hash if present
    const pairedFromHash = typeof S.consumeHashSync === 'function' ? S.consumeHashSync() : false;

    // Reactive store subscription (focus-safe)
    if (typeof S.subscribe === 'function') {
      S.subscribe(() => {
        render(false);
      });
    }

    // Auto-sync triggers
    const autoSync = () => {
      const info = readSyncInfo();
      if (info.enabled && typeof S.syncNow === 'function') {
        S.syncNow('auto');
      }
      renderSyncPill();
    };
    window.addEventListener('online', autoSync);
    window.addEventListener('offline', renderSyncPill);
    window.addEventListener('focus', autoSync);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') autoSync();
    });

    registerServiceWorker();
    render(true);

    if (pairedFromHash && typeof S.syncNow === 'function') {
      Promise.resolve(S.syncNow('manual')).then((res) => {
        if (res !== false && (!res || res.ok !== false)) {
          toast('iPhone appairé et synchronisé avec le Gist ✓', 'ok');
        }
        render(true);
      });
    } else if (readSyncInfo().enabled && typeof S.syncNow === 'function') {
      S.syncNow('auto');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
