/* Coach 2027 v2.0 — Module Séances (js/workouts.js)
 * Zero-dependency vanilla JS for iPhone Safari PWA.
 * Exports: window.CoachWorkouts
 */
(function () {
  "use strict";

  const LIVE_STORAGE_KEY = "coach_2027_live_workout_v2";

  // ---------------------------------------------------------------------------
  // 1. PROGRAMMES 3 NIVEAUX (Physique cible : 1m80, 76-78 kg sec & dense,
  //    ~13-15 % BF — épaules larges, haut pecs épais, dos en V, bras solides)
  // ---------------------------------------------------------------------------
  const PROGRAMS = {
    physiqueTarget: {
      summary: "1m80 · 76–78 kg sec & dense (~13–15 % BF)",
      priorities: "Épaules rondes · Haut pecs · Dos épais · Bras solides · Lombaires blindées",
      window: "Pause déj 12h15–12h50 (30–35 min en Vert · 20 min en Orange)"
    },
    tiers: {
      bar: {
        id: "bar",
        label: "Barre seule",
        shortLabel: "Barre + PdC",
        icon: "🧱",
        badge: "Tier 1 · Dès le 3 janv.",
        cost: "Déjà acquis ✓",
        summary:
          "Barre de traction + poids du corps. Parfait pour réactiver ta mémoire musculaire, bâtir dos/haut pecs/épaules et exploser tes séries de pompes & tractions.",
        sessions: {
          A: {
            id: "A",
            shortName: "Séance A",
            title: "Séance A — Poussée, Épaules & Tractions",
            subtitle: "Largeur dos · Haut pecs · Épaules · Triceps",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Séance complète pause déj · garde 1–2 reps propres en réserve (RIR 1–2).",
            orangeNote: "Volume réduit à 2 séries · tempo fluide, zéro échec (RIR 2–3).",
            exercises: [
              {
                id: "bar_a_pullups",
                name: "Tractions pronation (largeur dos)",
                muscle: "Dos · Grand dorsal",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "6–10",
                defaultReps: 7,
                defaultLoadKg: 0,
                restSec: 120,
                cue: "Prise un peu plus large que les épaules, poitrine haute vers la barre, descente contrôlée."
              },
              {
                id: "bar_a_decline_pushups",
                name: "Pompes déclinées (pieds sur chaise/lit)",
                muscle: "Haut pecs · Épaules avant",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–18",
                defaultReps: 15,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Gainage verrouillé (zéro creux lombaire), coudes à 45°, poitrine qui frôle le sol."
              },
              {
                id: "bar_a_pike",
                name: "Pike Push-Ups (épaules)",
                muscle: "Épaules · Triceps",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "8–12",
                defaultReps: 10,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Hanches hautes en V inversé, descends la tête légèrement devant les mains puis pousse fort."
              },
              {
                id: "bar_a_dips",
                name: "Dips entre chaises stables (ou Pompes diamant)",
                muscle: "Pecs · Triceps · Bras",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–15",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Buste légèrement penché en avant, épaules basses. Passe sur pompes diamant si chaises instables."
              },
              {
                id: "bar_a_tempo_pushups",
                name: "Pompes tempo strictes (2 s descente) + Dead Hang",
                muscle: "Pecs · Gainage",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 2,
                setsOrange: 1,
                targetReps: "15–20",
                defaultReps: 16,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Descente lente 2 secondes, montée explosive. Finis la séance par 35 s de Dead Hang."
              }
            ]
          },
          B: {
            id: "B",
            shortName: "Séance B",
            title: "Séance B — Jambes, Dos/Biceps & Lombaires",
            subtitle: "Cuisses · Fessiers · Biceps · Bouclier bas du dos",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Séance anti-sédentarité : jambes athlétiques, biceps/dos denses et lombaires béton.",
            orangeNote: "2 séries propres par exercice + priorité absolue aux glute bridges et Dead Hang.",
            exercises: [
              {
                id: "bar_b_bulgarian",
                name: "Fentes bulgares (pied arrière sur chaise)",
                muscle: "Quadriceps · Fessiers",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–12 / jambe",
                defaultReps: 10,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Buste fier, genou avant stable, pousse dans le talon. Zéro charge sur les lombaires."
              },
              {
                id: "bar_b_chinups",
                name: "Tractions supination (prise serrée)",
                muscle: "Biceps · Dos épais",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "6–10",
                defaultReps: 7,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Paumes vers toi largeur épaules, serre les biceps en haut, contrôle la descente 2–3 s."
              },
              {
                id: "bar_b_glute_bridge",
                name: "Pont fessier unilatéral (Single-Leg Glute Bridge)",
                muscle: "Fessiers · Ischios · Lombaires",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–15 / jambe",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Or en barre pour tes lombaires ! Pousse par le talon, pause 1 s en haut, sans cambrer."
              },
              {
                id: "bar_b_aus_row",
                name: "Tractions australiennes / Rowing sous table ou barre",
                muscle: "Milieu du dos · Arrière épaules",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–15",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Corps gainé, tire les coudes en arrière et serre les omoplates 1 s (posture anti-bureau)."
              },
              {
                id: "bar_b_hang",
                name: "Dead Hang décompression (barre)",
                muscle: "Grip · Décompression lombaires",
                category: "hang",
                unit: "sec",
                isTimed: true,
                setsGreen: 2,
                setsOrange: 2,
                targetReps: "35–45 s",
                defaultReps: 35,
                defaultLoadKg: 0,
                restSec: 45,
                cue: "Relâche tout le bas du dos et respire calmement. Enchaîne avec la Préhab Lombaires 5 min."
              }
            ]
          },
          C: {
            id: "C",
            shortName: "Séance C",
            title: "Séance C — Full Body Sharp & Défi Pompes/Tractions",
            subtitle: "Volume défi 100/30 · Bras · Abdos suspendus",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Séance moteur de fierté : accumule du volume propre sur pompes, tractions et abdos.",
            orangeNote: "Volume contrôlé, zéro rep sale : garde du jus pour le chantier ou la nuit.",
            exercises: [
              {
                id: "bar_c_pushup_challenge",
                name: "Bloc Défi Pompes (vers 4×25 = 100)",
                muscle: "Pecs · Épaules · Triceps",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "15–25",
                defaultReps: 18,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Amplitude complète, corps en planche. Monte de +2 reps/série toutes les 1–2 semaines."
              },
              {
                id: "bar_c_pullup_clusters",
                name: "Bloc Défi Tractions (clusters propres)",
                muscle: "Dos · Bras",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "4–7",
                defaultReps: 5,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Mini-séries propres toutes les 60 s : aucune traction moche, menton net au-dessus."
              },
              {
                id: "bar_c_diamond",
                name: "Pompes diamant (centre pecs & triceps)",
                muscle: "Triceps · Haut/Centre pecs",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 2,
                setsOrange: 1,
                targetReps: "10–15",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Pouces et index proches, coudes le long du buste, tension constante sur les triceps."
              },
              {
                id: "bar_c_squats",
                name: "Squats tempo (3 s descente) ou Fentes marchées",
                muscle: "Jambes · Cardio propre",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "15",
                defaultReps: 15,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Descente lente 3 secondes, remontée dynamique, poids réparti sur tout le pied."
              },
              {
                id: "bar_c_hanging_knees",
                name: "Relevés de genoux suspendus (barre)",
                muscle: "Abdos profonds · Grip",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–12",
                defaultReps: 10,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Enroule le bassin vers le haut sans balancer, redescends lentement en contrôle."
              }
            ]
          }
        }
      },

      rings: {
        id: "rings",
        label: "Anneaux 25 €",
        shortLabel: "Anneaux gym",
        icon: "⭕",
        badge: "Tier 2 · Meilleur ROI",
        cost: "~25 € (sur barre)",
        summary:
          "Anneaux de gymnastique accrochés à ta barre : amplitude articulaire naturelle, dips profonds, Ring Flys haut pecs, curls biceps & face-pulls épaules arrière.",
        sessions: {
          A: {
            id: "A",
            shortName: "Séance A",
            title: "Séance A — Pecs Épais, Dips Anneaux & Épaules",
            subtitle: "Tractions anneaux · Dips · Ring Flys · Face-Pulls",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Le recrutement musculaire aux anneaux est brutal : contrôle chaque cm, zéro précipitation.",
            orangeNote: "2 séries par exo, stabilise bien tes épaules en haut des dips (RTO léger).",
            exercises: [
              {
                id: "rings_a_pullups",
                name: "Tractions aux anneaux (rotation libre)",
                muscle: "Dos · Grand dorsal · Bras",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "6–10",
                defaultReps: 8,
                defaultLoadKg: 0,
                restSec: 120,
                cue: "Démarre pronation en bas, pivote naturellement vers supination en haut : zéro douleur coudes."
              },
              {
                id: "rings_a_dips",
                name: "Dips aux anneaux (amplitude & densité)",
                muscle: "Pecs · Épaules · Triceps",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "6–12",
                defaultReps: 8,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Anneaux collés au buste, descends contrôlé puis verrouille en tournant légèrement les paumes."
              },
              {
                id: "rings_a_flys",
                name: "Écartés pecs aux anneaux (Ring Flys)",
                muscle: "Haut & intérieur pecs",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–12",
                defaultReps: 10,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Règle l'inclinaison du corps : coudes légèrement fléchis, ouvre lentement et serre fort les pecs."
              },
              {
                id: "rings_a_pike",
                name: "Pike Push-Ups (épaules) ou Pompes anneaux déclinées",
                muscle: "Épaules · Haut pecs",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–15",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Gainage béton, tension continue sur les deltoïdes antérieurs et latéraux."
              },
              {
                id: "rings_a_facepulls",
                name: "Face-Pulls aux anneaux (épaules arrière + posture)",
                muscle: "Deltoïde postérieur · Trapèzes",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–15",
                defaultReps: 15,
                defaultLoadKg: 0,
                restSec: 45,
                cue: "Tire les anneaux vers les tempes, coudes hauts, rotation externe en fin de tirage : épaules 3D."
              }
            ]
          },
          B: {
            id: "B",
            shortName: "Séance B",
            title: "Séance B — Dos Épais, Biceps Anneaux & Jambes",
            subtitle: "Rowing inversé · Curls anneaux · Fentes bulgares",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Épaisseur du dos + congestion biceps garantie sans la moindre machine.",
            orangeNote: "2 séries fluides, priorité posture + protection lombaire.",
            exercises: [
              {
                id: "rings_b_bulgarian",
                name: "Fentes bulgares (pied arrière sur anneau ou chaise)",
                muscle: "Quadriceps · Fessiers",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–12 / jambe",
                defaultReps: 10,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Descente 2 s, buste droit, appui solide sur le pied avant."
              },
              {
                id: "rings_b_rows",
                name: "Rowing inversé aux anneaux (corps horizontal)",
                muscle: "Épaisseur dos · Trapèzes",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "10–15",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Pieds surélevés si trop facile, tire vers le bas de la poitrine, pause 1 s omoplates serrées."
              },
              {
                id: "rings_b_curls",
                name: "Curls biceps aux anneaux (Bodyweight Curls)",
                muscle: "Biceps · Avant-bras",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–15",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Coudes hauts et fixes devant toi, ramène les mains vers le front en contractant fort les biceps."
              },
              {
                id: "rings_b_glute_bridge",
                name: "Pont fessier unilatéral (Single-Leg Glute Bridge)",
                muscle: "Fessiers · Lombaires",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–15 / jambe",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Extension complète des hanches sans cambrer le bas du dos."
              },
              {
                id: "rings_b_facepull_hang",
                name: "Face-Pulls anneaux (posture) + Dead Hang 35 s",
                muscle: "Arrière épaules · Lombaires",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 2,
                setsOrange: 2,
                targetReps: "15",
                defaultReps: 15,
                defaultLoadKg: 0,
                restSec: 45,
                cue: "Ouvre la cage thoracique après le télétravail, puis termine suspendu 35 s."
              }
            ]
          },
          C: {
            id: "C",
            shortName: "Séance C",
            title: "Séance C — Full Body Anneaux & Défi 100/30",
            subtitle: "Pompes anneaux · Tractions · Bras · Gainage",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Explose ton volume pompes/tractions avec la stabilité des anneaux.",
            orangeNote: "2 séries propres, stoppe à RIR 2–3.",
            exercises: [
              {
                id: "rings_c_pushups",
                name: "Pompes aux anneaux (amplitude max · Défi Pompes)",
                muscle: "Pecs · Triceps · Core",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "15–22",
                defaultReps: 18,
                defaultLoadKg: 0,
                restSec: 90,
                cue: "Anneaux à 15 cm du sol, descends profondément et rapproche légèrement les mains en haut."
              },
              {
                id: "rings_c_pullups",
                name: "Tractions aux anneaux (clusters · Défi Tractions)",
                muscle: "Dos · Biceps",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "5–8",
                defaultReps: 6,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Qualité chirurgicale : zéro kipping, descente contrôlée."
              },
              {
                id: "rings_c_triceps",
                name: "Extensions triceps aux anneaux (Skull Crushers)",
                muscle: "Triceps · Bras",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–14",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Corps gainé incliné, plie uniquement les coudes vers le front puis tends en contractant."
              },
              {
                id: "rings_c_knees",
                name: "Relevés genoux suspendus aux anneaux + Squats tempo",
                muscle: "Abdos · Jambes",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12",
                defaultReps: 12,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Contrôle absolu du bassin, zéro balancement."
              },
              {
                id: "rings_c_hang",
                name: "Dead Hang décompression",
                muscle: "Grip · Colonne",
                category: "hang",
                unit: "sec",
                isTimed: true,
                setsGreen: 2,
                setsOrange: 2,
                targetReps: "40 s",
                defaultReps: 40,
                defaultLoadKg: 0,
                restSec: 45,
                cue: "Relâchement complet, respiration nasale lente."
              }
            ]
          }
        }
      },

      weights: {
        id: "weights",
        label: "Haltères & Lest",
        shortLabel: "Haltères / Sac",
        icon: "🏋️",
        badge: "Tier 3 · Physique 76 kg",
        cost: "~30–60 € Leboncoin",
        summary:
          "Haltères réglables + sac à dos lesté : surcharge progressive sur tractions/dips, élévations latérales (clé n°1 des épaules rondes), rowing bûcheron & squats lestés.",
        sessions: {
          A: {
            id: "A",
            shortName: "Séance A",
            title: "Séance A — Épaules Rondes, Haut Pecs & Lesté",
            subtitle: "Tractions lestées · Développé incliné/militaire · Élévations latérales",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Séance signature du physique 76 kg sec : largeur d'épaules + haut de pecs + dos en V.",
            orangeNote: "Garde les mêmes charges mais limite à 2 séries propres (RIR 2–3).",
            exercises: [
              {
                id: "w_a_weighted_pullups",
                name: "Tractions lestées (sac à dos)",
                muscle: "Grand dorsal · Épaisseur dos",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "5–8",
                defaultReps: 6,
                defaultLoadKg: 8,
                restSec: 120,
                cue: "Sac serré contre le dos (livres/disques), tire la poitrine vers la barre, descente 2 s."
              },
              {
                id: "w_a_incline_press",
                name: "Développé incliné haltères (ou Pompes lestées)",
                muscle: "Haut pecs · Épaules avant",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–12",
                defaultReps: 10,
                defaultLoadKg: 14,
                restSec: 90,
                cue: "Angle ~30°, omoplates plaquées, étire bien les pecs en bas sans décoller les épaules."
              },
              {
                id: "w_a_ohp",
                name: "Développé militaire haltères (debout ou assis)",
                muscle: "Épaules · Triceps",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "8–12",
                defaultReps: 10,
                defaultLoadKg: 12,
                restSec: 90,
                cue: "Fessiers & abdos serrés pour bloquer les lombaires, coudes légèrement devant le buste."
              },
              {
                id: "w_a_lat_raises",
                name: "Élévations latérales haltères (clé n°1 épaules rondes !)",
                muscle: "Deltoïde latéral · Largeur",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "12–16",
                defaultReps: 15,
                defaultLoadKg: 6,
                restSec: 60,
                cue: "Légèrement penché en avant, monte dans le plan des omoplates jusqu'à l'horizontale, contrôle la descente."
              },
              {
                id: "w_a_weighted_dips",
                name: "Dips lestés (sac à dos / anneaux / chaises)",
                muscle: "Pecs · Triceps",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "8–12",
                defaultReps: 10,
                defaultLoadKg: 8,
                restSec: 60,
                cue: "Descente contrôlée, buste légèrement penché, verrouille fort les triceps."
              }
            ]
          },
          B: {
            id: "B",
            shortName: "Séance B",
            title: "Séance B — Dos Bûcheron, Bras & Jambes Lestées",
            subtitle: "Rowing bûcheron · Curl marteau · Fentes bulgares lestées",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Dos épais, bras pleins et jambes athlétiques sans jamais surcharger la colonne.",
            orangeNote: "2 séries par exercice, technique irréprochable, zéro fatigue nerveuse.",
            exercises: [
              {
                id: "w_b_bulgarian",
                name: "Fentes bulgares lestées (haltères)",
                muscle: "Quadriceps · Fessiers",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10 / jambe",
                defaultReps: 10,
                defaultLoadKg: 10,
                restSec: 90,
                cue: "Haltères le long du corps, buste stable, 10 reps propres par jambe."
              },
              {
                id: "w_b_row",
                name: "Rowing bûcheron unilatéral (haltère)",
                muscle: "Dos épais · Grand dorsal",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "10–12 / bras",
                defaultReps: 12,
                defaultLoadKg: 16,
                restSec: 90,
                cue: "Main d'appui sur chaise/lit, dos plat, tire l'haltère vers la hanche (pas vers l'épaule)."
              },
              {
                id: "w_b_weighted_chins",
                name: "Tractions supination lestées (biceps & dos)",
                muscle: "Biceps · Grand dorsal",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "6–8",
                defaultReps: 7,
                defaultLoadKg: 6,
                restSec: 90,
                cue: "Contraction nette en haut, descente 2–3 s, zéro balancement."
              },
              {
                id: "w_b_hammer_curl",
                name: "Curl marteau haltères (épaisseur bras)",
                muscle: "Biceps · Brachial · Avant-bras",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–14",
                defaultReps: 12,
                defaultLoadKg: 10,
                restSec: 60,
                cue: "Prise neutre (pouces vers le haut), coudes collés aux côtes, zéro élan du dos."
              },
              {
                id: "w_b_rear_delt",
                name: "Oiseau buste penché haltères (arrière d'épaule)",
                muscle: "Deltoïde postérieur · Posture",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–15",
                defaultReps: 15,
                defaultLoadKg: 6,
                restSec: 45,
                cue: "Charge légère, tire les coudes vers l'extérieur pour équilibrer l'épaule en 3D."
              }
            ]
          },
          C: {
            id: "C",
            shortName: "Séance C",
            title: "Séance C — Full Body Densité & Défi 100/30",
            subtitle: "Goblet Squats · Pompes · Tractions · Épaules/Bras",
            durationGreen: "30–35 min",
            durationOrange: "20 min (RIR 2–3)",
            greenNote: "Mix hypertrophie + défi pompes/tractions pour rester sec, explosif et dense.",
            orangeNote: "2 séries contrôlées, finis frais pour l'après-midi.",
            exercises: [
              {
                id: "w_c_goblet",
                name: "Goblet Squats lestés (haltère contre poitrine)",
                muscle: "Quadriceps · Fessiers · Core",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–15",
                defaultReps: 12,
                defaultLoadKg: 16,
                restSec: 90,
                cue: "Buste bien droit (zéro cisaillement lombaire), descente 2 s, remonte explosif."
              },
              {
                id: "w_c_pushups",
                name: "Bloc Défi Pompes (poids du corps ou sac léger)",
                muscle: "Pecs · Triceps",
                category: "pushups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "20–25",
                defaultReps: 20,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Rythme propre et régulier vers le 4×25 = 100 pompes."
              },
              {
                id: "w_c_pullups",
                name: "Bloc Défi Tractions (poids du corps propre)",
                muscle: "Dos · Bras",
                category: "pullups",
                unit: "reps",
                isTimed: false,
                setsGreen: 4,
                setsOrange: 2,
                targetReps: "5–8",
                defaultReps: 6,
                defaultLoadKg: 0,
                restSec: 60,
                cue: "Après le travail lesté de la semaine, tu te sens ultra-léger sur la barre !"
              },
              {
                id: "w_c_delts_arms",
                name: "Élévations latérales + Curl marteau (finisher bras/épaules)",
                muscle: "Épaules rondes · Bras",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "12–15",
                defaultReps: 14,
                defaultLoadKg: 8,
                restSec: 60,
                cue: "Congestion propre sans tricher avec le bas du dos."
              },
              {
                id: "w_c_hanging_knees",
                name: "Relevés genoux suspendus + Dead Hang 35 s",
                muscle: "Abdos · Décompression",
                category: "other",
                unit: "reps",
                isTimed: false,
                setsGreen: 3,
                setsOrange: 2,
                targetReps: "10–12",
                defaultReps: 10,
                defaultLoadKg: 0,
                restSec: 45,
                cue: "Enroule le bassin lentement puis laisse-toi pendre 35 s à la fin."
              }
            ]
          }
        }
      }
    },

    lumbarPrehab: {
      title: "Routine Préhab Lombaires (5 min)",
      subtitle: "McGill Big 3 + Dead Hang · Bouclier anti-télétravail & chantier",
      summarySteps: [
        { name: "Dead Hang (barre)", spec: "2 × 35 s", note: "Décompression vertébrale + grip" },
        { name: "McGill Curl-Up modifié", spec: "2 × 45 s", note: "1 genou plié, mains sous lombaires, omoplates décollées 8 s" },
        { name: "Side Plank (G / D)", spec: "2 × 30 s", note: "Hanches alignées, fessiers serrés, gainage latéral" },
        { name: "Bird-Dog lent", spec: "2 × 45 s", note: "Extension contrôlée 5 s, dos strictement plat" }
      ],
      steps: [
        {
          id: "hang_1",
          group: "Dead Hang",
          label: "Dead Hang — Série 1/2",
          durationSec: 35,
          cue: "Suspends-toi à la barre, épaules relâchées, respire profondément par le ventre pour décompresser les disques."
        },
        {
          id: "hang_2",
          group: "Dead Hang",
          label: "Dead Hang — Série 2/2",
          durationSec: 35,
          cue: "2e suspension : relâche complètement le bas du dos et les hanches, profite de l'étirement."
        },
        {
          id: "mcgill_1",
          group: "McGill Curl-Up",
          label: "McGill Curl-Up — Série 1/2",
          durationSec: 45,
          cue: "Dos au sol, 1 genou plié, mains sous la courbure lombaire. Décolle juste les omoplates (tenues de 8 s), nuque neutre."
        },
        {
          id: "mcgill_2",
          group: "McGill Curl-Up",
          label: "McGill Curl-Up — Série 2/2",
          durationSec: 45,
          cue: "Change le genou plié. Garde le bas du dos stable sur tes mains, zéro enroulement brutal."
        },
        {
          id: "side_l",
          group: "Side Plank",
          label: "Side Plank — Côté Gauche",
          durationSec: 30,
          cue: "Avant-bras gauche au sol, corps aligné de la tête aux pieds, fessiers et obliques verrouillés."
        },
        {
          id: "side_r",
          group: "Side Plank",
          label: "Side Plank — Côté Droit",
          durationSec: 30,
          cue: "Avant-bras droit au sol, hanches hautes, respiration fluide et calme."
        },
        {
          id: "birddog_1",
          group: "Bird-Dog lent",
          label: "Bird-Dog lent — Série 1/2",
          durationSec: 45,
          cue: "À quatre pattes, tends bras opposé + jambe arrière lentement (pause 5 s). Dos strictement neutre, zéro cambrure."
        },
        {
          id: "birddog_2",
          group: "Bird-Dog lent",
          label: "Bird-Dog lent — Série 2/2",
          durationSec: 45,
          cue: "Dernière série ultra-propre : pousse le talon loin derrière, garde le bassin parfaitement horizontal."
        }
      ]
    },

    challenges: {
      pushups: [
        { label: "S1–S2", spec: "4×12 = 48", target: 48 },
        { label: "S3–S4", spec: "4×15 = 60", target: 60 },
        { label: "S5–S6", spec: "4×20 = 80", target: 80 },
        { label: "Cap 2027", spec: "4×25 = 100", target: 100 }
      ],
      pullups: [
        { label: "S1–S2", spec: "10 cumulées", target: 10 },
        { label: "S3–S4", spec: "15 cumulées", target: 15 },
        { label: "S5–S6", spec: "20 cumulées", target: 20 },
        { label: "Cap 2027", spec: "30 cumulées", target: 30 }
      ]
    },

    cheatCodes: [
      {
        icon: "🚶",
        title: "Walking Pad sous bureau",
        price: "~80–160 €",
        tag: "ROI #1 de 2027",
        desc: "8 000 à 10 000 pas pendant tes calls télétravail, 0 minute volée à ta fille, lombaires mobiles au lieu de 8h assis, et ~300–400 kcal/jour brûlées en pilote automatique."
      },
      {
        icon: "☀️",
        title: "Lampe luminothérapie 10 000 lux",
        price: "~35–45 €",
        tag: "Substitut Égypte",
        desc: "Posée sur le bureau 20–30 min dès le matin : booste l'énergie d'hiver, cale ton horloge circadienne et améliore la sécrétion de mélatonine le soir."
      },
      {
        icon: "⭕",
        title: "Anneaux de gymnastique (bois/ABS)",
        price: "~25 €",
        tag: "Upgrade Tier 2",
        desc: "S'accrochent en 10 s sur ta barre de traction. Débloque Dips profonds, Ring Flys haut pecs, Curls biceps et Face-Pulls épaules arrière."
      },
      {
        icon: "🏋️",
        title: "Haltères réglables 2×10–15 kg (Leboncoin)",
        price: "~25–50 €",
        tag: "Upgrade Tier 3",
        desc: "D'occasion sur Leboncoin : débloque les élévations latérales (clé n°1 des épaules rondes), développé incliné/militaire, rowing bûcheron et squats lestés."
      }
    ]
  };

  const PR_META = [
    { key: "max_pushups_set", label: "Max Pompes / série", unit: "reps", icon: "💥" },
    { key: "max_pullups_set", label: "Max Tractions / série", unit: "reps", icon: "🧲" },
    { key: "max_pushups_day", label: "Record Pompes / jour", unit: "reps", icon: "🔥" },
    { key: "max_pullups_day", label: "Record Tractions / jour", unit: "reps", icon: "🏆" },
    { key: "dead_hang_sec", label: "Dead Hang max", unit: "s", icon: "🦴" }
  ];

  // ---------------------------------------------------------------------------
  // 2. MODULE STATE (Persists across tab switches + sessionStorage for live)
  // ---------------------------------------------------------------------------
  let uiState = {
    modeOverride: null, // null (auto) | "green" | "orange" | "red"
    activeSessionTab: "A", // "A" | "B" | "C"
    editingPrKey: null,
    cheatCodesOpen: false
  };

  let liveSession = loadLiveSession();
  // liveSession shape:
  // {
  //   id, date, tier, sessionId, mode, title, startedAtMs, note,
  //   exercises: [{ id, name, muscle, category, unit, isTimed, targetReps, restSec, cue,
  //                 sets: [{ reps, loadKg, done }] }],
  //   rest: { active, endAtMs, totalSec, label }
  // }

  let prehabState = {
    open: false,
    running: false,
    stepIdx: 0,
    remainingSec: PROGRAMS.lumbarPrehab.steps[0].durationSec,
    completedAll: false
  };

  let tickHandle = null;
  let audioCtx = null;

  // Keep reference to latest render context for delegated handlers
  let renderCtx = {
    containerEl: null,
    state: null,
    selectedDate: null
  };

  // ---------------------------------------------------------------------------
  // 3. SAFE HELPERS (Store / UI / Escaping / WebAudio / Persistence)
  // ---------------------------------------------------------------------------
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
      return field.value == null ? fallback : field.value;
    }
    return field == null ? fallback : field;
  }

  function toast(msg, kind) {
    if (window.CoachUI && typeof window.CoachUI.toast === "function") {
      window.CoachUI.toast(msg, kind || "info");
    }
  }

  function haptic() {
    if (window.CoachUI && typeof window.CoachUI.haptic === "function") {
      window.CoachUI.haptic();
    } else if (
      navigator &&
      typeof navigator.vibrate === "function" &&
      (!navigator.userActivation || navigator.userActivation.hasBeenActive)
    ) {
      try {
        navigator.vibrate(20);
      } catch (_) {}
    }
  }

  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec || 0));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
  }

  function unlockAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playChime(kind) {
    try {
      const ctx = unlockAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Distinct athletic tones: rest-end (sharp 3-beep), step (warm 2-tone), finish (triumph chord)
      let notes;
      if (kind === "finish") {
        notes = [
          { f: 523.25, t: 0, d: 0.14, g: 0.18 },
          { f: 659.25, t: 0.12, d: 0.14, g: 0.18 },
          { f: 783.99, t: 0.24, d: 0.18, g: 0.2 },
          { f: 1046.5, t: 0.38, d: 0.32, g: 0.22 }
        ];
      } else if (kind === "step") {
        notes = [
          { f: 587.33, t: 0, d: 0.12, g: 0.16 },
          { f: 880.0, t: 0.14, d: 0.22, g: 0.18 }
        ];
      } else {
        // rest finish crisp beep
        notes = [
          { f: 880, t: 0, d: 0.09, g: 0.2 },
          { f: 880, t: 0.14, d: 0.09, g: 0.2 },
          { f: 1174.66, t: 0.28, d: 0.22, g: 0.22 }
        ];
      }
      notes.forEach(function (n) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === "step" ? "sine" : "triangle";
        osc.frequency.setValueAtTime(n.f, now + n.t);
        gain.gain.setValueAtTime(0.0001, now + n.t);
        gain.gain.exponentialRampToValueAtTime(n.g, now + n.t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d + 0.02);
      });
    } catch (_) {
      // Audio is strictly optional
    }
  }

  function saveLiveSession() {
    try {
      if (liveSession) {
        sessionStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(liveSession));
      } else {
        sessionStorage.removeItem(LIVE_STORAGE_KEY);
      }
    } catch (_) {}
  }

  function loadLiveSession() {
    try {
      const raw = sessionStorage.getItem(LIVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.sessionId && Array.isArray(parsed.exercises)) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  function getTierConfig(tierId) {
    return PROGRAMS.tiers[tierId] || PROGRAMS.tiers.bar;
  }

  function getActiveTier(state) {
    const t = state && state.profile && state.profile.equipmentTier;
    return PROGRAMS.tiers[t] ? t : "bar";
  }

  function computeTraffic(state, selectedDate) {
    if (window.CoachStore && typeof window.CoachStore.computeTrafficLight === "function") {
      return window.CoachStore.computeTrafficLight(state, selectedDate);
    }
    return {
      color: "green",
      label: "FEU VERT",
      emoji: "🟢",
      reason: "Prêt pour la séance complète.",
      shortDirective: "Séance complète 30–35 min"
    };
  }

  function getDaySafe(state, selectedDate) {
    if (window.CoachStore && typeof window.CoachStore.getDay === "function") {
      return window.CoachStore.getDay(state, selectedDate);
    }
    return (state && state.days && state.days[selectedDate]) || {};
  }

  function formatShortDate(dateStr) {
    if (!dateStr || typeof dateStr !== "string") return "";
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const months = ["jan", "fév", "mar", "avr", "mai", "juin", "juil", "août", "sep", "oct", "nov", "déc"];
    const mIdx = parseInt(parts[1], 10) - 1;
    const dNum = parseInt(parts[2], 10);
    return dNum + " " + (months[mIdx] || parts[1]);
  }

  // ---------------------------------------------------------------------------
  // 4. LIVE WORKOUT & PREHAB TIMER ENGINE (Zero DOM thrash on 1s ticks)
  // ---------------------------------------------------------------------------
  function ensureTicker() {
    const needTick = Boolean(liveSession) || Boolean(prehabState.running);
    if (needTick && !tickHandle) {
      tickHandle = window.setInterval(onTick, 500);
    } else if (!needTick && tickHandle) {
      window.clearInterval(tickHandle);
      tickHandle = null;
    }
  }

  let lastPrehabTickMs = 0;

  function onTick() {
    const now = Date.now();
    const root = renderCtx.containerEl;

    // 1) Live Workout elapsed + rest timer
    if (liveSession) {
      const elapsedSec = Math.max(0, Math.floor((now - liveSession.startedAtMs) / 1000));
      if (root) {
        const elElapsed = root.querySelector("[data-wk-elapsed]");
        if (elElapsed) elElapsed.textContent = formatMMSS(elapsedSec);
      }

      if (liveSession.rest && liveSession.rest.active) {
        const remMs = liveSession.rest.endAtMs - now;
        const remSec = Math.max(0, Math.ceil(remMs / 1000));
        if (remMs <= 0) {
          liveSession.rest.active = false;
          liveSession.rest.endAtMs = 0;
          saveLiveSession();
          playChime("rest");
          haptic();
          toast("⏰ Repos terminé — attaque la série suivante !", "ok");
          rerender();
        } else if (root) {
          const elTime = root.querySelector("[data-wk-rest-time]");
          const elBar = root.querySelector("[data-wk-rest-bar]");
          if (elTime) elTime.textContent = formatMMSS(remSec);
          if (elBar) {
            const pct = Math.max(0, Math.min(100, (remSec / Math.max(1, liveSession.rest.totalSec)) * 100));
            elBar.style.width = pct.toFixed(1) + "%";
          }
        }
      }
    }

    // 2) Lumbar Prehab guided timer
    if (prehabState.running) {
      if (!lastPrehabTickMs) lastPrehabTickMs = now;
      if (now - lastPrehabTickMs >= 1000) {
        const delta = Math.floor((now - lastPrehabTickMs) / 1000);
        lastPrehabTickMs += delta * 1000;
        prehabState.remainingSec = Math.max(0, prehabState.remainingSec - delta);

        const steps = PROGRAMS.lumbarPrehab.steps;
        const currentStep = steps[prehabState.stepIdx];

        if (prehabState.remainingSec <= 0) {
          if (prehabState.stepIdx < steps.length - 1) {
            prehabState.stepIdx += 1;
            prehabState.remainingSec = steps[prehabState.stepIdx].durationSec;
            playChime("step");
            haptic();
            toast("🦴 Étape suivante : " + steps[prehabState.stepIdx].label, "info");
            rerender();
          } else {
            prehabState.running = false;
            prehabState.completedAll = true;
            lastPrehabTickMs = 0;
            playChime("finish");
            haptic();
            toast("✅ Préhab Lombaires terminée ! Clique sur Valider.", "ok");
            rerender();
          }
        } else if (root && currentStep) {
          const elPTime = root.querySelector("[data-prehab-time]");
          const elPBar = root.querySelector("[data-prehab-bar]");
          if (elPTime) elPTime.textContent = formatMMSS(prehabState.remainingSec);
          if (elPBar) {
            const elapsed = currentStep.durationSec - prehabState.remainingSec;
            const pct = Math.max(0, Math.min(100, (elapsed / Math.max(1, currentStep.durationSec)) * 100));
            elPBar.style.width = pct.toFixed(1) + "%";
          }
        }
      }
    } else {
      lastPrehabTickMs = 0;
    }

    ensureTicker();
  }

  // ---------------------------------------------------------------------------
  // 5. LIVE WORKOUT ACTIONS
  // ---------------------------------------------------------------------------
  function startLiveSession(sessionId, mode, tierId, dateStr) {
    unlockAudio();
    const tierCfg = getTierConfig(tierId);
    const spec = tierCfg.sessions[sessionId] || tierCfg.sessions.A;
    const effectiveMode = mode === "orange" ? "orange" : "green";

    const exercises = spec.exercises.map(function (ex) {
      const count = effectiveMode === "orange" ? ex.setsOrange : ex.setsGreen;
      const sets = [];
      for (let i = 0; i < count; i++) {
        sets.push({
          reps: ex.defaultReps,
          loadKg: ex.defaultLoadKg || 0,
          done: false
        });
      }
      return {
        id: ex.id,
        name: ex.name,
        muscle: ex.muscle,
        category: ex.category,
        unit: ex.unit || "reps",
        isTimed: Boolean(ex.isTimed),
        targetReps: ex.targetReps,
        restSec: ex.restSec || 60,
        cue: ex.cue,
        sets: sets
      };
    });

    liveSession = {
      id: "wk_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      date: dateStr || (window.CoachStore ? window.CoachStore.todayDateStr() : new Date().toISOString().slice(0, 10)),
      tier: tierCfg.id,
      sessionId: spec.id,
      mode: effectiveMode,
      title: spec.title,
      startedAtMs: Date.now(),
      note: "",
      exercises: exercises,
      rest: { active: false, endAtMs: 0, totalSec: 60, label: "" }
    };

    saveLiveSession();
    haptic();
    toast("▶ " + spec.shortName + " démarrée (" + tierCfg.shortLabel + ")", "info");
    ensureTicker();
    rerender();
  }

  function startRestTimer(seconds, label) {
    if (!liveSession) return;
    unlockAudio();
    const sec = Math.max(10, Math.min(300, parseInt(seconds, 10) || 60));
    liveSession.rest = {
      active: true,
      totalSec: sec,
      endAtMs: Date.now() + sec * 1000,
      label: label || "Repos"
    };
    saveLiveSession();
    ensureTicker();
    rerender();
  }

  function adjustRestTimer(deltaSec) {
    if (!liveSession || !liveSession.rest || !liveSession.rest.active) return;
    liveSession.rest.endAtMs += deltaSec * 1000;
    liveSession.rest.totalSec = Math.max(
      liveSession.rest.totalSec,
      Math.ceil((liveSession.rest.endAtMs - Date.now()) / 1000)
    );
    saveLiveSession();
    onTick();
  }

  function skipRestTimer() {
    if (!liveSession || !liveSession.rest) return;
    liveSession.rest.active = false;
    liveSession.rest.endAtMs = 0;
    saveLiveSession();
    rerender();
  }

  function computeLiveStats(session) {
    let totalSets = 0;
    let doneSets = 0;
    let totalReps = 0;
    let pushups = 0;
    let pullups = 0;
    let maxPushupsSet = 0;
    let maxPullupsSet = 0;
    let maxDeadHangSec = 0;

    session.exercises.forEach(function (ex) {
      ex.sets.forEach(function (s) {
        totalSets += 1;
        if (s.done) {
          doneSets += 1;
          const r = Math.max(0, Number(s.reps) || 0);
          if (!ex.isTimed) {
            totalReps += r;
          }
          if (ex.category === "pushups") {
            pushups += r;
            if (r > maxPushupsSet) maxPushupsSet = r;
          } else if (ex.category === "pullups") {
            pullups += r;
            if (r > maxPullupsSet) maxPullupsSet = r;
          } else if (ex.category === "hang") {
            if (r > maxDeadHangSec) maxDeadHangSec = r;
          }
        }
      });
    });

    const elapsedMin = Math.max(1, Math.round((Date.now() - session.startedAtMs) / 60000));
    return {
      totalSets: totalSets,
      doneSets: doneSets,
      totalReps: totalReps,
      pushups: pushups,
      pullups: pullups,
      maxPushupsSet: maxPushupsSet,
      maxPullupsSet: maxPullupsSet,
      maxDeadHangSec: maxDeadHangSec,
      elapsedMin: elapsedMin
    };
  }

  function finishLiveSession() {
    if (!liveSession || !window.CoachStore) return;
    const stats = computeLiveStats(liveSession);
    if (stats.doneSets === 0) {
      toast("Coche au moins 1 série avant d'enregistrer !", "warn");
      return;
    }

    const store = window.CoachStore;
    const dateStr = liveSession.date || renderCtx.selectedDate || store.todayDateStr();
    const beforeState = store.getState();
    const beforeDay = getDaySafe(beforeState, dateStr);
    const beforePushups = Number(storeVal(beforeDay.pushups, 0)) || 0;
    const beforePullups = Number(storeVal(beforeDay.pullups, 0)) || 0;
    const beforePrs = (beforeState && beforeState.prs) || {};

    function getPrNum(prsObj, key) {
      const entry = prsObj && prsObj[key];
      return entry && typeof entry.value === "number" ? entry.value : 0;
    }

    const loggedExercises = liveSession.exercises
      .map(function (ex) {
        const done = ex.sets.filter(function (s) {
          return s.done;
        });
        if (!done.length) return null;
        const sumReps = done.reduce(function (acc, s) {
          return acc + (Number(s.reps) || 0);
        }, 0);
        const avgReps = Math.round(sumReps / done.length);
        const maxLoad = done.reduce(function (acc, s) {
          return Math.max(acc, Number(s.loadKg) || 0);
        }, 0);
        return {
          name: ex.name,
          sets: done.length,
          reps: avgReps,
          loadKg: maxLoad
        };
      })
      .filter(Boolean);

    const logObj = {
      id: liveSession.id,
      ts: store.nowIso ? store.nowIso() : new Date().toISOString(),
      date: dateStr,
      workoutType: liveSession.sessionId,
      mode: liveSession.mode,
      tier: liveSession.tier,
      durationMin: stats.elapsedMin,
      totalReps: stats.totalReps,
      pushups: stats.pushups,
      pullups: stats.pullups,
      exercises: loggedExercises,
      note: (liveSession.note || "").trim()
    };

    if (typeof store.addWorkoutLog === "function") {
      store.addWorkoutLog(logObj);
    }

    // Defensive sync: guarantee day fields + PRs without double-counting if store already incremented them
    const afterState = store.getState();
    const afterDay = getDaySafe(afterState, dateStr);
    const afterPushups = Number(storeVal(afterDay.pushups, 0)) || 0;
    const afterPullups = Number(storeVal(afterDay.pullups, 0)) || 0;

    if (!storeVal(afterDay.workout, false) && typeof store.setDayField === "function") {
      store.setDayField(dateStr, "workout", true);
    }
    if (storeVal(afterDay.workoutType, "") !== liveSession.sessionId && typeof store.setDayField === "function") {
      store.setDayField(dateStr, "workoutType", liveSession.sessionId);
    }
    if (stats.pushups > 0 && afterPushups === beforePushups && typeof store.incDayField === "function") {
      store.incDayField(dateStr, "pushups", stats.pushups);
    }
    if (stats.pullups > 0 && afterPullups === beforePullups && typeof store.incDayField === "function") {
      store.incDayField(dateStr, "pullups", stats.pullups);
    }

    // Check & update PRs + gather celebration list
    const finalState = store.getState();
    const finalDay = getDaySafe(finalState, dateStr);
    const finalPushupsDay = Number(storeVal(finalDay.pushups, 0)) || 0;
    const finalPullupsDay = Number(storeVal(finalDay.pullups, 0)) || 0;
    const currentPrs = (finalState && finalState.prs) || {};

    const prChecks = [
      { key: "max_pushups_set", candidate: stats.maxPushupsSet, label: "Pompes/série" },
      { key: "max_pullups_set", candidate: stats.maxPullupsSet, label: "Tractions/série" },
      { key: "max_pushups_day", candidate: finalPushupsDay, label: "Pompes/jour" },
      { key: "max_pullups_day", candidate: finalPullupsDay, label: "Tractions/jour" },
      { key: "dead_hang_sec", candidate: stats.maxDeadHangSec, label: "Dead Hang" }
    ];

    const brokenPrs = [];
    prChecks.forEach(function (chk) {
      if (chk.candidate > 0 && chk.candidate > getPrNum(beforePrs, chk.key)) {
        if (chk.candidate > getPrNum(currentPrs, chk.key) && typeof store.updatePr === "function") {
          store.updatePr(chk.key, chk.candidate, dateStr);
        }
        brokenPrs.push(chk.label + " (" + chk.candidate + (chk.key === "dead_hang_sec" ? "s" : "") + ")");
      }
    });

    const finishedTitle = "Séance " + liveSession.sessionId;
    liveSession = null;
    saveLiveSession();
    ensureTicker();
    playChime("finish");
    haptic();

    if (brokenPrs.length > 0) {
      toast("🏆 " + finishedTitle + " validée ! Nouveau PR : " + brokenPrs.join(" · "), "ok");
    } else {
      const extras = [];
      if (stats.pushups > 0) extras.push("+" + stats.pushups + " pompes");
      if (stats.pullups > 0) extras.push("+" + stats.pullups + " tractions");
      toast(
        "✅ " + finishedTitle + " enregistrée (" + stats.elapsedMin + " min" + (extras.length ? " · " + extras.join(", ") : "") + ")",
        "ok"
      );
    }
    rerender();
  }

  // ---------------------------------------------------------------------------
  // 6. HTML RENDERERS
  // ---------------------------------------------------------------------------
  function renderLivePlayer(session) {
    const stats = computeLiveStats(session);
    const tierCfg = getTierConfig(session.tier);
    const progressPct = stats.totalSets ? Math.round((stats.doneSets / stats.totalSets) * 100) : 0;
    const elapsedSec = Math.max(0, Math.floor((Date.now() - session.startedAtMs) / 1000));
    const restActive = Boolean(session.rest && session.rest.active);
    const restRemSec = restActive ? Math.max(0, Math.ceil((session.rest.endAtMs - Date.now()) / 1000)) : 0;
    const restPct =
      restActive && session.rest.totalSec > 0
        ? Math.max(0, Math.min(100, (restRemSec / session.rest.totalSec) * 100))
        : 0;

    const restBannerHtml = restActive
      ? '<div class="mt-12" style="padding:12px;border-radius:12px;background:var(--surface-2,rgba(56,189,248,0.12));border:1px solid var(--accent,#38bdf8);overflow:hidden;">' +
          '<div class="row-between" style="gap:8px;align-items:center;">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">⏱️ CHRONO REPOS · ' + esc(session.rest.label || "Récupération") + "</div>" +
              '<div class="mono" data-wk-rest-time style="font-size:1.85rem;font-weight:800;line-height:1.15;">' +
                formatMMSS(restRemSec) +
              "</div>" +
            "</div>" +
            '<div class="row" style="gap:6px;flex-shrink:0;">' +
              '<button type="button" class="btn btn-secondary btn-sm" data-action="rest-add" data-sec="15">+15s</button>' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="rest-skip">Passer</button>' +
            "</div>" +
          "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" data-wk-rest-bar style="width:' + restPct.toFixed(1) + '%;transition:width 0.35s linear;"></div>' +
          "</div>" +
        "</div>"
      : '<div class="row-between mt-8" style="flex-wrap:wrap;gap:6px;">' +
          '<span class="small muted">⏱️ Chrono repos rapide :</span>' +
          '<div class="row" style="gap:6px;">' +
            [45, 60, 90, 120]
              .map(function (s) {
                return (
                  '<button type="button" class="chip" data-action="rest-start" data-sec="' +
                  s +
                  '">' +
                  s +
                  "s</button>"
                );
              })
              .join("") +
          "</div>" +
        "</div>";

    const exercisesHtml = session.exercises
      .map(function (ex, exIdx) {
        const exDoneCount = ex.sets.filter(function (s) {
          return s.done;
        }).length;
        const allDone = exDoneCount === ex.sets.length;

        const setsHtml = ex.sets
          .map(function (s, setIdx) {
            const doneStyle = s.done
              ? "background:rgba(34,197,94,0.14);border-color:rgba(34,197,94,0.45);"
              : "background:var(--surface-2,rgba(128,128,128,0.08));border-color:var(--border,rgba(128,128,128,0.2));";
            const unitLabel = ex.isTimed ? "s" : "reps";

            return (
              '<div class="row-between" style="padding:8px 10px;border-radius:10px;border:1px solid;' +
              doneStyle +
              'gap:8px;">' +
                '<div class="row" style="gap:8px;min-width:0;">' +
                  '<button type="button" class="btn btn-sm ' +
                  (s.done ? "btn-primary" : "btn-secondary") +
                  '" data-action="toggle-set" data-ex="' +
                  exIdx +
                  '" data-set="' +
                  setIdx +
                  '" aria-label="Valider série ' +
                  (setIdx + 1) +
                  '" style="min-width:38px;padding:6px 8px;font-weight:700;">' +
                    (s.done ? "✓" : String(setIdx + 1)) +
                  "</button>" +
                  '<span class="small muted">Série ' +
                    (setIdx + 1) +
                  "</span>" +
                "</div>" +
                '<div class="row" style="gap:6px;align-items:center;">' +
                  '<div class="row" style="gap:4px;align-items:center;">' +
                    '<input type="number" inputmode="numeric" min="0" max="500" class="input mono" ' +
                    'data-action="edit-reps" data-ex="' +
                    exIdx +
                    '" data-set="' +
                    setIdx +
                    '" value="' +
                    esc(s.reps) +
                    '" aria-label="Répétitions" style="width:58px;text-align:center;padding:6px 4px;">' +
                    '<span class="small muted">' +
                      unitLabel +
                    "</span>" +
                  "</div>" +
                  (!ex.isTimed
                    ? '<div class="row" style="gap:3px;align-items:center;">' +
                        '<input type="number" inputmode="decimal" step="0.5" min="0" max="200" class="input mono" ' +
                        'data-action="edit-load" data-ex="' +
                        exIdx +
                        '" data-set="' +
                        setIdx +
                        '" value="' +
                        esc(s.loadKg || "") +
                        '" placeholder="0" aria-label="Charge kg" style="width:52px;text-align:center;padding:6px 4px;">' +
                        '<span class="small muted">kg</span>' +
                      "</div>"
                    : "") +
                "</div>" +
              "</div>"
            );
          })
          .join("");

        return (
          '<div class="card" style="padding:12px;margin:0;' +
          (allDone ? "border-color:rgba(34,197,94,0.5);" : "") +
          '">' +
            '<div class="row-between" style="gap:8px;align-items:flex-start;">' +
              '<div style="min-width:0;">' +
                '<div style="font-weight:700;font-size:0.96rem;">' +
                  (allDone ? "✅ " : "") +
                  esc(ex.name) +
                "</div>" +
                '<div class="small muted">' +
                  esc(ex.muscle) +
                  " · Cible " +
                  esc(ex.targetReps) +
                  " · Repos " +
                  ex.restSec +
                  "s" +
                "</div>" +
              "</div>" +
              '<span class="pill ' +
              (allDone ? "badge-green" : "badge-muted") +
              '" style="white-space:nowrap;flex-shrink:0;">' +
                exDoneCount +
                "/" +
                ex.sets.length +
              "</span>" +
            "</div>" +
            '<div class="small muted mt-8" style="font-style:italic;line-height:1.35;">💡 ' +
              esc(ex.cue) +
            "</div>" +
            '<div class="stack mt-8" style="gap:6px;">' +
              setsHtml +
            "</div>" +
          "</div>"
        );
      })
      .join("");

    return (
      '<section class="card" style="border:2px solid var(--accent,#22c55e);">' +
        '<div class="card-head">' +
          '<div style="min-width:0;">' +
            '<div class="row" style="gap:6px;flex-wrap:wrap;">' +
              '<span class="pill badge-green">● SÉANCE EN COURS</span>' +
              '<span class="pill ' +
              (session.mode === "orange" ? "badge-orange" : "badge-green") +
              '">' +
                (session.mode === "orange" ? "🟠 Orange" : "🟢 Vert") +
              "</span>" +
              '<span class="pill badge-muted">' +
                esc(tierCfg.shortLabel) +
              "</span>" +
            "</div>" +
            '<h2 class="card-title mt-8">' +
              esc(session.title) +
            "</h2>" +
            '<div class="card-sub">Durée live : <strong class="mono" data-wk-elapsed>' +
              formatMMSS(elapsedSec) +
            "</strong> · " +
              stats.doneSets +
              "/" +
              stats.totalSets +
              " séries validées</div>" +
          "</div>" +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="cancel-live" title="Annuler la séance">✕</button>' +
        "</div>" +

        '<div class="progress-track mt-8">' +
          '<div class="progress-fill" style="width:' + progressPct + '%;"></div>' +
        "</div>" +

        restBannerHtml +

        '<div class="grid-3 mt-12">' +
          '<div class="kpi-box">' +
            '<div class="kpi-val mono">' + stats.doneSets + "/" + stats.totalSets + "</div>" +
            '<div class="kpi-lbl">Séries</div>' +
          "</div>" +
          '<div class="kpi-box">' +
            '<div class="kpi-val mono">' + stats.pushups + "</div>" +
            '<div class="kpi-lbl">Pompes</div>' +
          "</div>" +
          '<div class="kpi-box">' +
            '<div class="kpi-val mono">' + stats.pullups + "</div>" +
            '<div class="kpi-lbl">Tractions</div>' +
          "</div>" +
        "</div>" +

        '<div class="stack mt-12" style="gap:10px;">' +
          exercisesHtml +
        "</div>" +

        '<div class="divider"></div>' +
        '<div class="stack" style="gap:8px;">' +
          '<label class="small muted" for="wk-live-note">Note de séance (optionnel)</label>' +
          '<input id="wk-live-note" type="text" class="input" data-action="edit-note" value="' +
            esc(session.note || "") +
          '" placeholder="Ex: +2 reps sur tractions, congestion épaules top !">' +
          '<button type="button" class="btn btn-primary btn-block" data-action="finish-live">' +
            "✅ Terminer &amp; Enregistrer la séance (" +
            stats.doneSets +
            "/" +
            stats.totalSets +
            " séries)" +
          "</button>" +
        "</div>" +
      "</section>"
    );
  }

  function renderProgramSelectorAndPreview(state, selectedDate, traffic) {
    const activeTier = getActiveTier(state);
    const tierCfg = getTierConfig(activeTier);
    const effectiveMode = uiState.modeOverride || traffic.color || "green";
    const activeSessId = uiState.activeSessionTab || "A";
    const sessSpec = tierCfg.sessions[activeSessId] || tierCfg.sessions.A;

    const tierChips = ["bar", "rings", "weights"]
      .map(function (tid) {
        const t = PROGRAMS.tiers[tid];
        return (
          '<button type="button" class="chip ' +
          (activeTier === tid ? "active" : "") +
          '" data-action="select-tier" data-tier="' +
          tid +
          '">' +
            t.icon +
            " " +
            esc(t.label) +
          "</button>"
        );
      })
      .join("");

    const modeChips = [
      { id: "green", label: "🟢 Vert (35m)" },
      { id: "orange", label: "🟠 Orange (20m)" },
      { id: "red", label: "🔴 Rouge" }
    ]
      .map(function (m) {
        return (
          '<button type="button" class="chip ' +
          (effectiveMode === m.id ? "active" : "") +
          '" data-action="select-mode" data-mode="' +
          m.id +
          '">' +
            m.label +
          "</button>"
        );
      })
      .join("");

    const sessionTabs = ["A", "B", "C"]
      .map(function (sid) {
        const s = tierCfg.sessions[sid];
        return (
          '<button type="button" class="chip ' +
          (activeSessId === sid ? "active" : "") +
          '" data-action="select-session-tab" data-session="' +
          sid +
          '">' +
            esc(s.shortName) +
          "</button>"
        );
      })
      .join("");

    const isOrange = effectiveMode === "orange";
    const isRed = effectiveMode === "red";
    const previewMode = isOrange || isRed ? "orange" : "green";

    const redAlertHtml = isRed
      ? '<div class="mt-12" style="padding:12px;border-radius:12px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.4);">' +
          '<div style="font-weight:700;">🔴 Mode Feu Rouge — Récupération Prioritaire</div>' +
          '<div class="small muted mt-8">' +
            "Zéro muscu lourde aujourd'hui : fais <strong>15–20 min de marche + 5 min de Préhab Lombaires</strong> ci-dessous et couche-toi tôt. " +
            "Si tu te sens vraiment bien, tu peux quand même lancer une séance en mode Orange (20 min RIR 2–3)." +
          "</div>" +
        "</div>"
      : "";

    const exListHtml = sessSpec.exercises
      .map(function (ex, idx) {
        const setsCount = previewMode === "orange" ? ex.setsOrange : ex.setsGreen;
        const loadTag =
          ex.defaultLoadKg > 0 ? " · ~" + ex.defaultLoadKg + " kg" : "";
        return (
          '<div class="row-between" style="padding:9px 0;border-bottom:1px solid var(--border,rgba(128,128,128,0.16));gap:10px;align-items:flex-start;">' +
            '<div style="min-width:0;">' +
              '<div style="font-weight:600;font-size:0.93rem;">' +
                (idx + 1) +
                ". " +
                esc(ex.name) +
              "</div>" +
              '<div class="small muted">' +
                esc(ex.muscle) +
                " · Repos " +
                ex.restSec +
                "s" +
                loadTag +
              "</div>" +
            "</div>" +
            '<span class="pill badge-muted mono" style="white-space:nowrap;flex-shrink:0;">' +
              setsCount +
              "×" +
              esc(ex.targetReps) +
            "</span>" +
          "</div>"
        );
      })
      .join("");

    const launchBtnMode = isRed ? "orange" : effectiveMode;
    const launchBtnText = isRed
      ? "▶ Démarrer " + sessSpec.shortName + " (Adaptée Orange 20 min)"
      : "▶ Démarrer " +
        sessSpec.shortName +
        " (" +
        (launchBtnMode === "orange" ? "Orange · 20 min" : "Vert · 30–35 min") +
        ")";

    return (
      '<section class="card">' +
        '<div class="card-head">' +
          '<div>' +
            '<h2 class="card-title">💪 Programme Maison · Cible 76 kg Sec &amp; Dense</h2>' +
            '<div class="card-sub">' +
              esc(PROGRAMS.physiqueTarget.priorities) +
            "</div>" +
          "</div>" +
          '<span class="pill ' +
            (traffic.color === "red"
              ? "badge-red"
              : traffic.color === "orange"
              ? "badge-orange"
              : "badge-green") +
          '" style="white-space:nowrap;flex-shrink:0;">' +
            esc(traffic.emoji || "") +
            " " +
            esc(traffic.label || "Auto") +
          "</span>" +
        "</div>" +

        '<div class="mt-8">' +
          '<div class="small muted mb-8">1. Niveau matériel (' +
            esc(tierCfg.badge) +
            " · " +
            esc(tierCfg.cost) +
          ")</div>" +
          '<div class="chip-grid">' +
            tierChips +
          "</div>" +
          '<div class="small muted mt-8" style="line-height:1.35;">' +
            esc(tierCfg.summary) +
          "</div>" +
        "</div>" +

        '<div class="divider"></div>' +

        '<div>' +
          '<div class="row-between mb-8">' +
            '<span class="small muted">2. Intensité du jour (auto : ' +
              esc(traffic.reason || traffic.shortDirective || "OK") +
            ")</span>" +
            (uiState.modeOverride
              ? '<button type="button" class="btn btn-ghost btn-sm" data-action="reset-mode" style="padding:2px 6px;">Auto</button>'
              : "") +
          "</div>" +
          '<div class="chip-grid">' +
            modeChips +
          "</div>" +
        "</div>" +

        redAlertHtml +

        '<div class="divider"></div>' +

        '<div>' +
          '<div class="row-between mb-8">' +
            '<span class="small muted">3. Choisis ta séance (12h15–12h50)</span>' +
            '<span class="small muted mono">' +
              esc(previewMode === "orange" ? sessSpec.durationOrange : sessSpec.durationGreen) +
            "</span>" +
          "</div>" +
          '<div class="chip-grid">' +
            sessionTabs +
          "</div>" +

          '<div class="mt-12">' +
            '<div style="font-weight:700;font-size:1rem;">' +
              esc(sessSpec.title) +
            "</div>" +
            '<div class="small muted">' +
              esc(previewMode === "orange" ? sessSpec.orangeNote : sessSpec.greenNote) +
            "</div>" +
            '<div class="mt-8">' +
              exListHtml +
            "</div>" +
          "</div>" +

          '<div class="mt-12">' +
            '<button type="button" class="btn btn-primary btn-block" data-action="start-session" ' +
              'data-session="' +
              esc(sessSpec.id) +
              '" data-mode="' +
              esc(launchBtnMode) +
              '" data-tier="' +
              esc(activeTier) +
            '">' +
              esc(launchBtnText) +
            "</button>" +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function renderLumbarPrehabCard(state, selectedDate) {
    const day = getDaySafe(state, selectedDate);
    const doneToday = Boolean(storeVal(day.lumbarPrehab, false));
    const steps = PROGRAMS.lumbarPrehab.steps;
    const step = steps[prehabState.stepIdx] || steps[0];
    const stepElapsed = step.durationSec - prehabState.remainingSec;
    const stepPct = Math.max(0, Math.min(100, (stepElapsed / Math.max(1, step.durationSec)) * 100));

    const summaryHtml = PROGRAMS.lumbarPrehab.summarySteps
      .map(function (st) {
        return (
          '<div class="row-between" style="padding:6px 0;border-bottom:1px solid var(--border,rgba(128,128,128,0.14));gap:8px;">' +
            '<div style="min-width:0;">' +
              '<div style="font-weight:600;font-size:0.88rem;">' + esc(st.name) + "</div>" +
              '<div class="small muted">' + esc(st.note) + "</div>" +
            "</div>" +
            '<span class="pill badge-muted mono" style="white-space:nowrap;flex-shrink:0;">' + esc(st.spec) + "</span>" +
          "</div>"
        );
      })
      .join("");

    const dotsHtml = steps
      .map(function (s, idx) {
        const bg =
          idx < prehabState.stepIdx || prehabState.completedAll
            ? "#22c55e"
            : idx === prehabState.stepIdx
            ? "var(--accent,#38bdf8)"
            : "var(--border,rgba(128,128,128,0.3))";
        return (
          '<span style="display:inline-block;height:6px;flex:1;border-radius:999px;background:' + bg + ';"></span>'
        );
      })
      .join("");

    const playerHtml = prehabState.open
      ? '<div class="mt-12" style="padding:12px;border-radius:12px;background:var(--surface-2,rgba(128,128,128,0.1));border:1px solid var(--border,rgba(128,128,128,0.25));">' +
          '<div class="row" style="gap:4px;margin-bottom:10px;">' +
            dotsHtml +
          "</div>" +
          '<div class="row-between" style="gap:8px;align-items:center;">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="small muted">Étape ' +
                (prehabState.stepIdx + 1) +
                "/" +
                steps.length +
                " · " +
                esc(step.group) +
              "</div>" +
              '<div style="font-weight:700;font-size:1.02rem;">' +
                esc(prehabState.completedAll ? "Routine terminée ! 🎉" : step.label) +
              "</div>" +
            "</div>" +
            '<div class="mono" data-prehab-time style="font-size:1.85rem;font-weight:800;flex-shrink:0;">' +
              formatMMSS(prehabState.remainingSec) +
            "</div>" +
          "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" data-prehab-bar style="width:' +
              (prehabState.completedAll ? 100 : stepPct).toFixed(1) +
            '%;transition:width 0.35s linear;"></div>' +
          "</div>" +
          '<div class="small muted mt-8" style="line-height:1.4;">💡 ' +
            esc(prehabState.completedAll ? "Super boulot ! Valide ta préhab lombaires pour aujourd'hui." : step.cue) +
          "</div>" +
          '<div class="row mt-12" style="gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="prehab-toggle-run">' +
              (prehabState.running ? "⏸ Pause" : prehabState.completedAll ? "↺ Recommencer" : "▶ Démarrer") +
            "</button>" +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="prehab-next">⏭ Suivant</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="prehab-reset">↺ Reset</button>' +
          "</div>" +
        "</div>"
      : '<div class="mt-8">' + summaryHtml + "</div>";

    return (
      '<section class="card">' +
        '<div class="card-head">' +
          '<div>' +
            '<h2 class="card-title">🦴 ' + esc(PROGRAMS.lumbarPrehab.title) + "</h2>" +
            '<div class="card-sub">' + esc(PROGRAMS.lumbarPrehab.subtitle) + "</div>" +
          "</div>" +
          '<span class="pill ' +
            (doneToday ? "badge-green" : "badge-orange") +
          '" style="white-space:nowrap;flex-shrink:0;">' +
            (doneToday ? "✓ Fait" : "À faire") +
          "</span>" +
        "</div>" +

        playerHtml +

        '<div class="grid-2 mt-12">' +
          '<button type="button" class="btn btn-secondary" data-action="prehab-open-toggle">' +
            (prehabState.open ? "📋 Voir la liste" : "⏱️ Chrono guidé 5 min") +
          "</button>" +
          '<button type="button" class="btn ' +
            (doneToday ? "btn-secondary" : "btn-primary") +
          '" data-action="prehab-validate">' +
            (doneToday ? "✅ Validée aujourd'hui" : "✅ Valider Préhab Lombaires") +
          "</button>" +
        "</div>" +
      "</section>"
    );
  }

  function renderChallengeAndPrsCard(state, selectedDate) {
    const day = getDaySafe(state, selectedDate);
    const profile = (state && state.profile) || {};
    const pushTarget = Number(profile.pushupTarget) || 100;
    const pullTarget = Number(profile.pullupTarget) || 30;
    const todayPush = Number(storeVal(day.pushups, 0)) || 0;
    const todayPull = Number(storeVal(day.pullups, 0)) || 0;
    const prs = (state && state.prs) || {};

    const bestPushDay = Math.max(todayPush, (prs.max_pushups_day && Number(prs.max_pushups_day.value)) || 0);
    const bestPullDay = Math.max(todayPull, (prs.max_pullups_day && Number(prs.max_pullups_day.value)) || 0);

    const pushPct = Math.min(100, Math.round((todayPush / Math.max(1, pushTarget)) * 100));
    const pullPct = Math.min(100, Math.round((todayPull / Math.max(1, pullTarget)) * 100));

    function renderMilestones(list, bestVal) {
      return list
        .map(function (m) {
          const hit = bestVal >= m.target;
          return (
            '<span class="pill ' +
            (hit ? "badge-green" : "badge-muted") +
            '" style="font-size:0.75rem;">' +
              (hit ? "✓ " : "") +
              esc(m.spec) +
            "</span>"
          );
        })
        .join("");
    }

    const prCardsHtml = PR_META.map(function (meta) {
      const entry = prs[meta.key];
      const valNum = entry && typeof entry.value === "number" ? entry.value : 0;
      const dateTxt = entry && entry.date ? formatShortDate(entry.date) : "—";
      const isEditing = uiState.editingPrKey === meta.key;

      if (isEditing) {
        return (
          '<div class="kpi-box" style="text-align:left;padding:10px;">' +
            '<div class="small muted">' + meta.icon + " " + esc(meta.label) + "</div>" +
            '<div class="row mt-8" style="gap:6px;">' +
              '<input type="number" inputmode="numeric" min="0" max="9999" class="input mono" ' +
                'id="wk-pr-edit-input" value="' + esc(valNum) + '" style="flex:1;padding:6px;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="pr-save" data-key="' +
                esc(meta.key) +
              '">OK</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-action="pr-cancel">✕</button>' +
            "</div>" +
          "</div>"
        );
      }

      return (
        '<div class="kpi-box" style="position:relative;text-align:left;padding:10px;">' +
          '<div class="row-between">' +
            '<span class="small muted">' + meta.icon + " " + esc(meta.label) + "</span>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="pr-edit" data-key="' +
              esc(meta.key) +
            '" aria-label="Modifier ' + esc(meta.label) + '" style="padding:2px 6px;font-size:0.78rem;">✎</button>' +
          "</div>" +
          '<div class="row-between mt-8" style="align-items:baseline;">' +
            '<span class="kpi-val mono">' +
              (valNum > 0 ? valNum + " " + meta.unit : "—") +
            "</span>" +
            '<span class="small muted">' + esc(dateTxt) + "</span>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      '<section class="card">' +
        '<div class="card-head">' +
          '<div>' +
            '<h2 class="card-title">🔥 Défi 100 Pompes &amp; 30 Tractions</h2>' +
            '<div class="card-sub">Paliers progressifs + ajout rapide Grease the Groove</div>' +
          "</div>" +
        "</div>" +

        // Pushups Ladder
        '<div class="mt-8">' +
          '<div class="row-between">' +
            '<span style="font-weight:700;">💥 Pompes du jour</span>' +
            '<span class="mono" style="font-weight:700;">' + todayPush + " / " + pushTarget + "</span>" +
          "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" style="width:' + pushPct + '%;"></div>' +
          "</div>" +
          '<div class="row mt-8" style="gap:6px;flex-wrap:wrap;">' +
            renderMilestones(PROGRAMS.challenges.pushups, bestPushDay) +
          "</div>" +
          '<div class="row mt-8" style="gap:6px;">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="quick-add-reps" data-field="pushups" data-delta="10">+10</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="quick-add-reps" data-field="pushups" data-delta="20">+20</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="quick-add-reps" data-field="pushups" data-delta="25">+25</button>' +
          "</div>" +
        "</div>" +

        '<div class="divider"></div>' +

        // Pullups Ladder
        '<div>' +
          '<div class="row-between">' +
            '<span style="font-weight:700;">🧲 Tractions du jour</span>' +
            '<span class="mono" style="font-weight:700;">' + todayPull + " / " + pullTarget + "</span>" +
          "</div>" +
          '<div class="progress-track mt-8">' +
            '<div class="progress-fill" style="width:' + pullPct + '%;"></div>' +
          "</div>" +
          '<div class="row mt-8" style="gap:6px;flex-wrap:wrap;">' +
            renderMilestones(PROGRAMS.challenges.pullups, bestPullDay) +
          "</div>" +
          '<div class="row mt-8" style="gap:6px;">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="quick-add-reps" data-field="pullups" data-delta="3">+3</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="quick-add-reps" data-field="pullups" data-delta="5">+5</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="quick-add-reps" data-field="pullups" data-delta="10">+10</button>' +
          "</div>" +
        "</div>" +

        '<div class="divider"></div>' +

        // Personal Records Board
        '<div>' +
          '<div class="row-between mb-8">' +
            '<span style="font-weight:700;">🏆 Records Personnels (PRs)</span>' +
            '<span class="small muted">Cliquable ✎ pour ajuster</span>' +
          "</div>" +
          '<div class="grid-2">' +
            prCardsHtml +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function renderRecentLogsCard(state) {
    const rawLogs = Array.isArray(state && state.workoutLogs) ? state.workoutLogs : [];
    const recent = rawLogs
      .slice()
      .sort(function (a, b) {
        return String((b && b.ts) || (b && b.date) || "").localeCompare(
          String((a && a.ts) || (a && a.date) || "")
        );
      })
      .slice(0, 5);

    let bodyHtml;
    if (!recent.length) {
      bodyHtml =
        '<div class="small muted mt-8" style="padding:10px 0;">' +
          "Aucune séance enregistrée pour l'instant. Lance ta <strong>Séance A</strong> ci-dessus pour poser ta première preuve !" +
        "</div>";
    } else {
      bodyHtml =
        '<div class="stack mt-8" style="gap:8px;">' +
        recent
          .map(function (log) {
            const tierCfg = getTierConfig(log.tier);
            const modeBadge =
              log.mode === "orange"
                ? '<span class="pill badge-orange">🟠 Orange</span>'
                : '<span class="pill badge-green">🟢 Vert</span>';
            const exCount = Array.isArray(log.exercises) ? log.exercises.length : 0;
            const repsTxt = log.totalReps ? log.totalReps + " reps" : exCount + " exos";
            return (
              '<div style="padding:10px;border-radius:10px;background:var(--surface-2,rgba(128,128,128,0.08));border:1px solid var(--border,rgba(128,128,128,0.16));">' +
                '<div class="row-between" style="gap:6px;">' +
                  '<div class="row" style="gap:6px;flex-wrap:wrap;">' +
                    '<strong style="font-size:0.92rem;">Séance ' + esc(log.workoutType || "?") + "</strong>" +
                    modeBadge +
                    '<span class="pill badge-muted">' + esc(tierCfg.shortLabel) + "</span>" +
                  "</div>" +
                  '<span class="small muted mono">' + esc(formatShortDate(log.date)) + "</span>" +
                "</div>" +
                '<div class="small muted mt-8 mono">' +
                  "⏱️ " + esc(log.durationMin || 0) + " min · " + esc(repsTxt) +
                "</div>" +
                (log.note
                  ? '<div class="small mt-8" style="font-style:italic;">“' + esc(log.note) + "”</div>"
                  : "") +
              "</div>"
            );
          })
          .join("") +
        "</div>";
    }

    return (
      '<section class="card">' +
        '<div class="card-head">' +
          '<div>' +
            '<h2 class="card-title">📓 5 Dernières Séances</h2>' +
            '<div class="card-sub">Historique synchronisé automatiquement avec tes PRs</div>' +
          "</div>" +
          '<span class="pill badge-muted mono">' + rawLogs.length + " total</span>" +
        "</div>" +
        bodyHtml +
      "</section>"
    );
  }

  function renderCheatCodesCard() {
    const itemsHtml = PROGRAMS.cheatCodes
      .map(function (c) {
        return (
          '<div style="padding:10px;border-radius:10px;background:var(--surface-2,rgba(128,128,128,0.08));border:1px solid var(--border,rgba(128,128,128,0.16));">' +
            '<div class="row-between" style="gap:8px;">' +
              '<div style="font-weight:700;font-size:0.92rem;">' + c.icon + " " + esc(c.title) + "</div>" +
              '<span class="pill badge-green mono" style="white-space:nowrap;flex-shrink:0;">' + esc(c.price) + "</span>" +
            "</div>" +
            '<div class="small muted mt-8" style="line-height:1.4;">' +
              "<strong>" + esc(c.tag) + "</strong> — " + esc(c.desc) +
            "</div>" +
          "</div>"
        );
      })
      .join("");

    return (
      '<section class="card">' +
        '<div class="row-between" style="cursor:pointer;" data-action="toggle-cheatcodes" role="button" tabindex="0" aria-expanded="' +
          (uiState.cheatCodesOpen ? "true" : "false") +
        '">' +
          '<div>' +
            '<h2 class="card-title">⚡ Cheat-Codes Maison &amp; Télétravail</h2>' +
            '<div class="card-sub">Walking Pad · 10 000 lux · Anneaux 25 € · Haltères Leboncoin</div>' +
          "</div>" +
          '<span class="pill badge-muted">' + (uiState.cheatCodesOpen ? "▲ Masquer" : "▼ Voir") + "</span>" +
        "</div>" +
        (uiState.cheatCodesOpen
          ? '<div class="stack mt-12" style="gap:8px;">' + itemsHtml + "</div>"
          : "") +
      "</section>"
    );
  }

  // ---------------------------------------------------------------------------
  // 7. EVENT DELEGATION (Bound ONCE per containerEl — zero listener leaks)
  // ---------------------------------------------------------------------------
  function bindEventsOnce(containerEl) {
    if (!containerEl || containerEl.__coachWorkoutsBound) return;
    containerEl.__coachWorkoutsBound = true;

    containerEl.addEventListener("click", function (ev) {
      const target = ev.target && ev.target.closest ? ev.target.closest("[data-action]") : null;
      if (!target || !containerEl.contains(target)) return;

      const action = target.getAttribute("data-action");
      const store = window.CoachStore;
      const dateStr = renderCtx.selectedDate || (store ? store.todayDateStr() : "");

      switch (action) {
        case "select-tier": {
          const tier = target.getAttribute("data-tier");
          if (PROGRAMS.tiers[tier] && store && typeof store.updateProfile === "function") {
            store.updateProfile({ equipmentTier: tier });
            haptic();
            toast("Matos actif : " + PROGRAMS.tiers[tier].label, "info");
          }
          break;
        }
        case "select-mode": {
          const mode = target.getAttribute("data-mode");
          if (mode === "green" || mode === "orange" || mode === "red") {
            uiState.modeOverride = mode;
            haptic();
            rerender();
          }
          break;
        }
        case "reset-mode": {
          uiState.modeOverride = null;
          rerender();
          break;
        }
        case "select-session-tab": {
          const sid = target.getAttribute("data-session");
          if (sid === "A" || sid === "B" || sid === "C") {
            uiState.activeSessionTab = sid;
            rerender();
          }
          break;
        }
        case "start-session": {
          const sid = target.getAttribute("data-session") || "A";
          const mode = target.getAttribute("data-mode") || "green";
          const tier = target.getAttribute("data-tier") || getActiveTier(renderCtx.state);
          startLiveSession(sid, mode, tier, dateStr);
          break;
        }
        case "toggle-set": {
          if (!liveSession) return;
          const exIdx = parseInt(target.getAttribute("data-ex"), 10);
          const setIdx = parseInt(target.getAttribute("data-set"), 10);
          const ex = liveSession.exercises[exIdx];
          const setObj = ex && ex.sets[setIdx];
          if (!setObj) return;
          setObj.done = !setObj.done;
          saveLiveSession();
          haptic();
          if (setObj.done) {
            startRestTimer(ex.restSec || 60, ex.name);
          } else {
            rerender();
          }
          break;
        }
        case "rest-start": {
          const sec = parseInt(target.getAttribute("data-sec"), 10) || 60;
          startRestTimer(sec, "Repos manuel");
          haptic();
          break;
        }
        case "rest-add": {
          const sec = parseInt(target.getAttribute("data-sec"), 10) || 15;
          adjustRestTimer(sec);
          haptic();
          break;
        }
        case "rest-skip": {
          skipRestTimer();
          haptic();
          break;
        }
        case "finish-live": {
          finishLiveSession();
          break;
        }
        case "cancel-live": {
          if (!liveSession) return;
          if (window.confirm("Annuler la séance en cours sans enregistrer ?")) {
            liveSession = null;
            saveLiveSession();
            ensureTicker();
            toast("Séance annulée.", "info");
            rerender();
          }
          break;
        }
        case "prehab-open-toggle": {
          prehabState.open = !prehabState.open;
          if (!prehabState.open) {
            prehabState.running = false;
            ensureTicker();
          }
          rerender();
          break;
        }
        case "prehab-toggle-run": {
          unlockAudio();
          const steps = PROGRAMS.lumbarPrehab.steps;
          if (prehabState.completedAll) {
            prehabState.stepIdx = 0;
            prehabState.remainingSec = steps[0].durationSec;
            prehabState.completedAll = false;
            prehabState.running = true;
            lastPrehabTickMs = Date.now();
          } else {
            prehabState.running = !prehabState.running;
            lastPrehabTickMs = prehabState.running ? Date.now() : 0;
          }
          haptic();
          ensureTicker();
          rerender();
          break;
        }
        case "prehab-next": {
          unlockAudio();
          const steps = PROGRAMS.lumbarPrehab.steps;
          if (prehabState.stepIdx < steps.length - 1) {
            prehabState.stepIdx += 1;
            prehabState.remainingSec = steps[prehabState.stepIdx].durationSec;
            prehabState.completedAll = false;
            lastPrehabTickMs = prehabState.running ? Date.now() : 0;
            playChime("step");
          } else {
            prehabState.running = false;
            prehabState.remainingSec = 0;
            prehabState.completedAll = true;
            playChime("finish");
          }
          haptic();
          ensureTicker();
          rerender();
          break;
        }
        case "prehab-reset": {
          prehabState.running = false;
          prehabState.stepIdx = 0;
          prehabState.remainingSec = PROGRAMS.lumbarPrehab.steps[0].durationSec;
          prehabState.completedAll = false;
          lastPrehabTickMs = 0;
          ensureTicker();
          rerender();
          break;
        }
        case "prehab-validate": {
          if (!store || typeof store.setDayField !== "function") return;
          store.setDayField(dateStr, "lumbarPrehab", true);
          // Update Dead Hang PR if unset or < 35s
          const st = store.getState();
          const curHang = st && st.prs && st.prs.dead_hang_sec ? Number(st.prs.dead_hang_sec.value) || 0 : 0;
          if (curHang < 35 && typeof store.updatePr === "function") {
            store.updatePr("dead_hang_sec", 35, dateStr);
          }
          haptic();
          playChime("step");
          toast("🦴 Préhab Lombaires validée ! Dos blindé.", "ok");
          break;
        }
        case "quick-add-reps": {
          const field = target.getAttribute("data-field");
          const delta = parseInt(target.getAttribute("data-delta"), 10) || 0;
          if (!store || !delta || (field !== "pushups" && field !== "pullups")) return;
          if (typeof store.incDayField === "function") {
            store.incDayField(dateStr, field, delta);
          }
          // Auto-update day PR if beaten
          const updatedSt = store.getState();
          const updatedDay = getDaySafe(updatedSt, dateStr);
          const newTotal = Number(storeVal(updatedDay[field], 0)) || 0;
          const prKey = field === "pushups" ? "max_pushups_day" : "max_pullups_day";
          const curPr = updatedSt && updatedSt.prs && updatedSt.prs[prKey] ? Number(updatedSt.prs[prKey].value) || 0 : 0;
          haptic();
          if (newTotal > curPr && typeof store.updatePr === "function") {
            store.updatePr(prKey, newTotal, dateStr);
            toast(
              "🏆 +" + delta + " " + (field === "pushups" ? "pompes" : "tractions") + " · Nouveau record jour (" + newTotal + ") !",
              "ok"
            );
          } else {
            toast("+" + delta + " " + (field === "pushups" ? "pompes" : "tractions") + " (Total : " + newTotal + ")", "info");
          }
          break;
        }
        case "pr-edit": {
          uiState.editingPrKey = target.getAttribute("data-key");
          rerender();
          const inp = containerEl.querySelector("#wk-pr-edit-input");
          if (inp) {
            inp.focus();
            inp.select();
          }
          break;
        }
        case "pr-cancel": {
          uiState.editingPrKey = null;
          rerender();
          break;
        }
        case "pr-save": {
          const key = target.getAttribute("data-key");
          const inp = containerEl.querySelector("#wk-pr-edit-input");
          const valNum = inp ? Math.max(0, Math.round(Number(inp.value) || 0)) : 0;
          if (key && store && typeof store.updatePr === "function") {
            store.updatePr(key, valNum, dateStr);
            haptic();
            toast("🏆 Record mis à jour !", "ok");
          }
          uiState.editingPrKey = null;
          rerender();
          break;
        }
        case "toggle-cheatcodes": {
          uiState.cheatCodesOpen = !uiState.cheatCodesOpen;
          rerender();
          break;
        }
        default:
          break;
      }
    });

    // Input handler for live reps / load / note (no full re-render so iOS keyboard stays open!)
    containerEl.addEventListener("input", function (ev) {
      const target = ev.target;
      if (!target || !target.getAttribute || !liveSession) return;
      const action = target.getAttribute("data-action");
      if (action === "edit-reps") {
        const exIdx = parseInt(target.getAttribute("data-ex"), 10);
        const setIdx = parseInt(target.getAttribute("data-set"), 10);
        const setObj = liveSession.exercises[exIdx] && liveSession.exercises[exIdx].sets[setIdx];
        if (setObj) {
          setObj.reps = Math.max(0, parseInt(target.value, 10) || 0);
          saveLiveSession();
        }
      } else if (action === "edit-load") {
        const exIdx = parseInt(target.getAttribute("data-ex"), 10);
        const setIdx = parseInt(target.getAttribute("data-set"), 10);
        const setObj = liveSession.exercises[exIdx] && liveSession.exercises[exIdx].sets[setIdx];
        if (setObj) {
          setObj.loadKg = Math.max(0, parseFloat(target.value) || 0);
          saveLiveSession();
        }
      } else if (action === "edit-note") {
        liveSession.note = target.value || "";
        saveLiveSession();
      }
    });

    // Keyboard accessibility for collapsible header
    containerEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        const target = ev.target && ev.target.closest ? ev.target.closest('[data-action="toggle-cheatcodes"]') : null;
        if (target) {
          ev.preventDefault();
          uiState.cheatCodesOpen = !uiState.cheatCodesOpen;
          rerender();
        }
      }
    });
  }

  function rerender() {
    if (!renderCtx.containerEl) return;
    const freshState =
      window.CoachStore && typeof window.CoachStore.getState === "function"
        ? window.CoachStore.getState()
        : renderCtx.state;
    renderWorkoutsTab(renderCtx.containerEl, freshState, renderCtx.selectedDate);
  }

  // ---------------------------------------------------------------------------
  // 8. PUBLIC ENTRYPOINT
  // ---------------------------------------------------------------------------
  function renderWorkoutsTab(containerEl, state, selectedDate) {
    if (!containerEl) return;
    const safeState = state || (window.CoachStore ? window.CoachStore.getState() : {});
    const safeDate =
      selectedDate || (window.CoachStore ? window.CoachStore.todayDateStr() : new Date().toISOString().slice(0, 10));

    if (renderCtx.selectedDate && renderCtx.selectedDate !== safeDate) {
      uiState.modeOverride = null;
      uiState.editingPrKey = null;
    }

    renderCtx.containerEl = containerEl;
    renderCtx.state = safeState;
    renderCtx.selectedDate = safeDate;

    bindEventsOnce(containerEl);

    const traffic = computeTraffic(safeState, safeDate);

    const html =
      '<div class="stack">' +
        (liveSession ? renderLivePlayer(liveSession) : renderProgramSelectorAndPreview(safeState, safeDate, traffic)) +
        renderLumbarPrehabCard(safeState, safeDate) +
        renderChallengeAndPrsCard(safeState, safeDate) +
        renderRecentLogsCard(safeState) +
        renderCheatCodesCard() +
      "</div>";

    containerEl.innerHTML = html;
    ensureTicker();
  }

  window.CoachWorkouts = {
    PROGRAMS: PROGRAMS,
    renderWorkoutsTab: renderWorkoutsTab,
    hasActiveWorkout: function () {
      return Boolean(liveSession);
    },
    startSession: function (sessionId, opts) {
      const o = opts || {};
      const st = window.CoachStore ? window.CoachStore.getState() : renderCtx.state || {};
      const dt = o.date || renderCtx.selectedDate || (window.CoachStore ? window.CoachStore.todayDateStr() : "");
      const traffic = computeTraffic(st, dt);
      const mode = o.mode || (traffic.color === "green" ? "green" : "orange");
      const tier = o.tier || getActiveTier(st);
      startLiveSession(sessionId || "A", mode, tier, dt);
    }
  };
})();
