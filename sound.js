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

// your turn in a room: two soft notes, made here rather than from a file
function tone(f, t, d) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
}
export function chime() {
  if (!snd.on || !ac) return;
  const t = ac.currentTime; tone(784, t, .35); tone(1047, t + .14, .5);
}

export function play(k, v = 1) {
  if (!snd.on || !ac || !buf[k]) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buf[k];
  g.gain.value = v;
  s.connect(g).connect(ac.destination);
  s.start();
}
