// 성장 규칙만 담당 (화면 없음). 진행 상태: {xp, gems(가차 재화), mats, playerXp, chars:{id:{lv,plus,form,dup,own}}, power:{max,regen}}
const Growth = (() => {
  // 진화 재료 5종. 예전 계정의 숫자 재료 1개는 네 가지 색 4개씩으로 바꿈
  const MATS = { leaf: "새싹석", fire: "불씨석", water: "물방울석", shadow: "그림자석", crown: "왕관석" };
  const mats = m => {
    const old = typeof m === "number" ? m * 4 : 0;
    return { leaf: old, fire: old, water: old, shadow: old, crown: 0, ...(typeof m === "object" ? m : {}) };
  };
  // 캐릭터가 진화할 때 쓰는 색: 역할로 정함 (캐릭터에 mat 을 적으면 그 값)
  const matOf = def => def.mat || (/방어|방패/.test(def.role) ? "leaf" : /돌격/.test(def.role) ? "fire" : /메즈|지원|특수형/.test(def.role) ? "shadow" : "water");
  const canPay = (u, need) => Object.entries(need).every(([k, n]) => u.mats[k] >= n);
  // 저장 문서에 없는 값은 기본값 (4단계 이전 계정 포함)
  const state = u => ({ xp: u.xp || 0, gems: u.gems ?? 300, mats: mats(u.mats), playerXp: u.playerXp || 0,
    quest: structuredClone(u.quest || {}), coupons: [...(u.coupons || [])],
    chars: structuredClone(u.chars || {}), power: { max: 0, regen: 0, research: 0, ...u.power } });
  // 쿠폰은 계정당 한 번. shortcut: 코드가 브라우저에 공개됨, 아무나 받으면 안 되는 보상이면 서버 확인이 필요
  const COUPONS = { "박주형베타테스트": 2000 };
  function redeem(u, code) {
    const gems = Object.hasOwn(COUPONS, code) ? COUPONS[code] : 0;
    if (!gems) return "없는 쿠폰이에요";
    if (u.coupons.includes(code)) return "이미 사용한 쿠폰이에요";
    u.coupons.push(code); u.gems += gems;
    return `보석 ${gems}개를 받았어요`;
  }
  const char = (u, id) => ({ lv: 1, plus: 0, form: 1, dup: 0, ...u.chars[id] });
  const playerLevel = (D, u) => Math.min(D.config.player.maxLevel, 1 + Math.floor(u.playerXp / D.config.player.xpPerLevel));
  // 보유: 시작 캐릭터, 클리어 보상(기록에서 계산), 가차
  const owned = (u, def) => !!(def.start || (def.unlock && u.clears?.[def.unlock] > 0) || char(u, def.id).own);
  // 시리즈 모집: 신화·전설·리텍은 그 시리즈 캐릭터만, 시리즈 없는 "상시 모집"은 시리즈에 속하지 않은 캐릭터만. 희귀·영웅은 언제나 공통
  const HIGH = ["신화", "전설", "리텍"];
  const seriesOn = (s, now = Date.now()) => !s.off && (!s.start || Date.parse(s.start) <= now) && (!s.end || now < Date.parse(s.end));
  const activeSeries = (D, now) => (D.config.series || []).filter(s => seriesOn(s, now));
  const pool = (D, grade, series) => D.characters.filter(c => c.grade === grade && !c.dropStage && (!HIGH.includes(grade) || (c.series || "") === series));
  // n회 뽑기. 재화가 모자라거나 끝난 시리즈면 null. 같은 등급 안에서는 weight(기본 1) 비율로 뽑힘
  function pull(D, u, n, rand = Math.random, series = "", now = Date.now()) {
    const g = D.config.gacha;
    if (series && !activeSeries(D, now).some(s => s.id === series)) return null;
    if (u.gems < g.cost * n) return null;
    u.gems -= g.cost * n;
    const rates = Object.entries(g.rates).filter(([grade]) => pool(D, grade, series).length);
    const total = rates.reduce((a, [, r]) => a + r, 0);
    return Array.from({ length: n }, () => {
      let x = rand() * total;
      const grade = (rates.find(([, r]) => (x -= r) < 0) || rates[rates.length - 1])[0];
      const list = pool(D, grade, series), sum = list.reduce((a, c) => a + (c.weight ?? 1), 0);
      let y = rand() * sum;
      const def = list.find(c => (y -= c.weight ?? 1) < 0) || list[list.length - 1];
      const c = char(u, def.id), dup = owned(u, def);
      u.chars[def.id] = dup ? { ...c, dup: c.dup + 1 } : { ...c, own: true };
      return { def, dup };
    });
  }
  function exchange(D, u, id) {
    const c = char(u, id);
    if (c.dup < 1) return false;
    u.xp += D.config.gacha.exchange[D.characters.find(d => d.id === id).grade];
    u.chars[id] = { ...c, dup: c.dup - 1 };
    return true;
  }
  // 캐릭터 일반 레벨 제한: 깬 메인 스토리 번호가 높아질수록 풀림
  const stageReached = u => Math.max(0, ...Object.keys(u.clears || {}).map(id => +(/^s(\d+)$/.exec(id)?.[1] || 0)));
  const nextCap = (D, u) => D.config.player.stageCaps.find(c => c[0] > stageReached(u));
  // 상한을 넘은 캐릭터는 상한까지 내리고, 그 구간에 쓴 경험치는 돌려줌
  function clampLevels(D, u) {
    const cap = levelCap(D, u); let changed = false;
    for (const [id, c] of Object.entries(u.chars)) {
      if (!(c.lv > cap)) continue;
      for (let lv = cap; lv < c.lv; lv++) u.xp += levelCost(D, lv);
      u.chars[id] = { ...c, lv: cap }; changed = true;
    }
    return changed;
  }
  function levelCap(D, u) {
    const n = stageReached(u), t = D.config.player.stageCaps;
    return Math.min(D.config.growth.maxLevel, t.filter(c => c[0] <= n).at(-1)[1]);
  }
  // 1레벨 기본치에 대한 배수 (합연산)
  function mult(D, lv, plus) {
    const g = D.config.growth;
    let m = 1;
    for (let l = 2; l <= lv; l++) m += g.segments.find(s => l <= s.upTo).rate;
    return m + g.plusRate * plus;
  }
  // 성장·진화가 반영된 캐릭터 정의
  function grown(D, u, def) {
    const c = char(u, def.id);
    const out = { ...def, form: c.form, mez: [...def.mez] };
    let hp = mult(D, c.lv, c.plus), atk = hp;
    for (let f = 2; f <= c.form; f++) {
      const e = { ...D.config.evolution.forms[f], ...(def.forms || {})[f] };
      if (f === c.form) { hp *= e.hpMult; atk *= e.atkMult; }
      for (const k of ["name", "color", "image"]) if (e[k]) out[k] = e[k];
      for (const [k, v] of Object.entries(e.mod || {})) out[k] = { ...out[k], ...v };   // 형태별 능력 수치 변경 (예: heal.rate)
      // 같은 종류의 메즈는 새 값으로 교체
      for (const m of e.mez || []) out.mez = [...out.mez.filter(o => o.type !== m.type), m];
    }
    out.hp = Math.round(def.hp * hp); out.atk = Math.round(def.atk * atk);
    return out;
  }
  // 전투에 넘길 데이터: 캐릭터 성장 + 지갑 영구 파워업
  const combos = (D, deck) => (D.config.combos || []).filter(c => c.chars.every(id => deck.includes(id)));
  // 연구력을 반영한 재생산 시간
  function recharge(D, u, cooldown) {
    const r = D.config.power.research;
    return r ? Math.round(Math.max(Math.min(r.min, cooldown), cooldown - r.add * u.power.research) * 100) / 100 : cooldown;
  }
  function battleData(D, u, deck = []) {
    const w = D.config.wallet, p = D.config.power, on = combos(D, deck);
    const times = type => on.filter(c => c.type === type).reduce((m, c) => m * c.v, 1);
    const boost = c => !on.length ? c : { ...c, hp: Math.round(c.hp * times("hp")), atk: Math.round(c.atk * times("atk")), speed: c.speed * times("speed"), cooldown: c.cooldown * times("cooldown") };
    const money = on.filter(c => c.type === "money").reduce((a, c) => a + c.v, 0);
    return { ...D, characters: D.characters.map(c => boost({ ...grown(D, u, c), cooldown: recharge(D, u, c.cooldown) })),
      config: { ...D.config, wallet: { ...w, start: w.start + money, max: w.max + p.max.add * u.power.max, regen: w.regen + p.regen.add * u.power.regen } } };
  }
  const levelCost = (D, lv) => D.config.growth.cost + D.config.growth.costPerLevel * (lv - 1);
  function levelUp(D, u, id) {
    const c = char(u, id), cost = levelCost(D, c.lv);
    if (c.lv >= levelCap(D, u) || u.xp < cost) return false;
    u.xp -= cost; u.playerXp += D.config.player.xpPerCharLevel;
    u.chars[id] = { ...c, lv: c.lv + 1 };
    return true;
  }
  function usePlus(D, u, id) {
    const c = char(u, id);
    if (c.dup < 1 || c.plus >= D.config.growth.maxPlus) return false;
    u.chars[id] = { ...c, dup: c.dup - 1, plus: c.plus + 1 };
    return true;
  }
  // 다음 진화 조건 (3형태면 null)
  function nextForm(D, u, id) {
    const form = char(u, id).form + 1, e = D.config.evolution.forms[form];
    if (!e) return null;
    const def = D.characters.find(d => d.id === id);
    const need = e.mats ? { [matOf(def)]: e.mats, ...(e.crown && ["전설", "리텍"].includes(def.grade) ? { crown: e.crown } : {}) } : {};
    return { form, lv: e.lv, mats: need };
  }
  function evolve(D, u, id) {
    const c = char(u, id), n = nextForm(D, u, id);
    if (!n || c.lv < n.lv || !canPay(u, n.mats)) return false;
    for (const [k, v] of Object.entries(n.mats)) u.mats[k] -= v;
    u.chars[id] = { ...c, form: n.form };
    return true;
  }
  const powerCost = (D, u, key) => u.power[key] >= D.config.power[key].levels ? null
    : D.config.power[key].cost * (u.power[key] + 1);
  function powerUp(D, u, key) {
    const cost = powerCost(D, u, key);
    if (cost === null || u.xp < cost) return false;
    u.xp -= cost; u.power[key]++;
    return true;
  }
  // prior=이 스테이지를 이미 깬 횟수. 0이면 첫 클리어(stage.first 도 받음). 반복할수록 경험치 보상이 줄어듦
  // 경험치는 xpMin~xp 사이 무작위 (xpMin 이 없으면 고정)
  // perf={hp: 남은 아군 기지 비율, time: 걸린 초}. stage.bonus 조건을 지킬 때마다 재료 +1
  function reward(D, u, stage, prior, rand = Math.random, perf) {
    const got = { xp: 0, gems: 0, playerXp: 0 }, got_mats = {}, first = prior === 0;
    const rep = D.config.repeat || { decay: 0, min: 1 }, k = first ? 1 : Math.max(rep.min, 1 - rep.decay * prior);
    for (const r of [stage.reward, first && stage.first]) {
      if (!r) continue;
      const xp = r.xpMin < r.xp ? r.xpMin + Math.floor(rand() * (r.xp - r.xpMin + 1)) : r.xp || 0;
      got.xp += Math.round(xp * k * (D.config.xpRate ?? 1)); got.playerXp += Math.round((r.playerXp || 0) * k); got.gems += r.gems || 0;
      if (r.mats && MATS[r.mats.type] && r.mats.count) got_mats[r.mats.type] = (got_mats[r.mats.type] || 0) + r.mats.count;
    }
    for (const key in got) u[key] += got[key];
    const type = stage.reward?.mats?.type, b = stage.bonus;
    got.bonus = type && b && perf ? (perf.hp >= b.hp) + (perf.time <= b.time) : 0;
    if (got.bonus) got_mats[type] += got.bonus;
    for (const [k, v] of Object.entries(got_mats)) u.mats[k] += v;
    got.mats = got_mats;
    // 캐릭터 지급: 이 스테이지를 깰 때마다 아직 없는 캐릭터를 확률로 얻음
    // 연속으로 못 얻은 횟수(miss)가 dropPity 에 닿으면 다음 클리어에서 확정
    got.chars = D.characters.filter(c => c.dropStage === stage.id && !owned(u, c)).filter(c => {
      const ch = char(u, c.id), ok = rand() < c.dropChance || (c.dropPity > 0 && (ch.miss || 0) >= c.dropPity);
      u.chars[c.id] = ok ? { ...ch, own: true, miss: 0 } : { ...ch, miss: (ch.miss || 0) + 1 };
      return ok;
    }).map(c => c.id);
    return got;
  }
  return { MATS, matOf, canPay, state, redeem, owned, pull, activeSeries, seriesOn, pool, exchange, char, playerLevel, levelCap, nextCap, clampLevels, mult, grown, battleData, combos, levelCost, levelUp, usePlus, nextForm, evolve, powerCost, powerUp, recharge, reward };
})();
if (typeof module !== "undefined") module.exports = Growth;
