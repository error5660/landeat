// 소리 담당 (게임 규칙과 무관): 배경음악은 music/*.mp3, 효과음은 코드로 합성
const Sound = (() => {
  const saved = (() => { try { return JSON.parse(localStorage.getItem("ttang-sound")) || {}; } catch { return {}; } })();
  const on = { sfx: saved.sfx !== false, music: saved.music !== false };
  const TRACKS = { lobby: "a-little-adventure", battle: "march-of-the-oddballs", hard: "no-time-to-retreat", boss: "king-of-the-battlefield", win: "that-was-easy", lose: "well-that-happened",
    prep: "ready-for-battle", swamp: "trouble-in-the-swamp", haunt: "someone-is-watching", bossIntro: "the-boss-has-arrived", final: "the-last-stand", crystal: "crystals-of-evolution" };
  const ONCE = new Set(["win", "lose", "bossIntro"]), VOL = .5;
  const audio = {};
  let key = null, cur = null, duck = 1, blocked = false;
  const get = k => audio[k] ||= Object.assign(new Audio(`music/${TRACKS[k]}.mp3`), { preload: "auto", loop: !ONCE.has(k) });
  const target = () => on.music ? VOL * duck : 0;

  // 볼륨을 천천히 바꿈 (끝나면 done)
  function fade(a, to, ms, done) {
    clearInterval(a._f);
    const from = a.volume, n = Math.max(1, ms / 40);
    let i = 0;
    a._f = setInterval(() => { a.volume = Math.min(1, Math.max(0, from + (to - from) * ++i / n)); if (i >= n) { clearInterval(a._f); done?.(); } }, 40);
  }
  function begin(a) {
    a.volume = 0;
    a.play().then(() => fade(a, target(), 500)).catch(() => { blocked = true; });
  }
  // 지금 틀어야 할 곡. 같은 곡이면 아무것도 안 함
  function music(k) {
    if (k === key) return;
    key = k;
    const old = cur;
    if (old) fade(old, 0, 400, () => old.pause());
    cur = k && TRACKS[k] ? get(k) : null;
    if (cur) { cur.currentTime = 0; begin(cur); }
  }
  // 짧은 곡을 한 번만 덮어 틀고 그동안 배경음악은 작아짐
  function stinger(k, onEnd) {
    if (!on.music) return void onEnd?.();
    const a = get(k), back = () => { duck = 1; if (cur) fade(cur, target(), 600); onEnd?.(); };
    a.currentTime = 0; a.volume = VOL; a.onended = back;
    a.play().catch(back);
    duck = .25; if (cur) fade(cur, target(), 300);
  }
  function save() { localStorage.setItem("ttang-sound", JSON.stringify(on)); }
  function set(which, value) {
    on[which] = value; save();
    if (which === "music") { if (cur) { if (value) { blocked = false; begin(cur); } else fade(cur, 0, 200, () => cur.pause()); } }
  }
  // 브라우저는 사용자가 한 번 누르기 전에는 소리를 막음 → 첫 입력 때 다시 시도
  const unlock = () => { ctx()?.resume(); if (blocked && cur && on.music) { blocked = false; begin(cur); } };
  addEventListener("pointerdown", unlock, true); addEventListener("keydown", unlock, true);
  document.addEventListener("visibilitychange", () => { if (!cur) return; if (document.hidden) cur.pause(); else if (on.music) begin(cur); });

  // ---- 효과음 (WebAudio 합성) ----
  let ac = null;
  const ctx = () => ac ||= (window.AudioContext || window.webkitAudioContext) ? new (window.AudioContext || window.webkitAudioContext)() : null;
  function tone(f, dur, type = "square", vol = .1, to = f, delay = 0) {
    const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol = .1, cutoff = 4000, delay = 0) {
    const c = ctx(); if (!c) return;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay;
    s.buffer = buf; f.type = "lowpass"; f.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t);
  }
  const arp = (notes, step, type = "square", vol = .08) => notes.forEach((f, i) => tone(f, .14, type, vol, f, i * step));
  const SFX = {
    click: () => tone(720, .05, "square", .07, 900),
    back: () => tone(520, .07, "square", .07, 330),
    deny: () => tone(150, .16, "sawtooth", .09, 110),
    // 소환 "카칭": 싼 캐릭터(연타용)는 작고 짧게, 비싼 캐릭터는 묵직하게
    spawn: big => {
      noise(.03, big ? .14 : .07, 7000);
      tone(1568, .05, "square", big ? .07 : .045);
      tone(2093, big ? .2 : .1, "square", big ? .07 : .04, 2093, .045);
      if (big) { tone(140, .2, "sine", .28, 50); tone(3136, .12, "triangle", .04, 3136, .09); }
    },
    kill: () => { noise(.12, .16, 2200); tone(480, .09, "square", .07, 110); tone(1319, .07, "square", .035, 1319, .07); },
    baseHit: () => { tone(95, .18, "sine", .32, 38); noise(.1, .16, 1100); },
    hit: () => { noise(.05, .1, 3000); tone(200, .06, "square", .06, 90); },
    boom: () => { noise(.4, .25, 900); tone(110, .35, "sine", .3, 35); },
    heal: () => { tone(660, .18, "sine", .07, 990); tone(990, .18, "sine", .05, 1320, .1); },
    upgrade: () => arp([523, 659, 784, 1047], .07),
    tap: () => { tone(260, .09, "square", .1, 160); noise(.05, .08, 2500); },
    reveal: () => { arp([523, 659, 784, 1047, 1319, 1568], .08, "triangle", .1); noise(.4, .08, 8000, .3); },
    skill: () => { tone(180, .3, "sawtooth", .08, 900); noise(.25, .1, 5000); },
    coin: () => { tone(988, .06, "square", .06); tone(1319, .15, "square", .06, 1319, .06); },
  };
  const last = {};
  function sfx(name, arg) {
    if (!on.sfx || !SFX[name]) return;
    const now = performance.now(), gap = { hit: 70, kill: 60, baseHit: 160 }[name] || 40;
    if (now - (last[name] || 0) < gap) return;
    last[name] = now;
    try { SFX[name](arg); } catch (e) { /* 소리가 안 나도 게임은 계속 */ }
  }

  // 스테이지에 맞는 곡 (stage.music 으로 직접 지정 가능, stage.final 은 최종 보스전)
  // seen: 보스가 이미 나왔는지. 최종 보스전(final)은 보스가 나온 뒤에만 The Last Stand
  function stageTrack(s, D, seen) {
    if (TRACKS[s.music]) return s.music;
    const ids = new Set(s.waves.map(w => w.enemy));
    if (s.mode === "explore") return "crystal";
    if (s.final && seen) return "final";
    if (!s.final && s.waves.some(w => D.enemies.find(e => e.id === w.enemy)?.boss)) return "boss";
    if (ids.has("frog")) return "swamp";
    if (ids.has("ghost")) return "haunt";
    return s.limit <= 9 ? "hard" : "battle";
  }
  return { music, stinger, sfx, set, on, stageTrack, TRACKS };
})();
if (typeof module !== "undefined") module.exports = { Sound };
