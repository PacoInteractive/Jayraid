// Der Speicher im Browser (IndexedDB) fuer BrowserStore.cs: Dateiname -> Bytes.
// Ist er gesperrt (privates Fenster, strenge Einstellungen), laeuft das Spiel ohne ihn.

let db = null, entries = [];

const open = () => new Promise(done => {
    try {
        const r = indexedDB.open('jayraid', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('files');
        r.onsuccess = () => done(r.result);
        r.onerror = r.onblocked = () => done(null);
    } catch { done(null); }
});

export async function load() {
    db = await Promise.race([open(), new Promise(done => setTimeout(() => done(null), 3000))]);
    if (!db) { console.log('Kein Speicher im Browser: die Welt gilt nur bis zum Schliessen der Seite.'); return; }
    entries = await new Promise(done => {
        const list = [], c = db.transaction('files').objectStore('files').openCursor();
        c.onsuccess = () => { const at = c.result; if (!at) return done(list); list.push([at.key, at.value]); at.continue(); };
        c.onerror = () => done(list);
    });
}
export function count() { return entries.length; }
export function name(i) { return entries[i][0]; }
export function size(i) { return entries[i][1].byteLength; }
export function read(i, view) { view.set(entries[i][1]); }

function write(work) {
    if (!db) return;
    try { work(db.transaction('files', 'readwrite').objectStore('files')); }
    catch (e) { console.log('Nicht gespeichert: ' + e); }
}
export function put(key, view) { const data = view.slice(); write(s => s.put(data, key)); }
export function remove(key) { write(s => s.delete(key)); }
