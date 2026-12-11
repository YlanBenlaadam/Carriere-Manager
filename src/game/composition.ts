import type { Player } from './types'

// ============================================================================
//  composition.ts — Helpers de COMPOSITION MANUELLE du onze de départ.
//
//  Le XI (onze de départ) est un tableau de 11 joueurs ALIGNÉ sur les slots de la
//  formation : l'indice i correspond toujours au même poste (gardien, puis la
//  défense, le milieu, l'attaque). `composerFormation` (formations.ts) en produit
//  un par défaut (les meilleurs joueurs) ; les fonctions ci-dessous permettent à
//  l'utilisateur de le MODIFIER, toujours de façon PURE (elles renvoient un NOUVEAU
//  tableau, sans jamais modifier l'ancien).
//
//  Remarque d'architecture : ces fonctions ne touchent QUE la liste des titulaires.
//  Le banc n'est pas stocké : il se DÉDUIT (effectif - XI). Un joueur sortant
//  "retourne au banc" tout seul, sans qu'on ait à le gérer ici.
// ============================================================================

// Le banc = les joueurs de l'effectif qui ne sont PAS dans le XI, triés du meilleur
// au moins bon niveau (les meilleurs remplaçants d'abord). Les blessés y figurent
// aussi : on les affichera avec un marqueur, mais ils ne sont pas titularisables
// (c'est l'UI qui empêche de les faire entrer).
export function joueursDuBanc(effectif: Player[], xi: Player[]): Player[] {
  const idsTitulaires = new Set(xi.map((joueur) => joueur.id))
  return effectif
    .filter((joueur) => !idsTitulaires.has(joueur.id))
    .sort((a, b) => b.niveau - a.niveau)
}

// Remplace le titulaire à l'indice `index` par `entrant`, et renvoie un NOUVEAU XI.
// L'appelant garantit que `entrant` est bien du poste attendu pour ce slot (c'est
// l'UI qui ne propose que des cibles compatibles). Comme l'indice ne change pas,
// l'alignement slot ↔ poste est préservé.
export function remplacerTitulaire(xi: Player[], index: number, entrant: Player): Player[] {
  const nouveau = [...xi]
  nouveau[index] = entrant
  return nouveau
}

// Échange deux titulaires (indices i et j) et renvoie un NOUVEAU XI. Sert à
// réordonner deux joueurs du même poste directement sur le terrain.
export function echangerTitulaires(xi: Player[], i: number, j: number): Player[] {
  const nouveau = [...xi]
  const temp = nouveau[i]
  nouveau[i] = nouveau[j]
  nouveau[j] = temp
  return nouveau
}
