// Morceaux de carte : d'abord ceux gardés sur le téléphone, sinon Internet.
import {lire, ecrire} from './donnees.js'
export const zones = {liste: []}
export const RECENTE = 7 * 864e5
let osm
const modele = () => osm ??= fetch('https://tiles.openfreemap.org/planet').then(r => r.json()).then(o => o.tiles[0]).catch(e => { osm = null; throw e })
async function adresse(f, z, x, y) {
  if (f === 'ign') return `https://data.geopf.fr/tms/1.0.0/PLAN.IGN/${z}/${x}/${y}.pbf`
  if (f === 'courbes') return `https://data.geopf.fr/tms/1.0.0/ISOHYPSE/${z}/${x}/${y}.pbf`
  return (await modele()).replace('{z}', z).replace('{x}', x).replace('{y}', y)
}
async function chercher(f, z, x, y, signal) {
  const r = await fetch(await adresse(f, z, x, y), {signal})
  // Une tuile qui n'existe pas (mer, étranger) est une tuile vide, pas une erreur.
  if (r.status === 404 || r.status === 204) return new ArrayBuffer(0)
  if (!r.ok) throw new Error('Réponse ' + r.status)
  return r.arrayBuffer()
}
export async function tuile({url}, {signal}) {
  const [f, z, x, y] = url.slice(4).split('/')
  if (zones.liste.length) { const t = await lire(`c:${f === 'lieux' ? 'osm' : f}/${z}/${x}/${y}`).catch(() => null); if (t) return {data: t.d} }
  return {data: await chercher(f, z, x, y, signal)}
}

const plages = {ign: [6, 16], courbes: [10, 15], lieux: [14, 14], osm: [0, 14]}
export const complets = f => [...f, 'courbes', ...f.includes('osm') ? [] : ['lieux']]
export const boite = ([la, lo], km) => { const dy = km / 111.2, dx = dy / Math.cos(la * Math.PI / 180); return [lo - dx, la - dy, lo + dx, la + dy] }
const numero = (la, lo, z) => { const n = 2 ** z, b = v => Math.max(0, Math.min(n - 1, Math.floor(v))); return [b((lo + 180) / 360 * n), b((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n)] }
export function cles(b, fonds) {
  const r = []
  for (const f of fonds) for (let z = plages[f][0]; z <= plages[f][1]; z++) {
    const [x0, y0] = numero(b[3], b[0], z), [x1, y1] = numero(b[1], b[2], z)
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) r.push(`${f === 'lieux' ? 'osm' : f}/${z}/${x}/${y}`)
  }
  return r
}
// Taille moyenne d'un morceau, en Ko (mesurée sur cinq endroits de France en décembre 2026), pour prévenir avant de télécharger.
const KO = {ign: {6: 27, 7: 114, 8: 47, 9: 15, 10: 173, 11: 59, 12: 56, 13: 93, 14: 38, 15: 9, 16: 5}, osm: {6: 283, 7: 310, 8: 278, 9: 227, 10: 124, 11: 59, 12: 35, 13: 23, 14: 23}, courbes: {14: 25, 15: 8}}
export const estimation = l => l.reduce((s, k) => { const [f, z] = k.split('/'); return s + (KO[f][z] ?? 0) * 1000 }, 0)
/** Reprise possible : un morceau de moins d'une semaine n'est pas redemandé, et rien n'est effacé avant l'arrivée du nouveau. */
export async function telecharger(l, avancer, signal) {
  let faites = 0, total = 0
  // Quatre à la fois au plus chez OpenFreeMap : c'est sa règle d'usage.
  const osm = l.filter(k => k.startsWith('osm/')), ign = l.filter(k => !k.startsWith('osm/'))
  await Promise.all([osm, osm, osm, osm, ign, ign, ign, ign, ign, ign, ign, ign].map(async file => {
    while (file.length) {
      const k = 'c:' + file.shift(), a = await lire(k); let d = a?.d
      if (!a || a.t < Date.now() - RECENTE) {
        for (let e = 0; ; e++) try { d = await chercher(...k.slice(2).split('/'), signal); break } catch (x) { if (signal.aborted || e === 3) throw x; await new Promise(o => setTimeout(o, 700 * (e + 1) ** 2)) }
        if (!d.byteLength && a?.d.byteLength) d = a.d
        await ecrire({[k]: {d, t: Date.now()}})
      }
      signal.throwIfAborted(); total += d.byteLength; avancer(++faites, l.length, total)
    }
  }))
  return total
}
export async function supprimer(z) {
  const garde = new Set(zones.liste.filter(a => a.id !== z.id).flatMap(a => cles(a.b, a.fonds)))
  const o = {}; for (const k of cles(z.b, z.fonds)) if (!garde.has(k)) o['c:' + k] = undefined
  zones.liste = zones.liste.filter(a => a.id !== z.id)
  await ecrire({...o, zones: zones.liste})
}
