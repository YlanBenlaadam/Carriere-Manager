import { useState } from 'react'
import { CLUBS } from '../data/clubs'
import { EFFECTIFS } from '../data/effectifs'
import { classementAvecResultatsJoueur, forceGlobale, faireBilan } from '../game/saison'
import { bonusPalmaresSaison } from '../game/surperformance'
import { nouvelleReputation } from '../game/carriere'
import { faireVieillirJoueur } from '../game/progression'
import { creerRng } from '../game/rng'
import { useCompteurAnime } from './useCompteurAnime'
import type { GameState, ResultatRencontre, Player, LigneClassement, Bilan, Trophee } from '../game/types'
import './EcranBilan.css'

// Ce qu'on calcule une fois pour l'affichage du bilan.
interface DonneesBilan {
  classement: LigneClassement[]
  bilan: Bilan
}

// Assemble le classement final (nos résultats + reste simulé) et le bilan du joueur.
function calculerBilanSaison(
  partie: GameState,
  resultatsSaison: ResultatRencontre[],
  tropheesSaison: Trophee[],
): DonneesBilan {
  const monClub = CLUBS.find((c) => c.id === partie.clubId)!
  const clubIds = CLUBS.filter((c) => c.championnat === monClub.championnat).map((c) => c.id) // tous les clubs du championnat de NOTRE club

  // Effectifs : NOTRE club = l'effectif (à jour) de la partie ; les autres = données.
  const effectifsParClub: Record<string, Player[]> = {}
  for (const id of clubIds) {
    if (id === partie.clubId) { // notre club = l'effectif actuel de la partie
      effectifsParClub[id] = partie.effectif //en gros on recupere l'effectif de la partie en cours (notre club) et pour les autres clubs on recupere les effectifs des données
    } else {
      effectifsParClub[id] = EFFECTIFS[id]
    }
  }

  // Graine stable pour que le bilan ne change pas à chaque re-render.
  const rng = creerRng(partie.seed + partie.saison * 1000)
  const classement = classementAvecResultatsJoueur(clubIds, partie.clubId, resultatsSaison, effectifsParClub, rng)

  // Force globale de chaque club → classement attendu (pour la surperformance).
  const forcesParClub: Record<string, number> = {}
  for (const id of clubIds) {
    forcesParClub[id] = forceGlobale(effectifsParClub[id])
  }

  const bilan = faireBilan(partie.clubId, classement, tropheesSaison, forcesParClub, partie.jauges, rng)
  return { classement, bilan }
}

// Écran de bilan de fin de saison. onTerminer est appelée au clic sur "Continuer",
// avec le bilan calculé (App s'en sert pour clôturer la saison).
export function EcranBilan({
  partie,
  resultatsSaison,
  tropheesSaison,
  onTerminer,
}: {
  partie: GameState
  resultatsSaison: ResultatRencontre[]
  tropheesSaison: Trophee[]
  onTerminer: (bilan: Bilan) => void
}) {
  // Calcul fait UNE fois au montage (initialiseur de useState).
  const [donnees] = useState(() => calculerBilanSaison(partie, resultatsSaison, tropheesSaison))
  const { classement, bilan } = donnees

  // Bonus de note dû aux coupes gagnées cette saison (pour l'afficher explicitement).
  const bonusCoupes = bonusPalmaresSaison(tropheesSaison)
  const bonusCoupesTexte = bonusCoupes.toFixed(1).replace('.', ',') // format FR "1,3"

  // Réputation : valeur AVANT (celle de la partie, pas encore clôturée) et APRÈS
  // (prévisualisée via la même fonction que terminerSaison → cohérence garantie).
  // Le compteur anime le chiffre de l'ancienne vers la nouvelle valeur.
  const reputAvant = partie.reputation
  const reputApres = nouvelleReputation(partie.reputation, bilan.note)
  const reputAffichee = useCompteurAnime(reputAvant, reputApres)
  const reputDelta = reputApres - reputAvant

  // Prévisualisation de l'évolution de l'effectif à l'intersaison. On applique la
  // MÊME fonction que terminerSaison (faireVieillirJoueur) → ce qu'on montre ici est
  // EXACTEMENT ce qui sera appliqué au clic sur "Continuer" (pas de divergence).
  // Pour chaque joueur : son niveau actuel, son niveau après vieillissement, le delta.
  // Trié par niveau décroissant (les cadres en premier), comme dans le hub.
  const progressionEffectif = [...partie.effectif]
    .sort((a, b) => b.niveau - a.niveau)
    .map((joueur) => {
      const apres = faireVieillirJoueur(joueur)
      return { joueur, niveauApres: apres.niveau, delta: apres.niveau - joueur.niveau }
    })

  // On n'affiche QUE les joueurs dont le niveau bouge (progression ou déclin) : on
  // masque ceux qui restent stables / sont déjà à leur plein potentiel, pour garder
  // la section courte et pertinente.
  const evoNotable = progressionEffectif.filter((p) => p.delta !== 0)

  // Nom lisible d'un club depuis son id.
  function nomDe(id: string): string {
    return CLUBS.find((c) => c.id === id)!.nom
  }

  // Couleur de la note : vert (excellent ≥ 7), jaune (moyen 5-6), rouge (raté < 5).
  let couleurNote = 'var(--danger)'
  if (bilan.note >= 7) {
    couleurNote = 'var(--accent)'
  } else if (bilan.note >= 5) {
    couleurNote = 'var(--or)'
  }

  return (
    <div className="bilan">
      <h1 className="bilan__titre">Bilan — Saison {partie.saison}</h1>

      {/* Mention "Champion" seulement si on finit 1er (rendu conditionnel &&). */}
      {bilan.rangReel === 1 && <p className="bilan__champion">🏆 Champion !</p>}

      {/* La note de la saison, bien mise en avant et colorée selon sa valeur. */}
      <div className="bilan__note">
        <span className="bilan__note-valeur" style={{ color: couleurNote }}>
          {bilan.note}
        </span>
        <span className="bilan__note-label">/ 10</span>
      </div>
      <p className="bilan__rangs">Classé {bilan.rangReel}ᵉ du championnat</p>

      {/* Transparence : si des coupes ont été gagnées, on affiche le bonus ajouté
          à la note (rendu conditionnel : seulement quand le bonus est > 0). */}
      {bonusCoupes > 0 && (
        <p className="bilan__bonus">🏆 dont +{bonusCoupesTexte} grâce aux coupes gagnées</p>
      )}

      {/* Réputation du coach : le chiffre s'anime de l'ancienne à la nouvelle valeur,
          avec le delta de la saison et une courte explication (sinon elle passe inaperçue). */}
      <div className="bilan__reput">
        <span className="bilan__reput-label">⭐ Réputation</span>
        <span className="bilan__reput-ligne">
          <span className="bilan__reput-valeur">{reputAffichee}</span>
          <span className="bilan__reput-max">/ 100</span>
          {reputDelta !== 0 && (
            <span
              className={
                'bilan__reput-delta ' +
                (reputDelta > 0 ? 'bilan__reput-delta--plus' : 'bilan__reput-delta--moins')
              }
            >
              {reputDelta > 0 ? '+' : ''}
              {reputDelta}
            </span>
          )}
        </span>
        <p className="bilan__reput-aide">
          Ta cote d'entraîneur — elle monte quand ta note dépasse 5,5, et attire de plus grands clubs.
        </p>
      </div>

      {/* Le classement final du championnat (notre ligne surlignée). */}
      <table className="classement">
        <thead>
          <tr>
            <th>#</th>
            <th className="classement__club">Club</th>
            <th>Pts</th>
            <th>Diff</th>
          </tr>
        </thead>
        <tbody>
          {classement.map((ligne, index) => {
            // On surligne la ligne de NOTRE club.
            let classeLigne = ''
            if (ligne.clubId === partie.clubId) {
              classeLigne = 'classement__nous'
            }
            const diff = (ligne.difference >= 0 ? '+' : '') + ligne.difference
            return (
              <tr key={ligne.clubId} className={classeLigne}>
                <td>{index + 1}</td>
                <td className="classement__club">{nomDe(ligne.clubId)}</td>
                <td>{ligne.points}</td>
                <td>{diff}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Évolution de l'effectif : aperçu de ce que l'intersaison va appliquer.
          On ne liste QUE les joueurs qui bougent (progression des jeunes vers leur
          potentiel, déclin des vétérans). L'âge affiché est celui de la saison
          PROCHAINE (âge + 1), pour coller au calcul qui fait évoluer le niveau. */}
      <h2 className="bilan__sous-titre">Évolution de l'effectif</h2>
      {evoNotable.length === 0 ? (
        <p className="bilan__evo-aide">
          Aucun joueur n'a progressé ni décliné cette saison.
        </p>
      ) : (
        <>
          <p className="bilan__evo-aide">
            À l'intersaison, ces joueurs évoluent (âge de la saison prochaine) :
          </p>
          <table className="effectif-evo">
            <thead>
              <tr>
                <th className="effectif-evo__nom-col">Joueur</th>
                <th>Âge</th>
                <th>Niveau</th>
                <th>Potentiel</th>
              </tr>
            </thead>
            <tbody>
              {evoNotable.map(({ joueur, niveauApres, delta }) => (
                <tr key={joueur.id}>
                  <td className="effectif-evo__nom-col">
                    <span className="effectif-evo__poste">{joueur.poste}</span> {joueur.prenom}{' '}
                    {joueur.nom}
                  </td>
                  <td>{joueur.age + 1}</td>
                  <td className="effectif-evo__niveau">
                    {joueur.niveau} → {niveauApres}
                    <span
                      className={
                        'effectif-evo__delta ' +
                        (delta > 0 ? 'effectif-evo__delta--plus' : 'effectif-evo__delta--moins')
                      }
                    >
                      {delta > 0 ? '+' : ''}
                      {delta}
                    </span>
                  </td>
                  <td className="effectif-evo__pot">{joueur.potentiel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <button type="button" className="bilan__continuer" onClick={() => onTerminer(bilan)}>
        Continuer
      </button>
    </div>
  )
}
