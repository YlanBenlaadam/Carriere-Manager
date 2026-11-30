import { useState } from 'react'
import { CLUBS } from '../data/clubs'
import { EFFECTIFS } from '../data/effectifs'
import { CHOIX } from '../data/choix'
import { meilleurOnze } from '../game/compo'
import { calculerForces } from '../game/force'
import { calculerPronostic } from '../game/pronostic'
import { jouerMatchAvecOption } from '../game/match'
import { raconterMatch } from '../game/recit'
import { choixEligibles, tirerChoix, appliquerEffetsJauges, appliquerVariance } from '../game/choix'
import { appliquerResultatAuxJauges } from '../game/jauges'
import { creerRng } from '../game/rng'
import { attribuerNumeros } from '../game/numeros'
import { Drapeau, pelouseDuPays } from './Drapeau'
import {
  FORMATIONS,
  EFFETS_TACTIQUE,
  composerFormation,
  formationJouable,
  colonnesFormation,
  forcesApresTactique,
} from '../game/formations'
import type {
  GameState,
  Jauges,
  Option,
  Issue,
  MatchResult,
  Club,
  Player,
  Poste,
  Choice,
  ResultatRencontre,
  Finale,
  Formation,
  CategorieTactique,
} from '../game/types'
import './EcranMatch.css'

// Les 3 familles tactiques, pour l'affichage (libellé lisible + la clé interne).
const CATEGORIES: { cle: CategorieTactique; nom: string }[] = [
  { cle: 'defensive', nom: 'Défensive' },
  { cle: 'equilibre', nom: 'Équilibrée' },
  { cle: 'offensif', nom: 'Offensive' },
]

// Formation sélectionnée par défaut au chargement : le 4-4-2 équilibré (neutre).
const FORMATION_DEFAUT = FORMATIONS.find((f) => f.id === '442')!

// Tout ce qu'on prépare AVANT que le joueur décide (calculé une seule fois).
// Le XI et le pronostic NE sont plus ici : ils dépendent de la formation choisie,
// donc on les recalcule à chaque sélection (plus bas, dans le composant).
interface SetupMatch {
  adversaire: Club
  titulairesAdverses: Player[]
  choix: Choice | undefined // le choix proposé (undefined si aucun éligible)
}

// Ce qu'on affiche APRÈS le coup d'envoi.
interface Resolution {
  resultat: MatchResult
  recit: string
  nouvellesJauges: Jauges
  rencontre: ResultatRencontre // notre résultat, pour le classement de fin de saison
  gagne: boolean // a-t-on gagné ? (en finale, inclut la séance de tirs au but)
  tirsAuBut: boolean // la finale s'est-elle décidée aux tirs au but (match nul) ?
  nosTitulaires: Player[] // le XI qui a réellement joué (selon la formation choisie)
  formation: Formation // la formation jouée (pour replacer les joueurs sur le terrain)
}

// Prépare le match de la JOURNÉE : adversaire, son XI, et le choix proposé.
// La graine dépend de la saison ET de la journée → match stable au re-render.
// On détermine l'indice de l'adversaire selon la journée.
// On retire 1 car les indices du tableau commencent à 0.
// Le modulo (%) permet de recommencer au début du tableau
// lorsqu'on a parcouru tous les adversaires possibles.
// On récupère ensuite l'adversaire à cet indice.
// Exemple avec 3 adversaires : [PSG, OM, Lyon]
// Journée 1 : (1-1) % 3 = 0 → PSG
// Journée 2 : (2-1) % 3 = 1 → OM
// Journée 3 : (3-1) % 3 = 2 → Lyon
// Journée 4 : (4-1) % 3 = 0 → PSG (on recommence au début)
// Ainsi, les adversaires sont sélectionnés dans l'ordre et le cycle se répète.
function preparerMatch(partie: GameState, journee: number, adversaireImpose?: string): SetupMatch {
  const rng = creerRng(partie.seed + partie.saison * 100 + journee)
  const monClub = CLUBS.find((c) => c.id === partie.clubId)!

  // Adversaire : imposé (finale) ou tiré de la liste du championnat selon la journée.
  let adversaire: Club
  if (adversaireImpose !== undefined) {
    adversaire = CLUBS.find((c) => c.id === adversaireImpose)!
  } else {
    const adversairesPossibles = CLUBS.filter(
      (c) => c.championnat === monClub.championnat && c.id !== partie.clubId,
    )
    const indexAdversaire = (journee - 1) % adversairesPossibles.length
    adversaire = adversairesPossibles[indexAdversaire]
  }

  // L'adversaire aligne son meilleur XI (on ne gère pas sa tactique).
  const titulairesAdverses = meilleurOnze(EFFECTIFS[adversaire.id])

  // Choix : on filtre les choix éligibles pour l'état actuel, puis on en tire un.
  const eligibles = choixEligibles(CHOIX, partie)
  const choix = tirerChoix(eligibles, rng)

  return { adversaire, titulairesAdverses, choix }
}

// Transforme une probabilité (0-1) en pourcentage entier affichable (ex. 0.42 → "42%").
function pourcent(p: number): string {
  return Math.round(p * 100) + '%'
}

// Renvoie 0 si la valeur est absente (undefined) — pour les buts/passes d'un joueur.
function ouZero(valeur: number | undefined): number {
  if (valeur === undefined) {
    return 0
  }
  return valeur
}

// Un joueur dessiné SUR la pelouse : pastille ronde aux couleurs du club (numéro
// dedans), nom dessous. Badges ⚽/👟 si > 0 (après match). `niveau` (optionnel) =
// affiché à la place des badges dans la PRÉVISUALISATION d'avant-match.
function JoueurSurTerrain({
  numero,
  joueur,
  buts,
  passes,
  couleur,
  bordure,
  niveau,
}: {
  numero: number
  joueur: Player
  buts: number
  passes: number
  couleur: string // couleur principale du club
  bordure: string // couleur secondaire du club
  niveau?: number // si fourni (preview) → on affiche "Niv X" sous le nom
}) {
  return (
    <div className="joueur-terrain">
      <span
        className="joueur-terrain__pastille"
        style={{ background: couleur, borderColor: bordure }}
      >
        {numero}
        {buts > 0 && <span className="badge badge--but">⚽{buts}</span>}
        {passes > 0 && <span className="badge badge--passe">👟{passes}</span>}
      </span>
      <span className="joueur-terrain__nom">
        {numero}. {joueur.nom}
      </span>
      {niveau !== undefined && <span className="joueur-terrain__niveau">Niv {niveau}</span>}
    </div>
  )
}

export function EcranMatch({
  partie,
  journee,
  finale,
  onContinuer,
}: {
  partie: GameState
  journee: number
  finale?: Finale
  onContinuer: (nouvellesJauges: Jauges, rencontre: ResultatRencontre, gagne: boolean) => void
}) {
  /*
    if (finale != null) {
      adversaireImpose = finale.adversaireId;
    }else {
      adversaireImpose = null;
    }*/
  const adversaireImpose = finale !== undefined ? finale.adversaireId : undefined
  const theme = finale !== undefined ? finale.competition : 'championnat'
  const classeRacine = 'match match--' + theme

  // Préparation faite UNE fois (adversaire + son XI + le choix proposé).
  const [setup] = useState(() => preparerMatch(partie, journee, adversaireImpose))
  const [resolution, setResolution] = useState<Resolution | undefined>(undefined)
  /*
    useState<Formation> : crée un état React qui contient une valeur de type Formation.
    FORMATION_DEFAUT : valeur initiale, ici la formation 4-4-2.
    formationSel : variable qui contient la formation actuellement sélectionnée.
    setFormationSel : fonction qui permet de modifier cette formation et de demander à React de réactualiser l'affichage.
    La sconde ligne fonctionne pareil (meme logique)
 */ 
  const [formationSel, setFormationSel] = useState<Formation>(FORMATION_DEFAUT)
  const [optionSel, setOptionSel] = useState<Option | undefined>(undefined)

  const monClub = CLUBS.find((c) => c.id === partie.clubId)!

  // Numéros de maillot FIXES : calculés une fois sur TOUT l'effectif (et pas sur
  // l'ordre de la compo) → chaque joueur garde son numéro quelle que soit la
  // formation. On les prépare pour nous ET pour l'adversaire (une table id → numéro).
  const nosNumeros = attribuerNumeros(partie.effectif)
  const numerosAdverse = attribuerNumeros(EFFECTIFS[setup.adversaire.id])

  // Finale de coupe nationale ? (drapeau + pelouse aux couleurs du pays)
  const estCoupeNationale = finale !== undefined && finale.competition === 'coupe_nationale'
  const banniereCompet =
    finale !== undefined ? (
      <p className="match__competition">
        {estCoupeNationale && <Drapeau championnat={monClub.championnat} />}
        {finale.titre}
      </p>
    ) : null
  let stylePelouse: { background: string } | undefined = undefined
  if (estCoupeNationale) {
    const fond = pelouseDuPays(monClub.championnat)
    if (fond !== undefined) {
      stylePelouse = { background: fond }
    }
  }

  // --- Dérivés de la FORMATION choisie (recalculés quand on change de tactique). ---
  // Notre XI composé selon la formation, nos forces APRÈS le modificateur de catégorie,
  // le pronostic (forces + variance de la tactique) et la "Force équipe" affichée.
  const nosTitulaires = composerFormation(partie.effectif, formationSel)
  const forcesAdverse = calculerForces(setup.titulairesAdverses)
  const nosForces = forcesApresTactique(nosTitulaires, formationSel.categorie)
  let pronostic = calculerPronostic(nosForces, forcesAdverse)
  const varianceTactique = EFFETS_TACTIQUE[formationSel.categorie].effetsVariance
  if (varianceTactique !== undefined) {
    pronostic = appliquerVariance(pronostic, varianceTactique)
  }
  // affichera la force de notre equipe a chaque fois qu'on selectionne une compo
  const forceGlobale = Math.round((nosForces.attaque + nosForces.defense) / 2)

  // Joue le match avec l'option choisie + la tactique, puis calcule récit et jauges.
  function jouer(option: Option | undefined) {
    const rng = creerRng(partie.seed + partie.saison * 100 + journee + 777)
    const resultat = jouerMatchAvecOption(
      nosTitulaires,
      setup.titulairesAdverses,
      option,
      rng,
      EFFETS_TACTIQUE[formationSel.categorie],
    )
    const recit = raconterMatch(resultat, nosTitulaires, option)

    let issue: Issue = 'nul'
    if (resultat.butsPour > resultat.butsContre) {
      issue = 'victoire'
    } else if (resultat.butsPour < resultat.butsContre) {
      issue = 'defaite'
    }

    let nouvellesJauges = appliquerResultatAuxJauges(partie.jauges, issue)
    if (option !== undefined && option.effetsJauges !== undefined) {
      nouvellesJauges = appliquerEffetsJauges(nouvellesJauges, option.effetsJauges)
    }

    const rencontre: ResultatRencontre = {
      domicile: partie.clubId,
      exterieur: setup.adversaire.id,
      butsDomicile: resultat.butsPour,
      butsExterieur: resultat.butsContre,
    }

    // En FINALE, un nul se décide aux tirs au but (tirage seedé 50/50).
    let gagne = resultat.butsPour > resultat.butsContre
    let tirsAuBut = false
    const nul = resultat.butsPour === resultat.butsContre
    if (finale !== undefined && nul) {
      tirsAuBut = true
      gagne = rng() < 0.5
    }

    setResolution({
      resultat,
      recit,
      nouvellesJauges,
      rencontre,
      gagne,
      tirsAuBut,
      nosTitulaires,
      formation: formationSel,
    })
  }

  // ---- Affichage APRÈS le match ----
  if (resolution !== undefined) {
    const { resultat, recit } = resolution

    // Nos colonnes = la forme de la formation jouée ; l'adversaire reste par poste.
    const nosColonnes = colonnesFormation(resolution.nosTitulaires, resolution.formation)
    // Adversaire : on associe à chaque joueur son numéro de maillot fixe.
    const adv = setup.titulairesAdverses.map((joueur) => ({
      joueur,
      numero: numerosAdverse.get(joueur.id)!,
    }))

    // Une colonne (ligne du terrain) de l'adversaire, filtrée par poste.
    function rangeeAdverse(poste: Poste) {
      const couleurs = setup.adversaire.couleurs
      return (
        <div className="terrain__ligne">
          {adv
            .filter((n) => n.joueur.poste === poste)
            .map((n) => (
              <JoueurSurTerrain
                key={'a-' + n.joueur.id}
                numero={n.numero}
                joueur={n.joueur}
                buts={0}
                passes={0}
                couleur={couleurs.principale}
                bordure={couleurs.secondaire}
              />
            ))}
        </div>
      )
    }

    return (
      <div className={classeRacine}>
        {banniereCompet}
        <p className="match__fin">Fin du match</p>
        <h1 className="match__score">
          {resultat.butsPour} – {resultat.butsContre}
        </h1>
        <p className="match__affiche">
          {monClub.nom} vs {setup.adversaire.nom}
        </p>

        {resolution.tirsAuBut && (
          <p className="match__tab">Tirs au but — {resolution.gagne ? 'Victoire !' : 'Défaite'}</p>
        )}

        {/* La pelouse : NOTRE équipe placée selon la formation jouée (colonnes), la
            ligne médiane, puis l'adversaire par poste. */}
        <div className="terrain" style={stylePelouse}>
          {nosColonnes.map((colonne, ci) => (
            <div className="terrain__ligne" key={'nc' + ci}>
              {colonne.map((joueur) => (
                <JoueurSurTerrain
                  key={'n-' + joueur.id}
                  numero={nosNumeros.get(joueur.id)!}
                  joueur={joueur}
                  buts={ouZero(resultat.buteurs[joueur.id])}
                  passes={ouZero(resultat.passeurs[joueur.id])}
                  couleur={monClub.couleurs.principale}
                  bordure={monClub.couleurs.secondaire}
                />
              ))}
            </div>
          ))}
          <div className="terrain__centre"></div>
          {rangeeAdverse('A')}
          {rangeeAdverse('M')}
          {rangeeAdverse('D')}
          {rangeeAdverse('G')}
        </div>

        <p className="match__recit">{recit}</p>

        <h2 className="match__sous-titre">Notes des joueurs</h2>
        <table className="tableau-notes">
          <thead>
            <tr>
              <th className="tableau-notes__nom">Joueur</th>
              <th>Buts</th>
              <th>Passes</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {resolution.nosTitulaires.map((joueur) => (
              <tr key={joueur.id}>
                <td className="tableau-notes__nom">
                  {joueur.prenom} {joueur.nom}
                </td>
                <td>{ouZero(resultat.buteurs[joueur.id])}</td>
                <td>{ouZero(resultat.passeurs[joueur.id])}</td>
                <td className="tableau-notes__note">{resultat.notes[joueur.id]}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <button
          type="button"
          className="match__continuer"
          onClick={() =>
            onContinuer(resolution.nouvellesJauges, resolution.rencontre, resolution.gagne)
          }
        >
          Continuer
        </button>
      </div>
    )
  }

  // ---- Affichage AVANT le match : pronostic + choix + tactique + preview ----
  // Coup d'envoi bloqué tant qu'un choix proposé n'a pas été tranché.
  const choixAFaire = setup.choix !== undefined && optionSel === undefined

  return (
    <div className={classeRacine}>
      {banniereCompet}
      <p className="match__affiche">
        {monClub.nom} <span className="match__vs">vs</span> {setup.adversaire.nom}
      </p>

      {/* Pronostic (il reflète la formation choisie). */}
      <div className="prono">
        <div className="prono__barre">
          <div className="prono__seg prono__seg--v" style={{ width: pourcent(pronostic.victoire) }}></div>
          <div className="prono__seg prono__seg--n" style={{ width: pourcent(pronostic.nul) }}></div>
          <div className="prono__seg prono__seg--d" style={{ width: pourcent(pronostic.defaite) }}></div>
        </div>
        <div className="prono__legende">
          <span>Victoire {pourcent(pronostic.victoire)}</span>
          <span>Nul {pourcent(pronostic.nul)}</span>
          <span>Défaite {pourcent(pronostic.defaite)}</span>
        </div>
      </div>

      {/* Le choix (question) : options SÉLECTIONNABLES (on ne joue plus au clic). */}
      {setup.choix !== undefined && (
        <div className="choix">
          <h2 className="choix__texte">{setup.choix.texte}</h2>
          <div className="choix__options">
            {setup.choix.options.map((option, index) => {
              const active = optionSel === option
              return (
                <button
                  type="button"
                  key={index}
                  className={'choix__option' + (active ? ' choix__option--active' : '')}
                  onClick={() => setOptionSel(option)}
                >
                  {option.texte}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Point tactique : 3 familles, chacune avec ses formations. Une formation
          non jouable (pas assez de joueurs aptes à un poste) est désactivée. */}
      <section className="tactique">
        <h2 className="tactique__titre">Point tactique</h2>
        {CATEGORIES.map((cat) => (
          <div className="tactique__cat" key={cat.cle}>
            <h3 className="tactique__cat-nom">{cat.nom}</h3>
            <div className="tactique__formations">
              {/* 
                ON parcourt chaque formation de la categorie corrspondante (def...) avec f
                On verifie si la formation est jouable (boolen)
                La formation active est celle selectionner donc de base le 442, sinon celle passer en parametre de setFormation()
                Chaque formation est representer par un bouton ou on affiche son nom
                Si la formation est cliquer onClick -> on appelle setFormation qui met a jour l'attribut formationSel et 
                et donc qu'on affiche la nouvelle formation selectionner dns le cas ou jouable = false, on peut pas la selectionner
                active = true <=> la formation actuelement parcourut est la selectionner ducoup sa applique le css qui va colorer le bouton
                                  pour montrer qu'il est selectionner
                active = false <=> la formation actuellement parcourut n'a pas ete selectionner on affiche juste son bouton avec le css de base
                Ducoup a chaque clique quand setFormation maj l'attribut React reexecute la fonction du composant donc celle du .map
                et c'est la que active se maj et que le css ducoup re affiche le bon btn selectionner 

              
              */}
              {FORMATIONS.filter((f) => f.categorie === cat.cle).map((f) => {
                const jouable = formationJouable(partie.effectif, f)
                const active = f.id === formationSel.id
                return (
                  <button
                    type="button"
                    key={f.id}
                    disabled={!jouable}
                    className={'tactique__formation' + (active ? ' tactique__formation--active' : '')}
                    onClick={() => setFormationSel(f)}
                  >
                    {f.nom}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </section>

      {/* Prévisualisation : la compo placée + la Force équipe (change selon la formation). */}
      <section className="preview">
        <div className="preview__entete">
          <h3 className="preview__titre">{formationSel.nom}</h3>
          <div className="preview__force">
            <span className="preview__force-valeur">{forceGlobale}</span>
            <span className="preview__force-label">Force équipe</span>
            <span className="preview__force-detail">
              ATT {Math.round(nosForces.attaque)} · DEF {Math.round(nosForces.defense)}
            </span>
          </div>
        </div>
        <div className="terrain terrain--preview">
          {colonnesFormation(nosTitulaires, formationSel).map((colonne, ci) => (
            <div className="terrain__ligne" key={'pc' + ci}>
              {colonne.map((joueur) => (
                <JoueurSurTerrain
                  key={'p-' + joueur.id}
                  numero={nosNumeros.get(joueur.id)!}
                  joueur={joueur}
                  buts={0}
                  passes={0}
                  niveau={joueur.niveau}
                  couleur={monClub.couleurs.principale}
                  bordure={monClub.couleurs.secondaire}
                />
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Coup d'envoi : joue avec la formation + l'option sélectionnées. */}
      <button type="button" className="match__continuer" disabled={choixAFaire} onClick={() => jouer(optionSel)}>
        Coup d'envoi
      </button>
    </div>
  )
}
