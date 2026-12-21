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
    later: [], queue: [], held: stage.waves.filter(w => w.baseBelow > 0),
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

  function addUnit(def, side, hpMult = 1, atkMult = 1, x) {
    const u = { def, side, dir: side === "ally" ? -1 : 1, x: x ?? (side === "ally" ? C.field - 20 : 20),
      hp: def.hp * hpMult, max: def.hp * hpMult, atk: def.atk * atkMult, atkMult, interval: def.interval, cd: 0, st: {}, buff: null, phase: 0, dr: null, guardCd: def.guard?.every || 0, lastUsed: false,
      shield: (def.shield?.hp || 0) * hpMult, shieldMax: (def.shield?.hp || 0) * hpMult, marchCd: def.march?.every || 0,
      atkCount: 0, burrow: 0, burrowCd: def.burrow?.every || 0, healCd: def.heal?.every || 0, charge: null, wind: 0, rest: 0 };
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
    if (target.burrow) return;                        // 땅속은 아무것도 닿지 않음
    const g = target.def.guard;                       // 방어 태세: 맞을 때 확률 / 체력 이하 한 번 / 주기마다 → 잠시 받는 피해 감소
    if (g?.chance && !target.dr && rand() < g.chance) target.dr = { t: g.duration, v: g.v };
    if (target.dr) dmg *= 1 - target.dr.v;
    if (target.shield > 0) {                          // 방패: 피해의 일부를 흡수, 0이 되면 파괴 (회복 없음)
      const take = Math.min(target.shield, dmg * target.def.shield.absorb);
      target.shield -= take; dmg -= take;
    }
    target.hp -= dmg;
    if (g?.below && !target.lastUsed && target.hp > 0 && target.hp <= target.max * g.below) { target.lastUsed = true; target.dr = { t: g.duration, v: g.v }; }
    applyMez(src, target);
  }
  // 앞(+)/뒤(-) 거리. 살짝 겹쳐 지나친 상대도 때릴 수 있게 -30까지 허용
  const dist = (u, t) => (t.x - u.x) * u.dir;
  const damage = u => u.atk * (u.st.weaken ? 1 - u.st.weaken.v : 1);

  function attack(u) {
    const foes = B.units.filter(f => f.side !== u.side && f.hp > 0 && !f.burrow);
    const base = u.side === "ally" ? B.enemy : B.ally;
    const far = u.def.attack === "far";
    const [lo, hi] = u.def.band || [-30, u.def.range];   // band 가 있으면 가까운 쪽은 못 때림 (원거리 단일·범위)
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
    B.fx.push({ from: u.x, to: cx, r: u.def.attack === "area" ? u.def.splash : 0, t: 0.15, color: u.def.color, sound: u.def.sound, by: u.def.id, side: u.side, dir: u.dir });
    return true;
  }

  // ---- 적 특수 능력 ----
  const foesOf = u => B.units.filter(f => f.side !== u.side && f.hp > 0 && !f.burrow);
  const baseOf = u => u.side === "ally" ? B.enemy : B.ally;
  // 땅굴에서 나옴: 아군 최전방(적 기지에 가장 가까운 아군) 바로 뒤
  function emerge(u) {
    const front = allies().reduce((a, f) => !a || f.x < a.x ? f : a, null);
    if (front) u.x = clamp(Math.max(u.x, front.x + 60));
    u.burrow = 0; u.burrowCd = u.def.burrow.every; u.cd = Math.max(u.cd, u.def.burrow.ready);
  }
  // 치료: 체력이 깎인 동료 중 체력이 낮은 순서로 1~count 마리
  function heal(u) {
    const h = u.def.heal;
    const hurt = B.units.filter(f => f.side === u.side && f !== u && f.hp > 0 && f.hp < f.max && !f.def.boss && Math.abs(f.x - u.x) <= h.radius).sort((a, b) => a.hp - b.hp);
    const picks = hurt.slice(0, h.exact ? h.count : 1 + Math.floor(rand() * h.count));
    for (const f of picks) { f.hp = Math.min(f.max, f.hp + f.max * h.rate); B.fx.push({ kind: "heal", from: u.x, to: f.x, t: 0.5, color: "#69f0ae", by: u.def.id, side: u.side, dir: u.dir }); }
    return picks.length > 0;
  }
  // 포격 조준: 구간 안에서 아군이 가장 많이 모인 지점 (없으면 구간 안의 기지)
  function aim(u) {
    const [lo, hi] = u.def.band, foes = foesOf(u).filter(f => dist(u, f) >= lo && dist(u, f) <= hi);
    if (foes.length) {
      const crowd = f => foes.filter(o => Math.abs(o.x - f.x) <= u.def.splash).length;
      return foes.reduce((best, f) => crowd(f) > crowd(best) || (crowd(f) === crowd(best) && dist(u, f) < dist(u, best)) ? f : best).x;
    }
    const base = baseOf(u);
    return dist(u, base) >= lo && dist(u, base) <= hi ? base.x : null;
  }
  // 강타 조준: 가장 가까운 상대 (없으면 사거리 안의 기지)
  function nearest(u) {
    const t = foesOf(u).filter(f => dist(u, f) >= -30 && dist(u, f) <= u.def.range).sort((a, b) => dist(u, a) - dist(u, b))[0];
    return t ? t.x : dist(u, baseOf(u)) <= u.def.range ? baseOf(u).x : null;
  }
  // 저격: 사거리 안에서 가장 뒤쪽(자신에게서 가장 먼) 상대. 없으면 사거리 안의 기지
  function rearmost(u) {
    const [lo, hi] = u.def.band, base = baseOf(u);
    const t = foesOf(u).filter(f => dist(u, f) >= lo && dist(u, f) <= hi).sort((a, b) => dist(u, b) - dist(u, a))[0];
    return t || (dist(u, base) >= lo && dist(u, base) <= hi ? base : null);
  }
  const smashOf = u => u.smash || u.def.smash;
  // 선딜(공격 시작~타격)·후딜(타격 후 제자리). 공격 주기(interval)는 선딜 포함이라 선딜+후딜이 주기보다 길지 않으면 초당 피해는 그대로
  const foreOf = u => Math.min(u.def.fore ?? 0, u.interval * 0.9);
  const backOf = u => u.def.back ?? 0;
  function strike(u) {
    u.wind = 0;
    if (attack(u)) { u.cd = u.interval - foreOf(u); u.atkCount++; u.rest = backOf(u); }   // 선딜 동안 상대가 사라졌으면 헛스윙: 바로 다시 찾음
  }
  const windFx = (u, t) => B.fx.push({ kind: "wind", from: u.x, to: u.x, t, by: u.def.id, side: u.side, dir: u.dir });
  function act(u) {
    const d = u.def;
    if (d.attack === "snipe") { const t = rearmost(u); if (t) { u.charge = { kind: "snipe", target: t, x: t.x, t: d.snipe.delay, max: d.snipe.delay, r: 0 }; windFx(u, d.snipe.delay); } return; }
    if (d.attack === "shell") { const x = aim(u); if (x !== null) { u.charge = { kind: "shell", x, t: d.shell.delay, max: d.shell.delay, r: d.splash }; windFx(u, d.shell.delay); } return; }
    const sm = smashOf(u);
    if (sm && u.atkCount >= sm.every) {
      const x = nearest(u);
      if (x !== null) { u.charge = { kind: "smash", x, t: sm.delay, max: sm.delay, r: sm.radius }; u.atkCount = 0; windFx(u, sm.delay); }
      return;
    }
    if (foreOf(u) > 0) { u.wind = u.windMax = foreOf(u); B.fx.push({ kind: "wind", from: u.x, to: u.x, t: u.wind, by: u.def.id, side: u.side, dir: u.dir }); return; }
    if (attack(u)) { u.cd = u.interval; u.atkCount++; u.rest = backOf(u); }
  }
  function release(u) {
    const c = u.charge, s = smashOf(u), base = baseOf(u);
    u.charge = null; u.cd = u.interval; u.rest = backOf(u);
    if (c.kind === "snipe") {                           // 조준한 한 명만 맞음 (그 사이 죽었으면 불발)
      const t = c.target;
      if (t.hp > 0 && !t.burrow) { const dmg = damage(u); if (t === base) base.hp -= dmg; else hit(u, t, dmg); B.fx.push({ from: u.x, to: t.x, t: 0.15, color: "#ff5252", by: u.def.id, side: u.side, dir: u.dir }); }
      return;
    }
    const foes = foesOf(u).filter(f => Math.abs(f.x - c.x) <= c.r);
    const dmg = damage(u) * (c.kind === "smash" ? s.mult : 1);
    for (const f of foes) { hit(u, f, dmg); if (c.kind === "smash" && !(f.def.immune || []).includes("push")) push(f, s.push); }
    if (Math.abs(base.x - c.x) <= c.r) base.hp -= dmg;
    B.fx.push({ kind: "boom", x: c.x, r: c.r, from: c.x, to: c.x, t: 0.4, color: u.def.color, by: u.def.id, side: u.side, dir: u.dir });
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
    // at=겨냥 지점(앞 거리, 없으면 사거리와 반경 중 작은 값), mult=피해 배수(없으면 피해 없음), hits·gap=여러 번 타격, stop=범위 정지(초)
    const blast = u => {
      if (u.hp <= 0) return;
      const front = u.x + u.dir * (a.at ?? Math.min(u.def.range, a.radius));
      if (a.mult) B.units.filter(f => f.side === "enemy" && f.hp > 0 && !f.burrow && Math.abs(f.x - front) <= a.radius).forEach(f => {
        hit(u, f, damage(u) * a.mult);
        if (a.stop && !(f.def.immune || []).includes("stop")) f.st.stop = { t: a.stop };
      });
      B.fx.push({ from: u.x, to: front, t: 0.4, color: "#fff" });
    };
    for (const u of users) {
      blast(u);
      for (let k = 1; k < (a.hits || 1); k++) B.later.push({ t: B.time + k * a.gap, run: () => blast(u) });
    }
    if (a.slowAll) for (const f of B.units) if (f.side === "enemy" && !(f.def.immune || []).includes("slow")) f.st.slow = { t: a.slowAll.duration, v: a.slowAll.value };
    s.activeCd = a.cooldown;
    return true;
  };
  B.useSkill = () => {
    if (B.result || B.skillCd > 0 || B.skillUses <= 0) return false;
    B.skillUses--; B.skillCd = skill.cooldown;
    const near = B.units.filter(u => u.side === "enemy" && !u.burrow && C.field - u.x <= skill.range);
    if (skill.id === "shock") near.forEach(u => push(u, skill.power));
    if (skill.id === "zap") near.forEach(u => hit({ def: { mez: [] }, st: {} }, u, skill.power));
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
    B.later = B.later.filter(l => l.t > B.time || (l.run(), false));
    const percent = B.enemy.hp / B.enemy.max * 100, ready = B.held.filter(w => percent <= w.baseBelow);
    if (ready.length) { B.held = B.held.filter(w => !ready.includes(w)); enqueue(ready, B.time); }
    while (B.queue.length && B.queue[0].t <= B.time) {
      const w = B.queue.shift();
      addUnit(data.enemies.find(e => e.id === w.enemy), "enemy", w.hpMult, w.atkMult);
    }
    for (const u of B.units) {
      if (u.hp <= 0) continue;
      const stopped = !!u.st.stop;
      if (u.charge && (stopped || (u.charge.kind !== "smash" && u.st.disable))) { u.charge = null; u.cd = u.interval; }   // 조준 중 정지·불구면 취소
      for (const k in u.st) if ((u.st[k].t -= dt) <= 0) delete u.st[k];
      if (u.buff && (u.buff.t -= dt) <= 0) u.buff = null;
      if (u.dr && (u.dr.t -= dt) <= 0) u.dr = null;
      if (u.def.guard?.every && (u.guardCd -= dt) <= 0) { u.guardCd = u.def.guard.every; u.dr = { t: u.def.guard.duration, v: u.def.guard.v }; }
      // 체력 단계: 조건을 넘으면 능력치·행동이 바뀜 (되돌아가지 않음)
      while (u.def.phases && u.phase < u.def.phases.length && u.hp / u.max <= u.def.phases[u.phase].below) {
        const p = u.def.phases[u.phase++];
        if (p.atk) u.atk = p.atk * u.atkMult;
        if (p.interval) u.interval = p.interval;
        if (p.smash) { u.smash = p.smash; u.atkCount = 0; }
        B.fx.push({ kind: "phase", x: u.x, r: 200, from: u.x, to: u.x, t: 0.5, color: "#ff1744" });
      }
      if (u.burrow) {                                   // 땅속 이동 (공격 불가)
        u.x = clamp(u.x + u.dir * u.def.burrow.speed * dt);
        if ((u.burrow -= dt) <= 0) emerge(u);
        continue;
      }
      if (stopped) { u.wind = u.rest = 0; continue; }
      if (u.def.burrow) {
        u.burrowCd -= dt;
        if (u.burrowCd <= 0 && !u.st.disable && allies().length) { u.burrow = u.def.burrow.time; continue; }
      }
      if (u.def.heal) {
        u.healCd -= dt;
        if (u.healCd <= 0 && !u.st.disable && heal(u)) u.healCd = u.def.heal.every;   // 대상이 없으면 다음 프레임에 다시 찾음
      }
      if (u.def.march) {                                // 진군 명령: 주변 동료의 이동·공격 속도 (겹치지 않고 시간만 갱신)
        u.marchCd -= dt;
        if (u.marchCd <= 0 && !u.st.disable) {
          const m = u.def.march;
          u.marchCd = m.every;
          for (const f of B.units) if (f.side === u.side && f.hp > 0 && Math.abs(f.x - u.x) <= m.radius) f.buff = { t: m.duration, speed: m.speed, rate: m.rate };
          B.fx.push({ kind: "march", x: u.x, r: m.radius, from: u.x, to: u.x, t: 0.4, color: "#ffd54f" });
        }
      }
      if (u.charge) { if ((u.charge.t -= dt) <= 0) release(u); continue; }   // 조준·준비 중에는 제자리
      const boost = u.side === "ally" && B.boost > 0 ? skill.power : 1, rate = boost * (u.buff ? u.buff.rate : 1);
      u.cd = Math.max(0, u.cd - dt * rate);
      if (u.rest > 0) { u.rest -= dt; continue; }                          // 후딜: 제자리
      if (u.wind > 0) { if ((u.wind -= dt * rate) <= 0) strike(u); continue; }   // 선딜: 제자리, 끝나는 순간 때림
      const foeBase = u.side === "ally" ? B.enemy : B.ally;
      // 사거리 안에 상대가 있으면 멈추고 공격, 없으면 전진
      const reach = u.def.band || [-30, u.def.range];
      const engaged = [foeBase, ...foesOf(u)].some(t => dist(u, t) >= reach[0] && dist(u, t) <= reach[1]);
      if (engaged) { if (u.cd <= 0) act(u); }
      // far 유닛은 구간보다 가까운 적에게 막히면 전진하지 않음
      else if (!foesOf(u).some(f => dist(u, f) >= -30 && dist(u, f) <= 30)) {
        const slow = u.st.slow ? 1 - u.st.slow.v : 1;
        u.x = clamp(u.x + u.dir * u.def.speed * slow * boost * (u.buff ? u.buff.speed : 1) * dt);
      }
    }
    const split = [];
    B.units = B.units.filter(u => {
      if (u.hp > 0) return true;
      if (u.side === "enemy") { B.kills = (B.kills || 0) + 1; if (u.def.boss) B.bossKills = (B.bossKills || 0) + 1; B.money = Math.min(walletMax(), B.money + u.def.bounty); if (u.def.split) split.push(u); }
      return false;
    });
    for (const u of split) {                            // 분열: 처치된 자리에서 즉시 새 개체 (분열체는 다시 분열하지 않음)
      const into = data.enemies.find(e => e.id === u.def.split.into);
      for (let i = 0; i < u.def.split.count; i++) addUnit(into, "enemy", 1, 1, clamp(u.x + (i % 2 ? 10 : -10)));
    }
    B.fx = B.fx.filter(f => (f.t -= dt) > 0);
    if (B.ally.hp <= 0) { B.ally.hp = 0; B.result = "lose"; }
    else if (B.enemy.hp <= B.enemy.max * 0.01) B.result = "win";
  };
  return B;
}
if (typeof module !== "undefined") module.exports = createBattle;
