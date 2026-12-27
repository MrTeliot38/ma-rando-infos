// Petits outils communs : textes, distances, et du HTML où tout ce qui vient d'ailleurs est neutralisé.
export const $ = s => document.querySelector(s)
class Brut { constructor(s) { this.s = s } toString() { return this.s } }
export const brut = s => new Brut(s)
const net = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(net).join('') : v instanceof Brut ? v.s : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
export const h = (t, ...v) => brut(t.reduce((a, s, i) => a + net(v[i - 1]) + s))
export const icone = n => brut(`<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`)

export const metres = m => Math.round(m) + ' m'
export const distance = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : m < 20000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 1000) + ' km'
export const duree = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` }
const quandF = o => t => new Intl.DateTimeFormat('fr-FR', o).format(t)
export const date = quandF({day: 'numeric', month: 'long', year: 'numeric'}), jour = quandF({day: 'numeric', month: 'long'})
export const heure = t => { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') }
export const quand = t => jour(t) === jour(Date.now()) ? heure(t) : `${heure(t)} le ${jour(t)}`
export const octets = o => o < 1e6 ? Math.floor(o / 1000) + ' Ko' : Math.floor(o / 1e6) + ' Mo'
export const simple = s => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const R = Math.PI / 180
/** Mètres entre deux points [lat, lon]. */
export const ecart = (a, b) => { const x = Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2; return 12742000 * Math.asin(Math.min(1, Math.sqrt(x))) }
export const cap = (a, b) => (Math.atan2(Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R)) / R + 360) % 360
export const cumul = p => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + ecart(p[i - 1], p[i])); return c }
export function aDistance(p, c, d) {
  let a = 0, b = p.length - 1
  while (a + 1 < b) { const m = a + b >> 1; c[m] <= d ? a = m : b = m }
  const f = c[b] > c[a] ? Math.max(0, Math.min(1, (d - c[a]) / (c[b] - c[a]))) : 0, m = k => p[a][k] == null || p[b][k] == null ? null : p[a][k] + (p[b][k] - p[a][k]) * f
  return [m(0), m(1), m(2)]
}

let fin
export function dire(t, temps = 4500) { const m = $('#message'); m.textContent = t; m.classList.add('vu'); clearTimeout(fin); fin = setTimeout(() => m.classList.remove('vu'), Math.max(temps, t.length * 65)) }

/** Fenêtre de question. Renvoie la valeur du bouton touché, ou null ; les champs se lisent dans `lus`. */
export function demander(contenu, boutons = [['', 'Fermer']], lus = {}) {
  const b = $('#boite')
  if (b.open) b.close()
  b.innerHTML = h`<form method="dialog">${contenu}<div class="rang">${boutons.map(([v, t], i) => h`<button value="${v}" class="${i === boutons.length - 1 ? 'fort' : ''}">${t}</button>`)}</div></form>`
  b.returnValue = ''
  b.showModal()
  return new Promise(ok => b.onclose = () => { for (const c of b.querySelectorAll('[name]')) if (c.type !== 'radio' || c.checked) lus[c.name] = c.value; ok(b.returnValue || null) })
}
$('#boite').addEventListener('click', e => { if (e.target.id === 'boite') e.target.close() })

/** Appelle un moteur à part ; tuer le moteur est la seule façon d'arrêter un calcul en cours. */
export class Moteur {
  #w; #n = 0; #attente = new Map()
  constructor(etape = () => {}) { this.etape = etape }
  appeler(quoi, m = {}) {
    if (!this.#w) {
      this.#w = new Worker(new URL('travail.js', import.meta.url), {type: 'module'})
      this.#w.onmessage = ({data}) => { if (data.etape) return this.etape(data.etape); const a = this.#attente.get(data.id); this.#attente.delete(data.id); if (data.r.detail) console.warn(data.r.detail); data.r.erreur ? a?.non(new Error(data.r.erreur)) : a?.ok(data.r.ok) }
      this.#w.onerror = e => { console.error(e.message); this.arreter("Le calcul s'est arrêté. Réessayez.") }
    }
    return new Promise((ok, non) => { const id = ++this.#n; this.#attente.set(id, {ok, non}); this.#w.postMessage({id, quoi, m}) })
  }
  arreter(motif = '') { this.#w?.terminate(); this.#w = null; for (const a of this.#attente.values()) a.non(new Error(motif)); this.#attente.clear() }
}
