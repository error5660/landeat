// pixelfx(MIT, 게임/pfx/LICENSE)의 도트 이펙트를 전투 화면 위에 얹음.
// 캐릭터마다 어울리는 이펙트를 MAP 에서 고름. hit = 맞은 곳, muzzle = 쏘는 곳, heal = 치료받은 곳.
// 항목: "분류/이름" 또는 { id, speed(재생 배속), life(반복형 이펙트를 몇 초 뒤 끝낼지), opts }
const PFX = (() => {
  const ONE = 34;              // 한 명만 때리는 공격의 이펙트 폭(화면 도트). 캐릭터가 26칸
  const TEXT = new Set(["explosions/cartoon-pow", "scifi/scanner"]);   // 글자가 있는 이펙트는 뒤집지 않음
  const MAX = 24;              // 동시에 그리는 이펙트 상한
  const TEAL = ["#0b3d3a", "#1b7f79", "#33c9b8", "#9bf5e6", "#ffffff"];
  const MAP = {
    // ---- 상시 ----
    prof:     { charge: "arcane/spell-charge", hit: ["shadow/hex-sigil", "arcane/mana-burst"] },                       // 능력 봉쇄 = 봉인 문양
    dudu:     { hit: ["impacts/blunt-hit", "impacts/hit-spark"] },                                                      // 몸통박치기
    lais:     { hit: ["nature/quake", "impacts/ground-slam"] },                                                         // 거인이 땅을 울림
    einstein: { charge: "lightning/charge-up", hit: ["lightning/zap-hit", "lightning/spark-arc"] },                     // 전기 충격으로 정지
    locke:    { hit: ["melee/double-slash", "impacts/hit-spark"] },
    kimjang:  { charge: "ice/ice-crystal", hit: ["ice/snowflake-burst", "ice/ice-shatter"] },                           // 김장(겨울) + 느려짐
    udej:     { charge: "status/rage", hit: ["melee/heavy-cleave", "impacts/crit-hit"] },
    son:      { hit: ["melee/uppercut", "impacts/hit-flash"] },                                                         // 감아차기
    buzz:     { charge: "critters/bat", hit: ["status/stunned", "lightning/spark-arc"] },                               // 윙윙 소리로 어지럽힘
    minchul:  { muzzle: "projectiles/muzzle-pistol", hit: ["impacts/bullet-impact", "impacts/ricochet"] },
    tupac:    { hit: ["melee/dagger-flurry", "impacts/hit-spark"] },                                                    // 짧은 주기 연타
    doraji:   { charge: "nature/leaf-storm", hit: ["nature/spore-burst", "nature/vine-whip"] },                         // 새싹 = 포자
    choi:     { charge: "scifi/scanner", muzzle: "projectiles/muzzle-pistol", hit: ["impacts/crit-hit", "impacts/bullet-impact"] },   // 저격
    bam:      { charge: "fire/fire-ring", hit: ["explosions/small-explosion", "explosions/cartoon-pow"] },              // 폭탄
    nurse:    { charge: "holy/halo", heal: ["holy/heal", "holy/feather-burst"] },
    daechul:  { charge: "projectiles/flare", muzzle: { id: "projectiles/muzzle-shotgun", t: 1.2 }, hit: ["explosions/dirt-explosion", "impacts/hit-spark"] },   // 조선 총통
    dj:       { charge: "scifi/hologram", hit: ["scifi/emp-blast", "lightning/thunderclap"] },                          // 음파가 퍼짐
    // ---- 대학교 ----
    univ1:    { hit: ["impacts/shield-block", "impacts/parry"] },
    univ2:    { hit: ["status/confused", "arcane/mana-burst"] },                                                        // 판서에 정신이 혼미
    univ3:    { charge: "status/poisoned", hit: ["nature/acid-splash", "nature/toxic-puddle"] },                        // 이상한 용액
    univ4:    { hit: ["melee/thrust", "impacts/heavy-landing"] },                                                       // 전력 질주 돌진
    univ5:    { heal: ["holy/blessing", "holy/heal"] },
    univ6:    { charge: "ui/exclamation", hit: ["ui/exclamation", "impacts/hit-flash"] },                               // 적발!
    univ7:    { charge: "lightning/charge-up", hit: ["lightning/thunderclap", "scifi/emp-blast"] },                     // 방송 굉음
    // ---- 엔터 ----
    ent1:     { hit: ["ui/confetti", "explosions/firework-burst"] },
    ent2:     { hit: ["water/splash", "water/bubbles"] },                                                               // 술
    ent3:     { hit: ["melee/hammer-smash", "impacts/ground-slam"] },
    ent4:     { hit: ["impacts/ground-slam", "explosions/dirt-explosion"] },
    ent5:     { charge: "pickups/power-star", hit: ["pickups/power-star", "impacts/crit-hit"] },
    ent6:     { charge: "pickups/loot-beam", hit: ["spawn/coin-drop", "pickups/coin-spin"] },                           // 돈에 미친 방송인
    ent7:     { muzzle: "explosions/firework-rocket", hit: ["explosions/firework-burst", "ui/confetti"] },
    // ---- 경찰 ----
    pol1:     { hit: ["scifi/force-field", "impacts/shield-block"] },
    pol2:     { charge: "scifi/scanner", hit: ["scifi/glitch", "impacts/hit-spark"] },                                  // 약점 분석
    pol3:     { hit: ["water/wave-crash", "ui/exclamation"] },                                                          // 세이렌
    pol4:     { hit: ["melee/spin-slash", "impacts/hit-spark"] },
    pol5:     { hit: ["shadow/grasping-hands", "scifi/tractor-beam"] },                                                 // 검거
    pol6:     { hit: ["status/slowed", "scifi/force-field"] },
    pol7:     { charge: "shadow/shadow-flames", hit: ["shadow/curse", "shadow/soul-drain"] },
    // ---- 우주 ----
    space1:   { hit: ["shadow/black-hole", "shadow/void-orb"] },                                                        // 중력 제어
    space2:   { charge: "lightning/plasma-ball", muzzle: "projectiles/plasma-shot", hit: ["explosions/plasma-explosion", "impacts/hit-spark"] },
    space3:   { hit: ["nature/poison-cloud", "nature/toxic-puddle"] },
    space4:   { muzzle: { id: "projectiles/muzzle-smg", life: .6 }, hit: ["impacts/bullet-impact", "impacts/ricochet"] },
    space5:   { heal: [{ id: "holy/heal", opts: { palette: TEAL } }, { id: "holy/heal-aoe", opts: { palette: TEAL } }] },
    space6:   { charge: "fire/fireball", hit: ["fire/meteor", "explosions/dirt-explosion"] },
    space7:   { charge: "arcane/magic-circle-cast", hit: ["arcane/time-stop", "arcane/star-fall"] },
    // ---- 한국 설화·생활 ----
    ttubi:    { hit: ["water/splash", "impacts/ground-slam"] },
    jangdok:  { heal: ["nature/healing-bloom", "holy/heal"] },
    ijang:    { hit: ["impacts/heavy-landing", "explosions/dirt-explosion"] },
    kkaebi:   { charge: "pickups/power-star", hit: ["melee/hammer-smash", "explosions/cartoon-pow"] },
    kkachi:   { hit: ["critters/bird", "impacts/hit-spark"] },
    yongyong: { charge: "fire/fire-breath", hit: ["water/geyser", "water/whirlpool"] },
    posu:     { muzzle: { id: "projectiles/muzzle-shotgun", t: 1.2 }, hit: ["impacts/crit-hit", "impacts/bullet-impact"] },
    chasa:    { charge: "shadow/necro-skulls", hit: ["melee/scythe-reap", "shadow/soul-drain"] },
    haechi:   { hit: ["holy/smite", "impacts/ground-slam"] },
    miho:     { charge: "fire/spirit-flame", hit: ["fire/spirit-flame", "status/charmed"] },
    haenyeo:  { hit: ["water/splash", "water/wave-crash"] },
    hunter:   { muzzle: "projectiles/muzzle-pistol", hit: ["nature/thorns", "impacts/bullet-impact"] },
    bungeo:   { hit: ["ice/snowflake-burst", "ice/freeze"] },
    camel:    { hit: ["impacts/heavy-landing", "explosions/dirt-explosion"] },
    tteok:    { heal: ["holy/heal", "pickups/heart-pickup"] },
    // ---- 적 (일반은 한 겹, 보스는 준비·두 겹) ----
    slime: { hit: "impacts/blunt-hit" }, rat: { hit: "impacts/hit-spark" }, crow: { hit: "melee/claw-swipe" }, boar: { hit: "impacts/heavy-landing" },
    frog: { charge: "critters/frog", hit: "nature/acid-splash" }, golem: { hit: "impacts/ground-slam" }, ghost: { hit: "shadow/soul-drain" },
    witch: { charge: "arcane/spell-charge", hit: "shadow/curse" }, jammer: { hit: "scifi/glitch" },
    boss: { charge: "status/rage", hit: ["impacts/ground-slam", "impacts/crit-hit"] },
    twin: { hit: "impacts/blunt-hit" }, twinling: { hit: "impacts/hit-spark" }, mole: { hit: "explosions/dirt-explosion" },
    medic: { heal: "holy/heal" }, gunner: { charge: "projectiles/flare", hit: "explosions/small-explosion" },
    ram: { charge: "status/rage", hit: ["impacts/ground-slam", "explosions/dirt-explosion"] },
    shieldbearer: { hit: "impacts/blunt-hit" }, flagger: { hit: "melee/thrust" }, sniper: { charge: "scifi/scanner", hit: "impacts/crit-hit" },
    kingx: { charge: "status/rage", hit: ["impacts/ground-slam", "shadow/dark-explosion"] },
    crab: { hit: "melee/claw-swipe" }, jelly: { hit: "lightning/zap-hit" },
    kraken: { charge: "water/whirlpool", hit: ["water/wave-crash", "impacts/ground-slam"] },
    monkey: { hit: "melee/claw-swipe" }, shaman: { heal: "nature/healing-bloom", hit: "nature/spore-burst" },
    flytrap: { charge: "nature/leaf-storm", hit: ["nature/vine-whip", "nature/thorns"] }, sprout: { hit: "nature/vine-whip" },
    yeti: { hit: "impacts/heavy-landing" }, snowman: { hit: "ice/snowflake-burst" }, snowball: { hit: "ice/ice-shatter" },
    frost: { charge: "ice/ice-crystal", hit: ["ice/ice-spikes", "ice/frost-nova"] },
    scorpion: { hit: "melee/thrust" }, mummy: { hit: "melee/claw-swipe" },
    pharaoh: { charge: "arcane/rune-circle", hit: ["holy/smite", "shadow/curse"] },
    rabbit: { hit: "impacts/hit-spark" }, ufo: { charge: "scifi/laser-grid", hit: "lightning/lightning-strike" },
    eclipse: { charge: "shadow/eclipse", hit: ["shadow/dark-explosion", "shadow/void-orb"] },
    toadking: { charge: "critters/frog", hit: ["water/splash", "impacts/ground-slam"] },
    jarlord: { charge: "status/rage", hit: ["impacts/ground-slam", "explosions/dirt-explosion"] },
    tractor: { charge: "scifi/jetpack", hit: ["impacts/heavy-landing", "explosions/small-explosion"] },
    goblinlord: { charge: "status/rage", hit: ["melee/hammer-smash", "impacts/ground-slam"] },
    magpiequeen: { charge: "lightning/storm-cloud", hit: ["lightning/lightning-strike", "critters/bird"] },
    imugi: { charge: "water/whirlpool", hit: ["water/geyser", "water/wave-crash"] },
    blacktiger: { charge: "status/rage", hit: ["melee/claw-swipe", "impacts/crit-hit"] },
    ferryman: { charge: "shadow/necro-skulls", hit: ["shadow/grasping-hands", "shadow/soul-drain"] },
    darkhaetae: { charge: "shadow/shadow-flames", hit: ["shadow/dark-explosion", "impacts/ground-slam"] },
    gumiho: { charge: "fire/spirit-flame", hit: ["fire/spirit-flame", "status/charmed"] },
    cinderdog: { hit: "fire/fireball" }, ashknight: { hit: "melee/sword-slash" }, scarecrow: { hit: "fire/fireball" },
    digger: { hit: "explosions/dirt-explosion" }, lantern: { hit: "fire/spirit-flame" }, vulture: { hit: "melee/claw-swipe" },
    drummer: { hit: "scifi/emp-blast" }, harpy: { hit: "melee/claw-swipe" }, cloudling: { hit: "lightning/zap-hit" },
    gryphon: { hit: "melee/claw-swipe" }, priest: { heal: "holy/heal", hit: "shadow/curse" }, spark: { hit: "lightning/zap-hit" },
    ballista: { charge: "projectiles/flare", hit: "explosions/dirt-explosion" }, imp: { hit: "fire/fireball" },
    magmaman: { hit: "impacts/ground-slam" }, wraith: { hit: "ice/ice-shatter" },
    icearcher: { charge: "ice/ice-lance", hit: ["ice/ice-lance", "impacts/crit-hit"] },
    voidblob: { hit: "shadow/void-orb" }, voidmite: { hit: "impacts/hit-spark" }, reaper: { hit: "melee/scythe-reap" },
    gatelord: { charge: "status/rage", hit: ["impacts/ground-slam", "impacts/heavy-landing"] },
    wormking: { charge: "status/rage", hit: ["impacts/ground-slam", "nature/earth-spike"] },
    elderwood: { charge: "nature/leaf-storm", hit: ["nature/earth-spike", "nature/thorns"] },
    whiteknight: { charge: "status/rage", hit: ["melee/double-slash", "ice/ice-shatter"] },
    ashlord: { charge: "fire/fire-ring", hit: ["fire/flame-pillar", "shadow/dark-explosion"] },
    skywhale: { charge: "water/whirlpool", hit: ["water/wave-crash", "nature/tornado"] },
    highpriest: { charge: "arcane/magic-circle-cast", heal: "holy/heal-aoe", hit: ["shadow/curse", "shadow/dark-explosion"] },
    thunderbeast: { charge: "lightning/charge-up", hit: ["lightning/lightning-strike", "lightning/chain-lightning"] },
    starcolossus: { charge: "projectiles/flare", hit: ["explosions/dirt-explosion", "nature/quake"] },
    skydragon: { charge: "fire/fire-breath", hit: ["fire/fireball", "lightning/lightning-strike"] },
    lavaking: { charge: "fire/fire-ring", hit: ["fire/meteor", "impacts/ground-slam"] },
    icequeen: { charge: "ice/frost-breath", hit: ["ice/blizzard-vortex", "ice/frost-nova"] },
    voideye: { charge: "shadow/void-orb", hit: ["shadow/black-hole", "shadow/eclipse"] },
    leviathan: { charge: "water/whirlpool", hit: ["water/geyser", "water/wave-crash"] },
    voidemperor: { charge: "shadow/eclipse", hit: ["shadow/dark-explosion", "shadow/black-hole"] },
  };
  // 항목 하나 또는 여러 개 → 배열. t = 원하는 길이(초): 한 번 도는 이펙트는 그 길이에 맞게 빠르게, 반복형은 그 시간 뒤에 끝냄
  const norm = v => (v === undefined ? [] : [].concat(v)).map(x => typeof x === "string" ? { id: x } : x);
  let core = null, live = [];
  const mods = {};
  const coreReady = import("./pfx/core/index.js").then(m => core = m).catch(() => {});

  // 덱의 캐릭터가 쓸 이펙트만 미리 불러옴 (첫 공격 때 비어 있지 않게)
  function prepare(ids) {
    for (const id of ids) for (const k of ["hit", "muzzle", "heal", "charge"]) for (const s of norm(MAP[id]?.[k])) {
      if (!mods[s.id]) mods[s.id] = import(`./pfx/fx/${s.id}.js`).then(m => mods[s.id] = m).catch(() => mods[s.id] = null);
    }
  }
  function spawn(s, x, y, flip, width = ONE, t = .9) {
    const m = mods[s.id];
    if (!core || !m || m instanceof Promise || live.length >= MAX) return;
    const loop = !!m.meta?.loop, dur = m.meta?.duration || 1, want = s.t ?? t;
    const speed = s.speed ?? (loop ? 1 : Math.min(4.5, Math.max(1, dur / want)));
    const [w, h] = m.meta?.size || [128, 128], [ox, oy] = m.meta?.origin || [w / 2, h * .75];
    // 그림은 캔버스의 7할쯤을 채움 → 그 폭이 공격 범위(width)가 되게 줄임. 키 큰 이펙트는 높이도 제한
    const scale = Math.min(.8, width / (w * .7), Math.max(70, width) / h);
    const off = document.createElement("canvas"); off.width = w; off.height = h;
    const octx = off.getContext("2d");
    live.push({ fx: core.createFx(m, { x: ox, y: oy, flip: flip && !TEXT.has(s.id), seed: (x * 7 + live.length) | 0, ...s.opts }), frame: core.createFrame(w, h), off, octx, img: octx.createImageData(w, h),
      x: x - ox * scale, y: y - oy * scale, w: w * scale, h: h * scale, speed, life: s.life ?? (loop ? want : 0), age: 0 });
  }
  // 전투 효과 하나(f)가 처음 나타났을 때: x1 = 공격자, x2 = 맞은 곳 (화면 좌표), r = 범위 공격의 반지름(화면 좌표). kind "wind" = 선딜 시작 (f.t = 선딜 길이)
  function fire(f, x1, x2, ground, r = 0) {
    if (!f.by) return;
    const set = MAP[f.by]; if (!set) return;
    const flip = (f.dir ?? -1) < 0;   // 이펙트는 오른쪽이 기본: 왼쪽으로 가는 아군은 뒤집음
    if (f.kind === "wind") { for (const s of norm(set.charge)) spawn(s, x1, ground + 4, flip, ONE, Math.max(.4, f.t)); return; }
    if (f.kind === "heal") { for (const s of norm(set.heal)) spawn(s, x2, ground + 4, false); return; }
    for (const s of norm(set.muzzle)) spawn(s, x1 + (f.dir ?? -1) * 10, ground - 12, flip, 24);
    for (const s of norm(set.hit)) spawn(s, x2, ground + 4, flip, r ? r * 2 : ONE);
  }
  function render(g, w, h, dt) {
    if (!live.length || !core) return;
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    for (const e of live) {
      e.age += dt; e.fx.update(dt * e.speed);
      if (e.life && e.age >= e.life) e.fx.stop();
      core.clearFrame(e.frame); e.fx.draw(e.frame);
      core.composite(e.frame, e.img.data, null);
      e.octx.putImageData(e.img, 0, 0);
      g.drawImage(e.off, e.x, e.y, e.w, e.h);
    }
    g.restore();
    live = live.filter(e => !e.fx.done());
  }
  function clear() { live = []; }
  return { MAP, prepare, fire, render, clear, ready: coreReady, count: () => live.length, loaded: id => mods[id] && !(mods[id] instanceof Promise) };
})();
