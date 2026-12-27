// Lieux utiles d'OpenStreetMap, avec les mêmes pastilles que l'appli Android.
export const LIEUX = {
  EAU: ["Point d'eau", '#1976B8', "Eau potable d'après OpenStreetMap. Il peut être coupé ou à sec : ne comptez pas que sur lui.", 'M13 5C16 9.5 18 12 18 15C18 21.5 8 21.5 8 15C8 12 10 9.5 13 5Z'],
  REFUGE: ['Refuge', '#8A4B14', "Refuge. Vérifiez qu'il est ouvert avant de partir.", 'M13 5.5L20 12.5H18V19H14.6V14.5H11.4V19H8V12.5H6Z'],
  GITE: ['Gîte', '#7B3F98', "Gîte, chambre d'hôtes ou auberge, d'après OpenStreetMap. Réservez avant de partir.", 'M6 8H7.8V13.5H20V18.5H18.2V16H7.8V18.5H6ZM8.5 11.2a1.7 1.7 0 103.4 0a1.7 1.7 0 10-3.4 0M12.4 10H18.6A1.4 1.4 0 0120 11.4V13H12.4Z'],
  CAMPING: ['Camping', '#2E7D32', "Camping. Vérifiez qu'il est ouvert avant de partir.", 'M13 6L20 18.5H15.4L13 13.5L10.6 18.5H6Z'],
  PARKING: ['Parking', '#4A5568', "Parking. L'accès peut être réservé ou payant.", 'M9.5 7H14A3.6 3.6 0 0114 14.4H11.9V19H9.5ZM11.9 9.2V12.2H13.8A1.5 1.5 0 0013.8 9.2Z']}
const s = ['get', 'subclass'], refuge = ['alpine_hut', 'wilderness_hut'], gite = ['guest_house', 'hostel', 'chalet']
export const FILTRE = ['any', ['==', ['get', 'class'], 'drinking_water'], ['match', s, [...refuge, 'camp_site', 'parking'], true, false], ['all', ['match', s, gite, true, false], ['has', 'name']]]
export const IMAGE = ['match', s, refuge, 'REFUGE', gite, 'GITE', 'camp_site', 'CAMPING', 'parking', 'PARKING', 'EAU']
export const ORDRE = ['match', s, refuge, 1, gite, 2, 'camp_site', 3, 'parking', 4, 0]
export const NOM = ['match', s, [...refuge, 'camp_site', ...gite], ['coalesce', ['get', 'name'], ''], '']
export function pastille(t) {
  const c = document.createElement('canvas'); c.width = c.height = 78
  const x = c.getContext('2d'); x.scale(3, 3)
  for (const [r, f] of [[13, '#fff'], [11.3, LIEUX[t][1]]]) { x.fillStyle = f; x.beginPath(); x.arc(13, 13, r, 0, 7); x.fill() }
  x.fillStyle = '#fff'; x.fill(new Path2D(LIEUX[t][3]), 'evenodd')
  return x.getImageData(0, 0, 78, 78)
}
export function lireLieu(f) {
  const sc = f.properties.subclass, t = refuge.includes(sc) ? 'REFUGE' : gite.includes(sc) ? 'GITE' : sc === 'camp_site' ? 'CAMPING' : sc === 'parking' ? 'PARKING' : 'EAU'
  const [lo, la] = f.geometry.coordinates
  return {nom: f.properties.name || LIEUX[t][0], note: LIEUX[t][2], point: [la, lo, null]}
}
