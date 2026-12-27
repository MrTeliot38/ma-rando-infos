// Ce que l'appli garde sur le téléphone (IndexedDB). Chaque écriture est faite d'un bloc : rien à moitié enregistré.
let base
const ouvrir = () => base ??= new Promise((ok, non) => {
  const o = indexedDB.open('sentiers', 1)
  o.onupgradeneeded = () => o.result.createObjectStore('tout')
  o.onsuccess = () => { o.result.onclose = o.result.onversionchange = () => { base = null }; ok(o.result) }
  o.onerror = () => { base = null; non(o.error) }
})
async function avec(mode, f) {
  const t = (await ouvrir()).transaction('tout', mode), r = f(t.objectStore('tout'))
  return new Promise((ok, non) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error) })
}
export const lire = k => avec('readonly', s => s.get(k))
export const ecrire = o => avec('readwrite', s => { for (const [k, v] of Object.entries(o)) v === undefined ? s.delete(k) : s.put(v, k) })
