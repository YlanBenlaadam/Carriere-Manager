import { useEffect, useRef, useState } from 'react'

// Petit hook d'animation : fait défiler un nombre de `depart` vers `cible` en
// `duree` millisecondes, et renvoie la valeur ENTIÈRE à afficher à chaque image.
// Utilisé pour voir la réputation "grimper" (ou "descendre") jusqu'à sa vraie valeur.
//
// Détails :
//  - requestAnimationFrame : on recalcule la valeur à chaque rafraîchissement écran.
//  - easing "ease-out" : l'animation décélère sur la fin → rendu plus naturel.
//  - nettoyage (return du useEffect) : on annule l'animation si le composant
//    disparaît ou si les bornes changent, pour ne pas laisser tourner une boucle.
export function useCompteurAnime(depart: number, cible: number, duree = 800): number {
  const [valeur, setValeur] = useState(depart)
  const refAnim = useRef<number | undefined>(undefined)

  useEffect(() => {
    // Pas de mouvement à faire → on affiche directement la cible.
    if (depart === cible) {
      setValeur(cible)
      return
    }

    const debut = performance.now()

    function etape(maintenant: number) {
      // progression = fraction du temps écoulé, bornée à 1 (= fini).
      const progression = Math.min(1, (maintenant - debut) / duree)
      // ease-out cubique : vite au début, lent à la fin.
      const adouci = 1 - Math.pow(1 - progression, 3)
      setValeur(Math.round(depart + (cible - depart) * adouci))

      // Tant qu'on n'est pas arrivé, on programme l'image suivante.
      if (progression < 1) {
        refAnim.current = requestAnimationFrame(etape)
      }
    }

    refAnim.current = requestAnimationFrame(etape)

    return () => {
      if (refAnim.current !== undefined) {
        cancelAnimationFrame(refAnim.current)
      }
    }
  }, [depart, cible, duree])

  return valeur
}
