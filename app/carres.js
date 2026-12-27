// Chemins par carrés de 1°, montrés au moteur comme un seul fichier par région.
// Chaque carré y a une place fixe : des carrés de dates différentes peuvent donc servir ensemble (même principe que Carres.kt sur Android).
const PLACE = 2 ** 25
const octets = s => Uint8Array.from(s.match(/../g) ?? [], x => parseInt(x, 16))
const TABLE = Int32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n })
/** Contrôle de BRouter : un CRC-32 sans l'inversion finale. */
export function controle(o, n) { let c = -1; for (let i = 0; i < n; i++) c = c >>> 8 ^ TABLE[(c ^ o[i]) & 255]; return c }

/** Prépare la liste du serveur (index.json). */
export function ouvrir(index) {
  for (const r of Object.values(index.carres)) {
    const e = octets(r.entete), q = octets(r.queue), version = new DataView(e.buffer).getUint16(0)
    r.octets = r.fins.map((f, k) => f - (k ? r.fins[k - 1] : 200))
    r.controles = r.fins.map((_, k) => new DataView(q.buffer).getInt32(12 + 4 * k))
    r.places = []; let fin = 200
    const t = new Uint8Array(200), v = new DataView(t.buffer)
    r.octets.forEach((n, k) => { r.places.push(fin); if (n > 0) fin += PLACE; v.setUint16(8 * k, version); v.setUint16(8 * k + 2, 0); v.setUint32(8 * k + 4, fin) })
    new DataView(q.buffer).setInt32(8, controle(t, 200) ^ 2)
    Object.assign(r, {tete: t, bout: q, fin, taille5: fin + q.length})
  }
  return index
}
export const taille = (index, cle) => { const [n, k] = cle.split('/'); return index.carres[n]?.octets[k] ?? 0 }
/** Vrai si le carré reçu est entier. */
export const bon = (index, cle, o) => { const [n, k] = cle.split('/'); return o.length === index.carres[n].octets[k] && controle(o, 4096) === index.carres[n].controles[k] }

export const longueur = (index, n) => index.carres[n]?.taille5 ?? -1
/** Lit l octets à partir de pos. trouver(cle) donne un carré ou rien ; -2 s'il manque, -1 à la fin du fichier. */
export function lire(index, n, pos, t, de, l, trouver) {
  const r = index.carres[n]; let fait = 0
  while (fait < l && pos < r.taille5) {
    let src, debut
    if (pos < 200) { src = r.tete; debut = 0 }
    else if (pos >= r.fin) {
      // Les contrôles sont ceux des carrés réellement présents, quelle que soit leur date.
      src = r.bout.slice(); debut = r.fin
      const v = new DataView(src.buffer); for (let k = 0; k < 25; k++) { const c = trouver(n + '/' + k, true); if (c) v.setInt32(12 + 4 * k, controle(c, 4096)) }
    } else {
      const k = r.places.findLastIndex((p, i) => p <= pos && r.octets[i] > 0); debut = r.places[k]
      src = trouver(n + '/' + k); if (!src) return -2
      if (pos - debut >= src.length) return fait || -1
    }
    const m = Math.min(l - fait, src.length - (pos - debut))
    t.set(src.subarray(pos - debut, pos - debut + m), de + fait); fait += m; pos += m
  }
  return fait || -1
}
