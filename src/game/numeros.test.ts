import { describe, it, expect } from 'vitest'
import { attribuerNumeros } from './numeros'
import type { Player, Poste, Statut } from './types'

// Fabrique un joueur minimal (seuls id / poste / niveau comptent ici).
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

// Effectif : 2 G, 6 D, 5 M, 4 A, niveaux décroissants par poste pour tester l'ordre.
function effectifType(): Player[] {
  const joueurs: Player[] = []
  joueurs.push(joueur('G1', 'G', 70), joueur('G2', 'G', 60))
  for (let i = 0; i < 6; i++) joueurs.push(joueur('D' + i, 'D', 80 - i)) // D0 = meilleur
  for (let i = 0; i < 5; i++) joueurs.push(joueur('M' + i, 'M', 85 - i)) // M0 = meilleur
  for (let i = 0; i < 4; i++) joueurs.push(joueur('A' + i, 'A', 82 - i)) // A0 = meilleur
  return joueurs
}

describe('attribuerNumeros', () => {
  it('donne le 1 au gardien', () => {
    const n = attribuerNumeros(effectifType())
    expect(n.get('G1')).toBe(1)
  })

  it('le meilleur joueur de chaque poste prend le 1er numéro de sa réserve', () => {
    const n = attribuerNumeros(effectifType())
    expect(n.get('D0')).toBe(2) // meilleur défenseur → 2
    expect(n.get('M0')).toBe(6) // meilleur milieu → 6
    expect(n.get('A0')).toBe(9) // meilleur attaquant → 9
  })

  it('aucun défenseur ne porte le 6', () => {
    const n = attribuerNumeros(effectifType())
    const numerosDef = effectifType()
      .filter((j) => j.poste === 'D')
      .map((j) => n.get(j.id))
    expect(numerosDef).not.toContain(6)
  })

  it('les milieux occupent 6, 8, 10', () => {
    const n = attribuerNumeros(effectifType())
    expect(n.get('M0')).toBe(6)
    expect(n.get('M1')).toBe(8)
    expect(n.get('M2')).toBe(10)
  })

  it('les attaquants occupent 9, 7, 11', () => {
    const n = attribuerNumeros(effectifType())
    expect(n.get('A0')).toBe(9)
    expect(n.get('A1')).toBe(7)
    expect(n.get('A2')).toBe(11)
  })

  it('les joueurs en trop reçoivent un numéro de remplacement (>= 12), sans doublon', () => {
    const n = attribuerNumeros(effectifType())
    // 4 défenseurs titulaires prennent 2-3-4-5 → les 2 suivants sont des remplaçants.
    expect(n.get('D4')!).toBeGreaterThanOrEqual(12)
    expect(n.get('D5')!).toBeGreaterThanOrEqual(12)
    expect(n.get('D4')).not.toBe(n.get('D5'))
  })

  it('aucun doublon sur tout l\'effectif', () => {
    const n = attribuerNumeros(effectifType())
    const tous = [...n.values()]
    const uniques = new Set(tous)
    expect(uniques.size).toBe(tous.length)
  })

  it('est déterministe : deux appels donnent les mêmes numéros', () => {
    const a = attribuerNumeros(effectifType())
    const b = attribuerNumeros(effectifType())
    for (const [id, num] of a) {
      expect(b.get(id)).toBe(num)
    }
  })
})
