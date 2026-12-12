// pixelfx(MIT, 게임/pfx/LICENSE)의 도트 이펙트를 전투 화면 위에 얹음.
// 캐릭터·적마다 어울리는 이펙트를 MAP 에서 고름. hit = 맞은 곳, muzzle = 쏘는 곳, heal = 치료받은 곳, big = 액티브·내려치기·포격·진군.
// 긴 이펙트는 자동으로 빠르게, 반복형은 life 초 뒤에 끝냄.
// 항목: "분류/이름" 또는 { id, speed(재생 배속), life(반복형 이펙트를 몇 초 뒤 끝낼지), opts }
const PFX = (() => {
  const K = 2;                 // 이펙트는 캐릭터 도트보다 2배 곱게 그려서 반으로 줄여 얹음 (원본 크기 그대로면 캐릭터(26칸)보다 훨씬 커서)
  const MAX = 14;              // 동시에 그리는 이펙트 상한
  const MAP = {
    // ---- 상시 ----
    prof:     { big: "shadow/dark-explosion", hit: { id: "shadow/hex-sigil", speed: 2.2 } },                         // 능력 봉쇄 = 봉인 문양
    dudu:     { hit: "impacts/blunt-hit" },                                            // 몸통박치기
    lais:     { hit: { id: "nature/quake", speed: 2 } },                               // 거인이 땅을 울림
    einstein: { hit: "lightning/zap-hit" },                                            // 전기 충격으로 정지
    locke:    { hit: "melee/sword-slash" },
    kimjang:  { hit: { id: "ice/snowflake-burst", speed: 2 } },                        // 김장(겨울) + 느려짐
    udej:     { big: "nature/quake", hit: { id: "melee/heavy-cleave", speed: 1.3 } },
    son:      { big: "explosions/cartoon-pow", hit: "melee/uppercut" },                                               // 감아차기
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
    univ7:    { big: "lightning/lightning-strike", hit: "lightning/thunderclap" },                                        // 방송 굉음
    // ---- 엔터 ----
    ent1:     { hit: { id: "ui/confetti", speed: 2 } },
    ent2:     { big: "ui/exclamation", hit: { id: "water/splash", speed: 2 } },                               // 술
    ent3:     { hit: { id: "melee/hammer-smash", speed: 1.5 } },
    ent4:     { hit: { id: "impacts/ground-slam", speed: 2.5 } },
    ent5:     { big: "explosions/firework-burst", hit: { id: "pickups/power-star", life: 1 } },
    ent6:     { hit: { id: "spawn/coin-drop", speed: 2 } },                            // 돈에 미친 방송인
    ent7:     { big: "arcane/star-fall", hit: { id: "explosions/firework-burst", speed: 2 } },
    // ---- 경찰 ----
    pol1:     { hit: { id: "scifi/force-field", life: 1.2 } },
    pol2:     { hit: { id: "scifi/scanner", life: 1.4 } },                             // 약점 분석
    pol3:     { hit: { id: "water/wave-crash", speed: 2 } },                           // 세이렌
    pol4:     { hit: "impacts/heavy-landing" },
    pol5:     { big: "shadow/grasping-hands", hit: { id: "shadow/grasping-hands", speed: 2 } },                      // 검거
    pol6:     { hit: { id: "status/slowed", life: 1.2 } },
    pol7:     { big: "scifi/laser-grid", hit: { id: "shadow/curse", speed: 2 } },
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
    space7:   { big: "shadow/black-hole", hit: { id: "arcane/time-stop", speed: 2 } },
    // ---- 강림 보상 ----
    ttubi:       { hit: "water/splash" },
    jangdok:     { heal: "nature/healing-bloom", hit: "impacts/blunt-hit" },
    ijang:       { hit: "explosions/dirt-explosion" },
    kkaebi:      { hit: "melee/hammer-smash" },
    kkachi:      { hit: "holy/feather-burst" },
    yongyong:    { hit: "water/geyser" },
    posu:        { muzzle: "projectiles/muzzle-shotgun", hit: "impacts/crit-hit" },
    chasa:       { hit: "shadow/curse" },
    haechi:      { hit: "impacts/shield-block" },
    miho:        { hit: "fire/spirit-flame" },
    // ---- 적 ----
    slime:       { hit: "water/splash" },
    rat:         { hit: "melee/claw-swipe" },
    crow:        { hit: "holy/feather-burst" },
    boar:        { hit: "impacts/heavy-landing" },
    frog:        { hit: "nature/acid-splash" },
    golem:       { hit: "nature/boulder" },
    ghost:       { hit: "fire/spirit-flame" },
    witch:       { hit: "shadow/curse" },
    jammer:      { hit: "shadow/hex-sigil" },
    boss:        { hit: "impacts/ground-slam" },
    twin:        { hit: "water/splash" },
    twinling:    { hit: "water/splash" },
    mole:        { hit: "nature/earth-spike" },
    medic:       { hit: "impacts/blunt-hit", heal: "holy/heal" },
    gunner:      { big: "explosions/dirt-explosion" },
    ram:         { hit: "impacts/blunt-hit", big: "impacts/ground-slam" },
    shieldbearer:{ hit: "impacts/shield-block" },
    flagger:     { hit: "melee/thrust", big: "ui/exclamation" },
    sniper:      { muzzle: "projectiles/muzzle-pistol", hit: "impacts/bullet-impact" },
    kingx:       { hit: "nature/quake" },
    crab:        { hit: "melee/double-slash" },
    jelly:       { hit: "lightning/zap-hit" },
    kraken:      { hit: "water/wave-crash", big: "water/geyser" },
    monkey:      { hit: "melee/dagger-flurry" },
    shaman:      { hit: "nature/thorns", heal: "nature/healing-bloom" },
    flytrap:     { hit: "nature/vine-whip" },
    sprout:      { hit: "nature/thorns" },
    yeti:        { hit: "ice/ice-shatter" },
    snowman:     { hit: "ice/snowflake-burst" },
    snowball:    { hit: "ice/snowflake-burst" },
    frost:       { hit: "ice/frost-nova" },
    scorpion:    { hit: "nature/acid-splash" },
    mummy:       { hit: "shadow/grasping-hands" },
    pharaoh:     { hit: "holy/smite", big: "ui/exclamation" },
    rabbit:      { hit: "melee/uppercut" },
    ufo:         { hit: "scifi/emp-blast" },
    eclipse:     { hit: "shadow/eclipse" },
    toadking:    { hit: "nature/toxic-puddle" },
    jarlord:     { hit: "impacts/ground-slam" },
    tractor:     { hit: "explosions/dirt-explosion" },
    goblinlord:  { hit: "melee/hammer-smash", big: "impacts/ground-slam" },
    magpiequeen: { hit: "nature/tornado" },
    imugi:       { hit: "water/wave-crash" },
    blacktiger:  { hit: "melee/claw-swipe" },
    ferryman:    { hit: "shadow/soul-drain" },
    darkhaetae:  { hit: "lightning/thunderclap", big: "nature/quake" },
    gumiho:      { hit: "fire/fire-tornado" },
    cinderdog:   { hit: "fire/fire-ring" },
    ashknight:   { hit: "melee/sword-slash" },
    scarecrow:   { hit: "explosions/small-explosion" },
    digger:      { hit: "melee/heavy-cleave" },
    lantern:     { hit: "fire/spirit-flame" },
    vulture:     { hit: "melee/claw-swipe" },
    drummer:     { hit: "impacts/blunt-hit", big: "ui/exclamation" },
    harpy:       { hit: "nature/leaf-storm" },
    cloudling:   { hit: "lightning/thunderclap" },
    gryphon:     { hit: "melee/spear-sweep" },
    priest:      { hit: "holy/smite", heal: "holy/heal" },
    spark:       { hit: "lightning/zap-hit" },
    ballista:    { big: "explosions/dirt-explosion" },
    imp:         { hit: "fire/flame-pillar" },
    magmaman:    { hit: "fire/flame-pillar" },
    wraith:      { hit: "ice/ice-spikes" },
    icearcher:   { hit: "ice/icicle-fall" },
    voidblob:    { hit: "shadow/shadow-flames" },
    voidmite:    { hit: "shadow/shadow-flames" },
    reaper:      { hit: "melee/scythe-reap" },
    gatelord:    { hit: "nature/boulder", big: "impacts/ground-slam" },
    wormking:    { hit: "nature/earth-spike" },
    elderwood:   { hit: "nature/root-snare" },
    whiteknight: { hit: "melee/heavy-cleave" },
    ashlord:     { hit: "fire/flame-pillar" },
    skywhale:    { hit: "water/wave-crash" },
    highpriest:  { hit: "holy/holy-pillar", heal: "holy/heal-aoe" },
    thunderbeast:{ hit: "lightning/lightning-strike" },
    starcolossus:{ big: "arcane/star-fall" },
    skydragon:   { muzzle: "fire/fire-breath", hit: "explosions/small-explosion" },
    lavaking:    { hit: "fire/meteor", big: "explosions/big-explosion" },
    icequeen:    { hit: "ice/ice-spikes" },
    voideye:     { hit: "shadow/void-orb" },
    leviathan:   { hit: "water/geyser", big: "water/wave-crash" },
    voidemperor: { hit: "shadow/dark-explosion" },
  };
  const norm = v => v && (typeof v === "string" ? { id: v } : v);
  let core = null, frame = null, off = null, octx = null, img = null, live = [];
  const mods = {};
  const coreReady = import("./pfx/core/index.js").then(m => core = m).catch(() => {});

  const PHASE = "explosions/implosion";       // 보스가 체력 단계를 넘을 때
  const load = id => { if (!(id in mods)) mods[id] = import(`./pfx/fx/${id}.js`).then(m => mods[id] = m).catch(() => mods[id] = null); };
  // 이번 전투에 나오는 것만 미리 불러옴 (첫 공격 때 비어 있지 않게)
  function prepare(ids) {
    load(PHASE);
    for (const id of ids) for (const k of ["hit", "muzzle", "heal", "big"]) { const s = norm(MAP[id]?.[k]); if (s) load(s.id); }
  }
  function spawn(s, x, y, flip) {
    const m = mods[s.id];
    if (!core || !m) return load(s.id);
    if (m instanceof Promise || live.length >= MAX) return;
    if (live.some(e => e.id === s.id && e.age < .3 && Math.abs(e.x - x) < 20)) return;   // 같은 곳에 겹치는 것은 하나만
    const { loop, duration } = m.meta;
    live.push({ id: s.id, x, fx: core.createFx(m, { x: x * K, y: y * K, flip, seed: (x * 7 + live.length) | 0, ...s.opts }),
      speed: s.speed || (loop ? 1 : Math.max(1, duration / 1.3)), life: s.life || (loop ? 1.1 : 0), age: 0 });
  }
  // 전투 효과 하나(f)가 처음 나타났을 때: x1 = 공격자, x2 = 맞은 곳 (화면 좌표)
  function fire(f, x1, x2, ground) {
    const set = f.by && MAP[f.by]; if (!set) return;
    const flip = (f.dir ?? -1) < 0;                     // 이펙트는 오른쪽이 기본: 왼쪽으로 가는 아군은 뒤집음
    const one = (v, x, y = ground + 4) => { const s = norm(v); if (s) spawn(s, x, y, flip); };
    if (f.kind === "heal") return one(set.heal, x2);
    if (f.kind === "phase") return one(PHASE, x2);
    if (f.kind === "march") return one(set.big, x2);
    if (f.kind === "boom" || f.act) return one(set.big || set.hit, x2);
    one(set.muzzle, x1 + (f.dir ?? -1) * 10, ground - 12);
    one(set.hit, x2);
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
