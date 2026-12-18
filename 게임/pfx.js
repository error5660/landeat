// pixelfx(MIT, 게임/pfx/LICENSE)의 도트 이펙트를 전투 화면 위에 얹음.
// 캐릭터마다 어울리는 이펙트를 MAP 에서 고름. hit = 맞은 곳, muzzle = 쏘는 곳, heal = 치료받은 곳.
// 항목: "분류/이름" 또는 { id, speed(재생 배속), life(반복형 이펙트를 몇 초 뒤 끝낼지), opts }
const PFX = (() => {
  const K = 2;                 // 이펙트는 캐릭터 도트보다 2배 곱게 그려서 반으로 줄여 얹음 (원본 크기 그대로면 캐릭터(26칸)보다 훨씬 커서)
  const MAX = 14;              // 동시에 그리는 이펙트 상한
  const MAP = {
    // ---- 상시 ----
    prof:     { hit: { id: "shadow/hex-sigil", speed: 2.2 } },                         // 능력 봉쇄 = 봉인 문양
    dudu:     { hit: "impacts/blunt-hit" },                                            // 몸통박치기
    lais:     { hit: { id: "nature/quake", speed: 2 } },                               // 거인이 땅을 울림
    einstein: { hit: "lightning/zap-hit" },                                            // 전기 충격으로 정지
    locke:    { hit: "melee/sword-slash" },
    kimjang:  { hit: { id: "ice/snowflake-burst", speed: 2 } },                        // 김장(겨울) + 느려짐
    udej:     { hit: { id: "melee/heavy-cleave", speed: 1.3 } },
    son:      { hit: "melee/uppercut" },                                               // 감아차기
    buzz:     { hit: { id: "status/stunned", life: 1.2 } },                            // 윙윙 소리로 어지럽힘
    minchul:  { muzzle: "projectiles/muzzle-pistol", hit: "impacts/bullet-impact" },
    tupac:    { hit: "melee/dagger-flurry" },                                          // 짧은 주기 연타
    doraji:   { hit: { id: "nature/spore-burst", speed: 2 } },                         // 새싹 = 포자
    choi:     { muzzle: "projectiles/muzzle-pistol", hit: "impacts/crit-hit" },        // 저격
    bam:      { hit: { id: "explosions/small-explosion", speed: 2.5 } },               // 폭탄
    nurse:    { heal: "holy/heal" },
    daechul:  { muzzle: { id: "projectiles/muzzle-shotgun", speed: 2.5 }, hit: "impacts/hit-spark" },   // 조선 총통
    dj:       { hit: { id: "scifi/emp-blast", speed: 2 } },                            // 음파가 퍼짐
    // ---- 대학교 ----
    univ1:    { hit: "impacts/shield-block" },
    univ2:    { hit: { id: "status/confused", life: 1.4 } },                           // 판서에 정신이 혼미
    univ3:    { hit: { id: "nature/acid-splash", speed: 2 } },                         // 이상한 용액
    univ4:    { hit: "melee/thrust" },                                                 // 전력 질주 돌진
    univ5:    { heal: { id: "holy/blessing", life: 1.2 } },
    univ6:    { hit: "ui/exclamation" },                                               // 적발!
    univ7:    { hit: "lightning/thunderclap" },                                        // 방송 굉음
    // ---- 엔터 ----
    ent1:     { hit: { id: "ui/confetti", speed: 2 } },
    ent2:     { hit: { id: "water/splash", speed: 2 } },                               // 술
    ent3:     { hit: { id: "melee/hammer-smash", speed: 1.5 } },
    ent4:     { hit: { id: "impacts/ground-slam", speed: 2.5 } },
    ent5:     { hit: { id: "pickups/power-star", life: 1 } },
    ent6:     { hit: { id: "spawn/coin-drop", speed: 2 } },                            // 돈에 미친 방송인
    ent7:     { hit: { id: "explosions/firework-burst", speed: 2 } },
    // ---- 경찰 ----
    pol1:     { hit: { id: "scifi/force-field", life: 1.2 } },
    pol2:     { hit: { id: "scifi/scanner", life: 1.4 } },                             // 약점 분석
    pol3:     { hit: { id: "water/wave-crash", speed: 2 } },                           // 세이렌
    pol4:     { hit: "impacts/heavy-landing" },
    pol5:     { hit: { id: "shadow/grasping-hands", speed: 2 } },                      // 검거
    pol6:     { hit: { id: "status/slowed", life: 1.2 } },
    pol7:     { hit: { id: "shadow/curse", speed: 2 } },
    // ---- 우주 ----
    space1:   { hit: { id: "shadow/black-hole", life: 1.3 } },                         // 중력 제어
    space2:   { hit: "explosions/plasma-explosion" },
    space3:   { hit: { id: "nature/poison-cloud", life: 1.8 } },
    space4:   { muzzle: { id: "projectiles/muzzle-smg", life: .6 }, hit: "impacts/hit-spark" },
    space5:   { heal: { id: "holy/heal", opts: { palette: ["#0b3d3a", "#1b7f79", "#33c9b8", "#9bf5e6", "#ffffff"] } } },
    space6:   { hit: { id: "fire/meteor", speed: 2.6 } },
    haenyeo:  { hit: { id: "water/splash", speed: 2 } },
    hunter:   { hit: "impacts/bullet-impact" },
    bungeo:   { hit: { id: "ice/snowflake-burst", speed: 2 } },
    camel:    { hit: "impacts/heavy-landing" },
    tteok:    { heal: "holy/heal" },
    space7:   { hit: { id: "arcane/time-stop", speed: 2 } },
  };
  const norm = v => v && (typeof v === "string" ? { id: v } : v);
  let core = null, frame = null, off = null, octx = null, img = null, live = [];
  const mods = {};
  const coreReady = import("./pfx/core/index.js").then(m => core = m).catch(() => {});

  // 덱의 캐릭터가 쓸 이펙트만 미리 불러옴 (첫 공격 때 비어 있지 않게)
  function prepare(ids) {
    for (const id of ids) for (const k of ["hit", "muzzle", "heal"]) {
      const s = norm(MAP[id]?.[k]);
      if (s && !mods[s.id]) mods[s.id] = import(`./pfx/fx/${s.id}.js`).then(m => mods[s.id] = m).catch(() => mods[s.id] = null);
    }
  }
  function spawn(s, x, y, flip) {
    const m = mods[s.id];
    if (!core || !m || m instanceof Promise || live.length >= MAX) return;
    live.push({ fx: core.createFx(m, { x: x * K, y: y * K, flip, seed: (x * 7 + live.length) | 0, ...s.opts }), speed: s.speed || 1, life: s.life || 0, age: 0 });
  }
  // 전투 효과 하나(f)가 처음 나타났을 때: x1 = 공격자, x2 = 맞은 곳 (화면 좌표)
  function fire(f, x1, x2, ground) {
    if (f.side !== "ally" || !f.by) return;
    const set = MAP[f.by]; if (!set) return;
    if (f.kind === "heal") { const s = norm(set.heal); if (s) spawn(s, x2, ground + 4, false); return; }
    const m = norm(set.muzzle), h = norm(set.hit);
    if (m) spawn(m, x1 + (f.dir ?? -1) * 10, ground - 12, (f.dir ?? -1) < 0);   // 이펙트는 오른쪽이 기본: 왼쪽으로 가는 아군은 뒤집음
    if (h) spawn(h, x2, ground + 4, (f.dir ?? -1) < 0);
  }
  function render(g, w, h, dt) {
    if (!live.length || !core) return;
    const fw = Math.ceil(w * K), fh = Math.ceil(h * K);
    if (!frame || frame.w !== fw || frame.h !== fh) {
      frame = core.createFrame(fw, fh); off = document.createElement("canvas"); off.width = fw; off.height = fh;
      octx = off.getContext("2d"); img = octx.createImageData(fw, fh);
    }
    core.clearFrame(frame);
    for (const e of live) {
      e.age += dt; e.fx.update(dt * e.speed);
      if (e.life && e.age >= e.life) e.fx.stop();
      e.fx.draw(frame);
    }
    live = live.filter(e => !e.fx.done());
    core.composite(frame, img.data, null);
    octx.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(off, 0, 0, w, h); g.restore();
  }
  function clear() { live = []; }
  return { MAP, prepare, fire, render, clear, ready: coreReady, count: () => live.length, loaded: id => mods[id] && !(mods[id] instanceof Promise) };
})();
