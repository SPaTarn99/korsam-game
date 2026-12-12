// Kor Sam (ขอสาม) rules and computer players. 36 cards: 1-12, three of each.
// A turn reveals cards one at a time: any player's lowest or highest card (your own too) or a face-down middle card.
// Every card must match the first. A mismatch ends the turn and everything goes back; three matching cards are a trio.
// Win at once with three trios, or with the trio of 7s; with the Spicy win on, also with two linked trios (link below).
export const DEAL = {3: [9, 9], 4: [7, 8], 5: [6, 6], 6: [5, 6]}; // players: [cards each, cards in the middle]
export const NAMES = ['Nam', 'Ton', 'Fah', 'Beam', 'Pang', 'Mint']; // computer players
export const LEVELS = ['easy', 'normal', 'hard'];
export const MEMORY = {easy: 0.4, normal: 0.8, hard: 1}; // chance a computer player remembers a card it saw
// how roughly it guesses a card it has not seen from where it sits in a sorted hand: 0 works it out exactly, 1 only counts
// the numbers still out. Normal leans on memory more than sums, like a person (the user found it too sharp, 2026-12-12)
export const BLUR = {easy: 0.7, normal: 0.8, hard: 0};
// Spicy win (a setting, off by default): two trios whose numbers add up to 7 or are 7 apart, like 3 and 4 or 2 and 9
export const linked = (a, b) => a + b === 7 || Math.abs(a - b) === 7;
export const link = ts => { for (const a of ts) for (const b of ts) if (a < b && linked(a, b)) return [a, b]; return null; };

// people: names of the real players, in the first seats; computers take the rest
export function newGame(players, level = 'normal', rnd = Math.random, people = ['You'], spicy = false) {
  const deck = [];
  for (let v = 1; v <= 12; v++) deck.push(v, v, v);
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const cards = deck.map((v, id) => ({id, v, up: false}));
  const [h, m] = DEAL[players];
  return {
    v: 2, at: Date.now(), n: 0, level, turn: 0, rev: [], winner: -1, ...spicy && {spicy: true}, // at: which deal; n: cards turned over so far
    names: [...people, ...NAMES.filter(x => !people.includes(x))].slice(0, players),
    bot: Array.from({length: players}, (_, p) => p >= people.length),
    vals: deck.slice(), // card id -> number, so the table can draw collected trios with the same cards
    hands: Array.from({length: players}, (_, p) => cards.slice(p * h, p * h + h).sort((a, b) => a.v - b.v)),
    mid: cards.slice(players * h, players * h + m),
    trios: Array.from({length: players}, () => []),
    mem: Array.from({length: players}, () => []), // card ids each seat remembers, people's too: a computer can take over a seat
  };
}

const end = (h, t) => t === 'lo' ? h.findIndex(c => !c.up) : h.findLastIndex(c => !c.up);
export const cardAt = (S, m) => m.t === 'm' ? S.mid[m.i] : S.hands[m.p][end(S.hands[m.p], m.t)];

export function moves(S) {
  const out = [];
  S.hands.forEach((h, p) => { if (end(h, 'lo') >= 0) out.push({t: 'lo', p}, {t: 'hi', p}); });
  S.mid.forEach((c, i) => { if (c && !c.up) out.push({t: 'm', i}); });
  return out;
}

// Reveal one card. Returns 'more' (matches so far), 'fail', 'trio' or 'win'.
export function reveal(S, m, rnd = Math.random) {
  const c = cardAt(S, m);
  if (!c || c.up || S.winner >= 0) throw new Error('bad move');
  c.up = true;
  S.rev.push({...m, v: c.v});
  S.n++;
  // S.levels (one per player) is only set by check.mjs to pit levels against each other
  S.mem.forEach((ids, p) => { if (!ids.includes(c.id) && rnd() < MEMORY[S.levels?.[p] || S.level]) ids.push(c.id); });
  if (c.v !== S.rev[0].v) return 'fail';
  if (S.rev.length < 3) return 'more';
  S.trios[S.turn].push(c.v);
  S.hands = S.hands.map(h => h.filter(x => !x.up));
  S.mid = S.mid.map(x => x && x.up ? null : x);
  S.rev = [];
  if (c.v === 7 || S.trios[S.turn].length >= 3 || S.spicy && link(S.trios[S.turn])) { S.winner = S.turn; return 'win'; }
  return 'trio';
}

// After a fail or a trio: cards go back face down, next player.
export function endTurn(S) {
  S.hands.forEach(h => h.forEach(c => { c.up = false; }));
  S.mid.forEach(c => { if (c) c.up = false; });
  S.rev = [];
  S.turn = (S.turn + 1) % S.hands.length;
}

// Computer player: uses only its own hand, the cards face up now and the cards it remembers.
export function botMove(S, rnd = Math.random) {
  return smartMove(S, rnd, S.levels?.[S.turn] || S.level);
}

// What player `me` knows, optionally pretending card A.id is face up with number A.v (to look one card ahead). b: BLUR
function view(S, me, A = null, b = 0) {
  const mine = new Set(S.hands[me].map(c => c.id)), mem = new Set(S.mem[me]);
  const up = c => c.up || c.id === A?.id;
  const val = c => c.id === A?.id ? A.v : c.up || mine.has(c.id) || mem.has(c.id) ? c.v : 0; // 0: unknown
  const unseen = Array(13).fill(3); unseen[0] = 0; // copies of each number it cannot place yet
  S.trios.flat().forEach(v => { unseen[v] = 0; });
  [...S.hands.flat(), ...S.mid.filter(Boolean)].forEach(c => { const v = val(c); if (v) unseen[v]--; });
  const U = unseen.reduce((a, b) => a + b, 0);
  const all = (a, n, r) => { let p = 1; for (let j = 0; j < r; j++) p *= Math.max(0, a - j) / (n - j); return p; };
  const endOf = (h, t) => t === 'lo' ? h.findIndex(c => !up(c)) : h.findLastIndex(c => !up(c));
  // chance that card i of a sorted hand, the first one still down from end `d`, is t
  const at = (h, i, d, t) => {
    const v0 = val(h[i]);
    return v0 ? +(v0 === t) : (1 - b) * guess(h, i, d, t) + b * (U ? unseen[t] / U : 0);
  };
  const guess = (h, i, d, t) => {
    const st = d === 'lo' ? 1 : -1;
    let lo = 1, hi = 12, r = 0;
    for (let j = i; j >= 0 && j < h.length; j += st) { const v = val(h[j]); if (v) { if (d === 'lo') hi = v; else lo = v; break; } r++; }
    for (let j = i - st; j >= 0 && j < h.length; j -= st) { const v = val(h[j]); if (v) { if (d === 'lo') lo = v; else hi = v; break; } }
    if (t < lo || t > hi) return 0;
    // that card is the lowest (highest) of r unknown cards with numbers between lo and hi
    let n = 0, a = 0, b = 0;
    for (let v = lo; v <= hi; v++) { n += unseen[v]; if (d === 'lo' ? v >= t : v <= t) a += unseen[v]; if (d === 'lo' ? v > t : v < t) b += unseen[v]; }
    return n ? all(a, n, r) - all(b, n, r) : 0;
  };
  const prob = (m, t) => {
    if (m.t !== 'm') { const h = S.hands[m.p]; return at(h, endOf(h, m.t), m.t, t); }
    const v = val(S.mid[m.i]);
    return v ? +(v === t) : U ? unseen[t] / U : 0;
  };
  // chance of finishing a trio of t when `have` are already face up: known cards first, then the best guesses
  const plan = (t, have) => {
    let need = 3 - have;
    const odds = [];
    S.mid.forEach(c => { if (c && !up(c)) { const v = val(c); if (v === t) need--; else if (!v) odds.push(unseen[t] / U); } });
    S.hands.forEach(h => {
      let lo = endOf(h, 'lo'), hi = endOf(h, 'hi');
      if (lo < 0) return;
      while (lo <= hi && val(h[lo]) === t) { need--; lo++; }
      while (hi >= lo && val(h[hi]) === t) { need--; hi--; }
      if (lo <= hi) { odds.push(at(h, lo, 'lo', t)); if (hi > lo) odds.push(at(h, hi, 'hi', t)); }
    });
    if (need <= 0) return 1;
    odds.sort((a, b) => b - a);
    let p = 1;
    for (let k = 0; k < need; k++) p *= odds[k] || 0;
    return p;
  };
  return {val, prob, plan};
}

// Weigh every card it could turn over by the chance it ends in a trio. Levels differ in memory (MEMORY),
// in how much a whim sways the choice (WHIM), and Hard turns over a guess before a card it knows, so a miss gives less away.
const WHIM = {easy: 0.25, normal: 0.04, hard: 0.005};
function smartMove(S, rnd, level) {
  const hard = level === 'hard';
  const me = S.turn, B = BLUR[level], V = view(S, me, null, B), all = moves(S);
  // a trio that wins is worth more; with the Spicy win, Normal and Hard also take a trio that would complete a rival's link
  const wins = (p, t) => t === 7 || S.trios[p].length === 2 || S.spicy && S.trios[p].some(a => linked(a, t));
  const deny = t => level !== 'easy' && S.spicy && S.trios.some((ts, p) => p !== me && ts.some(a => linked(a, t)));
  const prize = t => wins(me, t) ? 3 : deny(t) ? 1.6 : 1;
  const target = S.rev.length ? S.rev[0].v : 0, have = S.rev.length;
  let best = null, bs = -1;
  for (const m of all) {
    const c = cardAt(S, m), v0 = V.val(c);
    let ev = 0;
    for (const t of target ? [target] : v0 ? [v0] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const p = V.prob(m, t);
      if (p) ev += p * prize(t) * view(S, me, {id: c.id, v: t}, B).plan(t, have + 1);
    }
    if (v0 && ev < prize(v0)) ev -= hard ? 0.01 : 0; // a known card can wait unless it finishes the trio
    ev += rnd() * WHIM[level];
    if (ev > bs) { bs = ev; best = m; }
  }
  return best;
}

// Names come from other phones and end up in innerHTML.
export const clean = t => String(t ?? '').replace(/[<>&"']/g, '').trim().slice(0, 12);

// A table sent by another phone, rebuilt from checked values only; null if it isn't a table.
export function sane(x) {
  const int = (v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) throw new Error('bad table'); return v; };
  try {
    const n = int(x.hands.length, 3, 6), vals = x.vals.map(v => int(v, 1, 12));
    int(vals.length, 36, 36); int(x.mid.length, 6, 9);
    for (const k of ['trios', 'names', 'bot']) int(x[k].length, n, n);
    const card = c => ({id: int(c.id, 0, 35), v: vals[c.id], up: c.up === true});
    return {
      v: 2, at: int(x.at, 0, 1e15), n: int(x.n, 0, 1e6), turn: int(x.turn, 0, n - 1), winner: int(x.winner, -1, n - 1), vals,
      hands: x.hands.map(h => h.map(card)), mid: x.mid.map(c => c && card(c)),
      trios: x.trios.map(t => t.map(v => int(v, 1, 12))), rev: x.rev.map(r => ({v: int(r.v, 1, 12)})),
      names: x.names.map(clean), bot: x.bot.map(b => b === true), ...x.tl && {tl: int(x.tl, 1, 120)}, // tl: room turn timer, seconds a card
      ...x.spicy === true && {spicy: true},
    };
  } catch { return null; }
}
