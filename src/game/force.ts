import type { Player, Forces } from './types'

// Niveau EFFECTIF d'un joueur = la capacité qu'il exprime RÉELLEMENT dans ce match.
// Aujourd'hui il vaut simplement son `niveau` (sa capacité intrinsèque, stable).
// C'est le POINT D'ENTRÉE UNIQUE prévu pour les modificateurs TEMPORAIRES à venir :
// la forme d'abord (ex. +1 en pleine forme, -1 en méforme), puis plus tard la
// fraîcheur/fatigue... Quand ils arriveront, on ajustera UNIQUEMENT ici, sans
// toucher ni au calcul des forces ni au reste du moteur.
// (Rappel : le niveau RÉEL reste la capacité du joueur ; le niveau EFFECTIF est ce
//  qu'il vaut "sur le moment". On garde bien les deux distincts.)
export function niveauEffectif(joueur: Player): number {
  return joueur.niveau
}

export function calculerForces(titulaires: Player[]): Forces {
  // Garde-fou : liste vide → on évite la division par 0 en renvoyant des forces nulles.
  if (titulaires.length === 0) {
    return { attaque: 0, defense: 0 }
  }

  // Accumulateurs : pour chaque secteur, le numérateur (Σ niveau×poids)
  // et le dénominateur (Σ poids) de la moyenne pondérée.
  let numAttaque = 0
  let denAttaque = 0
  let numDefense = 0
  let denDefense = 0

  for (const p of titulaires) {
    // On passe par le niveau EFFECTIF (= niveau aujourd'hui, mais forme/fatigue
    // viendront le moduler plus tard). Toute la force de l'équipe en dépend.
    const niv = niveauEffectif(p)
    if (p.poste === 'G') {
      // Gardien : poids 0 en attaque (il n'attaque pas), poids 1 en défense.
      numAttaque += niv * 0
      denAttaque += 0
      numDefense += niv * 1
      denDefense += 1
    } else if (p.poste === 'D') {
      // Défenseur : surtout défensif (0.8), un peu offensif (0.2).
      numAttaque += niv * 0.2
      denAttaque += 0.2
      numDefense += niv * 0.8
      denDefense += 0.8
    } else if (p.poste === 'M') {
      // Milieu : équilibré, il pèse autant en attaque qu'en défense (0.5 / 0.5).
      numAttaque += niv * 0.5
      denAttaque += 0.5
      numDefense += niv * 0.5
      denDefense += 0.5
    } else if (p.poste === 'A') {
      // Attaquant : surtout offensif (0.8), peu défensif (0.2).
      numAttaque += niv * 0.8
      denAttaque += 0.8
      numDefense += niv * 0.2
      denDefense += 0.2
    }
  }

  // Moyenne pondérée finale de chaque secteur, sur l'échelle 0-100 comme le niveau.
  // on retourne les 2 valeurs calculer d'apres type c le format attendu pour un objet de type Forces

  return {
    attaque: numAttaque / denAttaque,
    defense: numDefense / denDefense,
  }
}
