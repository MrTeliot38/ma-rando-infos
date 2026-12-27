// Moteur de calcul, à part de l'écran pour que la carte reste fluide. Il lit les chemins par carrés de 1°.
import * as M from './moteur.js'
import {bon, lire, longueur, ouvrir, taille} from './carres.js'

const BASE = new URL('chemins/', import.meta.url).href
const memoire = new Map(), manques = new Set()
let index = null, lu = 0, pret = null

const dire = m => postMessage(m)
class Impossible extends Error {}

const dater = (o, version) => new Response(o, {headers: {t: Date.now(), v: version}})
const MANQUE = 'Les chemins de cet endroit ne sont pas encore sur votre téléphone. Retrouvez du réseau, puis réessayez.'

/** Liste des carrés du serveur. La dernière connue suffit : un réseau trop faible ne doit pas retarder un calcul possible sans lui. */
async function lireIndex(neuf) {
  if (index && !neuf) return
  const c = await caches.open('chemins'), u = BASE + 'index.json', garde = await c.match(u)
  let t = !neuf && garde ? await garde.text() : null
  if (!t) {
    const r = await fetch(u, {cache: 'no-store'}).catch(() => null)
    if (!r?.ok) throw new Impossible(neuf ? MANQUE : 'Pas de réseau : le calcul a besoin d\'Internet la première fois dans une région.')
    t = await r.text(); await c.put(u, dater(t))
  }
  index = ouvrir(JSON.parse(t))
  lu = neuf || !garde ? Date.now() : +garde.headers.get('t')
}

const nomCarre = (la, lo) => { const n = (v, a, b) => v < 0 ? b + -v : a + v
  return n(Math.floor(lo / 5) * 5, 'E', 'W') + '_' + n(Math.floor(la / 5) * 5, 'N', 'S') }
/** Carrés de 1° qui couvrent des points, avec une marge en degrés. */
function carres(points, marge) {
  const las = points.map(p => p[0]), los = points.map(p => p[1]), r = new Set()
  for (let la = Math.floor(Math.min(...las) - marge); la <= Math.max(...las) + marge; la++)
    for (let lo = Math.floor(Math.min(...los) - marge); lo <= Math.max(...los) + marge; lo++) {
      const n = nomCarre(la, lo), k = ((lo % 5) + 5) % 5 * 5 + ((la % 5) + 5) % 5
      if (taille(index, n + '/' + k) > 0) r.add(n + '/' + k)
    }
  return r
}

/** Met ces carrés en mémoire, ou seulement sur le téléphone (garder = false). neuf : remplace ceux d'une autre version du serveur. */
async function charger(cles, garder = true, neuf = false) {
  const c = await caches.open('chemins'); let fait = 0
  for (const cle of cles) {
    fait++
    if (garder && memoire.has(cle)) continue
    const u = BASE + 'garde/' + cle, a = await c.match(u)
    let o = null
    if (!a || neuf && a.headers.get('v') !== index.version) {
      dire({etape: `Chemins du secteur, ${fait} sur ${cles.size ?? cles.length}, ${Math.round(taille(index, cle) / 1e6)} Mo…`})
      const r = await prendre(cle)
      if (r) { o = r; await c.put(u, dater(o, index.version)).catch(() => { throw new Impossible('Votre téléphone n\'a plus assez de place pour les chemins de cette région.') }); memoire.delete(cle) }
      else if (!a) throw new Impossible(MANQUE)
    } else if (!garder) continue
    if (garder) memoire.set(cle, o ?? new Uint8Array(await a.arrayBuffer()))
  }
  while (memoire.size > 9) memoire.delete(memoire.keys().next().value)
}
async function prendre(cle) {
  if (Date.now() - lu > 864e5) await lireIndex(true).catch(() => {})
  for (let essai = 0; essai < 2; essai++) {
    const r = await fetch(BASE + index.version + '/' + cle + '.bin').catch(() => null)
    // Introuvable : le serveur a changé de version depuis la dernière lecture de la liste.
    if (r?.status === 404) { await lireIndex(true); continue }
    const o = r?.ok ? new Uint8Array(await r.arrayBuffer().catch(() => [])) : null
    return o && bon(index, cle, o) ? o : null
  }
  return null
}

globalThis.cheminsTaille = n => longueur(index, n.slice(0, -4))
globalThis.cheminsLire = (n, pos, t, de, l) => lire(index, n.slice(0, -4), pos, t, de, l, (cle, voir) => { const o = memoire.get(cle); if (!o && !voir) manques.add(cle); return o })

const preparer = () => pret ??= Promise.all(['marche.brf', 'velo.brf', 'vehicule.brf', 'lookups.dat'].map(f => fetch(new URL('profils/' + f, import.meta.url)).then(r => r.text())))
  .then(t => M.preparer(...t)).catch(e => { pret = null; throw e })

const zone = (quoi, m) => quoi === 'propositions' || quoi === 'relier' ? [m.etapes, .02] : quoi === 'recalculer' ? [[m.position, m.trajet.points.at(-1)], .02] : quoi === 'boucles' ? [[m.depart], m.longueur / 2.5e5 + .01]
  : quoi === 'dessin' && m.action !== 'lire' && !(m.action === 'ajouter' && m.droit) ? [[...(m.trace.etapes ?? []), ...(m.point ? [m.point] : [])], .01] : null

async function demander(quoi, m) {
  await preparer()
  const z = zone(quoi, m)
  if (z || quoi === 'zone') await lireIndex(quoi === 'zone' && m.neuf)
  if (quoi === 'zone') {
    const l = [...carres(m.coins, 0)]
    if (!m.voir) { await charger(l, false, m.neuf); return {ok: 0} }
    // Seulement prévenir : la taille de ce qui n'est pas encore là.
    const c = await caches.open('chemins'); let s = 0
    for (const cle of l) if (!await c.match(BASE + 'garde/' + cle)) s += taille(index, cle)
    return {ok: s}
  }
  // Endroit inconnu de la liste gardée : elle a pu s'agrandir depuis.
  if (z?.[0].some(p => !carres([p], 0).size) && Date.now() - lu > 6e4) await lireIndex(true).catch(() => {})
  if (z?.[0].some(p => !carres([p], 0).size)) throw new Impossible("Le calcul de chemins couvre la France et ses abords. Cet endroit est en dehors, ou en mer.")
  for (let essai = 0; essai < 12; essai++) {
    manques.clear()
    if (z?.[0].length) await charger(carres(...z))
    const r = JSON.parse(M.demander(quoi, JSON.stringify(m)))
    if (!manques.size) return r
    await charger(new Set(manques))
  }
  return {erreur: 'Le trajet est trop long à calculer. Choisissez une arrivée plus proche.'}
}

let file = Promise.resolve()
onmessage = ({data: {id, quoi, m}}) => {
  file = file.then(async () => {
    let r
    try { r = await demander(quoi, m) } catch (e) { console.error(e); r = {erreur: e instanceof Impossible ? e.message : 'Ce calcul n\'a pas abouti. Réessayez.', detail: String(e)} }
    dire({id, r})
  })
}
