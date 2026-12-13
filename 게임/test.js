// node test.js
const assert = require("assert");
const D = require("./data.js"), create = require("./battle.js");
const ids = D.characters.map(c => c.id);
const mk = (stage = "s1", skill = "shock", r = () => 0) => create(D, stage, ids.slice(0, 8), skill, 1, r);

assert.strictEqual(D.characters.length, 60); assert.strictEqual(D.enemies.length, 82); assert.strictEqual(D.stages.length, 245);
D.stages.forEach(s => s.waves.forEach(w => assert(D.enemies.some(e => e.id === w.enemy), w.enemy)));

let B = mk();
const foe = B.addUnit(D.enemies[0], "enemy"); foe.hp = 1e6;
const stopper = d => ({ def: { mez: [{ type: "stop", chance: 1, duration: d }] }, st: {} });
B.hit(stopper(5), foe, 0); B.hit(stopper(1), foe, 0);
assert.strictEqual(foe.st.stop.t, 1, "나중 메즈가 덮어씀");
delete foe.st.stop;
B.hit({ ...stopper(5), st: { disable: {} } }, foe, 0); assert(!foe.st.stop, "불구는 메즈를 막음");
const golem = B.addUnit(D.enemies.find(e => e.id === "crab"), "enemy"); golem.x = 800;
B.hit({ def: { mez: [{ type: "push", chance: 1, value: 50 }] }, st: {} }, golem, 0);
assert.strictEqual(golem.x, 800, "면역");
B.useSkill(); assert(golem.x < 800, "충격파는 면역 무시");

B = mk(); B.money = 1e6;
assert(B.spawn(1)); assert(!B.spawn(1), "재생산 대기");
for (let i = 0; i < 30; i++) { B.deck[1].cd = 0; B.money = 1e4; B.spawn(1); }
assert.strictEqual(B.units.filter(u => u.side === "ally").length, B.stage.limit, "동시 출격 제한");

B = mk(); B.money = 400; const m = B.walletMax(); assert(B.upgradeWallet() && B.walletMax() > m);
B.enemy.hp = B.enemy.max * 0.01; B.step(0.05); assert.strictEqual(B.result, "win");
B = mk(); B.ally.hp = 0; B.step(0.05); assert.strictEqual(B.result, "lose");

B = mk();                                              // 뒤쪽 69까지 때림 (냥코 -320)
for (const [back, ok] of [[60, true], [80, false]]) { const d = B.addUnit(D.characters[1], "ally"); d.x = 500; const e = Object.assign(B.addUnit(D.enemies[0], "enemy"), { x: 500 + back }); B.attack(d); assert.strictEqual(e.hp < e.max, ok, "뒤쪽 " + back); d.hp = e.hp = 0; B.step(0); }

B = mk();                                              // far: 구간 안 전부
const prof = B.addUnit(D.characters[0], "ally"); prof.x = 600;
const [a, b, c] = [550, 520, 500].map(x => Object.assign(B.addUnit(D.enemies[0], "enemy"), { x }));
B.attack(prof);
assert(a.hp === a.max && b.hp < b.max && c.hp < c.max);

// 자동 플레이로 모든 스테이지가 끝까지 도는지
for (const s of D.stages) {
  const g = create(D, s.id, ["dudu", "buzz", "lais", "locke", "einstein", "son", "udej", "prof"], "zap");
  let t = 0;
  while (!g.result && t++ < 20 * 600) {
    if (g.upCost() !== null && g.walletLv < 4) g.upgradeWallet();
    [6, 7, 5, 4, 2, 3, 1, 0].forEach(i => g.spawn(i));
    [5, 6, 7].forEach(i => g.useActive(i));
    g.step(0.05);
  }
  console.log(s.name, g.result, Math.round(g.time) + "초");
  assert(g.result);
}
const { isOpen, NICK_RE } = require("./account.js");
assert(isOpen(D.stages, D.stages[0], {}) && !isOpen(D.stages, D.stages[1], {}));
assert(isOpen(D.stages, D.stages[1], { s1: 1 }) && !isOpen(D.stages, D.stages[2], { s1: 1 }));
assert(isOpen(D.stages, { mode: "explore" }, {}));
const today = new Date().getDay();
assert(isOpen(D.stages, { mode: "explore", days: [today] }, {}) && !isOpen(D.stages, { mode: "explore", days: [(today + 1) % 7] }, {}), "요일 제한");
assert(NICK_RE.test("두두7") && !NICK_RE.test("a") && !NICK_RE.test("a/b"));
const G = require("./growth.js");
assert.deepStrictEqual([1, 2, 6, 11].map(l => Math.round(1000 * G.mult(D, l, 0))), [1000, 1200, 2000, 3000]);
assert(Math.abs(G.mult(D, 61, 1) - G.mult(D, 60, 0) - 0.3) < 1e-9, "60 이후 10%, 플러스는 항상 20%");
const u = G.state({}), dudu = D.characters[1];
assert(!G.levelUp(D, u, "dudu"), "재화 부족");
u.xp = 1e6; while (G.levelUp(D, u, "dudu"));
assert.strictEqual(G.char(u, "dudu").lv, G.levelCap(D, u));
assert.strictEqual(G.levelCap(D, u), 20, "처음 상한");
for (const [n, cap] of [[19, 20], [20, 30], [40, 35], [80, 45], [120, 60], [160, 75], [200, 90]]) assert.strictEqual(G.levelCap(D, { clears: { ["s" + n]: 1, s_abc: 1 } }), cap, "상한 s" + n);
assert.strictEqual(G.playerLevel(D, { playerXp: 1e9 }), 100, "플레이어 최대 레벨");
{ const o = G.state({ chars: { dudu: { lv: 90, form: 3 }, lais: { lv: 12 } } }); o.clears = { s80: 1 }; const before = o.xp;
  assert(G.clampLevels(D, o) && o.chars.dudu.lv === 45 && o.chars.lais.lv === 12 && o.chars.dudu.form === 3, "상한 넘은 레벨 내리기");
  assert.strictEqual(o.xp - before, [...Array(45)].reduce((s, _, i) => s + G.levelCost(D, 45 + i), 0), "쓴 경험치 돌려줌"); assert(!G.clampLevels(D, o)); }
u.clears = { s200: 1 };
while (G.char(u, "dudu").lv < 60) assert(G.levelUp(D, u, "dudu"));
assert(G.evolve(D, u, "dudu") && !G.evolve(D, u, "dudu"), "3형태는 재료 필요");
u.mats.leaf = 12; assert(G.evolve(D, u, "dudu") && u.mats.leaf === 0);
const g3 = G.grown(D, u, dudu);
assert(g3.mez.length === 0 && g3.hp === Math.round(dudu.hp * G.mult(D, 60, 0) * 1.5) && dudu.mez.length === 0);
assert(!G.usePlus(D, u, "dudu"));
assert(G.powerUp(D, u, "max") && create(G.battleData(D, u), "s1", ids, "zap").walletMax() === 550);
const hard = D.stages.find(s => s.id === "m_water3");
assert.deepStrictEqual(G.reward(D, u, hard, 1, Math.random, { hp: .9, time: 100 }).mats, { water: 8 }, "상급 6 + 보너스 2");
assert.deepStrictEqual(G.reward(D, u, hard, 1, Math.random, { hp: .2, time: 999 }).mats, { water: 6 });
assert.strictEqual(G.state({ mats: 2 }).mats.shadow, 8, "예전 재료 1개 = 색마다 4개");
assert.deepStrictEqual(G.nextForm(D, { ...G.state({}), chars: { prof: { form: 2 } } }, "prof").mats, { shadow: 12, crown: 3 });
assert.strictEqual(G.reward(D, u, { reward: { gems: 1 }, first: { gems: 5 } }, 0).gems, 6);
// 보상: 경험치는 최소~최대 사이 무작위, 보석은 첫 클리어에만, 반복할수록 줄어듦(최소 30%)
const s1 = D.stages[0], rw = (prior, r) => G.reward(D, G.state({}), s1, prior, () => r);
assert.deepStrictEqual([rw(0, 0).xp, rw(0, 0.9999).xp, rw(0, 0).gems, rw(1, 0).gems], [30, 60, 10, 0]);
assert.deepStrictEqual([rw(1, 0.9999).xp, rw(99, 0.9999).xp], [48, 6]);
assert(rw(5, 0.9999).xp < rw(1, 0.9999).xp && rw(5, 0).playerXp < s1.reward.playerXp);
const held = create({ ...D, stages: [{ id: "h", baseHp: 100, limit: 5, waves: [{ enemy: "rat", at: 0, count: 1, every: 1, baseBelow: 50 }] }] }, "h", ids, "zap");
held.step(0.05); assert.strictEqual(held.units.length, 0);
held.enemy.hp = 40; held.step(0.05); assert.strictEqual(held.units.length, 1);
const { validate } = require("./editor.js");
assert.deepStrictEqual(validate(D), []);
const bad = structuredClone(D); bad.stages[0].waves[0].enemy = "x"; bad.characters[0].interval = 0; bad.characters.forEach(c => c.start = false);
assert.strictEqual(validate(bad).length, 3);
const v = { ...G.state({}), clears: {} };
assert.deepStrictEqual(D.characters.filter(c => G.owned(v, c)).map(c => c.id), ["dudu"], "처음엔 두두만");
v.clears.s1 = 1; assert(!G.owned(v, D.characters.find(c => c.id === "buzz")), "스테이지 클리어로는 캐릭터를 안 줌");
assert(G.owned(v, { id: "x", unlock: "s1" }), "편집기에서 unlock 을 걸면 동작함");
const gemSources = D.stages.filter(s => s.reward.gems);
assert(gemSources.every(s => +s.id.slice(1) >= 16), "반복 보석은 16스테이지부터");
assert(D.stages.every(s => s.first.gems >= 10), "첫 클리어 보석 10 이상");
assert.strictEqual(G.pull(D, v, 10), null);
v.gems = 200;
const [p1, p2] = G.pull(D, v, 2, () => 0);
assert(!p1.dup && p2.dup && p1.def.grade === "희귀" && v.gems === 0 && G.char(v, p1.def.id).dup === 1);
assert(G.exchange(D, v, p1.def.id) && v.xp === 60 && !G.exchange(D, v, p1.def.id));
v.gems = 100; assert.strictEqual(G.pull(D, v, 1, () => 0.9999)[0].def.grade, "리텍");
// 처음 가진 2명 + 성장 없이 1스테이지를 깰 수 있는지
const first = create(G.battleData(D, G.state({})), "s1", ["dudu"], "zap");
for (let t = 0; !first.result && t < 20 * 600; t++) { first.spawn(0); first.useSkill(); first.step(0.05); }
console.log("시작 덱 1스테이지:", first.result);

// ---- 새 적 능력 ----
const E = id => D.enemies.find(e => e.id === id), prof2 = D.characters[0];
const arena = (r = () => 0) => { const b = create(D, "s5", ids.slice(0, 8), "zap", 1, r); b.enemy.hp = b.enemy.max = 1e9; b.queue = []; b.held = []; return b; };
const still = (b, x, def = prof2) => { const a = b.addUnit(def, "ally"); a.x = x; a.st.stop = { t: 999 }; a.hp = a.max = 1e5; return a; };
{ // 분열
  const b = arena(), t = b.addUnit(E("twin"), "enemy", 1, 1, 300); t.hp = 0; const money = b.money;
  b.step(0.05);
  const kids = b.units.filter(u => u.def.id === "twinling");
  assert(kids.length === 2 && kids.every(k => k.hp === 180 && !k.def.split && Math.abs(k.x - 300) <= 12) && !b.units.includes(t) && b.money > money, "분열");
  kids.forEach(k => { k.hp = 0; }); b.step(0.05); assert(!b.units.some(u => u.def.id === "twinling"), "분열체는 다시 분열 안 함");
}
{ // 땅굴
  const b = arena(), m = b.addUnit(E("mole"), "enemy"), a = still(b, 500);
  for (let i = 0; i < 245 && !m.burrow; i++) b.step(0.05);
  assert(m.burrow > 0, "12초 뒤 땅속으로");
  const hp = m.hp; b.hit({ def: { mez: [{ type: "stop", chance: 1, duration: 3 }] }, st: {} }, m, 999);
  assert(m.hp === hp && !m.st.stop, "땅속은 공격·메즈를 받지 않음");
  b.attack(a); assert(m.hp === hp, "땅속은 일반공격 대상에서 제외");
  for (let i = 0; i < 60 && m.burrow; i++) b.step(0.05);
  assert(!m.burrow && m.x >= 560 && m.cd >= 0.6, "아군 최전방 뒤에 나타나 준비 동작");
  const m2 = arena(); const mm = m2.addUnit(E("mole"), "enemy"); still(m2, 500); mm.st.disable = { t: 999 };
  for (let i = 0; i < 300; i++) m2.step(0.05); assert(!mm.burrow, "불구면 땅굴 못 씀");
}
{ // 치료
  const b = arena(), med = b.addUnit(E("medic"), "enemy", 1, 1, 300), s = b.addUnit(E("slime"), "enemy", 1, 1, 330), boss = b.addUnit(E("boss"), "enemy", 1, 1, 320);
  s.max = 200; s.hp = 100; boss.hp = 100; med.hp = 100; med.healCd = 0;
  b.step(0.05);
  assert(Math.abs(s.hp - 112) < 1 && boss.hp === 100 && med.hp === 100, "6% 치료, 보스·자기 자신 제외");
  assert(med.healCd > 6, "7초 간격");
  med.healCd = 0; med.st.disable = { t: 9 }; s.hp = 100; b.step(0.05); assert(s.hp === 100, "불구면 치료 안 함");
}
{ // 포격
  const b = arena(), g = b.addUnit(E("gunner"), "enemy", 1, 1, 300);
  g.def = { ...g.def, band: [180, 330] };   // 규칙 검사용 거리 (데이터 수치와 무관)
  const lone = still(b, 520), c1 = still(b, 600), c2 = still(b, 610), far = still(b, 900);
  b.step(0.05);
  assert(g.charge?.kind === "shell" && g.charge.x === 600, "밀집 지점 조준");
  for (let i = 0; i < 25; i++) b.step(0.05);
  assert(c1.hp < c1.max && c2.hp < c2.max && lone.hp === lone.max && far.hp === far.max && !g.charge, "범위 안 아군만 피해");
  g.cd = 0; b.step(0.05); assert(g.charge); g.st.stop = { t: 1 }; b.step(0.05);
  assert(!g.charge, "조준 중 정지되면 취소");
}
{ // 공성강타
  const b = arena(), r = b.addUnit(E("ram"), "enemy", 1, 1, 300), a = still(b, 350, D.characters[1]), near = still(b, 420, D.characters[1]), out = still(b, 600, D.characters[1]);
  r.atkCount = 3; r.cd = 0; b.step(0.05);
  assert(r.charge?.kind === "smash" && r.charge.r === 130 && r.atkCount === 0, "3번째 뒤 강타 준비");
  const x = near.x, hp = a.hp; for (let i = 0; i < 22; i++) b.step(0.05);
  assert(near.x > x && a.hp < hp && out.hp === out.max, "범위 안 피해와 밀치기");
  assert(hp - a.hp === Math.round(r.atk * 1.6) || Math.abs(hp - a.hp - r.atk * 1.6) < 1, "1.6배");
  const gx = r.x; b.hit({ def: { mez: [{ type: "push", chance: 1, value: 50 }, { type: "stop", chance: 1, duration: 2 }] }, st: {} }, r, 0); assert(r.x === gx && !r.st.stop, "밀치기·정지 면역");
}
{ // 방패: 피해의 60% 흡수, 파괴 후 그대로, 메즈는 통함
  const b = arena(), sb = b.addUnit(E("shieldbearer"), "enemy", 1, 1, 300), a = still(b, 330);
  b.hit({ def: { mez: [{ type: "slow", chance: 1, value: .5, duration: 3 }] }, st: {} }, sb, 100);
  assert(Math.abs(sb.shield - 1040) < 1e-6 && Math.abs(sb.hp - (1800 - 40)) < 1e-6 && sb.st.slow, "100 피해 → 방패 60, 본체 40, 메즈 적용");
  b.hit({ def: { mez: [] }, st: {} }, sb, 5000);
  assert(sb.shield === 0 && sb.hp < 1800 - 40 - 5000 * .4 + 1, "방패가 모자라면 나머지는 본체");
  const hp = sb.hp; b.hit({ def: { mez: [] }, st: {} }, sb, 100); assert(Math.abs(sb.hp - (hp - 100)) < 1e-6, "파괴 후엔 그대로 피해");
}
{ // 진군 명령: 반경 160 안 동료 15%, 겹치지 않음, 불구면 못 씀
  const b = arena(), fl = b.addUnit(E("flagger"), "enemy", 1, 1, 300), near = b.addUnit(E("slime"), "enemy", 1, 1, 400), far = b.addUnit(E("slime"), "enemy", 1, 1, 500);
  fl.marchCd = 0; b.step(0.05);
  assert(near.buff?.rate === 1.15 && fl.buff && !far.buff, "범위 안만");
  const t = near.buff.t; fl.marchCd = 0; b.step(0.05); assert(near.buff.rate === 1.15 && near.buff.t > t - 0.2, "겹치지 않고 갱신");
  const b2 = arena(), f2 = b2.addUnit(E("flagger"), "enemy", 1, 1, 300), s2 = b2.addUnit(E("slime"), "enemy", 1, 1, 350);
  f2.marchCd = 0; f2.st.disable = { t: 9 }; b2.step(0.05); assert(!s2.buff, "불구면 못 씀");
}
{ // 저격: 사거리 안 가장 뒤 아군 한 명만, 1초 조준, 정지되면 취소
  const b = arena(), sn = b.addUnit(E("sniper"), "enemy", 1, 1, 100);
  const wide = u => (u.def = { ...u.def, range: 360, band: [220, 360] }, u); wide(sn);
  const front = still(b, 330), rear = still(b, 450), mid = still(b, 400), out = still(b, 700);
  b.step(0.05);
  assert(sn.charge?.kind === "snipe" && sn.charge.target === rear, "가장 뒤");
  for (let i = 0; i < 22; i++) b.step(0.05);
  assert(rear.hp < rear.max && front.hp === front.max && mid.hp === mid.max && out.hp === out.max && !sn.charge, "한 명만 피해");
  sn.cd = 0; b.step(0.05); assert(sn.charge); sn.st.stop = { t: 1 }; b.step(0.05); assert(!sn.charge, "정지되면 취소");
  const b2 = arena(), s2 = wide(b2.addUnit(E("sniper"), "enemy", 1, 1, 100)); still(b2, 450); s2.cd = 0; b2.step(0.05); s2.st.disable = { t: 3 }; b2.step(0.05); assert(!s2.charge, "불구면 취소");
}
{ // 각성한 대왕: 65%·30% 단계, 밀치기·정지 면역
  const b = arena(), k = b.addUnit(E("kingx"), "enemy"), a = still(b, 600);
  assert(k.atk === 280 && k.interval === 4.2, "1단계");
  k.hp = k.max * .64; b.step(0.05); assert(k.atk === 330 && k.interval === 3.5 && k.phase === 1 && !k.smash, "2단계");
  k.hp = k.max * .29; b.step(0.05); assert(k.phase === 2 && k.smash.radius === 150 && k.atkCount === 0, "3단계");
  const x = k.x; b.hit({ def: { mez: [{ type: "push", chance: 1, value: 50 }, { type: "stop", chance: 1, duration: 2 }, { type: "slow", chance: 1, value: .3, duration: 2 }] }, st: {} }, k, 0);
  assert(k.x === x && !k.st.stop && k.st.slow, "밀치기·정지 면역, 느려짐은 통함");
}
{ // 클리어 보상 캐릭터: 3번 연속 실패하면 다음엔 확정
  const u = G.state({}), s10 = D.stages.find(s => s.id === "s56");
  for (let i = 0; i < 3; i++) assert.deepStrictEqual(G.reward(D, u, s10, i + 1, () => 0.99).chars, []);
  assert.deepStrictEqual(G.reward(D, u, s10, 4, () => 0.99).chars, ["hunter"], "4번째 확정");
}
// ---- 계정 초기화 제한·옛 데이터 이전 ----
const { recentResets, RESET_LIMIT, withDefaults } = require("./account.js");
const now = 1e12, day = 864e5;
assert.strictEqual(RESET_LIMIT, 3);
assert.deepStrictEqual(recentResets([now - 1e3, now - day - 1, now - day + 1], now), [now - 1e3, now - day + 1]);
assert.deepStrictEqual(recentResets(undefined, now), []);
{
  const old = structuredClone(D); old.version = 1;
  old.enemies = old.enemies.slice(0, 10).map(e => { const c = { ...e }; for (const k of ["desc", "ability", "look", "boss"]) delete c[k]; return c; });
  old.characters.find(c => c.id === "lais").start = true; old.characters.find(c => c.id === "buzz").unlock = "s1";
  old.characters.find(c => c.id === "locke").sprite = "blade"; old.stages[0].reward = { gems: 100, xp: 200, playerXp: 100 }; delete old.stages[0].first;
  const m = withDefaults(D, old);
  assert(m.version === 19 && m.enemies.length === 82 && m.enemies.find(e => e.id === "boss").boss && m.enemies[0].desc, "새 적·도감 글");
  assert(m.characters.filter(c => c.start).length === 1 && m.characters.filter(c => c.unlock).length === 7 && m.characters.find(c => c.id === "locke").sprite === "locke", "시작·클리어 캐릭터·외형");
  assert(!m.stages[0].reward.gems && m.stages[0].first.gems === 10, "보상 규칙");
  assert.deepStrictEqual(withDefaults(D, D).enemies.length, 82);
  const v11 = structuredClone(D); v11.version = 11; v11.characters.find(c => c.id === "ent7").name = "느곰마";
  assert.strictEqual(withDefaults(D, v11).characters.find(c => c.id === "ent7").name, "신태일", "옛 이름 바꾸기");
const v13 = withDefaults(D, { ...structuredClone(D), version: 13, config: { ...D.config, player: { xpPerLevel: 100 } } });
assert.strictEqual(v13.config.player.xpPerLevel, 3000, "옛 게시본의 성장 규칙 교체");
  // v2 게시본: 새 스테이지는 메인 끝에 붙고, 관리자가 고친 보상은 그대로
  const v2 = structuredClone(D); v2.version = 2; v2.stages = [...v2.stages.filter(s => +s.id.slice(1) < 6), { id: "e1", mode: "explore", name: "탐사. 진화의 동굴", reward: {}, waves: [] }]; v2.stages[0].reward.xp = 7;
  const n = withDefaults(D, v2);
  assert(n.characters.length === 60 && n.enemies.length === 82 && n.stages.length === 245 && n.stages[0].reward.xp === 7 && !n.stages.some(s => s.id === "e1") && n.stages.at(-1).id === "m_crown7" && n.stages.some(s => s.id === "adv10") && n.stages[5].id === "s6" && n.stages[7].id === "s8", "v2 게시본에 새 스테이지 추가");
}
// ---- 클리어 보상 캐릭터 (확률, 이미 있으면 안 줌) ----
{
  const s10 = D.stages.find(s => s.id === "s56"), a = G.state({});
  assert.deepStrictEqual(G.reward(D, a, s10, 0, () => 0.99).chars, [], "확률 밖");
  assert.deepStrictEqual(G.reward(D, a, s10, 1, () => 0.49).chars, ["hunter"], "50% 안");
  assert(G.owned(a, D.characters.find(c => c.id === "hunter")));
  assert.deepStrictEqual(G.reward(D, a, s10, 2, () => 0).chars, [], "이미 있으면 안 줌");
}
// ---- 스테이지별 배경음악 ----
Object.assign(global, { addEventListener() {}, document: { addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } });
const { Sound } = require("./audio.js");
const track = id => Sound.stageTrack(D.stages.find(s => s.id === id), D);
assert.deepStrictEqual(["s1", "s3", "s4", "s5", "s12", "s16", "s20", "s25", "m_leaf1", "s40"].map(track), ["battle", "battle", "battle", "battle", "battle", "hard", "boss", "boss", "crystal", "hard"]);
assert.strictEqual(Sound.stageTrack(D.stages.find(s => s.id === "s40"), D, true), "final", "최종 보스가 나온 뒤에만 The Last Stand");
assert(Object.values(Sound.TRACKS).every(n => require("fs").existsSync(`${__dirname}/music/${n}.mp3`)), "음악 파일이 모두 있음");
// ---- 시리즈 캐릭터 28종·모집 ----
{
  const S = D.config.series, mem = id => D.characters.filter(c => c.series === id);
  assert.strictEqual(S.length, 4);
  for (const s of S) assert.deepStrictEqual(["신화", "전설", "리텍"].map(g => mem(s.id).filter(c => c.grade === g).length), [4, 2, 1], s.name);
  assert.strictEqual(D.characters.filter(c => c.series).length, 28);
  assert(S.every(s => s.art.every(id => mem(s.id).some(c => c.id === id))), "배너 대표 캐릭터는 그 시리즈 소속");
  const avg = g => { const l = D.characters.filter(c => c.grade === g); return l.reduce((a, c) => a + c.cost, 0) / l.length; };
  const order = ["일반", "희귀", "영웅", "신화", "전설", "리텍"].map(avg);
  // 대체로 높은 등급이 비싸지만, 바로 아래 등급보다 조금(10% 이내) 싼 것은 허용 (사용자 결정)
  assert(order.every((v, i) => !i || v > order[i - 1] * 0.9), "높은 등급일수록 대체로 비쌈: " + order);
  const u = G.state({ gems: 1e6 }), one = (series, r) => G.pull(D, u, 1, r, series)[0].def.id;
  assert.strictEqual(one("univ", () => .9999), "univ7");
  assert.strictEqual(one("univ", () => .9), "univ4", "신화는 그 시리즈에서만");
  assert.strictEqual(one("", () => .9999), "prof", "상시 모집엔 시리즈 캐릭터가 없음");
  assert.strictEqual(one("", () => .9), "udej");
  for (let i = 0; i < 400; i++) { const d = G.pull(D, u, 1, Math.random, "ent")[0].def; assert(!d.series || d.series === "ent"); }
  for (let i = 0; i < 200; i++) assert(!G.pull(D, u, 1, Math.random, "")[0].def.series);
  // 기간: 끝났거나 아직 시작 전이면 모집 불가, 재화도 안 빠짐
  const D2 = structuredClone(D); D2.config.series[0].end = "2000-01-01T00:00"; D2.config.series[1].start = "2999-01-01T00:00"; D2.config.series[2].off = true;
  const gems = u.gems;
  assert.deepStrictEqual([G.pull(D2, u, 1, Math.random, "univ"), G.pull(D2, u, 1, Math.random, "ent"), G.pull(D2, u, 1, Math.random, "pol")], [null, null, null]);
  assert.deepStrictEqual(G.activeSeries(D2).map(s => s.id), ["space"]);
  assert.strictEqual(u.gems, gems);
  const D3 = structuredClone(D); D3.characters.find(c => c.id === "univ4").weight = 3;   // 가중치: 같은 등급 안에서 3배
  const w = []; for (let i = 0; i < 3000; i++) w.push(G.pull(D3, u, 1, Math.random, "univ")[0].def.id);
  assert(w.filter(x => x === "univ4").length > w.filter(x => x === "univ1").length * 2, "weight");
}
// ---- 시리즈 능력: 방어 태세·회복·액티브·형태 변경 ----
{
  const C = id => D.characters.find(c => c.id === id), foe = { def: { mez: [] }, st: {} };
  const ally = (b, id, x = 500) => { const a = b.addUnit(C(id), "ally"); a.x = x; return a; };
  const hurt = (b, a, n = 1000) => { a.kb = 0; const was = a.hp; b.hit(foe, a, n); return was - a.hp; };
  { // 맞을 때 확률 (철벽남): 발동하면 그 공격부터 25% 감소, 2초 뒤 끝
    const b = arena(() => 0), a = ally(b, "univ1");
    assert.strictEqual(hurt(b, a), 750); assert(a.dr);
    for (let i = 0; i < 45; i++) b.step(0.05); assert(!a.dr, "2초 뒤 끝");
    const c = arena(() => 0.99), d = ally(c, "univ1"); assert.strictEqual(hurt(c, d), 1000, "확률 밖");
  }
  { // 체력 40% 이하 한 번 (푸워)
    const b = arena(), a = ally(b, "ent3");
    hurt(b, a, 3900); assert(a.dr && a.dr.v === 0.2, "40% 이하");
    assert.strictEqual(hurt(b, a, 100), 80);
    for (let i = 0; i < 125; i++) b.step(0.05); assert(!a.dr);
    a.hp = a.max; hurt(b, a, 4000); assert(!a.dr, "전투당 1회");
  }
  { // 주기마다 (바리케이트봇)
    const b = arena(), a = ally(b, "pol1");
    for (let i = 0; i < 239; i++) b.step(0.05); assert(!a.dr);
    for (let i = 0; i < 3; i++) b.step(0.05); assert(a.dr, "12초");
    for (let i = 0; i < 45; i++) b.step(0.05); assert(!a.dr, "2초 뒤 끝");
  }
  { // 회복: 정확히 3명, 자기 자신 제외, 5%
    const b = arena(), y = ally(b, "univ5", 400), t = [1, 2, 3, 4].map(i => { const a = still(b, 400 + i * 10); a.hp = 100 * i; a.max = 1000; return a; });
    y.hp = 10; y.healCd = 0; b.step(0.05);
    assert.deepStrictEqual(t.map(a => Math.round(a.hp)), [150, 250, 350, 400], "체력 낮은 3명만 +5%");
    assert(y.hp === 10, "자기 자신 제외");
  }
  { // 원거리 단일(최소 사거리): 너무 가까운 적은 못 때림
    const b = arena(), a = ally(b, "space2", 900), near = b.addUnit(E("slime"), "enemy", 1, 1, 850);
    assert.strictEqual(b.attack(a), false, "거리 50 은 구간 밖");
    near.x = 790; assert.strictEqual(b.attack(a), true, "거리 110");
  }
  { // 액티브: 겨냥 지점·반경
    const b = create(D, "s5", ["univ7"], "zap", 1, () => 0.99); b.enemy.hp = b.enemy.max = 1e9; b.queue = []; b.held = [];
    const a = ally(b, "univ7", 900), e = [660, 780, 640].map(x => { const f = b.addUnit(E("golem"), "enemy", 1, 1, x); f.hp = f.max = 1e5; return f; });
    assert(b.useActive(0));
    assert.deepStrictEqual(e.map(f => 1e5 - f.hp), [900, 900, 0], "앞 120 지점 중심 반경 130, 공격력 2.5배");
    assert(!b.useActive(0), "재사용 대기");
  }
  { // 두 번 타격
    const b = create(D, "s5", ["space7"], "zap", 1, () => 0.99); b.enemy.hp = b.enemy.max = 1e9; b.queue = []; b.held = [];
    ally(b, "space7", 900).cd = 999; const f = b.addUnit(E("golem"), "enemy", 1, 1, 700); f.hp = f.max = 1e5;   // cd 999: 평타 막음
    b.useActive(0); assert.strictEqual(1e5 - f.hp, 936);
    for (let i = 0; i < 17; i++) b.step(0.05); assert.strictEqual(1e5 - f.hp, 1872, "0.8초 뒤 한 번 더");
    for (let i = 0; i < 40; i++) b.step(0.05); assert(1e5 - f.hp < 2000, "총 2번");
  }
  { // 범위 정지 (면역 제외), 전체 느려짐 (면역 제외)
    const b = create(D, "s5", ["pol5", "pol7"], "zap", 1, () => 0.99); b.enemy.hp = b.enemy.max = 1e9; b.queue = []; b.held = [];
    ally(b, "pol5", 900); ally(b, "pol7", 900);
    const g = b.addUnit(E("slime"), "enemy", 1, 1, 700), gh = b.addUnit(E("ghost"), "enemy", 1, 1, 700), fr = b.addUnit(E("frog"), "enemy", 1, 1, 100);
    b.useActive(0); assert(g.st.stop && !gh.st.stop, "정지, 유령은 면역");
    b.useActive(1); assert(g.st.slow.v === 0.35 && gh.st.slow && !fr.st.slow, "전체 35% 느려짐, 독두꺼비 면역");
  }
  { // 형태별 수치 변경
    const u = G.state({ chars: { univ5: { form: 3 }, univ1: { form: 3 }, ent2: { form: 3 }, univ4: { form: 3 } } }), g = id => G.grown(D, u, C(id));
    assert.strictEqual(g("univ5").heal.rate, 0.07); assert.strictEqual(g("univ5").heal.count, 3);
    assert.deepStrictEqual([g("univ1").guard.chance, g("univ1").guard.v, g("univ1").guard.duration], [0.2, 0.3, 2]);
    assert.deepStrictEqual([g("ent2").march.rate, g("ent2").march.speed], [1.1, 1.15]);
    assert.deepStrictEqual(g("univ4").mez, [{ type: "push", chance: 0.2, value: 35 }], "같은 종류는 덮어씀");
    assert.strictEqual(C("univ5").heal.rate, 0.05, "원본은 그대로");
  }
}
// ---- 6 미만 게시본: 비용·후반 보상·반복 규칙을 새 값으로, 시리즈 캐릭터는 추가 ----
{
  const v5 = structuredClone(D); v5.version = 5; v5.characters = v5.characters.filter(c => !c.series); delete v5.config.series;
  v5.characters.find(c => c.id === "prof").cost = 300; v5.config.repeat = { decay: 0.08, min: 0.3 }; v5.stages.find(s => s.id === "s20").reward.xp = 99999; v5.stages.find(s => s.id === "s2").reward.xp = 77;
  const m = withDefaults(D, v5);
  assert(m.version === 19 && m.characters.length === 60 && m.config.series.length === 4 && m.characters.find(c => c.id === "prof").cost === 1600 && m.config.repeat.decay === 0.2, "비용·반복");
  assert.strictEqual(m.stages.find(s => s.id === "s20").reward.xp, D.stages.find(s => s.id === "s20").reward.xp);
  assert.strictEqual(m.stages.find(s => s.id === "s2").reward.xp, 77, "초반 스테이지는 관리자 값 유지");
}
// 후반으로 갈수록 경험치가 크게 줄었는지
assert(D.stages.find(s => s.id === "s40").reward.xp < 3500 && D.stages.find(s => s.id === "s8").reward.xp < 1300);
assert.deepStrictEqual(validate(D), []);
console.log("OK");
{ // 상시 모집 신규 5명: 3형태 메즈는 기존 효과에 추가
  const G = require("./growth.js"), D2 = require("./data.js");
  const base = D2.characters.filter(c => !c.series && !c.dropStage && ["희귀", "영웅"].includes(c.grade)).map(c => c.id).sort();
  assert.deepStrictEqual(base, ["bam", "buzz", "choi", "daechul", "dj", "einstein", "kimjang", "lais", "locke", "nurse"].sort());
  const dj = D2.characters.find(c => c.id === "dj");
  const g = G.grown ? G.grown(D2, { chars: { dj: { lv: 60, plus: 0, form: 3, own: true } } }, dj) : null;
  if (g) assert.deepStrictEqual(g.mez.map(m => m.type).sort(), ["slow", "stop"]);
  const v6 = structuredClone(D2); v6.version = 6; v6.characters = v6.characters.filter(c => !["choi", "bam", "nurse", "daechul", "dj"].includes(c.id)).map(c => c.id === "locke" ? { ...c, hp: 500, desc: "관리자 글" } : c);
  const mv = require("./account.js").withDefaults(D2, v6), lk = mv.characters.find(c => c.id === "locke");
  assert(mv.characters.length === 60 && lk.hp === 2000 && lk.desc === "관리자 글", "v6 게시본: 신규 추가·기존 6명 능력치만 갱신");
  const v7 = structuredClone(D2); v7.version = 7; v7.characters.find(c => c.id === "lais").grade = "일반";
  const m8 = require("./account.js").withDefaults(D2, v7);
  assert(m8.characters.find(c => c.id === "lais").grade === "희귀" && m8.characters.find(c => c.id === "buzz").grade === "영웅" && !m8.characters.some(c => c.id === "shin"), "v7 게시본: 라이스·버즈 상시 모집, 지운 신태일은 다시 안 생김");
  console.log("신규 5명 OK");
}
{ // 출석 · 미션
  const Q = require("./quest.js"), G = require("./growth.js"), u = G.state({});
  const day = n => new Date(2026, 11, n, 12).getTime();   // 2026-12-07 은 월요일
  assert(Q.checkIn(u, day(7)) && u.gems === 330 && !Q.checkIn(u, day(7)), "출석은 하루 한 번");
  assert(Q.checkIn(u, day(9)) && u.xp === 1000, "하루 빠져도 다음 칸");
  assert(!Q.claim(u, "day", "d1", day(9)));
  Q.add(u, { win: 3, kill: 60, lvup: 3 }, day(9));
  for (const id of ["d1", "d2", "d3"]) assert(Q.claim(u, "day", id, day(9)));
  assert(!Q.claim(u, "day", "d1", day(9)) && !Q.claim(u, "day", "dall", day(9)), "중복 수령·조건 미달 불가");
  assert(Q.claim(u, "day", "d4", day(9)) && Q.claim(u, "day", "dall", day(9)));
  assert(Q.list(u, "day", day(10))[0].have === 0 && Q.list(u, "week", day(13))[0].have === 3, "일일은 다음 날, 주간은 일요일까지 유지");
  assert(Q.list(u, "week", day(14))[0].have === 0 && Q.list(u, "month", day(14))[0].have === 3);
  assert.strictEqual(G.state(u).quest.att.n, 2, "저장 상태에 포함");
  console.log("출석·미션 OK");
  // 업적·칭호
  const v = G.state({});
  assert(!Q.claimAch(v, "a1") && !Q.wear(v, "a1"), "조건 전에는 못 받음");
  Q.add(v, { win: 1 });
  assert(Q.claimAch(v, "a1") && v.gems === 320 && !Q.claimAch(v, "a1"));
  assert(Q.wear(v, "a1") && Q.title(v) === "새내기" && Q.wear(v, "a1") && Q.title(v) === "");
  assert(Q.claimAch(v, "a8", { ch1: 1 }), "계산해서 넘기는 기록");
  // 조합
  const D4 = require("./data.js"), ids = D4.config.combos.flatMap(c => c.chars);
  assert(ids.every(id => D4.characters.some(c => c.id === id)), "조합에 없는 캐릭터");
  const plain = G.battleData(D4, G.state({}), ["dudu"]), boosted = G.battleData(D4, G.state({}), ["dudu", "minchul", "tupac"]);
  assert(boosted.characters.find(c => c.id === "dudu").hp === Math.round(plain.characters.find(c => c.id === "dudu").hp * 1.1), "조합 체력");
  // 새로 끼운 스테이지: 이미 깬 뒤쪽은 계속 열림
  const open = require("./account.js").isOpen, s8 = D4.stages.find(s => s.id === "s8");
  assert(open(D4.stages, s8, { s5: 1, s8: 1 }) && !open(D4.stages, s8, { s5: 1 }));
  console.log("업적·조합 OK");
}

{
  const Growth = require("./growth.js");
  const u = Growth.state({});
  assert.strictEqual(Growth.redeem(u, "아무거나"), "없는 쿠폰이에요");
  Growth.redeem(u, "박주형베타테스트"); Growth.redeem(u, "박주형베타테스트");
  assert(u.gems === 2300 && Growth.state(u).coupons.length === 1, "쿠폰은 한 번만");
  console.log("쿠폰 OK");
}

{
  const { withDefaults } = require("./account.js"), base = require("./data.js"), p = structuredClone(base);
  const twin = (id, name) => ({ ...structuredClone(base.stages[5]), id, name });
  p.stages.push(twin("s_a", "6. 옛 스테이지"), twin("s_b", "7. 옛 스테이지"), twin("s_c", "8. 공사장 입구 복사본"), twin("s_d", "999. 새 판"), twin("s_e", "999. 새 판 복사본"), twin("s_f", "보너스"));
  const ids = withDefaults(base, p).stages.map(s => s.id);
  assert(!["s_a", "s_b", "s_c", "s_e"].some(i => ids.includes(i)) && ids.includes("s_d") && ids.includes("s_f") && ids.length === base.stages.length + 2, "겹치는 스테이지 번호 제거");
  console.log("스테이지 중복 OK");
}
{ // 강림: 30% 보상, 뽑기에는 안 나옴
  const a = D.stages.find(s => s.id === "adv1"), u = G.state({});
  assert.deepStrictEqual(G.reward(D, u, a, 0, () => 0.31).chars, []);
  assert.deepStrictEqual(G.reward(D, u, a, 1, () => 0.29).chars, ["ttubi"]);
  assert(["영웅", "신화", "전설"].every(g => G.pool(D, g, "").every(c => !c.dropStage)), "뽑기 제외");
  console.log("강림 OK");
}
{ // 한 계정 한 기기: 나중에 접속한 쪽만 저장
  const { takenOver } = require("./account.js");
  assert(takenOver({ session: "b" }, "a") && !takenOver({ session: "a" }, "a") && !takenOver({}, "a") && !takenOver(undefined, "a"));
  console.log("접속 잠금 OK");
}
{ // 3~5장 배경: 그림이 있고, 바로 앞 스테이지와 다름
  const later = D.stages.filter(s => /^s\d+$/.test(s.id) && +s.id.slice(1) > 80);
  assert(later.every((s, i) => require("fs").existsSync(__dirname + "/bg/" + s.bg.slice(4) + ".webp") && s.bg !== later[i - 1]?.bg), "3~5장 배경");
  console.log("배경 OK");
}
{ // 이펙트: 모든 캐릭터·적에 있고, 파일(과 그 안에서 부르는 파일)이 있음
  const fs = require("fs"), path = require("path"), P = new Function(fs.readFileSync(__dirname + "/pfx.js", "utf8") + "; return PFX;")();
  assert.deepStrictEqual([...D.characters, ...D.enemies].map(d => d.id).filter(id => !P.MAP[id]), [], "이펙트 없는 캐릭터");
  const seen = new Set(), need = f => { if (seen.has(f)) return; seen.add(f); for (const [, r] of fs.readFileSync(f, "utf8").matchAll(/(?:from|import)\s*"(\.[^"]+)"/g)) need(path.join(path.dirname(f), r)); };
  for (const set of Object.values(P.MAP)) for (const v of Object.values(set)) need(path.join(__dirname, "pfx/fx", (v.id || v) + ".js"));
  need(path.join(__dirname, "pfx/fx/explosions/implosion.js"));
  console.log("이펙트 OK");
}

{ // 히트백: 체력 1/kb 마다 뒤로 튕기고 그동안 무적
  const b = create(D, "s1", ["dudu"], "zap", 1, () => 0.99), u = b.addUnit(D.enemies[0], "enemy", 10, 1, 300), x = u.x, src = { def: { mez: [] }, st: {} };
  b.queue = []; b.hit(src, u, u.max * 0.2); assert(!u.kb, "1/3 전에는 없음");
  b.hit(src, u, u.max * 0.2); assert(u.kb > 0, "1/3 넘으면 히트백");
  const hp = u.hp; b.hit(src, u, 999); assert.strictEqual(u.hp, hp, "히트백 중 무적");
  for (let i = 0; i < 20; i++) b.step(0.05); assert(!(u.kb > 0) && u.x < x - 20, "뒤로 밀림");
  console.log("히트백 OK");
}

{ // 공격 모션: 모든 아군·적에 지정, 끝나면 제자리
  const M = require("./motion.js"), all = [...D.characters, ...D.enemies];
  assert.deepStrictEqual(all.filter(u => !M.MOVES[M.MAP[u.id]]).map(u => u.id), []);
  assert.deepStrictEqual(Object.keys(M.MAP).filter(id => !all.some(u => u.id === id)), []);
  assert.deepStrictEqual(M.pose(all[0], 0, 1), M.pose(all[0], 0, null));
  console.log("공격 모션 OK");
}

{ // 기본 캐릭터 8명: 얻는 순서, 사거리 안 전부 때리기, 옛 게시본(17) 이전
  const got = n => D.characters.filter(c => c.grade === "일반" && G.owned({ ...G.state({}), clears: Object.fromEntries([...Array(n)].map((_, i) => ["s" + (i + 1), 1])) }, c)).length;
  assert.deepStrictEqual([0, 2, 4, 7, 10, 13, 16, 17].map(got), [1, 2, 3, 4, 5, 6, 7, 8]);
  const b = create(D, "s1", ["haenyeo"], "zap", 1, () => 0.99), a = b.addUnit(D.characters.find(c => c.id === "haenyeo"), "ally"); a.x = 500;
  const foes = [500 + 40, 480, 470].map(x => Object.assign(b.addUnit(D.enemies[0], "enemy"), { x }));   // 뒤 40, 앞 20·30 (사거리 24)
  b.attack(a); assert.deepStrictEqual(foes.map(f => f.hp < f.max), [true, true, false]);
  const old = structuredClone(D); old.version = 17;
  Object.assign(old.characters.find(c => c.id === "tteok"), { hp: 1, heal: {}, dropStage: "s80", image: "x" });
  old.stages[0].baseHp = 1; old.stages[20].baseHp = 2;
  const m = withDefaults(D, old), t = m.characters.find(c => c.id === "tteok");
  assert(t.hp === 2000 && !t.heal && !t.dropStage && t.image === "x" && m.stages[0].baseHp === 1000 && m.stages[20].baseHp === 2, "17 → 18");
  console.log("기본 캐릭터 OK");
}
{ // 1~20번만 새 적 세기, 뒤 스테이지는 옛 세기
  const hp = id => { const b = create(D, id, ["dudu"], "zap"); b.queue = [{ enemy: "crow", t: 0, hpMult: 1, atkMult: 1 }]; b.step(0.01); return Math.round(b.units[0].max); };
  assert.deepStrictEqual([hp("s14"), hp("s21")], [4000, 260]);
  const old = structuredClone(D); old.version = 16; delete old.stages[0].newStats;
  const m = withDefaults(D, old);
  assert(m.stages[0].newStats && !m.stages.find(s => s.id === "adv5").newStats, "이전 표시");
  console.log("뒤 스테이지 세기 유지 OK");
}

{ // 연구력: 단계당 0.2초, 최소 2초, 옛 게시본에도 적용
  const u = G.state({}), cd = (id, n) => G.battleData(D, { ...u, power: { ...u.power, research: n } }).characters.find(c => c.id === id).cooldown;
  assert.deepStrictEqual([cd("dudu", 0), cd("dudu", 29), cd("tupac", 29), cd("doraji", 10)], [5, 2, 5.2, 25]);
  u.xp = 40; assert(G.powerUp(D, u, "research") && u.xp === 0 && u.power.research === 1);
  const old = structuredClone(D); old.version = 18; delete old.config.power.research; old.characters.find(c => c.id === "dudu").cooldown = 2;
  const m = withDefaults(D, old);
  assert(m.config.power.research.levels === 29 && m.characters.find(c => c.id === "dudu").cooldown === 5, "18 → 19");
  console.log("연구력 OK");
}
