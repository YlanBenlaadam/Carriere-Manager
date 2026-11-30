import type { Player, Poste } from './types'

// Attribution des NUMÉROS DE MAILLOT.
//
// Avant, le numéro venait de la position du joueur dans le onze (index 1..11) :
// il changeait donc selon la formation choisie (un latéral pouvait hériter du 6).
// Ici, on calcule un numéro FIXE par joueur, une seule fois sur TOUT l'effectif.
// Résultat : chaque joueur garde son numéro quelle que soit la compo.

// Réserves de numéros "classiques" par poste, dans l'ordre de préférence
// (le meilleur joueur d'un poste prend le 1er numéro de sa liste, etc.).
//   G : le 1 (gardien titulaire).
//   D : 2, 3, 4, 5 — JAMAIS le 6 (réservé aux milieux).
//   M : 6, 8, 10 (le trio du milieu classique).
//   A : 9 (avant-centre), 7 et 11 (ailiers).
// Les listes NE SE CHEVAUCHENT PAS → aucun conflit entre postes sur ces numéros.
// Un joueur en trop (ex. 4e attaquant) reçoit un numéro de remplacement (voir plus bas).
const NUMEROS_PREFERES: Record<Poste, number[]> = {
  G: [1],
  D: [2, 3, 4, 5],
  M: [6, 8, 10],
  A: [9, 7, 11],
}

// Premier numéro de remplacement quand la réserve d'un poste est épuisée.
// On prend ensuite le plus petit numéro LIBRE à partir d'ici (12, 13, 14...).
// C'est déterministe (toujours le même pour un effectif donné) : pas de "random"
// qui changerait à chaque affichage, mais pas de doublon non plus.
const NUMERO_REMPLACANT_DEBUT = 12
const NUMERO_REMPLACANT_FIN = 99

// Attribue un numéro à chaque joueur de l'effectif et renvoie une table id → numéro.
// On traite les postes dans l'ordre G, D, M, A, et dans chaque poste du meilleur au
// moins bon niveau → les meilleurs joueurs héritent des numéros emblématiques.
export function attribuerNumeros(effectif: Player[]): Map<string, number> {
  const numeros = new Map<string, number>()
  // Ensemble des numéros DÉJÀ pris (pour ne jamais donner deux fois le même).
  const pris = new Set<number>()

  // Donne le 1er numéro libre : d'abord dans la liste de préférence du poste,
  // sinon le plus petit numéro de remplacement encore disponible.
  function prendreNumero(preferes: number[]): number {
    // 1) On essaie les numéros préférés, dans l'ordre.
    for (const n of preferes) {
      if (!pris.has(n)) {
        pris.add(n)
        return n
      }
    }
    // 2) Sinon, un numéro de remplacement (le plus petit encore libre).
    for (let n = NUMERO_REMPLACANT_DEBUT; n <= NUMERO_REMPLACANT_FIN; n++) {
      if (!pris.has(n)) {
        pris.add(n)
        return n
      }
    }
    // 3) Cas théorique (effectif démesuré) : 0 = "pas de numéro". N'arrive pas en pratique.
    return 0
  }

  // L'ordre des postes est fixe → numérotation stable d'un appel à l'autre.
  /*
    Pour faire simple pour chaque poste on fait un tableau avec les joueurs trier dans l'ordre decroissant
    Sur ce tableau on appel la fonction prendreNumero sur chacun des joueurs comme sa chaque joueur a un numero
    EN fonction de son poste -> NUMEROS_PREFERES[poste]
    Et en fonction de son niveau -> prendreNumero(...) le def le plus fort prendra le 2...
  */
  const ordrePostes: Poste[] = ['G', 'D', 'M', 'A']
  for (const poste of ordrePostes) {
    // Les joueurs de ce poste, triés du meilleur au moins bon niveau.
    const joueursDuPoste = effectif
      .filter((j) => j.poste === poste)
      .sort((a, b) => b.niveau - a.niveau)

    for (const joueur of joueursDuPoste) {
      // on ajoute dns le tableau : idJoueur + numero
      numeros.set(joueur.id, prendreNumero(NUMEROS_PREFERES[poste]))
    }
  }

  return numeros
}
