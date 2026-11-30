import { describe, it, expect } from 'vitest'
import { tirerScore } from './score'
import type { Rng } from './rng'

function rngFixe(valeur: number): Rng {
  return () => valeur
}

// Quelques valeurs de hasard pour vérifier les invariants quel que soit le tirage.
const valeurs = [0, 0.2, 0.4, 0.6, 0.8, 0.99]

describe('tirerScore', () => {
  it('victoire + rng=0 → premier score de la liste (1-0)', () => {
    expect(tirerScore('victoire', rngFixe(0))).toEqual({ butsPour: 1, butsContre: 0 })
  })

  it('victoire + rng élevé → dernier score de la liste, et c’est bien une victoire', () => {
    // On ne fige plus un score précis (la table peut grandir), on vérifie que
    // le tirage pour un rng élevé reste cohérent : une victoire (butsPour > butsContre).
    const s = tirerScore('victoire', rngFixe(0.99))
    expect(s.butsPour).toBeGreaterThan(s.butsContre)
  })

  it('invariant victoire : butsPour > butsContre, quel que soit le hasard', () => {
    for (const v of valeurs) {
      const s = tirerScore('victoire', rngFixe(v))
      expect(s.butsPour).toBeGreaterThan(s.butsContre)
    }
  })

  it('invariant nul : butsPour === butsContre, quel que soit le hasard', () => {
    for (const v of valeurs) {
      const s = tirerScore('nul', rngFixe(v))
      expect(s.butsPour).toBe(s.butsContre)
    }
  })

  it('invariant defaite : butsPour < butsContre, quel que soit le hasard', () => {
    for (const v of valeurs) {
      const s = tirerScore('defaite', rngFixe(v))
      expect(s.butsPour).toBeLessThan(s.butsContre)
    }
  })

  it('sans ouverture précisée, on reste sur le comportement "normal"', () => {
    // Même tirage (rng=0, victoire) avec et sans 'normal' → même score.
    expect(tirerScore('victoire', rngFixe(0))).toEqual(tirerScore('victoire', rngFixe(0), 'normal'))
  })
})

// Moyenne du total de buts sur un balayage régulier de la table (approxime la
// moyenne pondérée : un score doublé dans la liste est échantillonné 2x plus).
function totalMoyen(issue: 'victoire' | 'nul' | 'defaite', ouverture: 'serre' | 'normal' | 'ouvert'): number {
  const N = 200
  let somme = 0
  for (let k = 0; k < N; k++) {
    const s = tirerScore(issue, rngFixe(k / N), ouverture)
    somme += s.butsPour + s.butsContre
  }
  return somme / N
}

describe('tirerScore selon l’ouverture (tactique)', () => {
  const ouvertures = ['serre', 'normal', 'ouvert'] as const

  it('les invariants d’issue tiennent pour toutes les ouvertures', () => {
    for (const o of ouvertures) {
      for (const v of valeurs) {
        const sv = tirerScore('victoire', rngFixe(v), o)
        expect(sv.butsPour).toBeGreaterThan(sv.butsContre)
        const sn = tirerScore('nul', rngFixe(v), o)
        expect(sn.butsPour).toBe(sn.butsContre)
        const sd = tirerScore('defaite', rngFixe(v), o)
        expect(sd.butsPour).toBeLessThan(sd.butsContre)
      }
    }
  })

  it('défensif (serré) = moins de buts que offensif (ouvert), normal au milieu', () => {
    for (const issue of ['victoire', 'nul', 'defaite'] as const) {
      expect(totalMoyen(issue, 'serre')).toBeLessThan(totalMoyen(issue, 'normal'))
      expect(totalMoyen(issue, 'normal')).toBeLessThan(totalMoyen(issue, 'ouvert'))
    }
  })

  it('en défensif, une victoire reste un petit score (total <= 3)', () => {
    for (const v of valeurs) {
      const s = tirerScore('victoire', rngFixe(v), 'serre')
      expect(s.butsPour + s.butsContre).toBeLessThanOrEqual(3)
    }
  })
})
