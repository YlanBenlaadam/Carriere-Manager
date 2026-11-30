import { describe, it, expect } from 'vitest'
import { FORMATIONS, composerFormation, formationJouable } from './formations'
import type { Player, Poste, Statut } from './types'

// Fabrique un joueur minimal pour les tests (seuls poste / niveau / statut comptent ici).
function joueur(id: string, poste: Poste, niveau: number, statut: Statut = 'apte'): Player {
  return {
    id,
    prenom: 'Test',
    nom: id,
    age: 25,
    poste,
    niveau,
    potentiel: niveau,
    mental: 50,
    forme: 1,
    fraicheur: 90,
    moral: 60,
    statut,
    finContrat: 3,
  }
}

// Un effectif confortable : 2 G, 6 D, 7 M, 5 A, niveaux décroissants par poste.
function effectifType(): Player[] {
  const joueurs: Player[] = []
  joueurs.push(joueur('G1', 'G', 70), joueur('G2', 'G', 60))
  for (let i = 0; i < 6; i++) joueurs.push(joueur('D' + i, 'D', 80 - i)) // 80..75
  for (let i = 0; i < 7; i++) joueurs.push(joueur('M' + i, 'M', 85 - i)) // 85..79
  for (let i = 0; i < 5; i++) joueurs.push(joueur('A' + i, 'A', 82 - i)) // 82..78
  return joueurs
}

function trouver(id: string) {
  return FORMATIONS.find((f) => f.id === id)!
}

function compte(xi: Player[], poste: Poste): number {
  return xi.filter((j) => j.poste === poste).length
}

describe('composerFormation', () => {
  it('5-3-2 → 11 joueurs répartis 1-5-3-2', () => {
    const xi = composerFormation(effectifType(), trouver('532'))
    expect(xi.length).toBe(11)
    expect(compte(xi, 'G')).toBe(1)
    expect(compte(xi, 'D')).toBe(5)
    expect(compte(xi, 'M')).toBe(3)
    expect(compte(xi, 'A')).toBe(2)
  })

  it('sélectionne les MEILLEURS joueurs de chaque poste', () => {
    const xi = composerFormation(effectifType(), trouver('532'))
    // Les 5 défenseurs retenus doivent être les 5 meilleurs (80..76).
    const niveauxD = xi.filter((j) => j.poste === 'D').map((j) => j.niveau)
    expect(niveauxD).toEqual([80, 79, 78, 77, 76])
  })

  it('exclut les joueurs blessés', () => {
    const effectif = effectifType()
    effectif[2].statut = 'blesse' // D0 (le meilleur défenseur) est blessé
    const xi = composerFormation(effectif, trouver('532'))
    expect(xi.find((j) => j.id === 'D0')).toBeUndefined()
    expect(compte(xi, 'D')).toBe(5) // toujours 5 défenseurs (on prend le suivant)
  })

  it('4-2-3-1 → 4 D, 5 M (2+3), 1 A', () => {
    const xi = composerFormation(effectifType(), trouver('4231'))
    expect(compte(xi, 'D')).toBe(4)
    expect(compte(xi, 'M')).toBe(5)
    expect(compte(xi, 'A')).toBe(1)
  })
})

describe('formationJouable', () => {
  it('vrai avec un effectif complet', () => {
    expect(formationJouable(effectifType(), trouver('532'))).toBe(true)
  })

  it('faux si pas assez de joueurs aptes à un poste', () => {
    // On ne garde que 4 défenseurs aptes → 5-3-2 (besoin de 5 D) devient injouable.
    const effectif = effectifType().filter((j) => j.poste !== 'D')
    for (let i = 0; i < 4; i++) effectif.push(joueur('Db' + i, 'D', 70))
    expect(formationJouable(effectif, trouver('532'))).toBe(false)
    expect(formationJouable(effectif, trouver('442'))).toBe(true) // 4 D suffisent
  })
})
