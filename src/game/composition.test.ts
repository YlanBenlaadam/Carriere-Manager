import { describe, it, expect } from 'vitest'
import { joueursDuBanc, remplacerTitulaire, echangerTitulaires } from './composition'
import type { Player, Poste, Statut } from './types'

// Fabrique un joueur minimal (seuls id / poste / niveau / statut comptent ici).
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

describe('joueursDuBanc', () => {
  it('renvoie les joueurs de l’effectif absents du XI, triés par niveau décroissant', () => {
    const effectif = [joueur('a', 'G', 70), joueur('b', 'D', 80), joueur('c', 'D', 60)]
    const xi = [effectif[0]] // seul 'a' est titulaire
    const banc = joueursDuBanc(effectif, xi)
    expect(banc.map((j) => j.id)).toEqual(['b', 'c']) // 80 avant 60
  })

  it('inclut les blessés dans le banc (ils ne sont juste pas titularisables)', () => {
    const effectif = [joueur('a', 'A', 75), joueur('b', 'A', 70, 'blesse')]
    const banc = joueursDuBanc(effectif, [effectif[0]])
    expect(banc.map((j) => j.id)).toContain('b')
  })
})

describe('remplacerTitulaire', () => {
  it('remplace le joueur à l’indice donné sans modifier le tableau d’origine', () => {
    const titulaire = joueur('t', 'M', 70)
    const entrant = joueur('e', 'M', 72)
    const xi = [joueur('g', 'G', 70), titulaire]
    const nouveau = remplacerTitulaire(xi, 1, entrant)
    expect(nouveau[1].id).toBe('e')
    expect(xi[1].id).toBe('t') // l'original n'a pas bougé (fonction pure)
    expect(nouveau).not.toBe(xi)
  })
})

describe('echangerTitulaires', () => {
  it('échange deux positions sans modifier le tableau d’origine', () => {
    const xi = [joueur('a', 'D', 70), joueur('b', 'D', 68), joueur('c', 'D', 66)]
    const nouveau = echangerTitulaires(xi, 0, 2)
    expect(nouveau.map((j) => j.id)).toEqual(['c', 'b', 'a'])
    expect(xi.map((j) => j.id)).toEqual(['a', 'b', 'c']) // original intact
  })
})
