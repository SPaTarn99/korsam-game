// Kor Sam sounds: card flip, trio cheer, cards sliding back (sounds/CREDITS.txt).
const AC = window.AudioContext || window.webkitAudioContext;
let ac = null;
const buf = {};
export const snd = {on: true};

// iOS starts audio only inside a tap
function unlock() {
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    ['flip', 'win', 'slide'].forEach(k => fetch(`sounds/${k}.mp3`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(x => { buf[k] = x; }).catch(() => {}));
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
['pointerdown', 'touchend', 'keydown'].forEach(t => addEventListener(t, unlock));

export function play(k, v = 1) {
  if (!snd.on || !ac || !buf[k]) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buf[k];
  g.gain.value = v;
  s.connect(g).connect(ac.destination);
  s.start();
}
