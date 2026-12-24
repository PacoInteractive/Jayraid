// Laedt das Spiel und blendet danach den Startbildschirm aus.
import { boot, start } from './main.js';
const de = false;
const splash = document.getElementById('splash');
try {
  await boot((done, total) => splashReport(.85 * done / Math.max(1, total)));
  splashReport(1, de ? 'Bereit.' : 'Ready.');
  start();
  setTimeout(() => { splash.classList.add('weg'); setTimeout(() => { window.splashDone = true; splash.style.zIndex = -1; }, 800); }, 250);
} catch (e) {
  console.error(e);
  splashReport(0, (de ? 'Fehler: ' : 'Error: ') + (e?.message === 'WebGL2 fehlt'
    ? (de ? 'Dieser Browser kann kein WebGL2.' : 'This browser does not support WebGL2.') : e));
}
