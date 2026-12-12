// 출석 보상과 일일·주간·월간 미션 규칙 (화면 없음)
// 저장: user.quest = { att: { day, n }, day|week|month: { key, c: {기록: 횟수}, got: [받은 미션 id] } }
// shortcut: 날짜는 기기 시계 기준, 시계 조작을 막으려면 서버 시각이 필요
const Quest = (() => {
  // 7일 주기. 하루 빠져도 이어서 다음 칸 (누적 출석)
  const ATT = [
    { gems: 30 },
    { xp: 3000 },
    { mats: { leaf: 3, fire: 3, water: 3, shadow: 3 } },
    { gems: 50 },
    { xp: 8000 },
    { mats: { crown: 2 } },
    { gems: 150 },
  ];
  // [id, 이름, 세는 기록, 목표, 보상]. 기록: win 승리, kill 적 처치, boss 보스 처치, mat 재료 스테이지 승리, lvup 레벨업, pull 모집, att 출석, done 오늘 받은 미션 수
  const MISSIONS = {
    day: [
      ["d1", "전투 1번 승리", "win", 1, { gems: 10 }],
      ["d2", "전투 3번 승리", "win", 3, { xp: 2000 }],
      ["d3", "적 50마리 처치", "kill", 50, { xp: 1500 }],
      ["d4", "캐릭터 레벨 업 3번", "lvup", 3, { gems: 10 }],
      ["d5", "재료 스테이지 1번 승리", "mat", 1, { mats: { leaf: 1, fire: 1, water: 1, shadow: 1 } }],
      ["dall", "일일 미션 4개 보상 받기", "done", 4, { gems: 20 }],
    ],
    week: [
      ["w1", "전투 20번 승리", "win", 20, { gems: 60 }],
      ["w2", "적 500마리 처치", "kill", 500, { xp: 12000 }],
      ["w3", "재료 스테이지 7번 승리", "mat", 7, { mats: { crown: 2 } }],
      ["w4", "캐릭터 모집 3번", "pull", 3, { gems: 50 }],
      ["w5", "출석 5일", "att", 5, { gems: 80 }],
    ],
    month: [
      ["m1", "전투 80번 승리", "win", 80, { gems: 200 }],
      ["m2", "적 2500마리 처치", "kill", 2500, { xp: 60000 }],
      ["m3", "보스 20마리 처치", "boss", 20, { mats: { crown: 6 } }],
      ["m4", "재료 스테이지 25번 승리", "mat", 25, { mats: { leaf: 10, fire: 10, water: 10, shadow: 10 } }],
      ["m5", "출석 20일", "att", 20, { gems: 300 }],
    ],
  };
  // [id, 칭호, 조건 설명, 세는 기록, 목표, 보석]. story·ch1·ch2·owned 는 화면에서 계산해 넘기고, 나머지는 누적 기록
  const ACH = [
    ["a1", "새내기", "첫 승리", "win", 1, 20],
    ["a2", "전투광", "전투 100번 승리", "win", 100, 100],
    ["a3", "백전노장", "전투 500번 승리", "win", 500, 300],
    ["a4", "청소부", "적 1000마리 처치", "kill", 1000, 100],
    ["a5", "일당백", "적 10000마리 처치", "kill", 10000, 300],
    ["a6", "보스 사냥꾼", "보스 50마리 처치", "boss", 50, 200],
    ["a7", "모험가", "메인 스토리 20개 클리어", "story", 20, 100],
    ["a8", "왕을 꺾은 자", "1장 끝까지 클리어", "ch1", 1, 200],
    ["a9", "달을 되찾은 자", "2장 끝까지 클리어", "ch2", 1, 500],
    ["a10", "수집가", "캐릭터 15명 보유", "owned", 15, 100],
    ["a11", "도감의 주인", "캐릭터 40명 보유", "owned", 40, 500],
    ["a12", "큰손", "캐릭터 모집 100번", "pull", 100, 200],
    ["a13", "개근상", "출석 30일", "att", 30, 300],
    ["a14", "훈련 교관", "캐릭터 레벨 업 500번", "lvup", 500, 200],
  ];
  const ymd = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const keys = now => {
    const d = new Date(now), monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
    return { day: ymd(d), week: ymd(monday), month: `${d.getFullYear()}-${d.getMonth() + 1}` };
  };
  // 기간이 바뀐 칸은 비움
  function roll(u, now = Date.now()) {
    const q = u.quest || (u.quest = {});
    for (const [p, key] of Object.entries(keys(now))) if (q[p]?.key !== key) q[p] = { key, c: {}, got: [] };
    return q;
  }
  function add(u, counts, now) {
    const q = roll(u, now);
    q.life = q.life || {};
    for (const c of [q.life, ...Object.keys(MISSIONS).map(p => q[p].c)]) for (const [k, n] of Object.entries(counts)) if (n) c[k] = (c[k] || 0) + n;
    return true;
  }
  function give(u, reward) {
    u.gems += reward.gems || 0;
    u.xp += reward.xp || 0;
    for (const [k, n] of Object.entries(reward.mats || {})) u.mats[k] += n;
  }
  function list(u, period, now) {
    const b = roll(u, now)[period];
    return MISSIONS[period].map(([id, name, stat, goal, reward]) => {
      const have = Math.min(goal, stat === "done" ? b.got.filter(x => x !== id).length : b.c[stat] || 0), got = b.got.includes(id);
      return { id, name, goal, have, reward, got, ready: !got && have >= goal };
    });
  }
  function claim(u, period, id, now) {
    const m = list(u, period, now).find(x => x.id === id);
    if (!m?.ready) return false;
    u.quest[period].got.push(id);
    give(u, m.reward);
    return true;
  }
  // index = 오늘 받을(또는 받은) 칸
  function attendance(u, now = Date.now()) {
    const a = roll(u, now).att || { n: 0 }, ready = a.day !== keys(now).day;
    return { ready, index: (ready ? a.n : a.n - 1) % ATT.length, total: a.n };
  }
  function checkIn(u, now = Date.now()) {
    const a = attendance(u, now);
    if (!a.ready) return false;
    give(u, ATT[a.index]);
    u.quest.att = { day: keys(now).day, n: a.total + 1 };
    return add(u, { att: 1 }, now);
  }
  function achievements(u, stats = {}) {
    const q = roll(u), all = { ...q.life, ...stats };
    return ACH.map(([id, title, name, stat, goal, gems]) => {
      const have = Math.min(goal, all[stat] || 0), got = !!q.ach?.includes(id);
      return { id, title, name, goal, have, reward: { gems }, got, ready: !got && have >= goal, worn: q.title === id };
    });
  }
  function claimAch(u, id, stats) {
    const a = achievements(u, stats).find(x => x.id === id);
    if (!a?.ready) return false;
    u.quest.ach = [...(u.quest.ach || []), id];
    give(u, a.reward);
    return true;
  }
  // 받은 업적의 칭호만 달 수 있음. 달고 있는 것을 다시 누르면 뗌
  function wear(u, id) {
    const q = roll(u);
    if (!q.ach?.includes(id)) return false;
    q.title = q.title === id ? "" : id;
    return true;
  }
  const title = u => ACH.find(a => a[0] === u.quest?.title)?.[1] || "";
  const claimable = (u, now) => Object.keys(MISSIONS).reduce((n, p) => n + list(u, p, now).filter(m => m.ready).length, 0);
  return { ATT, MISSIONS, ACH, achievements, claimAch, wear, title, roll, add, list, claim, attendance, checkIn, claimable };
})();
if (typeof module !== "undefined") module.exports = Quest;
