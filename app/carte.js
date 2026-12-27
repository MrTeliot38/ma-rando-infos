// La carte et ce qu'on dessine dessus.
import * as ml from './lib/maplibre-gl.mjs'
import {FILTRE, IMAGE, LIEUX, NOM, ORDRE, pastille} from './lieux.js'
import {tuile} from './horsligne.js'
ml.setWorkerUrl(new URL('lib/maplibre-gl-worker.mjs', import.meta.url).href)
ml.addProtocol('t', tuile)
const ICI = new URL('.', import.meta.url).href
export let carte
let sombre, lieux = true
const donnees = {}
const vide = {type: 'FeatureCollection', features: []}
export const lonlat = p => [p[1], p[0]]

const styles = {}
async function style(fond, nuit) {
  const n = fond + (nuit ? '-sombre' : '')
  styles[n] ??= await (await fetch(`cartes/${n}.json`)).text()
  return JSON.parse(styles[n].replaceAll('asset://cartes/', ICI + 'cartes/').replaceAll('https://tuiles.appli/', 't://'))
}
export async function creer(vue, fond, nuit, montrerLieux) {
  sombre = nuit; lieux = montrerLieux
  carte = new ml.Map({container: 'carte', style: await style(fond, nuit), center: vue.c, zoom: vue.z, maxZoom: 18.5, attributionControl: false, dragRotate: true, pitchWithRotate: false, maxPitch: 60, fadeDuration: 150})
  carte.addControl(new ml.ScaleControl({maxWidth: 90}), 'bottom-left')
  carte.addControl(new ml.AttributionControl({compact: true}), 'bottom-left')
  carte.on('style.load', habiller)
  carte.on('error', e => console.warn('carte', e.error?.message))
  return carte
}
export async function changer(fond, nuit) { sombre = nuit; carte.setStyle(await style(fond, nuit), {diff: false}) }
export function voirLieux(oui) { lieux = oui; if (carte.getLayer('lieux')) carte.setLayoutProperty('lieux', 'visibility', oui ? 'visible' : 'none') }

function habiller() {
  const s = carte, police = s.getStyle().metadata?.['carte:police'] ?? 'Noto Sans Regular', bord = sombre ? '#101512' : '#ffffff', trajet = sombre ? '#7ab8ff' : '#0b57d0'
  for (const n of ['trajets', 'trace', 'reperes', 'cible', 'etapes', 'retour', 'doigt']) s.addSource(n, {type: 'geojson', data: donnees[n] ?? vide})
  const genre = g => ['==', ['get', 'genre'], g]
  const trait = (id, source, c, l, filter, autre) => s.addLayer({id, type: 'line', source, ...filter && {filter}, layout: {'line-cap': 'round', 'line-join': 'round'},
    paint: {'line-color': c, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, l * .6, 15, l, 18, l * 1.6], ...autre}})
  trait('autre-bord', 'trajets', bord, 8, genre('autre')); trait('autre', 'trajets', sombre ? '#93a1af' : '#7a8794', 5, genre('autre'))
  trait('trace-bord', 'trace', bord, 6); trait('trace', 'trace', sombre ? '#f5a524' : '#d97706', 3.5)
  trait('choisi-bord', 'trajets', bord, 11, genre('choisi')); trait('choisi', 'trajets', trajet, 7, genre('choisi'))
  trait('retour', 'retour', sombre ? '#ff8a80' : '#c62828', 4, null, {'line-dasharray': [1.2, 1.6]})
  for (const t in LIEUX) if (!s.hasImage(t)) s.addImage(t, pastille(t), {pixelRatio: 3})
  s.addLayer({id: 'lieux', type: 'symbol', source: s.getSource('lieux') ? 'lieux' : 'openmaptiles', 'source-layer': 'poi', minzoom: 14, filter: FILTRE,
    layout: {visibility: lieux ? 'visible' : 'none', 'icon-image': IMAGE, 'icon-size': ['interpolate', ['linear'], ['zoom'], 14, .75, 16, 1], 'icon-padding': 6, 'symbol-sort-key': ORDRE,
      'text-field': NOM, 'text-font': [police], 'text-size': 12, 'text-optional': true, 'text-anchor': 'top', 'text-offset': [0, 1]},
    paint: {'text-color': sombre ? '#d9e4dc' : '#26352b', 'text-halo-color': bord, 'text-halo-width': 1.4}})
  s.addLayer({id: 'reperes-nom', type: 'symbol', source: 'reperes', layout: {'text-field': ['get', 'nom'], 'text-font': [police], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, .9]},
    paint: {'text-color': sombre ? '#ffd9c2' : '#3b1f0b', 'text-halo-color': bord, 'text-halo-width': 1.6}})
  // Repères et étapes sont des ronds, pas des symboles : ils restent visibles quoi qu'il arrive.
  const rond = (id, source, r, c, l = 0, bordure = '#ffffff') => s.addLayer({id, type: 'circle', source, paint: {'circle-radius': r, 'circle-color': c, 'circle-stroke-width': l, 'circle-stroke-color': bordure}})
  rond('reperes', 'reperes', 8, '#c2410c', 3)
  rond('etapes', 'etapes', ['case', ['get', 'choisie'], 11, 8], ['case', ['get', 'choisie'], '#c2410c', ['get', 'bout'], '#ffffff', trajet], 3.5, ['case', ['all', ['get', 'bout'], ['!', ['get', 'choisie']]], trajet, '#ffffff'])
  rond('cible-fond', 'cible', 13, trajet, 3); rond('cible', 'cible', 5, '#ffffff')
  rond('doigt', 'doigt', 9, '#c2410c', 4)
}
const poser = (n, features) => { donnees[n] = {type: 'FeatureCollection', features}; carte.getSource(n)?.setData(donnees[n]) }
const point = (p, properties = {}) => ({type: 'Feature', properties, geometry: {type: 'Point', coordinates: lonlat(p)}})
const ligne = (l, properties = {}) => ({type: 'Feature', properties, geometry: {type: 'LineString', coordinates: l.map(lonlat)}})
export const dessiner = {
  trajets: (l, k) => poser('trajets', l.filter(t => t.points.length > 1).map((t, i) => ligne(t.points, {genre: i === k ? 'choisi' : 'autre', n: i})).sort((a, b) => (a.properties.n === k) - (b.properties.n === k))),
  trace: p => poser('trace', p.length > 1 ? [ligne(p)] : []),
  reperes: l => poser('reperes', l.map(r => point([r.lat, r.lon], {id: r.id, nom: r.nom}))),
  cible: p => poser('cible', p ? [point(p)] : []),
  doigt: p => poser('doigt', p ? [point(p)] : []),
  retour: (a, b) => poser('retour', a && b ? [ligne([a, b])] : []),
  etapes: (l, k) => poser('etapes', l.map((p, i) => point(p, {bout: i === 0 || i === l.length - 1, choisie: i === k})))}

// --- Position et caméra ---
let moi
export function montrerMoi(p, capMoi) {
  if (!moi) {
    const e = document.createElement('div'); e.className = 'moi'; e.innerHTML = '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="29" fill="#0b57d0" opacity=".16"/><circle cx="30" cy="30" r="18" fill="#fff"/><circle class="rond" cx="30" cy="30" r="11" fill="#0b57d0"/><path class="pointe" d="M30 15l10 27-10-6-10 6z" fill="#0b57d0"/></svg>'
    moi = new ml.Marker({element: e, rotationAlignment: 'map', pitchAlignment: 'map'}).setLngLat(lonlat(p)).addTo(carte)
  }
  moi.setLngLat(lonlat(p)); moi.getElement().classList.toggle('sans', capMoi == null)
  if (capMoi != null) moi.setRotation(capMoi)
}
const bas = () => Math.min(document.getElementById('panneau').offsetHeight, innerHeight * .6)
const cote = () => innerWidth > innerHeight && innerHeight < 500
const marges = () => cote() ? {top: 40, bottom: 40, left: innerWidth * .46 + 30, right: 80} : {top: 120, bottom: bas() + 65, left: 40, right: 70}
export function cadrer(points) {
  const b = new ml.LngLatBounds(); for (const p of points) b.extend(lonlat(p))
  carte.fitBounds(b, {padding: marges(), maxZoom: 16, pitch: 0, bearing: 0, duration: 700})
}
export const aller = (p, zoom) => { const m = marges(); carte.easeTo({center: lonlat(p), zoom: zoom ?? carte.getZoom(), offset: [(m.left - m.right) / 2, (m.top - m.bottom) / 2], duration: 600}) }
/** Le chemin devant soi : carte inclinée, tournée dans le sens de la marche. */
export const suivre = (p, capMoi, guide, rapide) => carte.easeTo({center: lonlat(p), duration: 900, easing: t => t,
  ...guide ? {bearing: capMoi ?? carte.getBearing(), pitch: 50, zoom: rapide ? 15.5 : Math.max(16, Math.min(17.5, carte.getZoom())), offset: cote() ? [innerWidth * .23, innerHeight * .2] : [0, (innerHeight - bas()) / 2 + (innerHeight - bas()) * .22 - innerHeight / 2 + 20]}
    : {offset: [0, -bas() / 2 + 30]}})
