(function () {
  "use strict";

  /* =========================================================================
   * Coach 2027 v2.0 — Module Outils (`window.CoachTools`)
   * 5 outils quotidiens iPhone-first, zéro dépendance, zéro build :
   *   1. Bloc Projet Cash (Pomodoro 25/45/10 min) + Parking à Idées (WIP=1)
   *   2. Compléments Quotidiens (Protocole Zéro Whey, 1-tap Matin/Midi/Soir)
   *   3. Caféine & Hydratation Live (Eau 2500 ml + Estimateur demi-vie 21h30)
   *   4. Protocole Anti-Coup de Mou 14h (NSDR/Sieste + Respiration 4-4-4-4)
   *   5. Bibliothèque Lecture & Audio Chantier ("Plus Smart")
   * ========================================================================= */

  var LS_MICRO_ACTION = "coach_2027_tools_microaction_v1";
  var LS_POMO_STATE = "coach_2027_tools_pomo_v1";
  var LS_NSDR_STATE = "coach_2027_tools_nsdr_v1";

  var CAFFEINE_MG_PER_CUP = 95;
  var CAFFEINE_HALF_LIFE_H = 5.5;
  var BEDTIME_HOUR = 21.5; // 21h30
  var CUTOFF_MINUTES = 12 * 60; // 12h00
  var NAP_CUTOFF_HOUR = 15; // 15h00

  var SUPPLEMENT_GROUPS = [
    {
      id: "matin",
      label: "Matin",
      emoji: "🌅",
      items: [
        { key: "multivit", name: "Multivitamines / Vit D3", dose: "Matin (repas)" },
        { key: "theanine", name: "L-Théanine", dose: "200 mg (focus)" }
      ]
    },
    {
      id: "midi",
      label: "Midi",
      emoji: "☀️",
      items: [
        { key: "creatine", name: "Créatine monohydrate", dose: "5 g / jour" },
        { key: "omega3", name: "Oméga-3 EPA/DHA", dose: "Avec repas" }
      ]
    },
    {
      id: "soir",
      label: "Soir",
      emoji: "🌙",
      items: [
        { key: "magnesium", name: "Magnésium bisglycinate", dose: "300 mg" },
        { key: "glycine", name: "Glycine", dose: "3 g (sommeil)" }
      ]
    }
  ];

  var IDEA_CATEGORIES = [
    { id: "cash", label: "💰 Cash" },
    { id: "tech", label: "⚙️ Tech" },
    { id: "maison", label: "🏠 Maison" },
    { id: "autre", label: "💡 Autre" }
  ];

  var BREATH_PHASES = [
    { id: "inhale", label: "Inspire lentement", sub: "Par le nez", scale: 1.0, color: "#38bdf8" },
    { id: "hold-in", label: "Bloque", sub: "Poumons pleins", scale: 1.0, color: "#818cf8" },
    { id: "exhale", label: "Expire doucement", sub: "Relâche les épaules", scale: 0.56, color: "#34d399" },
    { id: "hold-out", label: "Bloque", sub: "Poumons vides", scale: 0.56, color: "#a78bfa" }
  ];
  var BREATH_PHASE_MS = 4000;
  var BREATH_CYCLE_MS = BREATH_PHASE_MS * 4;

  /* ----- Contexte & État local UI (survit aux re-renders sans perdre le focus) ----- */
  var currentContainer = null;
  var currentState = null;
  var currentDate = "";
  var tickerId = null;
  var visibilityBound = false;
  var audioCtx = null;

  var ui = {
    microAction: safeReadLS(LS_MICRO_ACTION, ""),
    ideaDraft: "",
    ideaCat: "cash",
    ideaFilter: "active", // "active" | "archived"
    openSuppWhy: false,
    openAntiCrash: false,
    bookFilter: "all", // "all" | "active" | "done" | "audio" | "papier"
    showAddBook: false,
    bookDraftTitle: "",
    bookDraftAuthor: "",
    bookDraftFormat: "audio",
    bookDraftStatus: "active",
    takeawayDrafts: {},
    confirmDeleteBookId: ""
  };

  var pomo = loadTimerState(LS_POMO_STATE, {
    presetMin: 25,
    remainingMs: 25 * 60 * 1000,
    running: false,
    endAt: 0,
    startedAt: 0,
    finished: false,
    credited: false
  });

  var nsdr = loadTimerState(LS_NSDR_STATE, {
    presetMin: 15,
    remainingMs: 15 * 60 * 1000,
    running: false,
    endAt: 0,
    finished: false,
    startedAfterCutoff: false,
    logged: false
  });

  var breath = {
    running: false,
    startedAt: 0,
    lastPhaseIdx: -1,
    soundOn: false
  };

  /* ----- Helpers sûrs ----- */
  function cssEscape(str) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(String(str));
    }
    return String(str).replace(/([^\w-])/g, "\\$1");
  }

  function esc(str) {
    if (window.CoachStore && typeof window.CoachStore.esc === "function") {
      return window.CoachStore.esc(str);
    }
    if (window.CoachUI && typeof window.CoachUI.esc === "function") {
      return window.CoachUI.esc(str);
    }
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function storeVal(field, fallback) {
    if (window.CoachStore && typeof window.CoachStore.val === "function") {
      return window.CoachStore.val(field, fallback);
    }
    if (field && typeof field === "object" && "value" in field) {
      return field.value === undefined ? fallback : field.value;
    }
    return field === undefined ? fallback : field;
  }

  function getDay(state, dateStr) {
    if (window.CoachStore && typeof window.CoachStore.getDay === "function") {
      return window.CoachStore.getDay(state, dateStr);
    }
    return (state && state.days && state.days[dateStr]) || {};
  }

  function nowIso() {
    if (window.CoachStore && typeof window.CoachStore.nowIso === "function") {
      return window.CoachStore.nowIso();
    }
    return new Date().toISOString();
  }

  function todayDateStr() {
    if (window.CoachStore && typeof window.CoachStore.todayDateStr === "function") {
      return window.CoachStore.todayDateStr();
    }
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function toast(msg, kind) {
    if (window.CoachUI && typeof window.CoachUI.toast === "function") {
      window.CoachUI.toast(msg, kind || "info");
    }
  }

  function haptic() {
    if (window.CoachUI && typeof window.CoachUI.haptic === "function") {
      window.CoachUI.haptic();
    } else if (navigator && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(12);
      } catch (_) {}
    }
  }

  function safeReadLS(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function safeWriteLS(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {}
  }

  function loadTimerState(key, defaults) {
    var out = Object.assign({}, defaults);
    try {
      var raw = window.localStorage.getItem(key);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          Object.assign(out, parsed);
        }
      }
    } catch (_) {}
    if (out.running && out.endAt) {
      var rem = out.endAt - Date.now();
      if (rem <= 0) {
        out.remainingMs = 0;
        out.running = false;
        out.finished = true;
      } else {
        out.remainingMs = rem;
      }
    }
    return out;
  }

  function persistTimerState(key, obj) {
    try {
      window.localStorage.setItem(key, JSON.stringify(obj));
    } catch (_) {}
  }

  function formatMMSS(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  }

  function currentHHMM() {
    var now = new Date();
    return (
      String(now.getHours()).padStart(2, "0") +
      ":" +
      String(now.getMinutes()).padStart(2, "0")
    );
  }

  function parseHHMM(str) {
    if (!str || typeof str !== "string") return null;
    var m = /^(\d{1,2}):(\d{2})$/.exec(str.trim());
    if (!m) return null;
    var hh = parseInt(m[1], 10);
    var mm = parseInt(m[2], 10);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return { hh: hh, mm: mm, totalMinutes: hh * 60 + mm, hours: hh + mm / 60 };
  }

  function isAfterNapCutoffNow() {
    var now = new Date();
    return now.getHours() >= NAP_CUTOFF_HOUR;
  }

  /* ----- WebAudio (sans fichiers externes, compatible iOS Safari) ----- */
  function unlockAudio() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playToneSequence(notes) {
    try {
      var ctx = unlockAudio();
      if (!ctx) return;
      var t0 = ctx.currentTime + 0.02;
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = n.type || "sine";
        osc.frequency.setValueAtTime(n.freq, t0 + n.at);
        gain.gain.setValueAtTime(0.0001, t0 + n.at);
        gain.gain.exponentialRampToValueAtTime(n.vol || 0.14, t0 + n.at + (n.attack || 0.03));
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + n.at);
        osc.stop(t0 + n.at + n.dur + 0.04);
      }
    } catch (_) {}
  }

  function playPomoChime() {
    playToneSequence([
      { freq: 523.25, at: 0.0, dur: 0.35, vol: 0.14, type: "triangle" }, // C5
      { freq: 659.25, at: 0.18, dur: 0.4, vol: 0.15, type: "triangle" }, // E5
      { freq: 783.99, at: 0.36, dur: 0.65, vol: 0.16, type: "sine" } // G5
    ]);
  }

  function playGentleWakeTone() {
    playToneSequence([
      { freq: 349.23, at: 0.0, dur: 0.7, attack: 0.12, vol: 0.1, type: "sine" }, // F4
      { freq: 440.0, at: 0.45, dur: 0.75, attack: 0.12, vol: 0.11, type: "sine" }, // A4
      { freq: 523.25, at: 0.9, dur: 0.85, attack: 0.12, vol: 0.12, type: "sine" }, // C5
      { freq: 698.46, at: 1.4, dur: 1.1, attack: 0.15, vol: 0.11, type: "sine" } // F5
    ]);
  }

  function playBreathCue(phaseIdx) {
    var freqs = [330, 392, 293.66, 261.63];
    playToneSequence([
      { freq: freqs[phaseIdx] || 330, at: 0, dur: 0.18, attack: 0.02, vol: 0.06, type: "sine" }
    ]);
  }

  /* ----- Styles scoped légers (complètent styles.css sans conflit) ----- */
  function ensureStyles() {
    if (document.getElementById("coach-tools-styles")) return;
    var style = document.createElement("style");
    style.id = "coach-tools-styles";
    style.textContent = [
      ".ct-root { display: flex; flex-direction: column; gap: 14px; }",
      ".ct-timer-face { text-align: center; padding: 12px 10px 8px; border-radius: 14px; background: var(--surface-2, rgba(148,163,184,0.08)); border: 1px solid var(--border, rgba(148,163,184,0.18)); }",
      ".ct-timer-digits { font-size: 2.35rem; font-weight: 800; line-height: 1.1; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }",
      ".ct-timer-meta { font-size: 0.78rem; margin-top: 4px; opacity: 0.82; }",
      ".ct-chip-row { display: flex; flex-wrap: wrap; gap: 8px; }",
      ".ct-supp-group { display: flex; flex-direction: column; gap: 6px; }",
      ".ct-supp-head { font-size: 0.78rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.75; display: flex; align-items: center; gap: 6px; }",
      ".ct-supp-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }",
      ".ct-supp-chip { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; width: 100%; padding: 10px 11px; border-radius: 12px; min-width: 0; }",
      ".ct-supp-name { font-weight: 650; font-size: 0.86rem; line-height: 1.25; }",
      ".ct-supp-dose { font-size: 0.74rem; opacity: 0.78; }",
      ".ct-caff-box { padding: 12px; border-radius: 12px; background: var(--surface-2, rgba(148,163,184,0.08)); border: 1px solid var(--border, rgba(148,163,184,0.18)); }",
      ".ct-caff-bar { position: relative; height: 10px; border-radius: 999px; overflow: hidden; background: var(--surface-3, rgba(148,163,184,0.22)); margin: 8px 0 6px; }",
      ".ct-caff-fill { height: 100%; border-radius: 999px; transition: width 0.25s ease; }",
      ".ct-caff-fill.green { background: #22c55e; }",
      ".ct-caff-fill.orange { background: #f59e0b; }",
      ".ct-caff-fill.red { background: #ef4444; }",
      ".ct-caff-scale { display: flex; justify-content: space-between; font-size: 0.7rem; opacity: 0.72; }",
      ".ct-time-input { width: auto; min-width: 96px; padding: 6px 8px; font-size: 0.86rem; }",
      ".ct-breath-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 14px 10px; border-radius: 14px; background: var(--surface-2, rgba(148,163,184,0.08)); border: 1px solid var(--border, rgba(148,163,184,0.18)); }",
      ".ct-breath-stage { position: relative; width: 146px; height: 146px; display: flex; align-items: center; justify-content: center; }",
      ".ct-breath-ring { position: absolute; inset: 4px; border-radius: 50%; border: 2px dashed var(--border, rgba(148,163,184,0.32)); }",
      ".ct-breath-orb { width: 132px; height: 132px; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #fff; font-weight: 700; box-shadow: 0 8px 28px rgba(56,189,248,0.28); transition: transform 3.85s ease-in-out, background 0.6s ease, box-shadow 0.6s ease; will-change: transform; }",
      ".ct-breath-orb.idle { transform: scale(0.72); background: linear-gradient(135deg, #38bdf8, #6366f1); transition: transform 0.4s ease; }",
      ".ct-breath-sec { font-size: 2rem; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }",
      ".ct-breath-lbl { font-size: 0.76rem; margin-top: 3px; opacity: 0.95; padding: 0 8px; }",
      ".ct-details { border-radius: 12px; border: 1px solid var(--border, rgba(148,163,184,0.2)); background: var(--surface-2, rgba(148,163,184,0.06)); padding: 10px 12px; }",
      ".ct-details > summary { cursor: pointer; font-weight: 650; font-size: 0.88rem; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; }",
      ".ct-details > summary::-webkit-details-marker { display: none; }",
      ".ct-details > summary::after { content: '▾'; opacity: 0.7; transition: transform 0.2s ease; }",
      ".ct-details[open] > summary::after { transform: rotate(180deg); }",
      ".ct-list { margin: 10px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; line-height: 1.4; }",
      ".ct-idea-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 9px 10px; border-radius: 10px; background: var(--surface-2, rgba(148,163,184,0.07)); border: 1px solid var(--border, rgba(148,163,184,0.16)); }",
      ".ct-idea-main { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 4px; }",
      ".ct-idea-text { font-size: 0.88rem; line-height: 1.35; word-break: break-word; }",
      ".ct-book-card { padding: 12px; border-radius: 12px; background: var(--surface-2, rgba(148,163,184,0.07)); border: 1px solid var(--border, rgba(148,163,184,0.18)); display: flex; flex-direction: column; gap: 9px; }",
      ".ct-slider { width: 100%; accent-color: var(--accent, #22c55e); cursor: pointer; margin: 4px 0; }",
      ".ct-inline-form { display: flex; gap: 8px; align-items: center; flex-wrap: nowrap; }",
      ".ct-inline-form > .input { flex: 1; min-width: 0; }",
      ".ct-wrap-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }",
      ".ct-flex-1 { flex: 1; min-width: 0; }"
    ].join("\n");
    document.head.appendChild(style);
  }

  /* ----- Estimateur Caféine demi-vie 5,5 h à 21h30 ----- */
  function estimateCaffeineAtBedtime(cups, lastHourStr) {
    var n = Math.max(0, Number(cups) || 0);
    if (n === 0) {
      return {
        mgAtBedtime: 0,
        mgNow: 0,
        level: "green",
        verdict: "Sommeil profond protégé (< 40 mg)",
        assumedNote: ""
      };
    }

    var parsed = parseHHMM(lastHourStr);
    var lastH = parsed ? parsed.hours : 10.5;
    var assumedNote = parsed ? "" : " (heure estimée 10h30)";

    var now = new Date();
    var nowH = now.getHours() + now.getMinutes() / 60;

    var mgBed = 0;
    var mgNow = 0;
    for (var i = 0; i < n; i++) {
      // Dernier café à lastH, précédents espacés de ~1h30 en remontant (plancher 06h30)
      var cupH = i === 0 ? lastH : Math.max(6.5, lastH - i * 1.5);
      var dtBed = Math.max(0, BEDTIME_HOUR - cupH);
      mgBed += CAFFEINE_MG_PER_CUP * Math.pow(0.5, dtBed / CAFFEINE_HALF_LIFE_H);

      if (nowH >= cupH) {
        var dtNow = nowH - cupH;
        mgNow += CAFFEINE_MG_PER_CUP * Math.pow(0.5, dtNow / CAFFEINE_HALF_LIFE_H);
      }
    }

    mgBed = Math.round(mgBed);
    mgNow = Math.round(mgNow);

    var level = "green";
    var verdict = "Sommeil profond OK (< 40 mg)";
    if (mgBed > 80) {
      level = "red";
      verdict = "Zone rouge (> 80 mg) — risque réveils & sommeil léger";
    } else if (mgBed >= 40) {
      level = "orange";
      verdict = "Zone limite (40–80 mg) — stoppe la caféine maintenant";
    }

    return {
      mgAtBedtime: mgBed,
      mgNow: mgNow,
      level: level,
      verdict: verdict,
      assumedNote: assumedNote
    };
  }

  /* ----- Moteur de ticks live (sans détruire le DOM ni le focus) ----- */
  function ensureTicker() {
    var needsTick = pomo.running || nsdr.running || breath.running;
    if (needsTick && !tickerId) {
      tickerId = window.setInterval(onTick, 250);
    } else if (!needsTick && tickerId) {
      window.clearInterval(tickerId);
      tickerId = null;
    }
  }

  function ensureVisibilityListener() {
    if (visibilityBound) return;
    visibilityBound = true;
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) {
        onTick();
      }
    });
  }

  function creditPomodoroBlock(minutesToCredit, autoFinished) {
    var mins = Math.max(1, Math.round(minutesToCredit || pomo.presetMin || 25));
    var dateStr = currentDate || todayDateStr();
    if (window.CoachStore) {
      if (typeof window.CoachStore.incDayField === "function") {
        window.CoachStore.incDayField(dateStr, "focusMinutes", mins, 0, 1440);
      }
      if (typeof window.CoachStore.setDayField === "function") {
        window.CoachStore.setDayField(dateStr, "projectDone", true);
      }
      if (typeof window.CoachStore.addJournalEntry === "function") {
        var actionTxt = (ui.microAction || "").trim();
        var msg =
          "🎯 Bloc Deep Work +" +
          mins +
          " min" +
          (actionTxt ? " — " + actionTxt : "");
        window.CoachStore.addJournalEntry(msg, "focus", dateStr);
      }
    }
    pomo.credited = true;
    persistTimerState(LS_POMO_STATE, pomo);
    haptic();
    toast(
      (autoFinished ? "⏰ Bloc terminé ! " : "✅ Bloc validé : ") +
        "+" +
        mins +
        " min crédités (Projet Cash coché)",
      "ok"
    );
  }

  function onTick() {
    var now = Date.now();
    var needsFullControlsRefresh = false;

    // 1. Pomodoro
    if (pomo.running) {
      var remPomo = pomo.endAt - now;
      if (remPomo <= 0) {
        pomo.remainingMs = 0;
        pomo.running = false;
        pomo.finished = true;
        pomo.endAt = 0;
        persistTimerState(LS_POMO_STATE, pomo);
        playPomoChime();
        if (!pomo.credited) {
          creditPomodoroBlock(pomo.presetMin, true);
        }
        needsFullControlsRefresh = true;
      } else {
        pomo.remainingMs = remPomo;
      }
    }

    // 2. NSDR / Micro-sieste
    if (nsdr.running) {
      var remNsdr = nsdr.endAt - now;
      if (remNsdr <= 0) {
        nsdr.remainingMs = 0;
        nsdr.running = false;
        nsdr.finished = true;
        nsdr.endAt = 0;
        persistTimerState(LS_NSDR_STATE, nsdr);
        playGentleWakeTone();
        haptic();
        if (!nsdr.logged && window.CoachStore && typeof window.CoachStore.addJournalEntry === "function") {
          nsdr.logged = true;
          persistTimerState(LS_NSDR_STATE, nsdr);
          window.CoachStore.addJournalEntry(
            "🧘 Micro-sieste / NSDR " + nsdr.presetMin + " min terminée",
            "recovery",
            currentDate || todayDateStr()
          );
        }
        toast("☀️ Réveil doux : NSDR " + nsdr.presetMin + " min terminée !", "ok");
        needsFullControlsRefresh = true;
      } else {
        nsdr.remainingMs = remNsdr;
      }
    }

    // 3. Box Breathing 4-4-4-4
    if (breath.running) {
      var elapsed = Math.max(0, now - breath.startedAt);
      var phaseIdx = Math.floor((elapsed % BREATH_CYCLE_MS) / BREATH_PHASE_MS);
      if (phaseIdx !== breath.lastPhaseIdx) {
        breath.lastPhaseIdx = phaseIdx;
        if (breath.soundOn) {
          playBreathCue(phaseIdx);
        }
      }
    }

    updateLiveDom();
    if (needsFullControlsRefresh && currentContainer) {
      rerender();
    }
    ensureTicker();
  }

  function updateLiveDom() {
    if (!currentContainer) return;

    // Pomodoro display
    var pomoTimeEl = currentContainer.querySelector('[data-role="pomo-time"]');
    if (pomoTimeEl) {
      pomoTimeEl.textContent = formatMMSS(pomo.remainingMs);
    }
    var pomoBarEl = currentContainer.querySelector('[data-role="pomo-bar"]');
    if (pomoBarEl) {
      var totalPomo = Math.max(1, pomo.presetMin * 60 * 1000);
      var pctPomo = Math.min(100, Math.max(0, ((totalPomo - pomo.remainingMs) / totalPomo) * 100));
      pomoBarEl.style.width = pctPomo.toFixed(1) + "%";
    }
    var pomoStateEl = currentContainer.querySelector('[data-role="pomo-state"]');
    if (pomoStateEl) {
      if (pomo.running) {
        pomoStateEl.textContent = "En cours — reste sur 1 seule tâche (WIP=1)";
      } else if (pomo.finished) {
        pomoStateEl.textContent = pomo.credited
          ? "Bloc terminé et crédité !"
          : "Bloc terminé — clique sur Valider";
      } else if (pomo.remainingMs < pomo.presetMin * 60 * 1000) {
        pomoStateEl.textContent = "En pause";
      } else {
        pomoStateEl.textContent = "Prêt — " + pomo.presetMin + " min Deep Work";
      }
    }

    // NSDR display
    var nsdrTimeEl = currentContainer.querySelector('[data-role="nsdr-time"]');
    if (nsdrTimeEl) {
      nsdrTimeEl.textContent = formatMMSS(nsdr.remainingMs);
    }
    var nsdrBarEl = currentContainer.querySelector('[data-role="nsdr-bar"]');
    if (nsdrBarEl) {
      var totalNsdr = Math.max(1, nsdr.presetMin * 60 * 1000);
      var pctNsdr = Math.min(100, Math.max(0, ((totalNsdr - nsdr.remainingMs) / totalNsdr) * 100));
      nsdrBarEl.style.width = pctNsdr.toFixed(1) + "%";
    }
    var nsdrStateEl = currentContainer.querySelector('[data-role="nsdr-state"]');
    if (nsdrStateEl) {
      if (nsdr.running) {
        nsdrStateEl.textContent = "Yeux fermés — réveil doux dans " + formatMMSS(nsdr.remainingMs);
      } else if (nsdr.finished) {
        nsdrStateEl.textContent = "Session terminée — reprends en douceur";
      } else if (nsdr.remainingMs < nsdr.presetMin * 60 * 1000) {
        nsdrStateEl.textContent = "En pause";
      } else {
        nsdrStateEl.textContent = "Micro-sieste / NSDR " + nsdr.presetMin + " min";
      }
    }

    // Box breathing visual
    var orbEl = currentContainer.querySelector('[data-role="breath-orb"]');
    var secEl = currentContainer.querySelector('[data-role="breath-sec"]');
    var phaseEl = currentContainer.querySelector('[data-role="breath-phase"]');
    var metaEl = currentContainer.querySelector('[data-role="breath-meta"]');
    if (orbEl && secEl && phaseEl && metaEl) {
      if (!breath.running) {
        orbEl.className = "ct-breath-orb idle";
        orbEl.style.transform = "";
        orbEl.style.background = "";
        orbEl.style.boxShadow = "";
        secEl.textContent = "4·4·4·4";
        phaseEl.textContent = "Prêt";
        metaEl.textContent = "2–3 min (8 à 12 cycles) pour faire chuter le cortisol";
      } else {
        var elapsed = Math.max(0, Date.now() - breath.startedAt);
        var inCycle = elapsed % BREATH_CYCLE_MS;
        var idx = Math.floor(inCycle / BREATH_PHASE_MS);
        var inPhase = inCycle % BREATH_PHASE_MS;
        var secLeft = Math.max(1, Math.ceil((BREATH_PHASE_MS - inPhase) / 1000));
        var cyclesDone = Math.floor(elapsed / BREATH_CYCLE_MS);
        var phase = BREATH_PHASES[idx] || BREATH_PHASES[0];

        orbEl.className = "ct-breath-orb";
        orbEl.style.transform = "scale(" + phase.scale + ")";
        orbEl.style.background = "radial-gradient(circle at 30% 30%, " + phase.color + ", #1e293b)";
        orbEl.style.boxShadow = "0 8px 28px " + phase.color + "55";
        secEl.textContent = String(secLeft);
        phaseEl.textContent = phase.label;
        metaEl.textContent =
          phase.sub +
          " · Cycle " +
          (cyclesDone + 1) +
          " · " +
          formatMMSS(elapsed);
      }
    }
  }

  /* ----- Sections HTML ----- */
  function renderPomodoroAndParking(state, day) {
    var profile = (state && state.profile) || {};
    var focusTarget = Number(profile.focusTargetMin) || 25;
    var focusMinToday = Number(storeVal(day.focusMinutes, 0)) || 0;
    var projectDone = Boolean(storeVal(day.projectDone, false));
    var projectName = (profile.focusProject && String(profile.focusProject).trim()) || "Projet Cash";

    var totalPomo = Math.max(1, pomo.presetMin * 60 * 1000);
    var pctPomo = Math.min(100, Math.max(0, ((totalPomo - pomo.remainingMs) / totalPomo) * 100));
    var statusBadgeClass = projectDone || focusMinToday >= focusTarget ? "badge-green" : "badge-muted";
    var statusBadgeText = focusMinToday + " / " + focusTarget + " min" + (projectDone ? " ✓" : "");

    var pomoStateText = pomo.running
      ? "En cours — reste sur 1 seule tâche (WIP=1)"
      : pomo.finished
        ? pomo.credited
          ? "Bloc terminé et crédité !"
          : "Bloc terminé — clique sur Valider"
        : pomo.remainingMs < totalPomo
          ? "En pause"
          : "Prêt — " + pomo.presetMin + " min Deep Work";

    // Parking à idées
    var allIdeas = Array.isArray(state && state.ideaParking) ? state.ideaParking.slice() : [];
    allIdeas.sort(function (a, b) {
      var ta = String((a && (a.ts || a.updatedAt)) || "");
      var tb = String((b && (b.ts || b.updatedAt)) || "");
      return tb.localeCompare(ta);
    });
    var activeCount = 0;
    var archivedCount = 0;
    for (var i = 0; i < allIdeas.length; i++) {
      if (allIdeas[i] && allIdeas[i].archived) archivedCount++;
      else activeCount++;
    }
    var visibleIdeas = allIdeas.filter(function (item) {
      if (!item) return false;
      return ui.ideaFilter === "archived" ? Boolean(item.archived) : !item.archived;
    });

    var catLabelMap = {};
    for (var c = 0; c < IDEA_CATEGORIES.length; c++) {
      catLabelMap[IDEA_CATEGORIES[c].id] = IDEA_CATEGORIES[c].label;
    }

    var ideasHtml = "";
    if (visibleIdeas.length === 0) {
      ideasHtml =
        '<div class="muted small">' +
        (ui.ideaFilter === "archived"
          ? "Aucune idée archivée pour l'instant."
          : "Parking vide — gare ici toute nouvelle idée pour garder le focus sur 1 seul projet.") +
        "</div>";
    } else {
      ideasHtml = '<div class="stack">' + visibleIdeas.map(function (idea) {
        var catLbl = catLabelMap[idea.category] || "💡 Autre";
        var dateLabel = idea.ts ? String(idea.ts).slice(0, 10) : "";
        return (
          '<div class="ct-idea-row">' +
            '<div class="ct-idea-main">' +
              '<div class="ct-wrap-row">' +
                '<span class="pill small">' + esc(catLbl) + "</span>" +
                (dateLabel ? '<span class="muted small mono">' + esc(dateLabel) + "</span>" : "") +
              "</div>" +
              '<div class="ct-idea-text">' + esc(idea.text || "") + "</div>" +
            "</div>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="idea-toggle" data-id="' + esc(idea.id) + '">' +
              (idea.archived ? "Restaurer" : "Archiver") +
            "</button>" +
          "</div>"
        );
      }).join("") + "</div>";
    }

    var presets = [
      { min: 10, label: "10 min micro" },
      { min: 25, label: "25 min" },
      { min: 45, label: "45 min" }
    ];

    return (
      '<section class="card" data-tool="pomodoro">' +
        '<div class="card-head row-between">' +
          '<div>' +
            '<div class="card-title">🎯 Bloc ' + esc(projectName) + " — Deep Work</div>" +
            '<div class="card-sub">Pomodoro anti-dérive (Date.now) · 1 projet à la fois</div>' +
          "</div>" +
          '<span class="pill ' + statusBadgeClass + '">' + esc(statusBadgeText) + "</span>" +
        "</div>" +

        '<div class="ct-chip-row mt-8">' +
          presets.map(function (p) {
            var active = pomo.presetMin === p.min ? " active" : "";
            return (
              '<button type="button" class="chip' + active + '" data-action="pomo-preset" data-min="' + p.min + '">' +
                esc(p.label) +
              "</button>"
            );
          }).join("") +
        "</div>" +

        '<div class="ct-timer-face mt-12">' +
          '<div class="ct-timer-digits mono" data-role="pomo-time">' + esc(formatMMSS(pomo.remainingMs)) + "</div>" +
          '<div class="ct-timer-meta muted" data-role="pomo-state">' + esc(pomoStateText) + "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" data-role="pomo-bar" style="width:' + pctPomo.toFixed(1) + '%"></div>' +
          "</div>" +
        "</div>" +

        '<div class="ct-wrap-row mt-12">' +
          '<button type="button" class="btn ' + (pomo.running ? "btn-secondary" : "btn-primary") + ' ct-flex-1" data-action="pomo-toggle">' +
            (pomo.running ? "⏸ Pause" : (pomo.remainingMs < totalPomo && !pomo.finished ? "▶ Reprendre" : "▶ Démarrer")) +
          "</button>" +
          '<button type="button" class="btn btn-secondary" data-action="pomo-reset">↺ Reset</button>' +
          '<button type="button" class="btn btn-primary" data-action="pomo-validate">✓ Valider bloc</button>' +
        "</div>" +

        '<div class="mt-12">' +
          '<label class="small muted" for="ct-micro-action">Prochaine micro-action (&lt; 5 min) — sauvée localement</label>' +
          '<div class="ct-inline-form mt-8">' +
            '<input id="ct-micro-action" type="text" class="input" data-role="micro-action" data-focus-key="micro-action" maxlength="160" placeholder="Ex: Écrire 3 lignes de la landing page..." value="' + esc(ui.microAction) + '">' +
            (ui.microAction
              ? '<button type="button" class="btn btn-ghost btn-sm" data-action="micro-clear" aria-label="Effacer">✕</button>'
              : "") +
          "</div>" +
        "</div>" +

        '<div class="divider"></div>' +

        '<div class="row-between mb-8">' +
          '<div>' +
            '<div class="card-title" style="font-size:0.98rem;">🅿️ Parking à Idées (Anti-dispersion WIP=1)</div>' +
            '<div class="card-sub">Capture en 5 sec sans quitter ton projet actif</div>' +
          "</div>" +
        "</div>" +

        '<form class="stack" data-form="idea-add">' +
          '<div class="ct-inline-form">' +
            '<input type="text" class="input" data-role="idea-input" data-focus-key="idea-input" maxlength="200" placeholder="Nouvelle idée à garer..." value="' + esc(ui.ideaDraft) + '">' +
            '<select class="select" data-role="idea-cat" style="width:auto;min-width:108px;">' +
              IDEA_CATEGORIES.map(function (cat) {
                return '<option value="' + esc(cat.id) + '"' + (ui.ideaCat === cat.id ? " selected" : "") + ">" + esc(cat.label) + "</option>";
              }).join("") +
            "</select>" +
          "</div>" +
          '<div class="row-between">' +
            '<div class="ct-chip-row">' +
              '<button type="button" class="chip' + (ui.ideaFilter === "active" ? " active" : "") + '" data-action="idea-filter" data-filter="active">Actives (' + activeCount + ")</button>" +
              '<button type="button" class="chip' + (ui.ideaFilter === "archived" ? " active" : "") + '" data-action="idea-filter" data-filter="archived">Archivées (' + archivedCount + ")</button>" +
            "</div>" +
            '<button type="submit" class="btn btn-secondary btn-sm">+ Garer</button>' +
          "</div>" +
        "</form>" +

        '<div class="mt-12">' + ideasHtml + "</div>" +
      "</section>"
    );
  }

  function renderSupplementsCard(day) {
    var supps = (day && day.supplements) || {};
    var doneCount = 0;
    var totalCount = 0;

    for (var g = 0; g < SUPPLEMENT_GROUPS.length; g++) {
      var items = SUPPLEMENT_GROUPS[g].items;
      for (var j = 0; j < items.length; j++) {
        totalCount++;
        if (Boolean(storeVal(supps[items[j].key], false))) {
          doneCount++;
        }
      }
    }

    var pct = Math.round((doneCount / Math.max(1, totalCount)) * 100);
    var badgeCls = doneCount === totalCount ? "badge-green" : doneCount > 0 ? "badge-orange" : "badge-muted";

    var groupsHtml = SUPPLEMENT_GROUPS.map(function (grp) {
      var chipsHtml = grp.items.map(function (item) {
        var checked = Boolean(storeVal(supps[item.key], false));
        return (
          '<button type="button" class="chip ct-supp-chip' + (checked ? " active" : "") + '" data-action="supp-toggle" data-key="' + esc(item.key) + '">' +
            '<span class="ct-supp-name">' + (checked ? "✓ " : "○ ") + esc(item.name) + "</span>" +
            '<span class="ct-supp-dose">' + esc(item.dose) + "</span>" +
          "</button>"
        );
      }).join("");

      return (
        '<div class="ct-supp-group">' +
          '<div class="ct-supp-head"><span>' + grp.emoji + "</span><span>" + esc(grp.label) + "</span></div>" +
          '<div class="ct-supp-grid">' + chipsHtml + "</div>" +
        "</div>"
      );
    }).join("");

    return (
      '<section class="card" data-tool="supplements">' +
        '<div class="card-head row-between">' +
          '<div>' +
            '<div class="card-title">💊 Compléments Quotidiens</div>' +
            '<div class="card-sub">Protocole Zéro Whey — 1-tap Matin / Midi / Soir</div>' +
          "</div>" +
          '<span class="pill ' + badgeCls + '">' + doneCount + "/" + totalCount + "</span>" +
        "</div>" +

        '<div class="progress-track mt-8">' +
          '<div class="progress-fill" style="width:' + pct + '%"></div>' +
        "</div>" +

        '<div class="stack mt-12">' + groupsHtml + "</div>" +

        '<details class="ct-details mt-12" data-details="supp-why"' + (ui.openSuppWhy ? " open" : "") + ">" +
          "<summary>ℹ️ Pourquoi &amp; dosages (Protocole Zéro Whey)</summary>" +
          '<ul class="ct-list">' +
            "<li><strong>Zéro Whey</strong> : priorité aux vraies protéines alimentaires (œufs, poulet, yaourt grec/skyr, poisson) — meilleure satiété, digestion propre et zéro poudre inutile.</li>" +
            "<li><strong>Zéro Mélatonine</strong> : évite le brouillard matinal et préserve ta sécrétion naturelle (lumière matin + café stoppé + Magnésium + Glycine).</li>" +
            "<li><strong>Multivitamines / Vit D3 (Matin)</strong> : énergie hivernale &amp; immunité — vérifie que ta formule apporte bien la Vit D3 (sinon 2 000 UI/j avec un repas).</li>" +
            "<li><strong>L-Théanine 200 mg (Matin)</strong> : lisse le pic de caféine pour un focus calme sans nervosité ni crash.</li>" +
            "<li><strong>Créatine monohydrate 5 g (Midi)</strong> : tous les jours (même sans sport) — densité musculaire, force et clarté mentale après nuits courtes.</li>" +
            "<li><strong>Oméga-3 EPA/DHA (Midi)</strong> : soutien articulaire (lombaires/chantier) et récupération nerveuse.</li>" +
            "<li><strong>Magnésium bisglycinate 300 mg (Soir)</strong> : détente musculaire &amp; nerveuse, haute tolérance digestive.</li>" +
            "<li><strong>Glycine 3 g (Soir)</strong> : abaisse légèrement la température corporelle et améliore la profondeur du sommeil.</li>" +
          "</ul>" +
        "</details>" +
      "</section>"
    );
  }

  function renderCaffeineHydrationCard(state, day) {
    var profile = (state && state.profile) || {};
    var waterTarget = Number(profile.waterTargetMl) || 2500;
    var caffLimit = Number(profile.caffeineLimitCups) || 3;

    var waterMl = Math.max(0, Number(storeVal(day.waterMl, 0)) || 0);
    var waterPct = Math.min(100, Math.round((waterMl / Math.max(1, waterTarget)) * 100));
    var waterBadgeCls = waterMl >= waterTarget ? "badge-green" : waterMl >= waterTarget * 0.6 ? "badge-orange" : "badge-muted";

    var cups = Math.max(0, Number(storeVal(day.caffeineCups, 0)) || 0);
    var lastHour = String(storeVal(day.lastCaffeineHour, "") || "");
    var parsedHour = parseHHMM(lastHour);
    var isLate = Boolean(parsedHour && parsedHour.totalMinutes > CUTOFF_MINUTES);
    var isOverLimit = cups > caffLimit;

    var est = estimateCaffeineAtBedtime(cups, lastHour);
    var caffBarPct = Math.min(100, Math.round((est.mgAtBedtime / 120) * 100));

    var cutoffAlertHtml = "";
    if (isLate || isOverLimit) {
      var reasons = [];
      if (isLate) reasons.push("dernier café après 12h00 (" + lastHour + ")");
      if (isOverLimit) reasons.push(cups + " cafés (> limite " + caffLimit + ")");
      cutoffAlertHtml =
        '<div class="pill badge-red mt-8" style="display:inline-flex;white-space:normal;">⚠️ Cutoff dépassé : ' +
        esc(reasons.join(" · ")) +
        "</div>";
    } else if (cups > 0) {
      cutoffAlertHtml =
        '<div class="pill badge-green mt-8" style="display:inline-flex;">✓ Caféine sous contrôle (≤ 12h00 · ' +
        cups + "/" + caffLimit +
        ")</div>";
    }

    var estBadgeCls = est.level === "red" ? "badge-red" : est.level === "orange" ? "badge-orange" : "badge-green";

    return (
      '<section class="card" data-tool="caffeine-water">' +
        '<div class="card-head row-between">' +
          '<div>' +
            '<div class="card-title">💧 Caféine &amp; Hydratation Live</div>' +
            '<div class="card-sub">Anti-coup de mou 14h &amp; protection sommeil profond</div>' +
          "</div>" +
          '<span class="pill ' + waterBadgeCls + '">' + waterPct + "% eau</span>" +
        "</div>" +

        // Eau
        '<div class="mt-8">' +
          '<div class="row-between">' +
            '<span class="small"><strong>💧 Eau du jour</strong></span>' +
            '<span class="mono small"><strong>' + waterMl + "</strong> / " + waterTarget + " ml</span>" +
          "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" style="width:' + waterPct + '%"></div>' +
          "</div>" +
          '<div class="ct-wrap-row mt-8">' +
            '<button type="button" class="btn btn-primary btn-sm ct-flex-1" data-action="water-inc" data-delta="250">+250 ml</button>' +
            '<button type="button" class="btn btn-primary btn-sm ct-flex-1" data-action="water-inc" data-delta="500">+500 ml</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="water-inc" data-delta="-250">−250</button>' +
          "</div>" +
        "</div>" +

        '<div class="divider"></div>' +

        // Caféine
        '<div class="row-between">' +
          '<div>' +
            '<div class="small"><strong>☕ Caféine</strong> <span class="muted">(~95 mg/tasse · demi-vie 5,5h)</span></div>' +
            '<div class="small muted mt-8">Tasses : <strong class="mono">' + cups + "</strong> / " + caffLimit +
              (lastHour ? ' · Dernier : <strong class="mono">' + esc(lastHour) + "</strong>" : " · Aucun café enregistré") +
            "</div>" +
          "</div>" +
          '<input type="time" class="input ct-time-input" data-role="caff-time" aria-label="Heure dernier café" value="' + esc(lastHour) + '">' +
        "</div>" +

        '<div class="ct-wrap-row mt-8">' +
          '<button type="button" class="btn btn-primary btn-sm ct-flex-1" data-action="caff-add">+1 café (maintenant)</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="caff-dec">−1</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="caff-reset">Reset</button>' +
        "</div>" +

        cutoffAlertHtml +

        '<div class="ct-caff-box mt-12">' +
          '<div class="row-between">' +
            '<span class="small"><strong>Actif estimé à 21h30</strong>' + esc(est.assumedNote) + "</span>" +
            '<span class="pill ' + estBadgeCls + ' mono">~' + est.mgAtBedtime + " mg</span>" +
          "</div>" +
          '<div class="ct-caff-bar">' +
            '<div class="ct-caff-fill ' + est.level + '" style="width:' + caffBarPct + '%"></div>' +
          "</div>" +
          '<div class="ct-caff-scale mono">' +
            "<span>0 mg</span><span>40 mg (OK)</span><span>80 mg (Limite)</span><span>120+ mg</span>" +
          "</div>" +
          '<div class="small mt-8">' + esc(est.verdict) + "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function renderRecoveryCard() {
    var totalNsdr = Math.max(1, nsdr.presetMin * 60 * 1000);
    var pctNsdr = Math.min(100, Math.max(0, ((totalNsdr - nsdr.remainingMs) / totalNsdr) * 100));
    var showLateWarn = isAfterNapCutoffNow() || nsdr.startedAfterCutoff;

    var nsdrStateText = nsdr.running
      ? "Yeux fermés — réveil doux dans " + formatMMSS(nsdr.remainingMs)
      : nsdr.finished
        ? "Session terminée — reprends en douceur"
        : nsdr.remainingMs < totalNsdr
          ? "En pause"
          : "Micro-sieste / NSDR " + nsdr.presetMin + " min";

    var nsdrPresets = [12, 15, 20];

    return (
      '<section class="card" data-tool="recovery">' +
        '<div class="card-head row-between">' +
          '<div>' +
            '<div class="card-title">🔋 Anti-Coup de Mou 14h &amp; Décompression</div>' +
            '<div class="card-sub">NSDR / Micro-sieste &amp; Respiration Carrée 4-4-4-4</div>' +
          "</div>" +
          (showLateWarn
            ? '<span class="pill badge-orange">&gt; 15h00</span>'
            : '<span class="pill badge-green">Fenêtre OK</span>') +
        "</div>" +

        // Chrono NSDR / Micro-sieste
        '<div class="ct-chip-row mt-8">' +
          nsdrPresets.map(function (m) {
            return (
              '<button type="button" class="chip' + (nsdr.presetMin === m ? " active" : "") + '" data-action="nsdr-preset" data-min="' + m + '">' +
                m + " min" +
              "</button>"
            );
          }).join("") +
        "</div>" +

        (showLateWarn
          ? '<div class="pill badge-orange mt-8" style="display:inline-flex;white-space:normal;">⚠️ Il est passé 15h00 : garde la sieste ≤ 12 min ou utilise la respiration pour protéger ton sommeil ce soir.</div>'
          : "") +

        '<div class="ct-timer-face mt-8">' +
          '<div class="ct-timer-digits mono" data-role="nsdr-time">' + esc(formatMMSS(nsdr.remainingMs)) + "</div>" +
          '<div class="ct-timer-meta muted" data-role="nsdr-state">' + esc(nsdrStateText) + "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" data-role="nsdr-bar" style="width:' + pctNsdr.toFixed(1) + '%"></div>' +
          "</div>" +
        "</div>" +

        '<div class="ct-wrap-row mt-8">' +
          '<button type="button" class="btn ' + (nsdr.running ? "btn-secondary" : "btn-primary") + ' ct-flex-1" data-action="nsdr-toggle">' +
            (nsdr.running ? "⏸ Pause" : (nsdr.remainingMs < totalNsdr && !nsdr.finished ? "▶ Reprendre" : "▶ Lancer NSDR / Sieste")) +
          "</button>" +
          '<button type="button" class="btn btn-secondary" data-action="nsdr-reset">↺ Reset</button>' +
        "</div>" +

        '<div class="divider"></div>' +

        // Box Breathing 4-4-4-4
        '<div class="row-between mb-8">' +
          '<div>' +
            '<div class="card-title" style="font-size:0.98rem;">🌬️ Respiration Carrée (4-4-4-4)</div>' +
            '<div class="card-sub">Décompression post-chantier &amp; coucher</div>' +
          "</div>" +
          '<button type="button" class="chip' + (breath.soundOn ? " active" : "") + '" data-action="breath-sound">' +
            (breath.soundOn ? "🔊 Bip doux" : "🔇 Silencieux") +
          "</button>" +
        "</div>" +

        '<div class="ct-breath-wrap">' +
          '<div class="ct-breath-stage">' +
            '<div class="ct-breath-ring"></div>' +
            '<div class="ct-breath-orb idle" data-role="breath-orb">' +
              '<div class="ct-breath-sec" data-role="breath-sec">4·4·4·4</div>' +
              '<div class="ct-breath-lbl" data-role="breath-phase">Prêt</div>' +
            "</div>" +
          "</div>" +
          '<div class="small muted" data-role="breath-meta">2–3 min (8 à 12 cycles) pour faire chuter le cortisol</div>' +
          '<button type="button" class="btn ' + (breath.running ? "btn-danger" : "btn-primary") + ' btn-block" data-action="breath-toggle">' +
            (breath.running ? "⏹ Arrêter la respiration" : "▶ Démarrer Respiration 4-4-4-4") +
          "</button>" +
        "</div>" +

        // 5 réflexes Anti-Crash 14h
        '<details class="ct-details mt-12" data-details="anti-crash"' + (ui.openAntiCrash ? " open" : "") + ">" +
          "<summary>⚡ 5 réflexes Anti-Crash 14h &amp; Protocole Soir</summary>" +
          '<ol class="ct-list">' +
            "<li><strong>Retarder le 1er café 45 min</strong> après le réveil : laisse l'adénosine se dissiper naturellement pour éviter le mur de 14h.</li>" +
            "<li><strong>Midi léger en glucides rapides</strong> : protéines + légumes + bons lipides (évite le pic glycémique suivi du coup de barre).</li>" +
            "<li><strong>10 min de marche post-repas</strong> : absorbe le glucose musculaire et relance la vigilance instantanément.</li>" +
            "<li><strong>15 min de Micro-Sieste / NSDR</strong> (avant 15h00) : recharge dopamine &amp; clarté mentale sans inertie.</li>" +
            "<li><strong>Eau (500 ml) + lumière vive</strong> : 5–10 min dehors ou lampe 10 000 lux le matin pour verrouiller ton rythme circadien.</li>" +
          "</ol>" +
          '<div class="divider"></div>' +
          '<div class="small muted">' +
            "<strong>🌙 Protocole Soir :</strong> bouchons d'oreilles OFF acquis, bandelette nasale si besoin, coupure téléphone après le film, Magnésium 300 mg + Glycine 3 g." +
          "</div>" +
        "</details>" +
      "</section>"
    );
  }

  function renderBooksCard(state, day) {
    var readingDone = Boolean(storeVal(day.readingOrAudio, false));
    var books = Array.isArray(state && state.books) ? state.books.slice() : [];

    var filtered = books.filter(function (b) {
      if (!b) return false;
      if (ui.bookFilter === "active") return b.status === "active" || (!b.status && (Number(b.progressPct) || 0) < 100);
      if (ui.bookFilter === "done") return b.status === "done" || (Number(b.progressPct) || 0) >= 100;
      if (ui.bookFilter === "audio") return b.format === "audio";
      if (ui.bookFilter === "papier") return b.format === "papier";
      return true;
    });

    var filters = [
      { id: "all", label: "Tous (" + books.length + ")" },
      { id: "active", label: "En cours" },
      { id: "done", label: "Terminés" },
      { id: "audio", label: "🎧 Audio" },
      { id: "papier", label: "📖 Papier" }
    ];

    var booksHtml = "";
    if (filtered.length === 0) {
      booksHtml = '<div class="muted small">Aucun livre ou podcast dans ce filtre.</div>';
    } else {
      booksHtml = '<div class="stack">' + filtered.map(function (book) {
        var pct = Math.max(0, Math.min(100, Number(book.progressPct) || 0));
        var isAudio = book.format === "audio";
        var statusLbl =
          book.status === "done" || pct >= 100
            ? "Terminé ✓"
            : book.status === "queued"
              ? "À lire"
              : "En cours";
        var statusCls =
          book.status === "done" || pct >= 100
            ? "badge-green"
            : book.status === "queued"
              ? "badge-muted"
              : "badge-orange";
        var draftTakeaway =
          book.id in ui.takeawayDrafts ? ui.takeawayDrafts[book.id] : (book.takeaway || "");
        var isConfirmDel = ui.confirmDeleteBookId === book.id;

        return (
          '<div class="ct-book-card" data-book-id="' + esc(book.id) + '">' +
            '<div class="row-between">' +
              '<div class="ct-flex-1">' +
                '<div style="font-weight:700;font-size:0.94rem;">' + esc(book.title || "Sans titre") + "</div>" +
                (book.author ? '<div class="small muted">' + esc(book.author) + "</div>" : "") +
              "</div>" +
              '<div class="ct-wrap-row">' +
                '<span class="pill small">' + (isAudio ? "🎧 Audio" : "📖 Papier") + "</span>" +
                '<span class="pill small ' + statusCls + '">' + esc(statusLbl) + "</span>" +
              "</div>" +
            "</div>" +

            '<div>' +
              '<div class="row-between small">' +
                '<span class="muted">Progression</span>' +
                '<strong class="mono" data-role="book-pct-' + esc(book.id) + '">' + pct + "%</strong>" +
              "</div>" +
              '<input type="range" class="ct-slider" min="0" max="100" step="5" value="' + pct + '" data-action="book-progress" data-id="' + esc(book.id) + '">' +
            "</div>" +

            '<div class="ct-inline-form">' +
              '<input type="text" class="input" data-role="book-takeaway" data-id="' + esc(book.id) + '" data-focus-key="takeaway-' + esc(book.id) + '" maxlength="220" placeholder="1 pépite retenue..." value="' + esc(draftTakeaway) + '">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-action="book-save-takeaway" data-id="' + esc(book.id) + '">💾</button>' +
            "</div>" +

            '<div class="row-between">' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="book-log15" data-id="' + esc(book.id) + '">+15 min ' + (isAudio ? "écouté" : "lu") + "</button>" +
              '<button type="button" class="btn ' + (isConfirmDel ? "btn-danger" : "btn-ghost") + ' btn-sm" data-action="book-delete" data-id="' + esc(book.id) + '">' +
                (isConfirmDel ? "Confirmer suppr." : "🗑") +
              "</button>" +
            "</div>" +
          "</div>"
        );
      }).join("") + "</div>";
    }

    var addFormHtml = ui.showAddBook
      ? (
        '<form class="stack mt-12" data-form="book-add" style="padding:10px;border-radius:12px;border:1px solid var(--border, rgba(148,163,184,0.2));">' +
          '<input type="text" class="input" data-role="book-new-title" data-focus-key="book-new-title" maxlength="120" placeholder="Titre du livre ou podcast *" value="' + esc(ui.bookDraftTitle) + '">' +
          '<input type="text" class="input" data-role="book-new-author" data-focus-key="book-new-author" maxlength="80" placeholder="Auteur / Animateur" value="' + esc(ui.bookDraftAuthor) + '">' +
          '<div class="grid-2">' +
            '<select class="select" data-role="book-new-format">' +
              '<option value="audio"' + (ui.bookDraftFormat === "audio" ? " selected" : "") + ">🎧 Audio / Podcast</option>" +
              '<option value="papier"' + (ui.bookDraftFormat === "papier" ? " selected" : "") + ">📖 Papier / Kindle</option>" +
            "</select>" +
            '<select class="select" data-role="book-new-status">' +
              '<option value="active"' + (ui.bookDraftStatus === "active" ? " selected" : "") + ">En cours</option>" +
              '<option value="queued"' + (ui.bookDraftStatus === "queued" ? " selected" : "") + ">À lire</option>" +
            "</select>" +
          "</div>" +
          '<div class="row-between">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="book-toggle-add">Annuler</button>' +
            '<button type="submit" class="btn btn-primary btn-sm">Ajouter à la bibliothèque</button>' +
          "</div>" +
        "</form>"
      )
      : "";

    return (
      '<section class="card" data-tool="books">' +
        '<div class="card-head row-between">' +
          '<div>' +
            '<div class="card-title">📚 Lecture &amp; Audio Chantier</div>' +
            '<div class="card-sub">Devenir "Plus Smart" — 15 min/j + 1 pépite</div>' +
          "</div>" +
          '<span class="pill ' + (readingDone ? "badge-green" : "badge-muted") + '">' +
            (readingDone ? "✓ Validé" : "○ À faire") +
          "</span>" +
        "</div>" +

        '<div class="row-between mt-8">' +
          '<div class="ct-chip-row">' +
            filters.map(function (f) {
              return (
                '<button type="button" class="chip' + (ui.bookFilter === f.id ? " active" : "") + '" data-action="book-filter" data-filter="' + f.id + '">' +
                  esc(f.label) +
                "</button>"
              );
            }).join("") +
          "</div>" +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="book-toggle-add">' +
            (ui.showAddBook ? "Fermer" : "+ Ajouter") +
          "</button>" +
        "</div>" +

        addFormHtml +

        '<div class="mt-12">' + booksHtml + "</div>" +
      "</section>"
    );
  }

  /* ----- Event Delegation unique sur containerEl ----- */
  function bindEvents(containerEl) {
    if (containerEl.__coachToolsBound) return;
    containerEl.__coachToolsBound = true;

    containerEl.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-action]");
      if (!btn || !containerEl.contains(btn)) return;

      var action = btn.getAttribute("data-action");
      var dateStr = currentDate || todayDateStr();

      // --- 1. Pomodoro ---
      if (action === "pomo-preset") {
        var mins = parseInt(btn.getAttribute("data-min"), 10) || 25;
        pomo.presetMin = mins;
        pomo.remainingMs = mins * 60 * 1000;
        pomo.running = false;
        pomo.endAt = 0;
        pomo.startedAt = 0;
        pomo.finished = false;
        pomo.credited = false;
        persistTimerState(LS_POMO_STATE, pomo);
        ensureTicker();
        haptic();
        rerender();
        return;
      }

      if (action === "pomo-toggle") {
        unlockAudio();
        if (pomo.running) {
          pomo.remainingMs = Math.max(0, pomo.endAt - Date.now());
          pomo.running = false;
          pomo.endAt = 0;
        } else {
          if (pomo.remainingMs <= 0 || pomo.finished) {
            pomo.remainingMs = pomo.presetMin * 60 * 1000;
            pomo.finished = false;
            pomo.credited = false;
          }
          pomo.running = true;
          pomo.startedAt = pomo.startedAt || Date.now();
          pomo.endAt = Date.now() + pomo.remainingMs;
        }
        persistTimerState(LS_POMO_STATE, pomo);
        ensureTicker();
        haptic();
        rerender();
        return;
      }

      if (action === "pomo-reset") {
        pomo.running = false;
        pomo.endAt = 0;
        pomo.startedAt = 0;
        pomo.finished = false;
        pomo.credited = false;
        pomo.remainingMs = pomo.presetMin * 60 * 1000;
        persistTimerState(LS_POMO_STATE, pomo);
        ensureTicker();
        haptic();
        rerender();
        return;
      }

      if (action === "pomo-validate") {
        unlockAudio();
        if (pomo.finished && pomo.credited) {
          toast("Ce bloc a déjà été crédité — lance un nouveau bloc !", "info");
          return;
        }
        var totalMs = pomo.presetMin * 60 * 1000;
        var currentRem = pomo.running ? Math.max(0, pomo.endAt - Date.now()) : pomo.remainingMs;
        var elapsedMin = Math.round((totalMs - currentRem) / 60000);
        // Si le chrono n'a pas démarré (elapsedMin === 0), créditer la durée du preset (log manuel rapide)
        var minsToCredit = elapsedMin >= 1 ? elapsedMin : pomo.presetMin;

        pomo.running = false;
        pomo.endAt = 0;
        pomo.finished = true;
        pomo.remainingMs = 0;
        playPomoChime();
        creditPomodoroBlock(minsToCredit, false);
        ensureTicker();
        rerender();
        return;
      }

      if (action === "micro-clear") {
        ui.microAction = "";
        safeWriteLS(LS_MICRO_ACTION, "");
        rerender();
        return;
      }

      // --- 1b. Parking à idées ---
      if (action === "idea-filter") {
        ui.ideaFilter = btn.getAttribute("data-filter") === "archived" ? "archived" : "active";
        rerender();
        return;
      }

      if (action === "idea-toggle") {
        var ideaId = btn.getAttribute("data-id");
        if (ideaId && window.CoachStore && typeof window.CoachStore.toggleArchiveIdea === "function") {
          window.CoachStore.toggleArchiveIdea(ideaId);
          haptic();
        }
        return;
      }

      // --- 2. Compléments ---
      if (action === "supp-toggle") {
        var key = btn.getAttribute("data-key");
        if (key && window.CoachStore && typeof window.CoachStore.setSupplement === "function") {
          var day = getDay(currentState, dateStr);
          var cur = Boolean(storeVal(day && day.supplements && day.supplements[key], false));
          window.CoachStore.setSupplement(dateStr, key, !cur);
          haptic();
        }
        return;
      }

      // --- 3. Eau & Caféine ---
      if (action === "water-inc") {
        var delta = parseInt(btn.getAttribute("data-delta"), 10) || 0;
        if (window.CoachStore && typeof window.CoachStore.incDayField === "function") {
          window.CoachStore.incDayField(dateStr, "waterMl", delta, 0, 8000);
          haptic();
        }
        return;
      }

      if (action === "caff-add") {
        if (window.CoachStore) {
          var nowStr = currentHHMM();
          if (typeof window.CoachStore.incDayField === "function") {
            window.CoachStore.incDayField(dateStr, "caffeineCups", 1, 0, 12);
          }
          if (typeof window.CoachStore.setDayField === "function") {
            window.CoachStore.setDayField(dateStr, "lastCaffeineHour", nowStr);
          }
          haptic();
          var p = parseHHMM(nowStr);
          if (p && p.totalMinutes > CUTOFF_MINUTES) {
            toast("⚠️ Café enregistré après 12h00 (" + nowStr + ") — surveille l'impact à 21h30", "warn");
          }
        }
        return;
      }

      if (action === "caff-dec") {
        if (window.CoachStore) {
          var dObj = getDay(currentState, dateStr);
          var curCups = Math.max(0, Number(storeVal(dObj.caffeineCups, 0)) || 0);
          if (curCups > 0 && typeof window.CoachStore.incDayField === "function") {
            window.CoachStore.incDayField(dateStr, "caffeineCups", -1, 0, 12);
            if (curCups - 1 === 0 && typeof window.CoachStore.setDayField === "function") {
              window.CoachStore.setDayField(dateStr, "lastCaffeineHour", "");
            }
            haptic();
          }
        }
        return;
      }

      if (action === "caff-reset") {
        if (window.CoachStore && typeof window.CoachStore.setDayField === "function") {
          window.CoachStore.setDayField(dateStr, "caffeineCups", 0);
          window.CoachStore.setDayField(dateStr, "lastCaffeineHour", "");
          haptic();
          toast("Compteur caféine remis à zéro", "info");
        }
        return;
      }

      // --- 4. NSDR / Micro-sieste & Box Breathing ---
      if (action === "nsdr-preset") {
        var nMin = parseInt(btn.getAttribute("data-min"), 10) || 15;
        nsdr.presetMin = nMin;
        nsdr.remainingMs = nMin * 60 * 1000;
        nsdr.running = false;
        nsdr.endAt = 0;
        nsdr.finished = false;
        nsdr.startedAfterCutoff = false;
        nsdr.logged = false;
        persistTimerState(LS_NSDR_STATE, nsdr);
        ensureTicker();
        haptic();
        rerender();
        return;
      }

      if (action === "nsdr-toggle") {
        unlockAudio();
        if (nsdr.running) {
          nsdr.remainingMs = Math.max(0, nsdr.endAt - Date.now());
          nsdr.running = false;
          nsdr.endAt = 0;
        } else {
          if (nsdr.remainingMs <= 0 || nsdr.finished) {
            nsdr.remainingMs = nsdr.presetMin * 60 * 1000;
            nsdr.finished = false;
            nsdr.logged = false;
          }
          nsdr.running = true;
          nsdr.endAt = Date.now() + nsdr.remainingMs;
          nsdr.startedAfterCutoff = isAfterNapCutoffNow();
          if (nsdr.startedAfterCutoff) {
            toast("⚠️ Sieste après 15h00 : garde-la courte pour protéger ta nuit", "warn");
          }
        }
        persistTimerState(LS_NSDR_STATE, nsdr);
        ensureTicker();
        haptic();
        rerender();
        return;
      }

      if (action === "nsdr-reset") {
        nsdr.running = false;
        nsdr.endAt = 0;
        nsdr.finished = false;
        nsdr.startedAfterCutoff = false;
        nsdr.logged = false;
        nsdr.remainingMs = nsdr.presetMin * 60 * 1000;
        persistTimerState(LS_NSDR_STATE, nsdr);
        ensureTicker();
        haptic();
        rerender();
        return;
      }

      if (action === "breath-sound") {
        unlockAudio();
        breath.soundOn = !breath.soundOn;
        haptic();
        rerender();
        return;
      }

      if (action === "breath-toggle") {
        unlockAudio();
        if (breath.running) {
          breath.running = false;
          breath.lastPhaseIdx = -1;
          ensureTicker();
          haptic();
          rerender();
          updateLiveDom();
        } else {
          breath.running = true;
          breath.startedAt = Date.now();
          breath.lastPhaseIdx = -1;
          ensureTicker();
          haptic();
          rerender();
          var startOrb = currentContainer && currentContainer.querySelector('[data-role="breath-orb"]');
          if (startOrb) {
            startOrb.style.transition = "none";
            startOrb.style.transform = "scale(0.56)";
            void startOrb.offsetWidth;
            startOrb.style.transition = "";
          }
          window.requestAnimationFrame(function () {
            updateLiveDom();
          });
        }
        return;
      }

      // --- 5. Bibliothèque Lecture & Audio ---
      if (action === "book-filter") {
        ui.bookFilter = btn.getAttribute("data-filter") || "all";
        rerender();
        return;
      }

      if (action === "book-toggle-add") {
        ui.showAddBook = !ui.showAddBook;
        rerender();
        return;
      }

      if (action === "book-save-takeaway") {
        var bId = btn.getAttribute("data-id");
        saveBookTakeaway(bId);
        return;
      }

      if (action === "book-log15") {
        var logBookId = btn.getAttribute("data-id");
        var bObj = findBook(logBookId);
        if (window.CoachStore) {
          if (typeof window.CoachStore.setDayField === "function") {
            window.CoachStore.setDayField(dateStr, "readingOrAudio", true);
          }
          if (typeof window.CoachStore.addJournalEntry === "function") {
            var modeLbl = bObj && bObj.format === "audio" ? "Audio" : "Lecture";
            var titleLbl = (bObj && bObj.title) || "Lecture / Audio";
            window.CoachStore.addJournalEntry(
              "📚 +15 min (" + modeLbl + ") — " + titleLbl,
              "reading",
              dateStr
            );
          }
          haptic();
          toast("✅ +15 min enregistrés — Lecture/Audio validé !", "ok");
        }
        return;
      }

      if (action === "book-delete") {
        var delId = btn.getAttribute("data-id");
        if (!delId) return;
        if (ui.confirmDeleteBookId !== delId) {
          ui.confirmDeleteBookId = delId;
          rerender();
          return;
        }
        ui.confirmDeleteBookId = "";
        delete ui.takeawayDrafts[delId];
        if (window.CoachStore && typeof window.CoachStore.deleteBook === "function") {
          window.CoachStore.deleteBook(delId);
          haptic();
          toast("Livre supprimé", "info");
        }
        return;
      }
    });

    // Inputs en direct (sans re-render destructif pendant la frappe ou le drag)
    containerEl.addEventListener("input", function (ev) {
      var target = ev.target;
      if (!target || !containerEl.contains(target)) return;

      var role = target.getAttribute("data-role");
      if (role === "micro-action") {
        ui.microAction = target.value;
        safeWriteLS(LS_MICRO_ACTION, ui.microAction);
        return;
      }
      if (role === "idea-input") {
        ui.ideaDraft = target.value;
        return;
      }
      if (role === "book-new-title") {
        ui.bookDraftTitle = target.value;
        return;
      }
      if (role === "book-new-author") {
        ui.bookDraftAuthor = target.value;
        return;
      }
      if (role === "book-takeaway") {
        var bid = target.getAttribute("data-id");
        if (bid) ui.takeawayDrafts[bid] = target.value;
        return;
      }

      if (target.getAttribute("data-action") === "book-progress") {
        var pid = target.getAttribute("data-id");
        var lbl = containerEl.querySelector('[data-role="book-pct-' + cssEscape(pid) + '"]');
        if (lbl) {
          lbl.textContent = target.value + "%";
        }
      }
    });

    // Changements validés (slider relâché, selects, heure caféine)
    containerEl.addEventListener("change", function (ev) {
      var target = ev.target;
      if (!target || !containerEl.contains(target)) return;
      var dateStr = currentDate || todayDateStr();

      var role = target.getAttribute("data-role");
      if (role === "idea-cat") {
        ui.ideaCat = target.value || "cash";
        return;
      }
      if (role === "book-new-format") {
        ui.bookDraftFormat = target.value || "audio";
        return;
      }
      if (role === "book-new-status") {
        ui.bookDraftStatus = target.value || "active";
        return;
      }
      if (role === "caff-time") {
        if (window.CoachStore && typeof window.CoachStore.setDayField === "function") {
          window.CoachStore.setDayField(dateStr, "lastCaffeineHour", target.value || "");
        }
        return;
      }
      if (role === "book-takeaway") {
        var tid = target.getAttribute("data-id");
        if (tid) saveBookTakeaway(tid, true);
        return;
      }

      if (target.getAttribute("data-action") === "book-progress") {
        var bid = target.getAttribute("data-id");
        var book = findBook(bid);
        if (book && window.CoachStore && typeof window.CoachStore.upsertBook === "function") {
          var newPct = Math.max(0, Math.min(100, parseInt(target.value, 10) || 0));
          var nextStatus =
            newPct >= 100 ? "done" : newPct > 0 ? "active" : (book.status === "done" ? "active" : (book.status || "active"));
          window.CoachStore.upsertBook(
            Object.assign({}, book, {
              progressPct: newPct,
              status: nextStatus,
              updatedAt: nowIso()
            })
          );
          if (newPct >= 100) {
            haptic();
            toast("🏆 Livre terminé : " + (book.title || ""), "ok");
          }
        }
      }
    });

    // Soumission formulaires (Parking à idées & Ajout livre)
    containerEl.addEventListener("submit", function (ev) {
      var form = ev.target.closest("[data-form]");
      if (!form || !containerEl.contains(form)) return;
      ev.preventDefault();

      var kind = form.getAttribute("data-form");
      if (kind === "idea-add") {
        var txt = (ui.ideaDraft || "").trim();
        if (!txt) {
          toast("Écris une idée en 1 ligne avant de la garer", "warn");
          return;
        }
        if (window.CoachStore && typeof window.CoachStore.addIdea === "function") {
          window.CoachStore.addIdea(txt, ui.ideaCat || "cash");
          ui.ideaDraft = "";
          ui.ideaFilter = "active";
          haptic();
          toast("🅿️ Idée garée — retour sur ton projet actif !", "ok");
        }
        return;
      }

      if (kind === "book-add") {
        var title = (ui.bookDraftTitle || "").trim();
        if (!title) {
          toast("Indique au moins un titre", "warn");
          return;
        }
        if (window.CoachStore && typeof window.CoachStore.upsertBook === "function") {
          var newId = "book_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
          window.CoachStore.upsertBook({
            id: newId,
            title: title,
            author: (ui.bookDraftAuthor || "").trim(),
            format: ui.bookDraftFormat === "papier" ? "papier" : "audio",
            progressPct: 0,
            status: ui.bookDraftStatus === "queued" ? "queued" : "active",
            takeaway: "",
            updatedAt: nowIso()
          });
          ui.bookDraftTitle = "";
          ui.bookDraftAuthor = "";
          ui.showAddBook = false;
          ui.bookFilter = "all";
          haptic();
          toast("📚 Ajouté : " + title, "ok");
        }
      }
    });

    // Mémoriser l'état ouvert/fermé des <details> (capture car toggle ne bulle pas)
    containerEl.addEventListener(
      "toggle",
      function (ev) {
        var d = ev.target;
        if (!d || d.tagName !== "DETAILS") return;
        var key = d.getAttribute("data-details");
        if (key === "supp-why") ui.openSuppWhy = d.open;
        if (key === "anti-crash") ui.openAntiCrash = d.open;
      },
      true
    );
  }

  function findBook(id) {
    if (!id || !currentState || !Array.isArray(currentState.books)) return null;
    for (var i = 0; i < currentState.books.length; i++) {
      if (currentState.books[i] && currentState.books[i].id === id) {
        return currentState.books[i];
      }
    }
    return null;
  }

  function saveBookTakeaway(bookId, silentIfUnchanged) {
    var book = findBook(bookId);
    if (!book || !window.CoachStore || typeof window.CoachStore.upsertBook !== "function") return;
    var nextVal = (bookId in ui.takeawayDrafts ? ui.takeawayDrafts[bookId] : (book.takeaway || "")).trim();
    if (silentIfUnchanged && nextVal === String(book.takeaway || "").trim()) return;

    delete ui.takeawayDrafts[bookId];
    window.CoachStore.upsertBook(
      Object.assign({}, book, {
        takeaway: nextVal,
        updatedAt: nowIso()
      })
    );
    haptic();
    toast("💡 Pépite enregistrée", "ok");
  }

  function rerender() {
    if (!currentContainer) return;
    var freshState =
      window.CoachStore && typeof window.CoachStore.getState === "function"
        ? window.CoachStore.getState()
        : currentState;
    if (freshState) {
      renderToolsTab(currentContainer, freshState, currentDate);
    }
  }

  /* ----- Point d'entrée public : renderToolsTab ----- */
  function renderToolsTab(containerEl, state, selectedDate) {
    if (!containerEl) return;

    ensureStyles();
    ensureVisibilityListener();
    bindEvents(containerEl);

    currentContainer = containerEl;
    currentState = state || (window.CoachStore && window.CoachStore.getState ? window.CoachStore.getState() : {});
    currentDate = selectedDate || todayDateStr();

    // Préserver le focus si l'utilisateur est en train d'écrire dans un champ lors d'une synchro
    var activeFocusKey = "";
    var selStart = null;
    var selEnd = null;
    var activeEl = document.activeElement;
    if (activeEl && containerEl.contains(activeEl) && activeEl.hasAttribute("data-focus-key")) {
      activeFocusKey = activeEl.getAttribute("data-focus-key") || "";
      try {
        selStart = activeEl.selectionStart;
        selEnd = activeEl.selectionEnd;
      } catch (_) {}
    }

    var day = getDay(currentState, currentDate);

    containerEl.innerHTML =
      '<div class="ct-root">' +
        renderPomodoroAndParking(currentState, day) +
        renderSupplementsCard(day) +
        renderCaffeineHydrationCard(currentState, day) +
        renderRecoveryCard() +
        renderBooksCard(currentState, day) +
      "</div>";

    // Restaure l'état live visuel (notamment Box Breathing si actif)
    updateLiveDom();
    ensureTicker();

    if (activeFocusKey) {
      var restored = containerEl.querySelector('[data-focus-key="' + cssEscape(activeFocusKey) + '"]');
      if (restored && typeof restored.focus === "function") {
        restored.focus();
        if (selStart != null && selEnd != null && typeof restored.setSelectionRange === "function") {
          try {
            restored.setSelectionRange(selStart, selEnd);
          } catch (_) {}
        }
      }
    }
  }

  window.CoachTools = {
    renderToolsTab: renderToolsTab,
    estimateCaffeineAtBedtime: estimateCaffeineAtBedtime
  };
})();
