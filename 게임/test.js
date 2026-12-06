// node test.js
const assert = require("assert");
const D = require("./data.js"), create = require("./battle.js");
const ids = D.characters.map(c => c.id);
const mk = (stage = "s1", skill = "shock", r = () => 0) => create(D, stage, ids.slice(0, 8), skill, 1, r);

assert.strictEqual(D.characters.length, 10); assert.strictEqual(D.enemies.length, 10); assert.strictEqual(D.stages.length, 6);
D.stages.forEach(s => s.waves.forEach(w => assert(D.enemies.some(e => e.id === w.enemy), w.enemy)));

let B = mk();
const foe = B.addUnit(D.enemies[0], "enemy"); foe.hp = 1e6;
const stopper = d => ({ def: { mez: [{ type: "stop", chance: 1, duration: d }] }, st: {} });
B.hit(stopper(5), foe, 0); B.hit(stopper(1), foe, 0);
assert.strictEqual(foe.st.stop.t, 1, "나중 메즈가 덮어씀");
delete foe.st.stop;
B.hit({ ...stopper(5), st: { disable: {} } }, foe, 0); assert(!foe.st.stop, "불구는 메즈를 막음");
const golem = B.addUnit(D.enemies.find(e => e.id === "golem"), "enemy"); golem.x = 800;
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

B = mk();                                              // far: 구간 안 전부
const prof = B.addUnit(D.characters[0], "ally"); prof.x = 600;
const [a, b, c] = [550, 450, 350].map(x => Object.assign(B.addUnit(D.enemies[0], "enemy"), { x }));
B.attack(prof);
assert(a.hp === a.max && b.hp < b.max && c.hp < c.max);

// 자동 플레이로 모든 스테이지가 끝까지 도는지
for (const s of D.stages) {
  const g = create(D, s.id, ["dudu", "shin", "lais", "locke", "einstein", "son", "udej", "prof"], "zap");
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
assert(NICK_RE.test("두두7") && !NICK_RE.test("a") && !NICK_RE.test("a/b"));
const G = require("./growth.js");
assert.deepStrictEqual([1, 2, 6, 11].map(l => Math.round(1000 * G.mult(D, l, 0))), [1000, 1200, 2000, 3000]);
assert(Math.abs(G.mult(D, 61, 1) - G.mult(D, 60, 0) - 0.3) < 1e-9, "60 이후 10%, 플러스는 항상 20%");
const u = G.state({}), dudu = D.characters[1];
assert(!G.levelUp(D, u, "dudu"), "재화 부족");
u.xp = 1e6; while (G.levelUp(D, u, "dudu"));
assert.strictEqual(G.char(u, "dudu").lv, G.levelCap(D, u));
u.playerXp = 1e5; assert.strictEqual(G.levelCap(D, u), 90);
while (G.char(u, "dudu").lv < 60) assert(G.levelUp(D, u, "dudu"));
assert(G.evolve(D, u, "dudu") && !G.evolve(D, u, "dudu"), "3형태는 재료 필요");
u.mats = 3; assert(G.evolve(D, u, "dudu") && u.mats === 0);
const g3 = G.grown(D, u, dudu);
assert(g3.mez.length === 1 && g3.hp === Math.round(dudu.hp * G.mult(D, 60, 0) * 1.5) && dudu.mez.length === 0);
assert(!G.usePlus(D, u, "dudu"));
assert(G.powerUp(D, u, "max") && create(G.battleData(D, u), "s1", ids, "zap").walletMax() === 550);
assert.strictEqual(G.reward(u, D.stages.find(s => s.id === "e1")).mats, 1);
assert.strictEqual(G.reward(u, { reward: { gems: 1 }, first: { gems: 5 } }, true).gems, 6);
const held = create({ ...D, stages: [{ id: "h", baseHp: 100, limit: 5, waves: [{ enemy: "rat", at: 0, count: 1, every: 1, baseBelow: 50 }] }] }, "h", ids, "zap");
held.step(0.05); assert.strictEqual(held.units.length, 0);
held.enemy.hp = 40; held.step(0.05); assert.strictEqual(held.units.length, 1);
const { validate } = require("./editor.js");
assert.deepStrictEqual(validate(D), []);
const bad = structuredClone(D); bad.stages[0].waves[0].enemy = "x"; bad.characters[0].interval = 0; bad.characters.forEach(c => c.start = false);
assert.strictEqual(validate(bad).length, 3);
const v = { ...G.state({}), clears: {} };
assert.deepStrictEqual(D.characters.filter(c => G.owned(v, c)).map(c => c.id), ["dudu", "shin"]);
v.clears.s1 = 1; assert(G.owned(v, D.characters.find(c => c.id === "buzz")));
assert.strictEqual(G.pull(D, v, 10), null);
v.gems = 200;
const [p1, p2] = G.pull(D, v, 2, () => 0);
assert(!p1.dup && p2.dup && p1.def.grade === "희귀" && v.gems === 0 && G.char(v, p1.def.id).dup === 1);
assert(G.exchange(D, v, p1.def.id) && v.xp === 200 && !G.exchange(D, v, p1.def.id));
v.gems = 100; assert.strictEqual(G.pull(D, v, 1, () => 0.9999)[0].def.grade, "리텍");
// 처음 가진 2명 + 성장 없이 1스테이지를 깰 수 있는지
const first = create(G.battleData(D, G.state({})), "s1", ["dudu", "shin"], "zap");
for (let t = 0; !first.result && t < 20 * 600; t++) { first.spawn(1); first.spawn(0); first.useSkill(); first.step(0.05); }
console.log("시작 덱 1스테이지:", first.result);
console.log("OK");
