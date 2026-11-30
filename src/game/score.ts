import type { Issue, Score, Ouverture } from './types'
import type { Rng } from './rng'

// Tables de scores plausibles. On en a TROIS jeux selon l'« ouverture » du match
// (dictée par la tactique) : 'serre' (défensif, peu de buts), 'normal' (équilibré),
// 'ouvert' (offensif, matchs à buts). Dans chaque jeu, un score répété est plus
// probable (tirage uniforme dans la liste → compter deux fois = doubler ses chances).

// --- NORMAL (équilibré) : les tables historiques (inchangées). ---
const SCORES_VICTOIRE: Score[] = [
  { butsPour: 1, butsContre: 0 },
  { butsPour: 2, butsContre: 0 },
  { butsPour: 2, butsContre: 1 },
  { butsPour: 3, butsContre: 0 },
  { butsPour: 3, butsContre: 1 },
  { butsPour: 3, butsContre: 2 },
  { butsPour: 4, butsContre: 1 },
  { butsPour: 4, butsContre: 2 },
  { butsPour: 1, butsContre: 0 }, // score serré fréquent → présent 2 fois = plus probable
  { butsPour: 2, butsContre: 1 }, // idem (les gros cartons restent rares)
]
const SCORES_NUL: Score[] = [
  { butsPour: 0, butsContre: 0 },
  { butsPour: 1, butsContre: 1 },
  { butsPour: 2, butsContre: 2 },
  { butsPour: 1, butsContre: 1 }, // 1-1 très courant → doublé pour être plus probable
  { butsPour: 3, butsContre: 3 },
]
const SCORES_DEFAITE: Score[] = [
  { butsPour: 0, butsContre: 1 },
  { butsPour: 0, butsContre: 2 },
  { butsPour: 1, butsContre: 2 },
  { butsPour: 0, butsContre: 3 },
  { butsPour: 1, butsContre: 3 },
  { butsPour: 2, butsContre: 3 },
  { butsPour: 1, butsContre: 4 },
  { butsPour: 2, butsContre: 4 },
  { butsPour: 0, butsContre: 1 }, // défaite serrée fréquente → doublée
  { butsPour: 1, butsContre: 2 }, // idem
]

// --- SERRE (tactique défensive) : peu de buts, écarts courts (le 1-0 domine). ---
const SCORES_VICTOIRE_SERRE: Score[] = [
  { butsPour: 1, butsContre: 0 },
  { butsPour: 1, butsContre: 0 },
  { butsPour: 1, butsContre: 0 }, // 1-0 très majoritaire
  { butsPour: 2, butsContre: 0 },
  { butsPour: 2, butsContre: 1 },
]
const SCORES_NUL_SERRE: Score[] = [
  { butsPour: 0, butsContre: 0 },
  { butsPour: 0, butsContre: 0 }, // 0-0 fréquent dans un match verrouillé
  { butsPour: 1, butsContre: 1 },
]
const SCORES_DEFAITE_SERRE: Score[] = [
  { butsPour: 0, butsContre: 1 },
  { butsPour: 0, butsContre: 1 },
  { butsPour: 0, butsContre: 1 }, // 0-1 très majoritaire
  { butsPour: 0, butsContre: 2 },
  { butsPour: 1, butsContre: 2 },

]

// --- OUVERT (tactique offensive) : matchs à buts, scores plus riches des deux côtés. ---
const SCORES_VICTOIRE_OUVERT: Score[] = [
  { butsPour: 2, butsContre: 1 },
  { butsPour: 3, butsContre: 1 },
  { butsPour: 3, butsContre: 2 },
  { butsPour: 4, butsContre: 2 },
  { butsPour: 4, butsContre: 1 },
  { butsPour: 3, butsContre: 2 }, // 3-2 (match ouvert typique) doublé
  { butsPour: 4, butsContre: 3 },
  { butsPour: 5, butsContre: 2 },
]
const SCORES_NUL_OUVERT: Score[] = [
  { butsPour: 2, butsContre: 2 },
  { butsPour: 2, butsContre: 2 }, // 2-2 doublé
  { butsPour: 3, butsContre: 3 },
  { butsPour: 1, butsContre: 1 },
  { butsPour: 4, butsContre: 4 },
]
const SCORES_DEFAITE_OUVERT: Score[] = [
  { butsPour: 1, butsContre: 2 },
  { butsPour: 2, butsContre: 3 },
  { butsPour: 1, butsContre: 3 },
  { butsPour: 2, butsContre: 4 },
  { butsPour: 2, butsContre: 3 }, // 2-3 doublé
  { butsPour: 3, butsContre: 4 },
  { butsPour: 1, butsContre: 4 },
]

// Toutes les tables rangées par ouverture puis par issue : TABLES[ouverture][issue].
const TABLES: Record<Ouverture, Record<Issue, Score[]>> = {
  serre: {
    victoire: SCORES_VICTOIRE_SERRE,
    nul: SCORES_NUL_SERRE,
    defaite: SCORES_DEFAITE_SERRE,
  },
  normal: {
    victoire: SCORES_VICTOIRE,
    nul: SCORES_NUL,
    defaite: SCORES_DEFAITE,
  },
  ouvert: {
    victoire: SCORES_VICTOIRE_OUVERT,
    nul: SCORES_NUL_OUVERT,
    defaite: SCORES_DEFAITE_OUVERT,
  },
}

// Tire un score cohérent avec l'issue, dans le jeu de tables correspondant à
// l'ouverture du match. `ouverture` est optionnel : sans tactique (ou tactique
// équilibrée), on reste sur 'normal' (comportement historique).
export function tirerScore(issue: Issue, rng: Rng, ouverture: Ouverture = 'normal'): Score {
  // 1. On choisit la liste selon l'ouverture ET l'issue.
  const liste = TABLES[ouverture][issue]

  // 2. Index aléatoire basé sur la taille RÉELLE de la liste (pas de nombre en dur).
  const i = Math.floor(rng() * liste.length)

  // 3. On renvoie le score tiré.
  return liste[i]
}
