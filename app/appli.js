// Sentiers et Pistes dans le navigateur : état, panneaux et guidage.
import {$, h, brut, icone, metres, distance, duree, date, jour, heure, quand, octets, simple, ecart, cap, cumul, aDistance, dire, demander, Moteur} from './outils.js'
import {lire, ecrire} from './donnees.js'
import {lireLieu} from './lieux.js'
import * as C from './carte.js'
import * as H from './horsligne.js'
import * as M from './moteur.js'

const d = await lire('reglages').catch(() => null), garde = await lire('vue').catch(() => null)
const R = {fond: 'ign', voix: true, vitesse: 4, sacMax: 3, apparence: 'AUTO', lieux: true, ...d}
const E = {panneau: {t: 'accueil'}, dep: 'PIED', depart: null, pos: null, cap: null, suivre: false, calcul: null, rando: null, page: null, fini: null, vue: garde ?? {c: [2.6, 46.6], z: 5.3},
  reperes: await lire('reperes').catch(() => null) ?? [], fiches: await lire('fiches').catch(() => null) ?? {itineraires: [], sorties: []}}
H.zones.liste = await lire('zones').catch(() => null) ?? []
const calcul = new Moteur(t => { if (E.calcul) { E.calcul = t; panneau() } else if (E.telecharge) { E.telecharge.detail = t; page() } }), suivi = new Moteur()

const NIVEAUX = {FACILE: ['Facile', '#2e7d32', '#81c784'], MOYEN: ['Moyen', '#1d5fa8', '#82b4f2'], DIFFICILE: ['Difficile', '#c62828', '#f28b82'], TRES_DIFFICILE: ['Très difficile', '#1e1e1e', '#f1f1f1']}
const DEPS = {PIED: 'À pied', VELO: 'Vélo', VOITURE: 'Voiture', QUATRE: '4x4'}
const MOYENS = {PIED: 'de marche', VELO: 'à vélo', VOITURE: 'en voiture', QUATRE: 'en 4x4'}
const vehicule = x => x === 'VOITURE' || x === 'QUATRE', roule = x => x !== 'PIED'
const PLEIN = "Enregistrement impossible : votre téléphone n'a plus assez de place. Libérez-en, puis recommencez."
async function garder(o) { try { await ecrire(o); navigator.storage?.persist?.(); return true } catch (e) { console.error(e); dire(PLEIN); return false } }
const regler = o => { Object.assign(R, o); garder({reglages: {...R}}) }

// --- Apparence ---
const nuitTel = matchMedia('(prefers-color-scheme:dark)')
const nuit = () => R.apparence === 'SOMBRE' || R.apparence === 'AUTO' && nuitTel.matches
const teinter = () => { document.documentElement.classList.toggle('nuit', nuit()); for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = nuit() ? '#171c19' : '#f7f5ee' }
teinter()
nuitTel.onchange = () => { teinter(); C.changer(R.fond, nuit()) }

// --- Panneau du bas ---
const puces = (l, plie) => h`<div class="puces ${plie ? 'plie' : ''}">${l.filter(Boolean).map(([a, v, t, oui]) => h`<button data-a="${a}" data-v="${v}" class="${oui ? 'oui' : ''}" aria-pressed="${!!oui}">${t}</button>`)}</div>`
const mesures = l => h`<div class="mesures">${l.filter(Boolean).map(([v, t]) => h`<div><b>${v}</b><small>${t}</small></div>`)}</div>`
const rang = l => h`<div class="rang">${l.filter(Boolean).map(([a, t, fort, inactif, i]) => h`<button data-a="${a}" class="${fort ? 'fort' : ''}" ${inactif ? 'disabled' : ''}>${i ? icone(i) : ''}${t}</button>`)}</div>`
const actions = l => h`<div class="actions">${l.filter(Boolean).map(([a, i, t]) => h`<button data-a="${a}">${icone(i)}${t}</button>`)}</div>`
const tete = (titre, sous, a = 'fermer') => h`<div class="tete"><div><h2>${titre}</h2>${sous ? h`<p class="d">${sous}</p>` : ''}</div><button class="rond" data-a="${a}" aria-label="Fermer">${icone('fermer')}</button></div>`
const moyens = () => h`<div class="moyens">${Object.entries(DEPS).map(([k, t]) => h`<button data-a="deplacement" data-v="${k}" class="${E.dep === k ? 'oui' : ''}" aria-pressed="${E.dep === k}">${icone(k.toLowerCase())}${t}</button>`)}</div>
  ${E.dep === 'PIED' ? '' : h`<p class="d">${{VELO: 'Voies vertes, petites routes et chemins ouverts aux vélos.', VOITURE: 'Routes et bonnes pistes, sans passage à 4x4.', QUATRE: 'Routes et pistes non interdites, même difficiles.'}[E.dep]}</p>`}`
const niveau = n => h`<span class="niveau" style="color:${NIVEAUX[n][nuit() ? 2 : 1]}">● ${NIVEAUX[n][0]}</span>`

const VUES = {
  accueil() {
    const ios = /iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, installee = matchMedia('(display-mode:standalone)').matches || navigator.standalone
    return h`${E.reprise ? h`<b>Une rando a été coupée</b><p class="d">${distance(E.reprise.longueur)} déjà parcourus. Vos points sont gardés.</p>${rang([['classer', 'La ranger'], ['reprendre', 'Reprendre', 1]])}<br>`
      : E.maj ? h`<b>Nouvelle version prête</b><div class="rang"><button data-a="majAppli" class="fort">Mettre à jour</button></div><br>`
      : ios && !installee && !R.installVu ? h`<div class="tete"><div><b>Installez l'appli sur votre iPhone</b><p class="d">Dans Safari, touchez Partager puis « Sur l'écran d'accueil ». Faites-le avant d'enregistrer des parcours : l'appli installée ne reprend pas ceux gardés dans Safari.</p></div><button class="rond" data-a="installVu" aria-label="Fermer">${icone('fermer')}</button></div>` : ''}
    ${E.depart ? tete('Départ choisi sur la carte', vehicule(E.dep) ? "Touchez maintenant l'arrivée." : "Touchez maintenant l'arrivée, ou demandez une boucle.", 'sansDepart') : h`<p class="d">Touchez la carte pour choisir où aller</p>`}
    ${moyens()}${actions([!vehicule(E.dep) && ['boucles', 'boucle', 'Boucle'], ['dessin', 'crayon', 'Dessiner'], ['enregistrer', 'point', 'Enregistrer'], ['randos', 'signet', 'Randos'], ['reglages', 'reglages', 'Réglages']])}`
  },
  lieu(p) {
    const r = p.repere, vol = E.pos && `À ${distance(ecart(E.pos.p, r.point))} à vol d'oiseau`
    return h`${tete(r.nom, [r.note, vol].filter(Boolean).join('. ').replace('..', '.'))}${moyens()}${rang([p.id ? ['modifierRepere', 'Modifier'] : ['garderRepere', 'Garder'], ['yAller', 'Y aller', 1, 0, 'fleche']])}
      ${actions([['partirIci', 'point', "Partir d'ici"], !vehicule(E.dep) && ['boucleIci', 'boucle', 'Boucle ici'], p.id && ['supprimerRepere', 'fermer', 'Supprimer']])}`
  },
  boucles: p => h`${tete(E.depart ? 'Une boucle depuis ce point' : 'Une boucle autour de moi', 'Retour au point de départ, sans refaire le même chemin.')}
    <h3 id="km">${km(p.km)}</h3><input id="kms" type="range" min="${E.dep === 'VELO' ? 5 : 2}" max="${E.dep === 'VELO' ? 80 : 30}" value="${p.km}" aria-label="Longueur en kilomètres" style="width:100%;height:44px;accent-color:var(--foret)">
    ${puces([['plat', '', 'Peu importe le relief', !p.plat], ['plat', '1', 'Le moins de dénivelé', p.plat]])}${rang([['proposerBoucles', 'Proposer des boucles', 1]])}`,
  choix(p) {
    const i = p.l[p.k], v = vehicule(i.deplacement), tour = i.nom === 'Boucle'
    return h`${tete(p.l.length > 1 && tour ? `Boucle ${p.k + 1}` : i.nom)}
    ${p.l.length > 1 ? puces(p.l.map((x, n) => ['variante', n, tour ? `Boucle ${n + 1}` : x.mode ?? `Parcours ${n + 1}`, n === p.k])) : ''}
    ${p.etapes ? p.ajout ? h`<p>Touchez la carte à l'endroit par où passer <button class="lien" data-a="ajout">Annuler</button></p>` : puces([['allerRetour', '', 'Aller-retour', p.retour], ['ajout', '', 'Passer par…'], p.etapes.length > 2 && ['direct', '', 'Trajet direct']]) : ''}
    ${p.passage != null ? rang([['laisser', 'Laisser ce passage'], ['retirerPassage', 'Le retirer', 1]]) : p.etapes?.length > 2 ? h`<p class="d">Touchez un passage sur la carte pour le retirer.</p>` : ''}
    ${p.dessin ? puces([['reprendreDessin', '', 'Modifier le dessin']]) : ''}
    ${mesures([[duree(i.duree), MOYENS[i.deplacement]], [distance(i.distance), 'distance'], i.denivele && ['+ ' + metres(i.plus), 'montée'], i.denivele && ['− ' + metres(i.moins), 'descente']])}
    ${v ? '' : h`<p>${niveau(i.niveau)}</p>`}${v ? h`${i.rude >= 10 ? h`<p class="alerte">Passages à 4x4 sur ${distance(i.rude)} : sol mauvais, ornières ou marches possibles.</p>` : ''}${i.accesInconnu >= 10 ? h`<p class="alerte">La carte ne dit pas si ${distance(i.accesInconnu)} de piste sont ouverts aux véhicules. Respectez panneaux, barrières et fermetures de massif.</p>` : ''}` : sols(i)}${i.deplacement === 'VELO' ? h`${i.rude >= 50 ? h`<p class="alerte">Passages difficiles sur ${distance(i.rude)} : VTT et bonne pratique conseillés.</p>` : ''}${i.pousse >= 50 ? h`<p class="d">Vélo à la main sur ${distance(i.pousse)} : escalier, trottoir ou rue piétonne.</p>` : ''}` : ''}
    ${i.sac >= 3 ? h`<p class="alerte">Passages raides ou exposés : pied sûr et bonnes chaussures nécessaires.</p>` : ''}${p.nuit ? h`<p class="${p.nuit[1] ? 'alerte' : 'd'}">${p.nuit[0]}</p>` : ''}
    ${p.prete ? h`<p class="d">${p.prete.type}, ${p.prete.lieu} <button class="lien" data-a="apropos">${p.prete.conseil ? 'À lire avant' : 'En savoir plus'}</button></p>` : ''}
    <svg class="profil" preserveAspectRatio="none"></svg><div class="entre" id="bouts"></div>
    ${rang([p.fiche ? !roule(i.deplacement) && ['inverser', 'Inverser'] : ['garderTrajet', 'Garder'], ['demarrer', 'Démarrer', 1, 0, 'fleche']])}
    <div class="rang" style="margin-top:4px"><button class="lien" style="border:0" data-a="prevenir">Prévenir un proche</button><button class="lien" style="border:0" data-a="partagerTrajet">Partager (GPX)</button></div>`
  },
  dessin(p) {
    const t = p.trace.total, l = p.trace.etapes, k = p.choisie, fin = l.length - 1
    if (k != null) return h`${tete(k === 0 ? 'Départ' : k === fin ? 'Dernière étape' : `Étape ${k}`, p.deplace ? 'Touchez sa nouvelle place sur la carte.' : k === 0 && fin > 0 ? "Si vous la retirez, le parcours partira de l'étape suivante." : k === fin ? "Si vous la retirez, le parcours s'arrêtera à l'étape d'avant." : "Si vous la retirez, le chemin est recalculé entre l'étape d'avant et celle d'après.", 'laisserEtape')}
      ${p.deplace ? rang([['deplacer', 'Ne pas déplacer']]) : rang([['deplacer', 'Déplacer', 0, E.calcul], ['retirer', 'Retirer', 1, E.calcul]])}`
    return h`${tete('Dessiner un parcours', !l.length ? 'Touchez le point de départ sur la carte.' : !t ? 'Touchez maintenant le point suivant.' : 'Continuez, ou touchez une étape pour la retirer ou la déplacer.')}
      ${t ? mesures([[distance(t.distance), 'distance'], [duree(t.duree), MOYENS[E.dep]], t.denivele && ['+ ' + metres(t.plus), 'montée']]) : ''}
      ${puces([['droit', '', vehicule(E.dep) ? 'Par les pistes' : 'Par les chemins', !p.droit], ['droit', '1', 'Tout droit', p.droit], p.trace.morceaux.length > 1 && ['fermerBoucle', '', 'Revenir au départ']])}
      ${p.droit ? h`<p class="alerte">Tout droit ne vérifie rien : falaise, propriété privée ou rivière possibles.</p>` : ''}
      ${rang([['annulerDessin', 'Annuler', 0, !p.avant.length || E.calcul, 'annuler'], ['finirDessin', 'Terminer', 1, !t || E.calcul]])}`
  },
  rando() {
    const r = E.rando, e = r.etat, b = r.bilan, v = roule(r.deplacement) && [Math.round((E.pos?.vitesse ?? 0) * 3.6), 'km/h']
    return h`${e ? mesures([v, [duree(e.resteSecondes), 'restant'], [distance(e.reste), `arrivée ${heure(Date.now() + e.resteSecondes * 1000)}`], ['+ ' + metres(e.resteMontee), 'à monter']])
      : mesures([v, [distance(b.distance), 'parcourus'], [duree(b.marche), MOYENS[r.deplacement]], ['+ ' + metres(b.plus), 'montés']])}
    ${e ? h`<p class="d">${distance(b.distance)} parcourus${r.pause ? ', enregistrement en pause' : ''}</p>` : r.pause ? h`<p class="alerte">Enregistrement en pause</p>` : ''}
    ${r.gps ? h`<p class="alerte"><b>${r.gps}</b></p>` : E.pos?.precision > 30 ? h`<p class="alerte">GPS imprécis, à ${metres(E.pos.precision)} près. Il se recale à ciel ouvert.</p>` : ''}
    ${r.coupe ? h`<p class="alerte">Le suivi s'est arrêté ${duree(r.coupe)} pendant que l'écran était éteint. Utilisez « Poche » plutôt que d'éteindre l'écran.</p>` : ''}
    ${e?.arrive ? rang([['terminer', 'Terminer et voir le bilan', 1]]) : ''}
    ${actions([['arreter', 'stop', 'Terminer'], ['pause', r.pause ? 'lecture' : 'pause', r.pause ? 'Reprendre' : 'Pause'], ['retour', 'retour', 'Retour'], ['poche', 'poche', 'Poche'], ['secours', 'signet', 'Secours'], e && ['voix', R.voix ? 'son' : 'muet', R.voix ? 'Voix' : 'Muet']])}`
  },
  bilan: p => h`${tete(p.fiche.nom, date(p.fiche.date))}${mesures([[distance(p.fiche.distance), 'parcourus'], [duree(p.fiche.duree), 'au total'], ['+ ' + metres(p.fiche.plus), 'montés']])}
    <svg class="profil" preserveAspectRatio="none"></svg><div class="entre" id="bouts"></div>
    ${E.proche ? h`<p class="alerte">Un proche attend de vos nouvelles.</p>${rang([['procheFait', "C'est fait"], ['rentre', 'Dire que je suis rentré', 1]])}` : ''}${rang([['partagerTrajet', 'Partager (GPX)'], ['demarrer', 'Refaire', 1]])}`
}
const km = k => E.dep === 'VELO' ? `${k} km à vélo, soit ${duree(k / (18 * R.vitesse / 4) * 3600)} à plat` : `${k} km, soit ${duree(k / R.vitesse * 3600)} à plat`
function sols(i) {
  if (!i.sols.length) return ''
  const l = i.sols.filter(s => s[1] >= 1).map(([n, m]) => [n, m, {Sentier: 'var(--foret)', 'Chemin large': '#c08a3e', 'Voie cyclable': '#2f7fc1', Route: '#7a8794'}[n]]), reste = i.distance - i.sols.reduce((s, x) => s + x[1], 0)
  if (reste > 50) l.push(['Inconnu', reste, 'var(--trait)'])
  return h`<div class="sols">${l.map(([, m, c]) => h`<i style="flex:${Math.max(.01, m / i.distance)};background:${c}"></i>`)}</div><div class="legende">${l.map(([n, m, c]) => h`<span><i style="background:${c}"></i>${n} ${distance(m)}</span>`)}</div>`
}
/** Profil : la couleur dit la pente ; le doigt posé dessus montre l'endroit sur la carte. */
function profil(i) {
  const s = $('#panneau .profil'); if (!s) return
  const c = cumul(i.points), long = c.at(-1), brute = Array.from({length: 91}, (_, k) => aDistance(i.points, c, long * k / 90)[2])
  if (brute.some(a => a == null)) { s.remove(); $('#bouts').remove(); return }
  const a = brute.map((_, k) => { const t = brute.slice(Math.max(0, k - 1), k + 2); return t.reduce((x, y) => x + y) / t.length }), bas = Math.min(...a), haut = Math.max(...a), ampl = Math.max(haut - bas, 28), y = v => (56 - (v - bas) / ampl * 52).toFixed(1)
  s.setAttribute('viewBox', '0 0 90 58')
  s.innerHTML = a.slice(1).map((v, k) => { const p = Math.abs(v - a[k]) / (long / 90) * 100; return `<path d="M${k} 58V${y(a[k])}L${k + 1.04} ${y(v)}V58z" fill="${p < 6 ? '#7fa874' : p < 12 ? '#e0a93b' : p < 20 ? '#d9702b' : '#b92d1e'}"/>` }).join('') + '<path class="d" d="" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>'
  const texte = () => $('#bouts').innerHTML = h`<span>Point bas ${metres(bas)}</span><span>Point haut ${metres(haut)}</span>`
  texte()
  const viser = e => { const b = s.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), p = aDistance(i.points, c, long * f); s.lastChild.setAttribute('d', `M${f * 90} 0V58`); C.dessiner.doigt(p); $('#bouts').textContent = `À ${distance(long * f)} du départ, altitude ${metres(p[2])}` }
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); viser(e) }
  s.onpointermove = e => { if (e.buttons) viser(e) }
}
function panneau() {
  const p = E.panneau, el = $('#panneau'), n = p.t + (p.k ?? '') + (p.choisie ?? ''), haut = el.scrollTop
  const seul = E.calcul && p.t !== 'rando' && p.t !== 'dessin'
  el.innerHTML = h`${E.calcul ? h`<div class="attente"><i></i><span>${E.calcul}</span><button class="lien" data-a="annulerCalcul">Annuler</button></div>` : ''}${seul ? '' : VUES[p.t](p)}`
  if (el.dataset.n === n) el.scrollTop = haut; else el.scrollTop = 0
  el.dataset.n = n
  if (!seul && (p.t === 'choix' || p.t === 'bilan')) profil(p.t === 'choix' ? p.l[p.k] : p.trajet)
}
function aller(p) {
  E.panneau = p; E.suivre = p.t === 'rando'
  C.dessiner.doigt(null); C.dessiner.cible(p.t === 'lieu' ? p.repere.point : p.t === 'accueil' || p.t === 'boucles' ? E.depart?.point : null)
  C.dessiner.trajets(p.t === 'choix' ? p.l : p.t === 'dessin' && p.trace.total ? [p.trace.total] : p.t === 'rando' && E.rando.trajet ? [E.rando.trajet] : p.t === 'bilan' ? [p.trajet] : [], p.k ?? 0)
  C.dessiner.etapes(p.t === 'dessin' ? p.trace.etapes : p.t === 'choix' ? p.etapes ?? [p.l[p.k].points[0], p.l[p.k].points.at(-1)] : p.t === 'rando' && E.rando.trajet ? [E.rando.trajet.points.at(-1)] : [], p.choisie ?? p.passage)
  if (p.t !== 'rando') { C.dessiner.trace([]); C.dessiner.retour() }
  $('#haut').hidden = $('#b-zones').hidden = p.t === 'rando'; $('#virage').hidden = !(p.t === 'rando' && E.rando.trajet)
  panneau()
}
new ResizeObserver(() => document.documentElement.style.setProperty('--bas', $('#panneau').offsetHeight + 'px')).observe($('#panneau'))

// --- Calculs ---
async function calculer(texte, quoi, m) {
  if (E.calcul) { calcul.arreter() }
  const moi = E.jeton = {}
  E.calcul = texte; panneau()
  try { const r = await calcul.appeler(quoi, {sacMax: R.sacMax, allure: R.vitesse, ...m}); return moi === E.jeton ? r : null }
  catch (e) { if (moi === E.jeton && e.message) dire(e.message); return null }
  finally { if (moi === E.jeton) { E.calcul = null; panneau() } }
}
const annuler = () => { if (E.calcul) { E.jeton = null; E.calcul = null; calcul.arreter() } }
const depart = () => { if (E.depart) return E.depart.point; if (E.pos) return E.pos.p; ecouter(); dire("Position pas encore trouvée. Attendez quelques secondes, ou touchez un lieu puis « Partir d'ici »."); return null }
async function proposer(etapes, nom, retour, dep = E.dep) {
  const r = await calculer('Recherche du meilleur chemin…', 'propositions', {etapes, retour, nom, deplacement: dep})
  if (!r) return
  choix({l: r.propositions, etapes, retour})
  if (r.ecartFin > 60) dire(`Le chemin s'arrête à ${distance(r.ecartFin)} du point demandé : aucun chemin connu ne va plus près.`)
}
async function choix(p, cadrer = true) {
  aller({t: 'choix', k: 0, ...p})
  if (cadrer) C.cadrer(p.l.flatMap(i => i.points))
  const q = E.panneau
  if (!vehicule(p.l[0].deplacement)) { q.nuit = await soleil(q.l[q.k]); if (E.panneau === q && q.nuit) panneau() }
}
async function soleil(i) {
  const t = Date.now(), midi = new Date(); const s = await suivi.appeler('coucher', {point: i.points.at(-1), midi: Date.UTC(midi.getFullYear(), midi.getMonth(), midi.getDate(), 12)}).catch(() => null)
  if (!s) return null
  return t > s ? [`Le soleil s'est couché à ${heure(s)}`] : t + i.duree * 1000 > s ? [`Arrivée après le coucher du soleil (${heure(s)}) : prenez une lampe`, 1] : [`Coucher du soleil à ${heure(s)}`]
}
async function modifierDessin(m) {
  const p = E.panneau
  const r = await calculer('Recherche du chemin…', 'dessin', {...m, trace: {depart: p.trace.depart, morceaux: p.trace.morceaux, etapes: p.trace.etapes}, droit: p.droit, deplacement: E.dep})
  if (!r || E.panneau !== p && E.panneau.trace !== p.trace) return
  aller({...E.panneau, trace: r, choisie: null, deplace: false, avant: [...p.avant, p.trace].slice(-50)})
}
const VIDE = {depart: null, morceaux: [], etapes: []}

// --- Carte ---
const carte = await C.creer(E.vue, R.fond, nuit(), R.lieux)
C.dessiner.reperes(E.reperes)
aller(E.panneau)
carte.on('moveend', () => { const c = carte.getCenter(); E.vue = {c: [c.lng, c.lat], z: carte.getZoom()} })
carte.on('rotate', () => { const b = carte.getBearing(); $('#b-nord').hidden = Math.abs(b) < 2; $('#b-nord svg').style.transform = `rotate(${-b}deg)` })
carte.on('dragstart', e => { if (e.originalEvent) E.suivre = false })
carte.on('click', e => {
  $('#q').blur(); $('#resultats').innerHTML = ''
  const p = E.panneau, ici = [e.lngLat.lat, e.lngLat.lng, null]
  if (p.t === 'rando' || E.calcul && p.t !== 'dessin') return
  const pres = l => { let k = -1, m = 24; l.forEach((x, i) => { const q = carte.project(C.lonlat(x)), v = Math.hypot(q.x - e.point.x, q.y - e.point.y); if (v < m) { m = v; k = i } }); return k }
  if (p.t === 'dessin') {
    if (E.calcul) return dire('Le chemin se calcule encore, un instant.')
    if (p.deplace) return modifierDessin({action: 'deplacer', etape: p.choisie, point: ici})
    const k = pres(p.trace.etapes)
    return k >= 0 ? aller({...p, choisie: k}) : p.choisie != null ? aller({...p, choisie: null}) : modifierDessin({action: 'ajouter', point: ici})
  }
  if (p.t === 'choix') {
    if (p.ajout) {
      const s = p.etapes, k = s.slice(1).map((x, i) => ecart(s[i], ici) + ecart(ici, x) - ecart(s[i], x)).reduce((a, v, i, l) => v < l[a] ? i : a, 0) + 1
      return proposer(s.toSpliced(k, 0, ici), p.l[p.k].nom, p.retour, p.l[p.k].deplacement)
    }
    const k = p.etapes ? pres(p.etapes) : -1
    if (k > 0 && k < p.etapes.length - 1) return aller({...p, passage: k})
    const t = carte.queryRenderedFeatures([[e.point.x - 12, e.point.y - 12], [e.point.x + 12, e.point.y + 12]], {layers: ['autre']})[0]
    return t ? aller({...p, k: t.properties.n}) : undefined
  }
  const b = [[e.point.x - 16, e.point.y - 16], [e.point.x + 16, e.point.y + 16]], r = carte.queryRenderedFeatures(b, {layers: ['reperes']})[0]
  if (r) return montrerRepere(E.reperes.find(x => x.id === r.properties.id))
  const l = carte.queryRenderedFeatures(b, {layers: ['lieux']})[0]
  aller({t: 'lieu', repere: l ? lireLieu(l) : {nom: 'Point sur la carte', note: '', point: ici}})
})
const montrerRepere = (r, centrer) => { aller({t: 'lieu', id: r.id, repere: {nom: r.nom, note: r.note, point: [r.lat, r.lon, r.alt]}}); if (centrer) C.aller([r.lat, r.lon], Math.max(14, carte.getZoom())) }

// --- Position, boussole, écran allumé ---
let ecoute = null, verrou = null, boussole = false
function ecouter() {
  if (ecoute != null) return
  if (!navigator.geolocation) return dire('Ce navigateur ne donne pas la position.')
  ecoute = navigator.geolocation.watchPosition(recevoir, e => {
    if (e.code === 1) { navigator.geolocation.clearWatch(ecoute); ecoute = null; dire("La position est refusée. Autorisez-la dans Réglages › Confidentialité et sécurité › Service de localisation › Sites web Safari, avec « Position exacte ».", 9000) }
    else if (E.rando) { E.rando.gps = 'Position perdue. Elle revient à ciel ouvert.'; panneau() }
  }, {enableHighAccuracy: true, maximumAge: 0, timeout: 30000})
}
async function orienter() {
  if (boussole) return
  try { if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return } catch { return }
  boussole = true
  let vu = 0
  const f = e => {
    let c = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null)
    if (c == null || Date.now() - vu < 120) return
    vu = Date.now(); E.boussole = true; c = (c + (screen.orientation?.angle ?? 0) + 360) % 360
    // En marchant vite ou en voiture, la direction du GPS est plus sûre que la boussole.
    if (E.pos && !(E.pos.vitesse > 1.5 && E.pos.cap != null)) { E.cap = c; C.montrerMoi(E.pos.p, c); fleche() }
  }
  addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', f)
}
const eveiller = async () => { if (E.rando && !document.hidden && !verrou) try { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => verrou = null) } catch { verrou = null } }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { garder({vue: E.vue}); noterEnCours(); return }
  eveiller()
  const r = E.rando
  if (r?.vu && Date.now() - r.vu > 60000) { r.coupe = (Date.now() - r.vu) / 1000; panneau(); setTimeout(() => { r.coupe = null; if (E.rando === r) panneau() }, 60000) }
})
addEventListener('pagehide', () => { ecrire({vue: E.vue}).catch(() => {}); noterEnCours() })

async function recevoir({coords: c, timestamp}) {
  const p = [c.latitude, c.longitude, c.altitude ?? null], premier = !E.pos
  E.pos = {p, precision: c.accuracy, vitesse: c.speed ?? 0, cap: c.heading, t: timestamp}
  if (c.heading >= 0 && c.heading != null && c.speed > (E.boussole ? 1.5 : .5)) E.cap = c.heading
  C.montrerMoi(p, E.cap)
  const r = E.rando
  if (E.suivre) C.suivre(p, E.cap, !!r?.trajet, roule(r?.deplacement ?? 'PIED'))
  else if (premier && E.panneau.t === 'accueil') C.aller(p, 15)
  if (!r) return
  r.vu = Date.now(); r.gps = null
  if (r.attente) return
  r.attente = true
  try {
    if (!r.pause) {
      const b = await suivi.appeler('noter', {position: [...p, Date.now()], precision: c.accuracy})
      if (b.garde) { if (b.premier) r.trace = []; r.trace.push([...p, Date.now()]); C.dessiner.trace(r.trace); if (r.trace.length % 5 === 1) noterEnCours() }
      r.bilan = b
    }
    if (r.trajet) {
      const e = r.etat = await suivi.appeler('avancer', {position: p, precision: c.accuracy, temps: Date.now(), vitesse: c.speed ?? 0})
      for (const a of e.annonces) parler(a.texte)
      C.dessiner.retour(...e.hors ? [p, e.position] : [])
      if (e.hors && roule(r.trajet.deplacement) && e.rejoint && !E.calcul && Date.now() - (r.refait ?? 0) > 20000) { r.refait = Date.now(); recalculer() }
    }
    if (E.rando === r) { virage(); panneau() }
  } catch (e) { console.error(e) } finally { r.attente = false }
}
setInterval(() => { const r = E.rando; if (r && !document.hidden && Date.now() - r.vu > 30000 && !r.gps) { r.gps = 'Plus de position GPS. Elle revient à ciel ouvert.'; if (r.trajet) parler('Position perdue.'); panneau() } }, 5000)

// --- Rando en cours ---
const FLECHES = {TOUT_DROIT: 'M11 20V7.800L8.400 10.400 7 9l5-5 5 5-1.400 1.400L13 7.800V20z', LEGER: 'M11 20v-6.200l5.200-5.200H12.500v-2H19.600v7.100h-2V10L13 14.600V20z', NORMAL: 'M8 20v-9q0-2 2-2h6.200l-2.600-2.600L15 5l5 5-5 5-1.400-1.400L16.200 11H10v9z', FORT: 'M7 20V6h2l7 7V9.500h2V16.500h-7v-2h3.600L9 8.900V20z', DEMI_TOUR: 'M17 20V9.500a4.500 4.500 0 00-9 0v5.700l-2-2-1.400 1.400L9 19l4.400-4.400-1.400-1.400-2 2V9.500a2.500 2.500 0 015 0V20z', ARRIVEE: 'M6 21V4h8l.4 2H20v10h-7l-.4-2H8v7z'}
const signe = v => { const g = v.endsWith('GAUCHE'), k = v.startsWith('LEGER') ? 'LEGER' : v.startsWith('FORT') ? 'FORT' : FLECHES[v] ? v : 'NORMAL'; return brut(`<svg viewBox="0 0 24 24"${g ? ' style="transform:scaleX(-1)"' : ''}><path d="${FLECHES[k]}"/></svg>`) }
const fleche = () => { for (const f of document.querySelectorAll('.versRetour')) f.style.transform = `rotate(${(E.rando?.etat?.capRetour ?? 0) - (E.cap ?? 0)}deg)` }
function virage() {
  const r = E.rando, e = r?.etat, v = $('#virage'), nom = roule(r?.deplacement ?? 'PIED') ? "l'itinéraire" : 'le chemin'
  const dedans = !e ? h`<div>Recherche du GPS…</div>` : e.hors ? h`<svg class="versRetour" viewBox="0 0 24 24"><use href="#i-fleche"/></svg><div style="flex:1"><b style="font-size:19px">${e.rejoint ? 'Vous avez quitté' : 'Rejoignez'} ${nom}</b>Il est à ${distance(e.ecart)}, suivez la flèche</div><button data-a="recalculer" style="background:#fff;color:#a63a12;border-radius:20px;padding:0 14px;height:44px;font-weight:600">Recalculer</button>`
    : e.arrive ? h`${signe('ARRIVEE')}<b>Vous êtes arrivé</b>` : e.virage ? h`${signe(e.virage)}<div><b>${distance(e.dans)}</b>${e.virage === 'ARRIVEE' ? "jusqu'à l'arrivée" : e.phrase}</div>` : ''
  v.innerHTML = dedans; v.classList.toggle('hors', !!e?.hors)
  if (!$('#noir').hidden) $('#noir').innerHTML = h`${r.trajet ? dedans : h`<b>${distance(r.bilan.distance)}</b>parcourus`}${r.gps ? h`<p>${r.gps}</p>` : ''}<small>Touchez deux fois pour revenir à la carte</small>`
  fleche()
}
function parler(t) {
  if (!R.voix || !window.speechSynthesis) return
  const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'
  const v = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith('fr')); u.voice = v.find(x => x.lang === 'fr-FR' && x.localService) ?? v[0] ?? null
  speechSynthesis.speak(u)
}
function noterEnCours() { const r = E.rando; if (r) ecrire({encours: {points: r.trace, trajet: r.trajet, deplacement: r.deplacement}}).catch(() => dire(PLEIN)) }
async function lancer(trajet, dep, points) {
  // La voix, la boussole et la position doivent être demandées pendant le toucher, avant toute attente.
  const suite = E.rando
  if (!suite) parler(trajet ? 'Guidage lancé.' : 'Enregistrement lancé.')
  ecouter(); orienter()
  try {
    if (!suite) { const b = await suivi.appeler('tracer', {deplacement: dep, points}); E.rando = {bilan: b, trace: points ?? [], pause: false} }
    if (trajet) await suivi.appeler('guider', {trajet, allure: R.vitesse})
  } catch (e) { return dire(e.message) }
  Object.assign(E.rando, {trajet, deplacement: dep, etat: null, vu: Date.now(), refait: Date.now()})
  E.depart = null; aller({t: 'rando'}); C.dessiner.trace(E.rando.trace); virage(); eveiller(); noterEnCours()
  if (E.pos) C.suivre(E.pos.p, E.cap, !!trajet, roule(dep))
  if (!suite && !R.pocheVu) { regler({pocheVu: true}); demander(h`<h2>Gardez l'appli ouverte</h2><p>L'iPhone coupe le GPS d'un site web dès que l'écran s'éteint. L'appli garde donc l'écran allumé.</p><p>Pour ranger le téléphone, touchez <b>Poche</b> : l'écran devient noir, ne réagit plus aux frottements, et la voix continue.</p>`, [['', "J'ai compris"]]) }
}
async function recalculer() {
  const r = E.rando; if (!r?.trajet || !E.pos || !r.etat) return
  const n = await calculer('Nouveau calcul…', 'recalculer', {trajet: r.trajet, position: E.pos.p, parcouru: r.etat.parcouru})
  if (n && E.rando === r) lancer(n, r.deplacement)
}
async function finir() {
  const r = E.rando; if (!r) return
  annuler(); r.attente = true
  const f = {id: crypto.randomUUID(), nom: r.trajet?.nom && r.trajet.nom !== 'Vers le point choisi' ? r.trajet.nom : `Sortie du ${jour(r.trace[0]?.[3] ?? Date.now())}`, date: Math.round(r.trace[0]?.[3] ?? Date.now()), distance: r.bilan.distance, plus: r.bilan.plus, moins: r.bilan.moins, niveau: r.bilan.niveau, duree: r.bilan.duree, deplacement: r.deplacement}
  if (r.trace.length < 2 || f.distance < 30) { dire("Trop court pour être enregistré."); await ecrire({encours: undefined}).catch(() => {}); E.rando = null }
  else {
    const fiches = {...E.fiches, sorties: [f, ...E.fiches.sorties]}
    if (!await garder({fiches, ['t:' + f.id]: {points: r.trace, details: null}, encours: undefined})) { r.attente = false; return }
    E.fiches = fiches; E.rando = null
  }
  verrou?.release(); speechSynthesis?.cancel(); $('#noir').hidden = true
  if (E.rando === null && r.trace.length > 1 && f.distance >= 30) { const t = await ouvrirTrace(f); aller({t: 'bilan', fiche: f, trajet: t}); C.cadrer(t.points) } else aller({t: 'accueil'})
}
const ouvrirTrace = async f => { const t = await lire('t:' + f.id); return suivi.appeler('decrire', {allure: R.vitesse, trajet: {nom: f.nom, points: t.points, details: t.details ?? JSON.stringify({deplacement: f.deplacement})}}) }

// --- Fichiers ---
const cadeau = async (nom, contenu, type) => {
  const f = new File([contenu], nom.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 70) || 'Sentiers et Pistes', {type})
  if (navigator.canShare?.({files: [f]})) try { return await navigator.share({files: [f]}) } catch (e) { if (e.name === 'AbortError') return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
const envoyer = async t => { if (navigator.share) try { return await navigator.share({text: t}) } catch (e) { if (e.name === 'AbortError') return } await navigator.clipboard.writeText(t); dire('Message copié. Collez-le dans vos messages.') }
const gpx = (nom, points, reperes = []) => suivi.appeler('gpx', {nom, points, reperes: reperes.map(r => ({nom: r.nom, note: r.note, point: [r.lat, r.lon, r.alt]}))})
globalThis.lireXml = o => {
  const debut = String.fromCharCode(...o.subarray(0, 200)), code = o[0] === 0xff && o[1] === 0xfe ? 'utf-16le' : o[0] === 0xfe && o[1] === 0xff ? 'utf-16be' : /encoding=["']([\w-]+)/.exec(debut)?.[1] ?? 'utf-8'
  let t; try { t = new TextDecoder(code).decode(o) } catch { t = new TextDecoder().decode(o) }
  if (/<!(DOCTYPE|ENTITY)/i.test(t)) return null
  const x = new DOMParser().parseFromString(t, 'text/xml')
  if (x.querySelector('parsererror')) return null
  const n = (e, p) => { if (p > 200) throw new RangeError(); return {n: e.nodeName.split(':').at(-1), a: Object.fromEntries([...e.attributes].map(a => [a.name, a.value])), e: [...e.children].map(c => n(c, p + 1)), t: e.children.length ? '' : e.textContent} }
  try { return JSON.stringify(n(x.documentElement, 0)) } catch { return null }
}
const lireFichier = (o, nom) => { const r = JSON.parse(M.importer(o, nom)); if (r.erreur) throw new Error(r.erreur); return r.ok }
const fiche = (i, id = crypto.randomUUID()) => ({id, nom: i.nom, date: Date.now(), distance: i.distance, plus: i.plus, moins: i.moins, niveau: i.niveau, duree: Math.round(i.duree), deplacement: i.deplacement})
async function garderTrajets(l, reperes = []) {
  const o = {}, f = l.map(i => { const x = fiche(i); o['t:' + x.id] = {points: i.points, details: i.details}; return x })
  const nouveaux = reperes.filter(r => !E.reperes.some(a => a.nom === r.nom && ecart([a.lat, a.lon], r.point) < 3)).map(r => ({id: crypto.randomUUID(), nom: r.nom, lat: r.point[0], lon: r.point[1], alt: r.point[2], note: r.note ?? ''}))
  const fiches = {...E.fiches, itineraires: [...f, ...E.fiches.itineraires]}, tous = [...E.reperes, ...nouveaux]
  if (!await garder({...o, fiches, reperes: tous})) return null
  E.fiches = fiches; E.reperes = tous; C.dessiner.reperes(tous)
  return nouveaux
}
async function sauvegarder() {
  const z = {'ma-rando': '1', 'reperes.json': JSON.stringify(E.reperes), 'itineraires.json': JSON.stringify(E.fiches.itineraires), 'sorties.json': JSON.stringify(E.fiches.sorties)}
  for (const f of [...E.fiches.itineraires, ...E.fiches.sorties]) { const t = await lire('t:' + f.id); if (!t) continue; z[`traces/${f.id}.gpx`] = await gpx(f.nom, t.points); if (t.details) z[`traces/${f.id}.json`] = t.details }
  const j = new Date(); await cadeau(`Sentiers et Pistes ${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}.zip`, M.zipper(JSON.stringify(z)), 'application/zip')
}
async function importer(f) {
  if (f.size > 1e8) return dire('Ce fichier est trop gros.')
  const o = new Uint8Array(await f.arrayBuffer())
  try {
    if (o[0] === 0x50 && o[1] === 0x4b) { const z = M.dezipper(o); if (z) return await restaurer(JSON.parse(z)) }
    const c = lireFichier(o, f.name)
    const n = await garderTrajets(c.traces, c.reperes); if (!n) return
    dire(`${n.length} ${n.length > 1 ? 'repères ajoutés' : 'repère ajouté'}, ${c.traces.length} ${c.traces.length > 1 ? 'parcours ajoutés' : 'parcours ajouté'}.`)
    E.page = null; page()
    if (c.traces.length === 1) ouvrir(E.fiches.itineraires[0]); else if (n.length) C.cadrer(n.map(r => [r.lat, r.lon]))
  } catch (e) { console.warn(e); dire(e instanceof RangeError || !e.message ? 'Ce fichier est abîmé ou trop compliqué.' : e.message) }
}
async function restaurer(z) {
  const l = n => { try { return JSON.parse(z[n] ?? '[]') } catch { return [] } }, connus = new Set([...E.fiches.itineraires, ...E.fiches.sorties].map(f => f.id)), o = {}
  const neuves = n => l(n).filter(f => { try {
    if (connus.has(f.id) || !z[`traces/${f.id}.gpx`] || !NIVEAUX[f.niveau] || ![f.date, f.distance, f.plus, f.moins, f.duree].every(Number.isFinite)) return false
    const t = lireFichier(new TextEncoder().encode(z[`traces/${f.id}.gpx`]), 'a.gpx').traces[0]; if (!t) return false
    f.nom = String(f.nom); f.deplacement = DEPS[f.deplacement] ? f.deplacement : 'PIED'
    o['t:' + f.id] = {points: t.points, details: z[`traces/${f.id}.json`] ?? null}; return true
  } catch { return false } })
  const i = neuves('itineraires.json'), s = neuves('sorties.json'), tri = a => a.sort((x, y) => y.date - x.date)
  const fiches = {itineraires: tri([...E.fiches.itineraires, ...i]), sorties: tri([...E.fiches.sorties, ...s])}
  if (!await garder({...o, fiches})) return
  E.fiches = fiches
  const n = await garderTrajets([], l('reperes.json').filter(r => Math.abs(r.lat) <= 85 && Math.abs(r.lon) <= 180 && r.nom).map(r => ({nom: String(r.nom), note: String(r.note ?? ''), point: [r.lat, r.lon, r.alt ?? null]})))
  if (n) dire(`Sauvegarde restaurée : ${n.length} repères et ${i.length + s.length} parcours ajoutés.`)
  page()
}
async function ouvrir(f) { E.page = null; page(); if (E.rando) return dire("Terminez d'abord la rando en cours."); const i = await ouvrirTrace(f).catch(e => dire(e.message)); if (i) choix({l: [i], fiche: f}) }

// --- Pages ---
let pretes
const decoder = (s, maxi = 1e9) => { const r = [], v = [0, 0, 0]; let i = 0; while (i < s.length && r.length < maxi) { for (let k = 0; k < 3; k++) { let n = 0, d = 0, b; do { b = s.charCodeAt(i++) - 63; n |= (b & 31) << d; d += 5 } while (b >= 32); v[k] += n & 1 ? ~(n >> 1) : n >> 1 } r.push([v[0] / 1e5, v[1] / 1e5, v[2]]) } return r }
const ligneFiche = f => h`<div><button data-a="ouvrir" data-v="${f.id}"><b>${f.nom}</b><small>${distance(f.distance)}, + ${metres(f.plus)}, ${duree(f.duree)}, ${date(f.date)}</small>${roule(f.deplacement) ? h`<small>${MOYENS[f.deplacement][0].toUpperCase() + MOYENS[f.deplacement].slice(1)}</small>` : ''}${vehicule(f.deplacement) ? '' : niveau(f.niveau)}</button><button class="rond" data-a="menuFiche" data-v="${f.id}" aria-label="Actions pour ${f.nom}">⋮</button></div>`
const bascule = (n, t, s, oui) => h`<label class="bascule"><span>${t}<small>${s}</small></span><input type="checkbox" data-r="${n}" ${oui ? 'checked' : ''}></label>`
const PAGES = {
  randos(p) {
    const o = p.onglet ?? 0, l = o === 0 ? E.fiches.itineraires : E.fiches.sorties
    return h`${titre('Randos')}${puces(['Itinéraires', 'Sorties', 'Repères', 'Idées'].map((t, k) => ['onglet', k, t, k === o]))}
    ${o < 3 ? h`<button class="lien" data-a="importer">Importer un fichier (GPX, KML, GeoJSON)</button>` : ''}
    ${o < 2 ? l.length ? h`<div class="liste">${l.map(ligneFiche)}</div>` : h`<p class="d">${o ? 'Vos sorties enregistrées apparaîtront ici.' : 'Pas encore de parcours. Calculez un itinéraire puis touchez Garder, ou importez un fichier.'}</p>`
    : o === 2 ? E.reperes.length ? h`<button class="lien" data-a="partagerReperes">Partager tous mes repères</button><div class="liste">${E.reperes.toSorted((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(r => h`<button data-a="voirRepere" data-v="${r.id}"><span>${r.nom}${r.note ? h`<small>${r.note.slice(0, 120)}</small>` : ''}</span></button>`)}</div>` : h`<p class="d">Pas encore de repère. Touchez la carte puis Garder, ou importez vos points.</p>`
    : h`<p class="d">Randos publiées par les parcs naturels de Provence-Alpes-Côte d'Azur et le parc des Écrins, les plus proches d'abord.</p><input id="idee" type="search" placeholder="Nom, commune ou parc" aria-label="Nom, commune ou parc" value="${p.cherche ?? ''}" style="width:100%;height:46px;border:1px solid var(--bord);border-radius:12px;background:none;padding:0 14px">
      ${puces(['Très facile', 'Facile', 'Moyen', 'Difficile'].map(n => ['niveau', n, n, p.niveau === n]), 1)}<div class="liste" id="idees">${idees(p)}</div>`}`
  },
  zones(p) {
    const t = E.telecharge, c = [E.vue.c[1], E.vue.c[0]]
    return h`${titre('Cartes hors ligne')}${t ? h`<b>${t.nom}</b><div class="barre"><i style="width:${t.part * 100}%"></i></div><p class="d">${t.detail} Gardez l'appli ouverte.</p>${rang([['arreterZone', 'Arrêter']])}`
    : h`<p>Avec du réseau, la carte s'affiche sans rien télécharger, et l'appli prend seule les chemins du secteur (environ 10 Mo la première fois). Téléchargez une zone pour vous en servir aussi sans réseau.</p><h3>Télécharger la zone affichée sur la carte</h3><p class="d">Elle est centrée sur le milieu de la carte. Déplacez la carte avant d'ouvrir cette page pour choisir un autre endroit.</p>
      <input id="nomZone" placeholder="Nom de la zone (Calanques)" aria-label="Nom de la zone" maxlength="40" value="${p.nom ?? ''}" style="width:100%;height:46px;border:1px solid var(--bord);border-radius:12px;background:none;padding:0 14px">
      <p>Autour de ce point</p>${puces([3, 5, 10, 15].map(k => ['rayon', k, k + ' km', p.rayon === k]))}<p>Fond de carte</p>${puces([['ign', 'Plan IGN'], ['osm', 'OpenStreetMap']].map(([k, n]) => ['fondZone', k, n, p.fonds.includes(k)]))}
      ${p.fonds.length && E.vue.z >= 7 ? h`<p><b>Environ ${octets(carteZone(p, c) + (p.chemins ?? 0))}</b><small>${octets(carteZone(p, c))} de carte${p.chemins == null ? ", plus les chemins s'ils manquent" : p.chemins ? ` et ${octets(p.chemins)} de chemins` : ', les chemins sont déjà là'}. Moins en plaine, plus en montagne. Wi-Fi conseillé.</small></p>` : ''}${rang([['telechargerZone', 'Télécharger', 1, !p.fonds.length || E.vue.z < 7]])}${E.vue.z < 7 ? h`<p class="alerte">Zoomez d'abord sur l'endroit voulu.</p>` : ''}`}
    <h3>Sur ce téléphone</h3>${H.zones.liste.length ? h`<div class="liste">${H.zones.liste.map(z => h`<div><span>${z.nom}<small>${octets(z.octets)}, du ${date(z.date)}</small></span>${t ? '' : h`<button class="lien" data-a="majZone" data-v="${z.id}">Mettre à jour</button><button class="rond" data-a="supprimerZone" data-v="${z.id}" aria-label="Supprimer ${z.nom}">${icone('fermer')}</button>`}</div>`)}</div>` : h`<p class="d">Rien pour l'instant.</p>`}`
  },
  reglages: () => h`${titre('Réglages')}<h3>Apparence</h3>${puces([['AUTO', 'Comme le téléphone'], ['CLAIR', 'Clair'], ['SOMBRE', 'Sombre']].map(([k, t]) => ['apparence', k, t, R.apparence === k]), 1)}
    <h3>Guidage</h3>${bascule('voix', 'Voix', "Annonce les virages. Vérifiez que l'iPhone n'est pas en silencieux.", R.voix)}<button class="lien" data-a="essaiVoix">Essayer la voix</button>
    <h3>Allure à plat</h3>${puces([[3, 'Tranquille, 3 km/h'], [4, 'Normale, 4 km/h'], [5, 'Rapide, 5 km/h']].map(([k, t]) => ['vitesse', k, t, R.vitesse === k]), 1)}<p class="d">Sert à estimer les temps de marche. À vélo, elle donne environ 13, 18 ou 22 km/h sur route plate. La montée est comptée en plus.</p>
    <h3>Sentiers acceptés</h3>${puces([[1, 'Faciles'], [2, 'De montagne'], [3, 'Exigeants']].map(([k, t]) => ['sac', k, t, R.sacMax === k]), 1)}<p class="d">${['', 'Chemins larges et sentiers sans difficulté.', 'Sentiers parfois raides.', 'Passages exposés, bonnes chaussures nécessaires.'][R.sacMax]} Les itinéraires d'alpinisme ne sont jamais proposés. Un sentier sans indication de difficulté dans OpenStreetMap reste proposé.</p>
    <h3>Mes données</h3><p class="d">Repères, itinéraires et sorties dans un seul fichier, le même que sur Android. Faites-en une copie de temps en temps : supprimer l'appli de l'écran d'accueil efface tout.</p>${rang([['sauvegarder', 'Sauvegarder'], ['importer', 'Restaurer']])}
    <h3>À propos</h3><p class="d">Cartes : © IGN, © OpenMapTiles, © contributeurs OpenStreetMap, servies par la Géoplateforme et OpenFreeMap. Calcul d'itinéraires : BRouter. <a href="licences.txt" target="_blank">Licences</a>. Affichage : MapLibre. Idées de randos : Parcs naturels régionaux de Provence-Alpes-Côte d'Azur (Chemins des Parcs) et Parc national des Écrins, Licence Ouverte 2.0.</p>
    <p class="d">Vos positions et vos parcours restent sur votre téléphone. Seuls partent vers Internet la recherche d'un lieu (avec votre position arrondie au kilomètre) et les demandes de morceaux de carte et de chemins.</p><p><a class="lien" href="https://mrteliot38.github.io/ma-rando-infos/confidentialite.html" target="_blank" rel="noopener">Politique de confidentialité</a></p>`
}
// Au Mo le plus proche, 1 au moins : la somme affichée doit tomber juste.
const rond = o => o ? Math.max(1, Math.round(o / 1e6)) * 1e6 : 0
const carteZone = (p, c) => rond(H.estimation(H.cles(H.boite(c, p.rayon), H.complets(p.fonds))))
/** Taille des chemins qui manquent pour la zone choisie, demandée au moteur. */
async function peserChemins() {
  const p = E.page, b = H.boite([E.vue.c[1], E.vue.c[0]], p.rayon); p.chemins = null
  const n = E.vue.z < 7 ? null : await suivi.appeler('zone', {voir: true, coins: [[b[1], b[0]], [b[3], b[2]]]}).catch(() => null)
  if (E.page === p && p.rayon * 1 === Math.round((b[3] - b[1]) / 2 * 111.2)) { p.chemins = n == null ? n : rond(n); page() }
}
const titre = t => h`<div class="tete"><button class="rond" style="margin:0 0 0 -10px" data-a="fermerPage" aria-label="Retour">${icone('retour')}</button><div><h1>${t}</h1></div></div>`
function idees(p) {
  if (!pretes) { fetch('randos.txt').then(r => r.text()).then(t => { pretes = t.split('\n').filter(Boolean).map(l => { const r = JSON.parse(l); return {...r, d: decoder(r.trace, 1)[0], s: simple(`${r.nom} ${r.lieu} ${r.parc}`)} }); if (E.page?.t === 'randos') page() }).catch(() => dire("Les idées n'ont pas pu être lues.")); return h`<p class="d">Lecture…</p>` }
  const c = E.pos?.p ?? [E.vue.c[1], E.vue.c[0]], mots = simple(p.cherche ?? '').split(' '), l = pretes.filter(r => (!p.niveau || r.niveau === p.niveau) && mots.every(m => r.s.includes(m))).map(r => [r, ecart(c, r.d)]).sort((a, b) => a[1] - b[1])
  return l.length ? h`${l.slice(0, p.combien ?? 30).map(([r, e]) => h`<button data-a="ouvrirPrete" data-v="${pretes.indexOf(r)}"><span><b>${r.nom}</b><small>${r.lieu}, à ${distance(e)}</small><small>${r.niveau}, ${distance(cumul(decoder(r.trace)).at(-1))}, ${r.type.toLowerCase()}</small></span></button>`)}${l.length > (p.combien ?? 30) ? h`<button class="lien" data-a="plus">Voir plus</button>` : ''}` : h`<p class="d">Aucune rando ne correspond.</p>`
}
function page() { const p = E.page, el = $('#page'), y = el.dataset.t === p?.t ? el.scrollTop : 0; el.hidden = !p; el.dataset.t = p?.t ?? ''; if (p) { el.innerHTML = PAGES[p.t](p); el.scrollTop = y } }

async function telechargerZone(z) {
  const ctl = new AbortController(); E.telecharge = {nom: z.nom, part: 0, detail: 'Préparation…', ctl}; page()
  try { verrou ??= await navigator.wakeLock.request('screen') } catch { }
  try {
    navigator.storage?.persist?.()
    await calcul.appeler('zone', {neuf: !!z.octets, coins: [[z.b[1], z.b[0]], [z.b[3], z.b[2]]]})
    let vu = 0
    z.octets = await H.telecharger(H.cles(z.b, z.fonds), (n, t, o) => { E.telecharge.part = n / t; E.telecharge.detail = `${n} sur ${t} morceaux de carte, ${octets(o)}.`; if (Date.now() - vu > 400) { vu = Date.now(); page() } }, ctl.signal)
    z.date = Date.now(); const l = [z, ...H.zones.liste.filter(a => a.id !== z.id)]
    if (await garder({zones: l})) { H.zones.liste = l; dire(`« ${z.nom} » est prête, même sans réseau.`) }
  } catch (e) { if (!ctl.signal.aborted) { console.warn(e); dire(e.name === 'QuotaExceededError' ? PLEIN : e.message.startsWith('Les chemins') || e.message.startsWith('Pas de réseau') || e.message.startsWith('Votre') ? e.message : "Le téléchargement s'est interrompu. Relancez-le : il reprendra où il en était.") } }
  E.telecharge = null; if (!E.rando) verrou?.release(); page()
}

// --- Ce que fait chaque bouton ---
const champ = (nom, valeur, t = 'Nom') => h`<input name="${nom}" value="${valeur}" maxlength="80" aria-label="${t}" placeholder="${t}">`
const trouver = id => [...E.fiches.itineraires, ...E.fiches.sorties].find(f => f.id === id)
const texteP = () => { const p = E.pos, l = p.p.slice(0, 2).map(v => v.toFixed(5)); return `Ma position à ${heure(p.t)} : ${l.join(', ')} (à ${metres(p.precision)} près). https://maps.google.com/?q=${l}` }
const lien = p => `https://maps.google.com/?q=${p[0].toFixed(5)},${p[1].toFixed(5)}`
const A = {
  fermer: () => { annuler(); if (E.panneau.t === 'boucles' || E.panneau.t === 'dessin') E.depart = null; aller({t: 'accueil'}) },
  annulerCalcul: () => { annuler(); panneau() }, sansDepart: () => { E.depart = null; aller({t: 'accueil'}) }, installVu: () => { regler({installVu: true}); panneau() },
  deplacement: v => { E.dep = v; panneau() },
  nord: () => carte.easeTo({bearing: 0, pitch: 0}),
  moi: () => { ecouter(); orienter(); E.suivre = true; E.pos ? E.rando ? C.suivre(E.pos.p, E.cap, !!E.rando.trajet) : C.aller(E.pos.p, 15.5) : dire('Recherche du GPS…') },
  fond: async () => { const lus = {}; await demander(h`<h2>Fond de carte</h2>${[['ign', 'Plan IGN', 'France, avec courbes de niveau'], ['osm', 'Carte rando OpenStreetMap', "Sentiers en rouge, fonctionne aussi à l'étranger"]].map(([k, t, s]) => h`<label class="bascule"><span>${t}<small>${s}</small></span><input type="radio" name="fond" value="${k}" ${R.fond === k ? 'checked' : ''}></label>`)}${bascule('lieux', 'Lieux utiles', "Points d'eau, refuges, gîtes, campings et parkings, en zoomant", R.lieux)}`, [['', 'Fermer']], lus); if (lus.fond !== R.fond) { regler({fond: lus.fond}); C.changer(R.fond, nuit()) } },
  zones: () => { E.page = {t: 'zones', rayon: 5, fonds: [R.fond]}; page(); peserChemins() },
  boucles: () => aller({t: 'boucles', km: E.dep === 'VELO' ? 25 : 8, plat: false}), plat: v => { E.panneau.plat = !!v; panneau() },
  proposerBoucles: async () => { const p = E.panneau, a = depart(); if (!a) return; const l = await calculer('Recherche de boucles…', 'boucles', {depart: a, longueur: p.km * 1000, plat: p.plat, deplacement: E.dep}); if (l) choix({l}) },
  yAller: () => { const a = depart(), r = E.panneau.repere; if (a) proposer([a, r.point], r.nom === 'Point sur la carte' ? 'Vers le point choisi' : r.nom, false) },
  partirIci: () => { E.depart = E.panneau.repere; aller({t: 'accueil'}) }, boucleIci: () => { E.depart = E.panneau.repere; A.boucles() },
  garderRepere: async () => { const r = E.panneau.repere, l = {}; if (await demander(h`<h2>Garder ce repère</h2>${champ('nom', r.nom === 'Point sur la carte' ? 'Mon repère' : r.nom)}`, [['', 'Annuler'], ['ok', 'Enregistrer']], l) && await garderTrajets([], [{...r, nom: l.nom.trim() || 'Mon repère'}])) { dire('Repère enregistré.'); A.fermer() } },
  modifierRepere: async () => { const {id, repere: r} = E.panneau, l = {}; if (!await demander(h`<h2>Modifier ce repère</h2>${champ('nom', r.nom)}<textarea name="note" rows="3" maxlength="500" aria-label="Note" placeholder="Note">${r.note}</textarea>`, [['', 'Annuler'], ['ok', 'Enregistrer']], l)) return; const t = E.reperes.map(x => x.id === id ? {...x, nom: l.nom.trim() || x.nom, note: l.note.trim()} : x); if (await garder({reperes: t})) { E.reperes = t; C.dessiner.reperes(t); montrerRepere(t.find(x => x.id === id)) } },
  supprimerRepere: async () => { const {id, repere: r} = E.panneau; if (!await demander(h`<h2>Supprimer ce repère ?</h2><p>« ${r.nom} » sera effacé.</p>`, [['', 'Annuler'], ['ok', 'Supprimer']])) return; const t = E.reperes.filter(x => x.id !== id); if (await garder({reperes: t})) { E.reperes = t; C.dessiner.reperes(t); A.fermer() } },
  variante: v => aller({...E.panneau, k: +v}),
  allerRetour: () => { const p = E.panneau; proposer(p.etapes, p.l[p.k].nom, !p.retour, p.l[p.k].deplacement) }, ajout: () => { E.panneau.ajout = !E.panneau.ajout; panneau() },
  direct: () => { const p = E.panneau; proposer([p.etapes[0], p.etapes.at(-1)], p.l[p.k].nom, p.retour, p.l[p.k].deplacement) },
  laisser: () => aller({...E.panneau, passage: null}), retirerPassage: () => { const p = E.panneau; proposer(p.etapes.toSpliced(p.passage, 1), p.l[p.k].nom, p.retour, p.l[p.k].deplacement) },
  inverser: async () => { const p = E.panneau, i = await suivi.appeler('inverser', {trajet: p.l[p.k], allure: R.vitesse}); choix({...p, l: [i], k: 0}, false) },
  garderTrajet: async () => { const p = E.panneau, i = p.l[p.k], l = {}; if (await demander(h`<h2>Garder cet itinéraire</h2>${champ('nom', i.nom === 'Boucle' ? `Boucle de ${distance(i.distance)}` : i.nom)}`, [['', 'Annuler'], ['ok', 'Enregistrer']], l) && await garderTrajets([{...i, nom: l.nom.trim() || i.nom}])) dire('Itinéraire enregistré.') },
  partagerTrajet: async () => { const p = E.panneau, i = p.trajet ?? p.l[p.k]; cadeau(i.nom + '.gpx', await gpx(i.nom, i.points), 'application/gpx+xml') },
  demarrer: () => { const p = E.panneau, i = p.trajet ?? p.l[p.k]; lancer(i, i.deplacement) },
  prevenir: async () => {
    const p = E.panneau, i = p.l[p.k], l = {}, option = (n, v, t, oui) => h`<label class="bascule"><span>${t}</span><input type="radio" name="${n}" value="${v}" ${oui ? 'checked' : ''}></label>`
    if (!await demander(h`<h2>Prévenir un proche</h2><p>Pauses prévues</p>${option('pauses', 0, 'Aucune')}${option('pauses', 30, '30 min', 1)}${option('pauses', 60, '1 h')}${option('pauses', 120, '2 h')}<p>S'inquiéter sans nouvelles après</p>${option('marge', 1, '1 h')}${option('marge', 2, '2 h', 1)}${option('marge', 3, '3 h')}<p class="d">Rien ne part tout seul : prévenez votre proche à votre retour.</p>`, [['', 'Annuler'], ['ok', 'Écrire le message']], l)) return
    const fin = Date.now() + i.duree * 1000 + l.pauses * 60000, retour = p.retour || i.boucle; E.proche = true; garder({proche: true})
    envoyer(`Je pars ${{...MOYENS, PIED: 'en rando à pied'}[i.deplacement]} : ${distance(i.distance)}${i.denivele && i.plus >= 10 ? `, ${metres(i.plus)} de montée` : ''}. Départ : ${lien(i.points[0])}. ${retour ? `Retour prévu vers ${quand(fin)}.` : `Arrivée prévue vers ${quand(fin)} ici : ${lien(i.points.at(-1))}.`} Sans nouvelles de ma part à ${quand(fin + l.marge * 36e5)}, essayer de m'appeler, puis prévenir le 112.`)
  },
  procheFait: () => { E.proche = false; garder({proche: undefined}); panneau() }, rentre: () => { A.procheFait(); envoyer('Je suis bien rentré.') },
  apropos: async () => { const x = E.panneau.prete, pne = x.source === 'PNE'; if (await demander(h`<h2>${x.nom}</h2>${x.texte ? h`<p>${x.texte}</p>` : ''}${x.conseil ? h`<p class="alerte"><b>À savoir avant de partir</b></p><p>${x.conseil}</p>` : ''}${x.parking ? h`<p>${/^parking/i.test(x.parking) ? '' : 'Parking : '}${x.parking}</p>` : ''}<p>Difficulté selon le parc : ${x.niveau.toLowerCase()}. Un sentier peut fermer (travaux, incendie, neige) : vérifiez avant de partir.</p><p class="d">Source : ${pne ? 'Parc national des Écrins' : "Parcs naturels régionaux de Provence-Alpes-Côte d'Azur (Chemins des Parcs)"}, mis à jour le ${x.maj.split('-').reverse().join('/')}, Licence Ouverte 2.0. Altitudes : IGN.</p>`, [['site', 'Site du parc'], ['', 'Fermer']])) open(pne ? 'https://rando.ecrins-parcnational.fr/' : 'https://www.cheminsdesparcs.fr/', '_blank', 'noopener') },
  // Dessin
  dessin: () => { const a = E.depart?.point; E.depart = null; aller({t: 'dessin', trace: a ? {...VIDE, depart: a, etapes: [a]} : VIDE, avant: [], droit: false}) },
  droit: v => { E.panneau.droit = !!v; panneau() }, laisserEtape: () => aller({...E.panneau, choisie: null, deplace: false}), deplacer: () => { E.panneau.deplace = !E.panneau.deplace; panneau() },
  retirer: () => modifierDessin({action: 'retirer', etape: E.panneau.choisie}), fermerBoucle: () => modifierDessin({action: 'ajouter', point: E.panneau.trace.etapes[0]}),
  annulerDessin: () => { const p = E.panneau; aller({...p, trace: p.avant.at(-1), avant: p.avant.slice(0, -1), choisie: null}) },
  finirDessin: () => { const p = E.panneau; choix({l: [p.trace.total], dessin: p}) }, reprendreDessin: () => aller(E.panneau.dessin),
  // Rando
  enregistrer: () => lancer(null, E.dep), recalculer,
  arreter: async () => { if (await demander(h`<h2>Terminer ?</h2><p>La trace parcourue sera enregistrée dans Randos.</p>`, [['', 'Continuer'], ['ok', 'Terminer']])) finir() }, terminer: finir,
  pause: async () => { const r = E.rando; r.pause = !r.pause; if (r.pause) await suivi.appeler('pause'); panneau() },
  voix: () => { regler({voix: !R.voix}); if (!R.voix) speechSynthesis?.cancel(); panneau() },
  poche: () => { $('#noir').hidden = false; virage() },
  retour: async () => {
    const r = E.rando; if (r.trace.length < 2 || !E.pos) return dire('Le trajet parcouru est encore trop court.')
    const v = roule(r.deplacement) ? 'court' : await demander(h`<h2>Retour au départ</h2><p>Reprendre exactement le chemin déjà parcouru, ou laisser l'appli chercher le plus court ?</p>`, [['meme', 'Le même chemin'], ['court', 'Le plus court']])
    if (!v || E.rando !== r) return
    const i = v === 'meme' ? await suivi.appeler('decrire', {allure: R.vitesse, trajet: {nom: 'Retour au départ', points: [E.pos.p, ...r.trace.toReversed().map(p => p.slice(0, 3))]}}) : await calculer('Calcul du retour…', 'relier', {etapes: [E.pos.p, r.trace[0].slice(0, 3)], nom: 'Retour au départ', deplacement: r.deplacement})
    if (i && E.rando === r) lancer(i, r.deplacement)
  },
  secours: async () => {
    const p = E.pos, e = E.rando?.etat
    const v = await demander(p ? h`<h2>Envoyer ma position</h2><p style="font-size:20px"><b>${p.p[0].toFixed(5)}, ${p.p[1].toFixed(5)}</b></p><p class="d">À ${metres(p.precision)} près, relevée à ${heure(p.t)}. En cas d'urgence, lisez ces deux nombres aux secours.</p><p><a class="lien alerte" href="tel:112">Appeler le 112</a></p>` : h`<h2>Envoyer ma position</h2><p>Position GPS pas encore trouvée.</p><p><a class="lien alerte" href="tel:112">Appeler le 112</a></p>`, p ? [['', 'Fermer'], ['envoi', 'Envoyer']] : [['', 'Fermer']])
    if (v) envoyer(e && !e.arrive ? `Arrivée prévue vers ${quand(Date.now() + e.resteSecondes * 1000)}. ${texteP()}` : texteP())
  },
  reprendre: () => { const x = E.reprise; E.reprise = null; lancer(x.trajet, x.deplacement, x.points) },
  classer: async () => { const x = E.reprise; E.reprise = null; const b = await suivi.appeler('tracer', {deplacement: x.deplacement, points: x.points}); E.rando = {trace: x.points, bilan: b, deplacement: x.deplacement, trajet: null, vu: Date.now()}; finir() },
  majAppli: () => { E.maj.postMessage('prendre'); navigator.serviceWorker.oncontrollerchange = () => location.reload() },
  // Pages
  randos: () => { E.page = {t: 'randos'}; page() }, reglages: () => { E.page = {t: 'reglages'}; page() }, fermerPage: () => { E.page = null; page() }, onglet: v => { E.page = {t: 'randos', onglet: +v}; page() },
  niveau: v => { E.page.niveau = E.page.niveau === v ? null : v; page() }, plus: () => { E.page.combien = (E.page.combien ?? 30) + 30; page() },
  ouvrir: v => ouvrir(trouver(v)), voirRepere: v => { E.page = null; page(); if (E.rando) return dire("Terminez d'abord la rando en cours."); montrerRepere(E.reperes.find(r => r.id === v), true) },
  ouvrirPrete: async v => { const r = pretes[v]; E.page = null; page(); if (E.rando) return dire("Terminez d'abord la rando en cours."); choix({l: [await suivi.appeler('decrire', {allure: R.vitesse, trajet: {nom: r.nom, points: decoder(r.trace)}})], prete: r}) },
  partagerReperes: async () => cadeau('Mes repères.gpx', await gpx('Mes repères', [], E.reperes), 'application/gpx+xml'),
  menuFiche: async v => {
    const f = trouver(v), l = {}, r = await demander(h`<h2>${f.nom}</h2>${champ('nom', f.nom)}`, [['effacer', 'Supprimer'], ['ok', 'Renommer']], l)
    if (r === 'effacer' && !await demander(h`<h2>Supprimer ce parcours ?</h2><p>« ${f.nom} » sera effacé du téléphone.</p>`, [['', 'Annuler'], ['ok', 'Supprimer']]) || !r) return
    const change = a => r === 'effacer' ? a.filter(x => x.id !== v) : a.map(x => x.id === v ? {...x, nom: l.nom.trim() || x.nom} : x), fiches = {itineraires: change(E.fiches.itineraires), sorties: change(E.fiches.sorties)}
    if (await garder(r === 'effacer' ? {fiches, ['t:' + v]: undefined} : {fiches})) { E.fiches = fiches; page() }
  },
  importer: () => $('#fichier').click(), sauvegarder,
  apparence: v => { regler({apparence: v}); teinter(); C.changer(R.fond, nuit()); page() }, vitesse: v => { regler({vitesse: +v}); page() }, sac: v => { regler({sacMax: +v}); page() },
  essaiVoix: () => { const v = R.voix; R.voix = true; parler('Dans cinquante mètres, tournez à gauche.'); R.voix = v },
  rayon: v => { E.page.rayon = +v; page(); peserChemins() }, fondZone: v => { const f = E.page.fonds; E.page.fonds = f.includes(v) ? f.filter(x => x !== v) : [...f, v]; page() },
  telechargerZone: () => { const p = E.page; telechargerZone({id: crypto.randomUUID(), nom: p.nom?.trim() || `Zone ${H.zones.liste.length + 1}`, b: H.boite([E.vue.c[1], E.vue.c[0]], p.rayon), fonds: H.complets(p.fonds)}) },
  arreterZone: () => { E.telecharge?.ctl.abort(); calcul.arreter() }, majZone: v => telechargerZone({...H.zones.liste.find(z => z.id === v)}),
  supprimerZone: async v => { const z = H.zones.liste.find(z => z.id === v); if (await demander(h`<h2>Supprimer « ${z.nom} » ?</h2><p>Il faudra la télécharger à nouveau pour s'en servir sans réseau.</p>`, [['', 'Annuler'], ['ok', 'Supprimer']])) { await H.supprimer(z).catch(() => dire(PLEIN)); page() } }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { if (b.closest('form')) e.preventDefault(); Promise.resolve(A[b.dataset.a](b.dataset.v)).catch(x => { console.error(x); dire("Cela n'a pas marché. Réessayez.") }) } })
document.addEventListener('change', e => { const n = e.target.dataset?.r; if (n) { regler({[n]: e.target.checked}); if (n === 'lieux') C.voirLieux(R.lieux) } })
document.addEventListener('input', e => {
  const v = e.target.value
  if (e.target.id === 'kms') { E.panneau.km = +v; $('#km').textContent = km(+v) } else if (e.target.id === 'nomZone') E.page.nom = v
  else if (e.target.id === 'idee') { E.page.cherche = v; E.page.combien = 30; $('#idees').innerHTML = idees(E.page) } else if (e.target.id === 'q') chercher(v)
})
$('#fichier').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importer(f) }
$('#noir').ondblclick = () => $('#noir').hidden = true
$('#recherche').onsubmit = e => { e.preventDefault(); $('#q').blur(); chercher($('#q').value, 0) }

// --- Recherche : trois demandes, reliefs d'abord, sinon un sommet se perd sous les rues du même nom ---
let attente, tour = 0
function chercher(t, delai = 400) {
  clearTimeout(attente); const moi = ++tour, zone = $('#resultats'); t = t.trim()
  if (t.length < 3) { zone.innerHTML = ''; return }
  attente = setTimeout(async () => {
    const c = await suivi.appeler('coordonnees', {texte: t}).catch(() => null)
    let l
    if (c) l = [{nom: 'Coordonnées', note: `${c[0].toFixed(5)}, ${c[1].toFixed(5)}`, point: c}]
    else {
      const p = E.pos?.p ?? (E.vue.z > 7 ? [E.vue.c[1], E.vue.c[0]] : null)
      const r = await Promise.allSettled([['poi', 'élément topographique ou forestier', 5], ['poi', null, 6], ['address', null, 4]].map(async ([index, category, limit]) => {
        const q = new URLSearchParams({q: t, index, limit}); if (category) q.set('category', category); if (p) { q.set('lat', p[0].toFixed(2)); q.set('lon', p[1].toFixed(2)) }
        const x = await fetch('https://data.geopf.fr/geocodage/search?' + q); if (!x.ok) throw new Error(x.status)
        return (await x.json()).features.map(f => {
          const o = k => Array.isArray(f.properties[k]) ? f.properties[k][0] : f.properties[k], nom = o('label') ?? o('toponym') ?? o('name'), genre = o('category') === 'administratif' ? 'commune' : o('category') ?? ''
          return {nom, note: [genre, `${o('postcode') ?? ''} ${o('city') ?? ''}`.trim()].filter(x => x && !nom.includes(x)).join(' · '), point: [f.geometry.coordinates[1], f.geometry.coordinates[0], null]}
        }).filter(x => x.nom)
      }))
      const cle = simple(t), vus = new Set()
      l = r.flatMap(x => x.value ?? []).filter(x => !vus.has(x.nom + x.note) && vus.add(x.nom + x.note)).sort((a, b) => (simple(b.nom) === cle) - (simple(a.nom) === cle))
    }
    if (moi !== tour) return
    zone.innerHTML = l.length ? h`${l.map((x, i) => h`<button data-n="${i}">${x.nom}<small>${x.note}</small></button>`)}` : h`<p class="d" style="padding:4px 18px">Aucun lieu trouvé. La recherche a besoin d'Internet.</p>`
    zone.onclick = e => { const x = l[e.target.closest('[data-n]')?.dataset.n]; if (!x) return; tour++; zone.innerHTML = ''; $('#q').value = ''; $('#q').blur(); annuler(); aller({t: 'lieu', repere: x}); C.aller(x.point, 14.5) }
  }, delai)
}

// --- Démarrage ---
E.proche = await lire('proche').catch(() => false)
const x = await lire('encours').catch(() => null)
if (x?.points?.length > 1) { x.longueur = cumul(x.points).at(-1); E.reprise = x; panneau() }
navigator.permissions?.query({name: 'geolocation'}).then(p => { if (p.state === 'granted') ecouter() }).catch(() => {})
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname) || new URLSearchParams(location.search).has('sw')) navigator.serviceWorker.register('sw.js').then(r => {
  const pret = () => { if (r.waiting && navigator.serviceWorker.controller) { E.maj = r.waiting; if (E.panneau.t === 'accueil') panneau() } }
  pret(); r.onupdatefound = () => r.installing.addEventListener('statechange', pret)
}).catch(e => console.warn(e))
if (new URLSearchParams(location.search).has('essai')) globalThis.ESSAI = {E, A, carte, recevoir}
