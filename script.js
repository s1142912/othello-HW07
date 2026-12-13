const STUDENT_ID = "1142912"; // ← 請改成你的學號
document.title = `Othello 黑白棋 - ${STUDENT_ID} HW07`;
document.getElementById("ttl").textContent = `Othello 黑白棋 ${STUDENT_ID} HW07`;

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const D = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const W = [[100,-20,10,5,5,10,-20,100],[-20,-50,-2,-2,-2,-2,-50,-20],[10,-2,1,1,1,1,-2,10],[5,-2,1,0,0,1,-2,5],[5,-2,1,0,0,1,-2,5],[10,-2,1,1,1,1,-2,10],[-20,-50,-2,-2,-2,-2,-50,-20],[100,-20,10,5,5,10,-20,100]];
let bd, cur, hist, lock, over, last, gid = 0, hints = true;

const fresh = () => { const b = Array.from({length:8}, () => Array(8).fill(0)); b[3][3] = b[4][4] = -1; b[3][4] = b[4][3] = 1; return b; };
const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
function flips(b, r, c, p) {
  if (b[r][c]) return [];
  const out = [];
  for (const [dr, dc] of D) {
    let rr = r + dr, cc = c + dc; const t = [];
    while (inb(rr, cc) && b[rr][cc] === -p) { t.push([rr, cc]); rr += dr; cc += dc; }
    if (t.length && inb(rr, cc) && b[rr][cc] === p) out.push(...t);
  }
  return out;
}
function moves(b, p) {
  const m = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const f = flips(b, r, c, p); if (f.length) m.push({r, c, f}); }
  return m;
}

/* ---------- Audio (Web Audio API, 無需外部檔案) ---------- */
let ac, mg, sg, musicOn = true, sfxOn = true, bgmTimer, step = 0, nextT = 0;
function tone(f, d, type = "sine", v = .2, t = 0, out = sg, f2) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + d);
  o.connect(g).connect(out); o.start(s); o.stop(s + d + .02);
}
const SFX = {
  place: () => { tone(320, .14, "triangle", .45, 0, sg, 110); },
  flip:  () => tone(900, .07, "square", .06, 0, sg, 480),
  bad:   () => tone(120, .2, "sawtooth", .15),
  pass:  () => [440, 330].forEach((f, i) => tone(f, .15, "triangle", .2, i * .12)),
  win:   () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .4, "triangle", .25, i * .15)),
  lose:  () => [392, 330, 262].forEach((f, i) => tone(f, .45, "triangle", .22, i * .2))
};
const play = n => { if (sfxOn && ac) SFX[n](); };
const CH = [[220,261.63,329.63],[174.61,220,261.63],[261.63,329.63,392],[196,246.94,293.66]];
const AR = [0,1,2,1,0,2,1,2];
function bgmStart() {
  if (!ac || bgmTimer || !musicOn) return;
  nextT = ac.currentTime + .1;
  bgmTimer = setInterval(() => {
    while (nextT < ac.currentTime + .5) {
      const bar = Math.floor(step / 8) % 4, k = step % 8, t = nextT - ac.currentTime, ch = CH[bar];
      tone(ch[AR[k]] * (k > 3 ? 2 : 1), .45, "triangle", .07, t, mg);
      if (k === 0) tone(ch[0] / 2, 1.6, "sine", .13, t, mg);
      step++; nextT += .3;
    }
  }, 120);
}
function bgmStop() { clearInterval(bgmTimer); bgmTimer = null; }
function initAudio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    mg = ac.createGain(); mg.gain.value = .8; mg.connect(ac.destination);
    sg = ac.createGain(); sg.gain.value = 1; sg.connect(ac.destination);
  }
  if (ac.state === "suspended") ac.resume();
  bgmStart();
}
document.addEventListener("pointerdown", initAudio);

/* ---------- UI ---------- */
const boardEl = $("board"), cells = [];
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
  const d = document.createElement("div");
  d.className = "cell"; d.setAttribute("role", "gridcell");
  d.onclick = () => click(r, c);
  boardEl.appendChild(d); cells.push(d);
}
const human = () => $("mode").value === "2p" || cur === 1;
const nm = p => p === 1 ? "黑" : "白";

function render() {
  const vm = !over && !lock && human() ? moves(bd, cur) : [];
  let nk = 0, nw = 0;
  cells.forEach((el, i) => {
    const r = i >> 3, c = i & 7, v = bd[r][c];
    let disc = el.querySelector(".disc");
    if (v) {
      if (!disc) { disc = document.createElement("div"); disc.className = "disc"; disc.innerHTML = '<i class="b"></i><i class="wh"></i>'; el.appendChild(disc); }
      disc.classList.toggle("w", v === -1);
      v === 1 ? nk++ : nw++;
    } else if (disc) disc.remove();
    const mv = vm.find(m => m.r === r && m.c === c);
    el.classList.toggle("ok", !!mv);
    if (mv) el.dataset.n = mv.f.length; else delete el.dataset.n;
    el.classList.toggle("hint", hints);
    el.classList.toggle("last", !!last && last[0] === r && last[1] === c);
  });
  $("nk").textContent = nk; $("nw").textContent = nw;
  $("pk").classList.toggle("on", !over && cur === 1);
  $("pw").classList.toggle("on", !over && cur === -1);
  return [nk, nw];
}
const say = t => $("msg").textContent = t;

function newGame() {
  gid++; bd = fresh(); cur = 1; hist = []; lock = false; over = false; last = null;
  say("黑方先手"); render();
}

async function click(r, c) {
  if (lock || over || !human()) return;
  const f = flips(bd, r, c, cur);
  if (!f.length) { play("bad"); const el = cells[r * 8 + c]; el.classList.remove("bad"); void el.offsetWidth; el.classList.add("bad"); return; }
  await move(r, c, f);
}

async function move(r, c, f) {
  const g = gid;
  lock = true;
  hist.push({ b: bd.map(x => [...x]), p: cur });
  last = [r, c]; bd[r][c] = cur; render(); play("place");
  await sleep(260); if (g !== gid) return;
  for (const [a, b] of f) {
    bd[a][b] = cur; render(); play("flip");
    await sleep(120); if (g !== gid) return;
  }
  await sleep(250); if (g !== gid) return;
  cur = -cur; advance();
}

function advance() {
  if (!moves(bd, cur).length) {
    if (!moves(bd, -cur).length) return end();
    say(`${nm(cur)}方無子可下，跳過`); play("pass"); cur = -cur;
  } else say(`輪到${nm(cur)}方`);
  lock = $("mode").value === "ai" && cur === -1;
  render();
  if (lock) { const g = gid; setTimeout(() => { if (g === gid) ai(); }, 700); }
}

const evalB = (b, p) => {
  let s = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) s += W[r][c] * b[r][c];
  return s * p + (moves(b, p).length - moves(b, -p).length) * 9;
};
const apply = (b, m, p) => { const nb = b.map(x => [...x]); nb[m.r][m.c] = p; for (const [a, c] of m.f) nb[a][c] = p; return nb; };
function nega(b, p, d, al, be) {
  const m = moves(b, p);
  if (!m.length) {
    if (!moves(b, -p).length) { let t = 0; for (const row of b) for (const v of row) t += v; return t * p * 1000; }
    return -nega(b, -p, d, -be, -al);
  }
  if (d <= 0) return evalB(b, p);
  m.sort((x, y) => W[y.r][y.c] - W[x.r][x.c]);
  let best = -1e9;
  for (const x of m) {
    const v = -nega(apply(b, x, p), -p, d - 1, -be, -al);
    if (v > best) best = v;
    if (v > al) al = v;
    if (al >= be) break;
  }
  return best;
}
function ai() {
  const m = moves(bd, -1);
  const e = bd.flat().filter(v => !v).length;
  const d = e <= 12 ? e : e > 40 ? 5 : 6;   // 剩 12 格以內：搜尋到終局(必走最佳解)
  let best = m[0], bs = -1e9;
  for (const x of m) {
    const v = -nega(apply(bd, x, -1), 1, d - 1, -1e9, 1e9);
    if (v > bs) { bs = v; best = x; }
  }
  move(best.r, best.c, best.f);
}

function end() {
  over = true; lock = true;
  const [k, w] = render();
  const ai1 = $("mode").value === "ai";
  if (k === w) { say(`平手 ${k} : ${w}`); play("pass"); }
  else {
    say(`${k > w ? "黑" : "白"}方獲勝！ ${k} : ${w}`);
    play(ai1 && w > k ? "lose" : "win");
  }
}

function undo() {
  if (lock || !hist.length) return;
  const ai1 = $("mode").value === "ai";
  let h = hist.pop();
  while (ai1 && h.p !== 1 && hist.length) h = hist.pop();
  bd = h.b; cur = h.p; over = false; last = null; lock = false;
  say(`已悔棋，輪到${nm(cur)}方`); render();
}

$("re").onclick = newGame;
$("un").onclick = undo;
$("mode").onchange = newGame;
$("hi").onclick = () => { hints = !hints; $("hi").classList.toggle("off", !hints); render(); };
$("mu").onclick = () => { musicOn = !musicOn; $("mu").classList.toggle("off", !musicOn); musicOn ? (initAudio(), bgmStart()) : bgmStop(); };
$("sf").onclick = () => { sfxOn = !sfxOn; $("sf").classList.toggle("off", !sfxOn); };
newGame();
