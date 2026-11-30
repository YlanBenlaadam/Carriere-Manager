import type { Player, Poste, Forces, Formation, CategorieTactique, Ouverture } from './types'
import { calculerForces } from './force'
import { appliquerEffetsForces } from './choix'

// --- Les 9 formations, regroupées en 3 familles tactiques. ---
// Chaque formation décrit ses LIGNES (défense → attaque) ; le gardien est implicite.
// Les variantes de 4-3-3 et le 4-2-3-1 ont le même nombre de joueurs par poste mais
// un découpage de lignes différent → elles s'affichent avec une forme différente.
export const FORMATIONS: Formation[] = [
  // Défensives (5 défenseurs)
  { id: '532', nom: '5-3-2', categorie: 'defensive', lignes: [{ poste: 'D', nombre: 5 }, { poste: 'M', nombre: 3 }, { poste: 'A', nombre: 2 }] },
  { id: '541', nom: '5-4-1', categorie: 'defensive', lignes: [{ poste: 'D', nombre: 5 }, { poste: 'M', nombre: 4 }, { poste: 'A', nombre: 1 }] },
  { id: '523', nom: '5-2-3', categorie: 'defensive', lignes: [{ poste: 'D', nombre: 5 }, { poste: 'M', nombre: 2 }, { poste: 'A', nombre: 3 }] },

  // Équilibrées
  { id: '433', nom: '4-3-3', categorie: 'equilibre', lignes: [{ poste: 'D', nombre: 4 }, { poste: 'M', nombre: 3 }, { poste: 'A', nombre: 3 }] },
  { id: '442', nom: '4-4-2', categorie: 'equilibre', lignes: [{ poste: 'D', nombre: 4 }, { poste: 'M', nombre: 4 }, { poste: 'A', nombre: 2 }] },
  // 4-3-3 pointe basse : un milieu plus bas (1) devant la défense, puis 2 milieux.
  { id: '433pb', nom: '4-3-3 (pointe basse)', categorie: 'equilibre', lignes: [{ poste: 'D', nombre: 4 }, { poste: 'M', nombre: 1 }, { poste: 'M', nombre: 2 }, { poste: 'A', nombre: 3 }] },

  // Offensives
  // 4-3-3 offensif : 2 milieux puis 1 milieu en pointe haute, 3 attaquants.
  { id: '433off', nom: '4-3-3 (offensif)', categorie: 'offensif', lignes: [{ poste: 'D', nombre: 4 }, { poste: 'M', nombre: 2 }, { poste: 'M', nombre: 1 }, { poste: 'A', nombre: 3 }] },
  { id: '352', nom: '3-5-2', categorie: 'offensif', lignes: [{ poste: 'D', nombre: 3 }, { poste: 'M', nombre: 5 }, { poste: 'A', nombre: 2 }] },
  // 4-2-3-1 : double pivot (2) + 3 milieux offensifs + 1 attaquant.
  { id: '4231', nom: '4-2-3-1', categorie: 'offensif', lignes: [{ poste: 'D', nombre: 4 }, { poste: 'M', nombre: 2 }, { poste: 'M', nombre: 3 }, { poste: 'A', nombre: 1 }] },
]

// Modificateur de forces/variance par famille (même mécanisme que les choix).
// Comme calculerForces est une MOYENNE pondérée, changer le nombre de joueurs ne
// suffit pas à booster franchement un secteur → on applique ces coefficients.
// (Valeurs à régler au playtest.)
// donc EFFETS_Tactique est un objet qui associe chaque catégorie tactique à ses effets sur les forces et éventuellement la variance.
// Les effets sur les forces sont partiels, car on ne modifie que certains aspects (attaque, défense).
//{ effetsForces: Partial<Forces>; effetsVariance?: number } signifie que pour chaque catégorie tactique, 
// on peut avoir des effets sur les forces (attaque et défense) et éventuellement un effet sur la variance.
//Partial<Forces> signifie que l'objet peut contenir une partie des propriétés de l'interface Forces, 
// c'est-à-dire qu'il peut contenir seulement attaque, seulement défense, ou les deux mais pas necessairement les 2.
//effetsVariance?: number signifie que l'effet sur la variance est optionnel, il peut être présent ou non pour chaque catégorie tactique.
// en java on pourrait ecrire effetVariance?: par effetVariance = 0.08 pour la catégorie offensive, et undefined pour les autres catégories.
// `ouverture` dit au tirage du score à quel point le match sera riche en buts :
// défensive = 'serre' (peu de buts, 1-0), offensive = 'ouvert' (3-2, 2-2...),
// équilibrée = 'normal'. C'est ce qui rend la variance offensive VISIBLE dans le score.
export const EFFETS_TACTIQUE: Record<
  CategorieTactique,
  { effetsForces: Partial<Forces>; effetsVariance?: number; ouverture: Ouverture }
> = {
  // si cetegorieTactique = defensive <=> effetsForces = { defense: 1.08, attaque: 0.93 } et effetsVariance = undefined (car non précisé)
  defensive: { effetsForces: { defense: 1.08, attaque: 0.93 }, ouverture: 'serre' },
  equilibre: { effetsForces: {}, ouverture: 'normal' },
  offensif: { effetsForces: { attaque: 1.08, defense: 0.93 }, effetsVariance: 0.08, ouverture: 'ouvert' },
}
// changer l'effet sur la variance pour la catégorie offensive à 0.08 signifie que les forces des joueurs seront plus variables, 
// ce qui peut rendre le jeu plus imprévisible et intéressant.
// en effet , si on applique un effet sur la variance, cela signifie que les forces des joueurs seront plus dispersées autour de la moyenne, 
// ce qui peut créer des situations où un joueur peut être exceptionnellement bon ou mauvais lors d'un match, 
// ajoutant ainsi de l'incertitude et du suspense au jeu.

// Trie les joueurs d'un poste donné du meilleur au moins bon niveau (hors blessés).
// la fonction parcourt le tableau de joueurs disponibles, trouve le poste correspondant a celui passer en parametre,
// et renvoie un tableau de joueurs trié par niveau décroissant (du meilleur au moins bon).
function triesParPoste(disponibles: Player[], poste: Poste): Player[] {
  return disponibles.filter((j) => j.poste === poste).sort((a, b) => b.niveau - a.niveau)
}

// Compose le XI pour une formation : meilleur gardien, puis les meilleurs joueurs de
// chaque ligne (par niveau). Exclut les blessés. Renvoie les joueurs ORDONNÉS
// (gardien d'abord, puis ligne par ligne, défense → attaque).
export function composerFormation(effectif: Player[], formation: Formation): Player[] {
  const disponibles = effectif.filter((j) => j.statut !== 'blesse')

  // Un vivier trié par poste, et un index de "prochain à prendre" dans chaque vivier
  // (le 4-2-3-1 a deux lignes de milieux : l'index évite de reprendre les mêmes).
  const viviers: Record<Poste, Player[]> = {
    G: triesParPoste(disponibles, 'G'),
    D: triesParPoste(disponibles, 'D'),
    M: triesParPoste(disponibles, 'M'),
    A: triesParPoste(disponibles, 'A'),
  }
  const index: Record<Poste, number> = { G: 0, D: 0, M: 0, A: 0 }

  const xi: Player[] = []

  // Gardien (1).
  // dans le if on verifie qu'il y a bien un gardien disponible dans le vivier, sinon on ne l'ajoute pas au XI.
  // pour l'instant on a tjrs qu'un seul gardien dans le vivier, donc on prend le premier (index.G = 0) et on l'ajoute au XI.
  if (viviers.G[index.G] !== undefined) {
    xi.push(viviers.G[index.G])
    index.G++
  }

  // Les lignes de champ, dans l'ordre.
  //1. on parcourt chaque ligne de la formation (Poste et nombre de joueurs)
  //2. pour chaque ligne, on parcourt le nombre de joueurs à ajouter (k < ligne.nombre)
  // 3.  pr trouver le meilleur joueur c'est tres simple c comme pour le goal :
  //     on va dns le tableau des viviers (trier en decroissant) comme clee on utilise le poste du joueurs,
  //     on a la liste de tt les joueurs a ce poste trier en decroissant, pour savoir quel joueur prendre ,
  //     on veut le meilleur donc au depart le premier de la liste, puis le second... alors on utilise le tableau index avec comme clee le poste
  //     et il va nous retourner ducoup l'index a utiliser dans vivier pour avoir le joueur le plus fort index.D =0 , index.D=1...
  // et bien sur on ft sa tant qu'il ya de la place dans la formation donc k <ligne.nombres
  for (const ligne of formation.lignes) {
    for (let k = 0; k < ligne.nombre; k++) {
      const joueur = viviers[ligne.poste][index[ligne.poste]]
      if (joueur !== undefined) {
        xi.push(joueur)
        index[ligne.poste]++
      }
    }
  }

  return xi
}

// Y a-t-il assez de joueurs APTES (non blessés) à chaque poste pour cette formation ?
export function formationJouable(effectif: Player[], formation: Formation): boolean {
  const disponibles = effectif.filter((j) => j.statut !== 'blesse')

  // Combien de joueurs aptes par poste.
  const compte: Record<Poste, number> = { G: 0, D: 0, M: 0, A: 0 }
  for (const j of disponibles) {
    compte[j.poste]++
  }

  // Combien il en faut par poste (gardien = 1, le reste = somme des lignes).
  const besoin: Record<Poste, number> = { G: 1, D: 0, M: 0, A: 0 }
  for (const ligne of formation.lignes) {
    besoin[ligne.poste] += ligne.nombre
  }
  // return true quand toute les conditions sont respecter c'est a dire,
  // qu'a chaque poste le nombre de joueur dispo est >= au nbre de joueur demander par cette formation
  return (
    compte.G >= besoin.G &&
    compte.D >= besoin.D &&
    compte.M >= besoin.M &&
    compte.A >= besoin.A
  )
}
// Redécoupe un XI (ordonné par composerFormation) en COLONNES pour l'affichage :
// [ [gardien], [ligne1], [ligne2], ... ]. Sert au terrain (match ET prévisualisation).
export function colonnesFormation(xi: Player[], formation: Formation): Player[][] {
  const colonnes: Player[][] = []
  let i = 0

  // Première colonne = le gardien (le 1er du XI), s'il existe.
  if (xi.length > 0) {
    colonnes.push([xi[0]])
    i = 1
  }

  // Une colonne par ligne, en découpant le XI dans l'ordre.
  //.slice(debut, fin) -> debut : indice du premier élément à récupérer (inclus).
  //                      fin   : indice où on s'arrête (exclu).
  //Ex : const nombres = [10, 20, 30, 40, 50]
  //        console.log(nombres.slice(1, 4))
  //        Résultat : [20, 30, 40]
  // donc on va recup la ligne des def, puis des millieu pui des att et tout mettre dans colonne 
  /* on aura sa a la fin :
  colonnes = [
                [G],
                [D1, D2, D3, D4],
                [M1, M2, M3],
                [A1, A2, A3]
             ]
  */
  for (const ligne of formation.lignes) {
    colonnes.push(xi.slice(i, i + ligne.nombre))
    i += ligne.nombre
  }

  return colonnes
}

// Forces d'un XI APRÈS le modificateur de sa catégorie (pour la preview et le prono).
// Reflète ce que le moteur applique au match → la preview ne ment pas.
// donc comme vue au debut en fonction de la tactique choisis (def,eq,att) , il y a un effet force associer qui 
// change les valeurs des coefficients pour attaque et defense, et ducoup la fonction se charge de multiplier la force de notre equipe 
// par ses nouveaux coefficient 

export function forcesApresTactique(xi: Player[], categorie: CategorieTactique): Forces {
  return appliquerEffetsForces(calculerForces(xi), EFFETS_TACTIQUE[categorie].effetsForces)
}
