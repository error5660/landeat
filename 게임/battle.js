// 전투 규칙만 담당 (화면 없음). 적 기지 x=0, 아군 기지 x=field.
function createBattle(data, stageId, deckIds, skillId, playerLevel = 1, rand = Math.random) {
  const C = data.config, stage = data.stages.find(s => s.id === stageId);
  const skill = data.baseSkills.find(s => s.id === skillId);
  const baseHp = (stage.allyHp || 0) + C.playerBase.hp + C.playerBase.hpPerLevel * (playerLevel - 1);
  const B = {
    stage, skill, fieldWidth: C.field, time: 0, result: null, units: [], fx: [],
    ally:  { x: C.field, hp: baseHp, max: baseHp },
    enemy: { x: 0, hp: stage.baseHp, max: stage.baseHp },
    money: C.wallet.start, walletLv: 1,
    deck: [...new Set(deckIds)].slice(0, 8).map(id => ({ def: data.characters.find(c => c.id === id), cd: 0, activeCd: 0 })),
    skillCd: 0, skillUses: skill.uses, boost: 0,
    queue: [], held: stage.waves.filter(w => w.baseBelow > 0),
  };
  // baseBelow 웨이브는 적 기지가 그 % 이하가 된 시점부터 at초 뒤에 시작
  function enqueue(waves, from) {
    for (const w of waves) for (let i = 0; i < w.count; i++) B.queue.push({ ...w, t: from + w.at + i * w.every });
    B.queue.sort((a, b) => a.t - b.t);
  }
  enqueue(stage.waves.filter(w => !(w.baseBelow > 0)), 0);
  const walletMax = () => C.wallet.max + C.wallet.maxPerLevel * (B.walletLv - 1);
  const regen = () => C.wallet.regen + C.wallet.regenPerLevel * (B.walletLv - 1);
  const upCost = () => B.walletLv >= C.wallet.levels ? null : C.wallet.upCost + C.wallet.upCostPerLevel * (B.walletLv - 1);

  function addUnit(def, side, hpMult = 1, atkMult = 1) {
    const u = { def, side, dir: side === "ally" ? -1 : 1, x: side === "ally" ? C.field - 20 : 20,
      hp: def.hp * hpMult, max: def.hp * hpMult, atk: def.atk * atkMult, cd: 0, st: {} };
    B.units.push(u);
    return u;
  }
  const allies = () => B.units.filter(u => u.side === "ally" && u.hp > 0);
  const clamp = x => Math.max(0, Math.min(C.field, x));
  const push = (u, d) => { u.x = clamp(u.x - u.dir * d); };

  function applyMez(src, target) {
    if (src.st.disable) return;                       // 불구: 메즈만 막힘
    for (const m of src.def.mez) {
      if ((target.def.immune || []).includes(m.type) || rand() >= m.chance) continue;
      if (m.type === "push") push(target, m.value);
      else target.st[m.type] = { t: m.duration, v: m.value };   // 같은 종류는 무조건 덮어씀
    }
  }
  function hit(src, target, dmg) {
    target.hp -= dmg;
    applyMez(src, target);
  }
  // 앞(+)/뒤(-) 거리. 살짝 겹쳐 지나친 상대도 때릴 수 있게 -30까지 허용
  const dist = (u, t) => (t.x - u.x) * u.dir;
  const damage = u => u.atk * (u.st.weaken ? 1 - u.st.weaken.v : 1);

  function attack(u) {
    const foes = B.units.filter(f => f.side !== u.side && f.hp > 0);
    const base = u.side === "ally" ? B.enemy : B.ally;
    const far = u.def.attack === "far";
    const [lo, hi] = far ? u.def.band : [-30, u.def.range];
    const inRange = t => dist(u, t) >= lo && dist(u, t) <= hi;
    const targets = foes.filter(inRange).sort((a, b) => dist(u, a) - dist(u, b));
    let hits = targets, hitBase = false, cx;
    if (far) { hitBase = inRange(base); cx = u.x + u.dir * (lo + hi) / 2; }
    else if (targets.length) {
      cx = targets[0].x;
      hits = u.def.attack === "area" ? foes.filter(f => Math.abs(f.x - cx) <= u.def.splash) : [targets[0]];
    } else { hitBase = inRange(base); cx = base.x; }
    if (!hits.length && !hitBase) return false;
    const dmg = damage(u);
    hits.forEach(f => hit(u, f, dmg));
    if (hitBase) base.hp -= dmg;
    B.fx.push({ from: u.x, to: cx, t: 0.15, color: u.def.color, sound: u.def.sound });
    return true;
  }

  B.walletMax = walletMax; B.upCost = upCost; B.addUnit = addUnit; B.hit = hit; B.attack = attack;
  B.spawnBlock = i => {
    const s = B.deck[i];
    if (B.result) return "end";
    if (s.cd > 0) return "cooldown";
    if (B.money < s.def.cost) return "money";
    if (allies().length >= stage.limit) return "limit";
    return null;
  };
  B.spawn = i => {
    if (B.spawnBlock(i)) return false;
    const s = B.deck[i];
    B.money -= s.def.cost; s.cd = s.def.cooldown;
    addUnit(s.def, "ally");
    return true;
  };
  B.upgradeWallet = () => {
    const c = upCost();
    if (B.result || c === null || B.money < c) return false;
    B.money -= c; B.walletLv++;
    return true;
  };
  // 액티브: 그 캐릭터의 살아있는 모든 개체가 각자 주변의 적에게 큰 피해 (불구·정지와 무관하게: 불구는 메즈만, 정지 중은 제외)
  B.useActive = i => {
    const s = B.deck[i], a = s.def.active;
    const users = allies().filter(u => u.def === s.def && !u.st.stop);
    if (B.result || !a || s.activeCd > 0 || !users.length) return false;
    for (const u of users) {
      const front = u.x + u.dir * Math.min(u.def.range, a.radius);
      B.units.filter(f => f.side === "enemy" && Math.abs(f.x - front) <= a.radius).forEach(f => hit(u, f, damage(u) * a.mult));
      B.fx.push({ from: u.x, to: front, t: 0.4, color: "#fff" });
    }
    s.activeCd = a.cooldown;
    return true;
  };
  B.useSkill = () => {
    if (B.result || B.skillCd > 0 || B.skillUses <= 0) return false;
    B.skillUses--; B.skillCd = skill.cooldown;
    const near = B.units.filter(u => u.side === "enemy" && C.field - u.x <= skill.range);
    if (skill.id === "shock") near.forEach(u => push(u, skill.power));
    if (skill.id === "zap") near.forEach(u => { u.hp -= skill.power; });
    if (skill.id === "heal") allies().forEach(u => { u.hp = Math.min(u.max, u.hp + skill.power); });
    if (skill.id === "boost") B.boost = skill.duration;
    B.fx.push({ from: C.field, to: C.field - (skill.range || C.field), t: 0.5, color: "#ffeb3b" });
    return true;
  };

  B.step = dt => {
    if (B.result) return;
    B.time += dt;
    B.money = Math.min(walletMax(), B.money + regen() * dt);
    B.skillCd = Math.max(0, B.skillCd - dt);
    B.boost = Math.max(0, B.boost - dt);
    for (const s of B.deck) { s.cd = Math.max(0, s.cd - dt); s.activeCd = Math.max(0, s.activeCd - dt); }
    const percent = B.enemy.hp / B.enemy.max * 100, ready = B.held.filter(w => percent <= w.baseBelow);
    if (ready.length) { B.held = B.held.filter(w => !ready.includes(w)); enqueue(ready, B.time); }
    while (B.queue.length && B.queue[0].t <= B.time) {
      const w = B.queue.shift();
      addUnit(data.enemies.find(e => e.id === w.enemy), "enemy", w.hpMult, w.atkMult);
    }
    for (const u of B.units) {
      if (u.hp <= 0) continue;
      const stopped = !!u.st.stop;
      for (const k in u.st) if ((u.st[k].t -= dt) <= 0) delete u.st[k];
      if (stopped) continue;
      const rate = u.side === "ally" && B.boost > 0 ? skill.power : 1;
      u.cd = Math.max(0, u.cd - dt * rate);
      const foeBase = u.side === "ally" ? B.enemy : B.ally;
      // 사거리 안에 상대가 있으면 멈추고 공격, 없으면 전진
      const reach = u.def.attack === "far" ? u.def.band : [-30, u.def.range];
      const engaged = [foeBase, ...B.units.filter(f => f.side !== u.side && f.hp > 0)]
        .some(t => dist(u, t) >= reach[0] && dist(u, t) <= reach[1]);
      if (engaged) { if (u.cd <= 0 && attack(u)) u.cd = u.def.interval; }
      // far 유닛은 구간보다 가까운 적에게 막히면 전진하지 않음
      else if (!B.units.some(f => f.side !== u.side && f.hp > 0 && dist(u, f) >= -30 && dist(u, f) <= 30)) {
        const slow = u.st.slow ? 1 - u.st.slow.v : 1;
        u.x = clamp(u.x + u.dir * u.def.speed * slow * rate * dt);
      }
    }
    B.units = B.units.filter(u => {
      if (u.hp > 0) return true;
      if (u.side === "enemy") B.money = Math.min(walletMax(), B.money + u.def.bounty);
      return false;
    });
    B.fx = B.fx.filter(f => (f.t -= dt) > 0);
    if (B.ally.hp <= 0) { B.ally.hp = 0; B.result = "lose"; }
    else if (B.enemy.hp <= B.enemy.max * 0.01) B.result = "win";
  };
  return B;
}
if (typeof module !== "undefined") module.exports = createBattle;
