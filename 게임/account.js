// 로그인·저장. 문서: users/{uid} = {nickname, deck, skill, clears:{스테이지id: 횟수}, 성장 상태(growth.js)}
//                   nicknames/{닉네임} = {uid}  (중복 금지)
// 최초 클리어 기록 = 횟수 1 이상, 반복 클리어 = 횟수
const NICK_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
// 메인 스토리(mode "main")는 앞의 것을 깨야 열림. 지역 탐사·특별 작전은 항상 열림
function isOpen(stages, stage, clears) {
  if (stage.days && !stage.days.includes(new Date().getDay())) return false;   // 요일 스테이지
  if (stage.mode !== "main") return true;
  if (clears[stage.id] > 0) return true;                                      // 나중에 앞에 스테이지가 끼워져도 깬 곳은 계속 열림
  const main = stages.filter(s => s.mode === "main"), i = main.indexOf(stage);
  return i === 0 || clears[main[i - 1].id] > 0;
}

// 나중에 접속한 기기가 이김: 문서의 session 이 내 것이 아니면 저장하지 않음
const takenOver = (doc, session) => !!doc?.session && doc.session !== session;
async function createAccount(config) {
  const url = "https://www.gstatic.com/firebasejs/10.14.1/firebase-";
  const [app, au, fs] = await Promise.all(["app", "auth", "firestore-lite"].map(m => import(url + m + ".js")));
  const a = app.initializeApp(config), auth = au.getAuth(a), db = fs.getFirestore(a);
  // 재화는 증감분으로 저장해 관리자의 지급·회수를 덮어쓰지 않음
  const inc = delta => Object.fromEntries(Object.entries(delta).map(([k, v]) => [k, fs.increment(v)]));
  const me = () => fs.doc(db, "users", auth.currentUser.uid);
  const session = Date.now().toString(36) + Math.random().toString(36).slice(2);   // 이 탭의 표식
  // 확인과 저장을 한 번에 해서, 밀려난 기기가 덮어쓰지 못하게 함
  const guarded = write => fs.runTransaction(db, async t => {
    if (takenOver((await t.get(me())).data(), session)) throw new Error("kicked");
    write(t);
  });
  const update = values => guarded(t => t.update(me(), values));
  return {
    onUser: fn => au.onAuthStateChanged(auth, fn),
    signIn: () => au.signInWithPopup(auth, new au.GoogleAuthProvider()), // popup: redirect 는 github.io 에서 깨짐
    signOut: () => au.signOut(auth),
    load: async () => (await fs.getDoc(me())).data() || null,
    async create(nickname, data) {
      const nick = fs.doc(db, "nicknames", nickname.toLowerCase());
      if ((await fs.getDoc(nick)).exists()) throw new Error("이미 있는 닉네임입니다");
      // 동시에 같은 이름을 만들면 보안 규칙이 뒤의 것을 거부함
      await fs.writeBatch(db).set(nick, { uid: auth.currentUser.uid }).set(me(), { ...data, nickname, session }).commit();
    },
    uid: () => auth.currentUser.uid,
    claim: () => fs.updateDoc(me(), { session }),
    alive: async () => !takenOver((await fs.getDoc(me())).data(), session),
    // 게시된 게임 데이터: game/main {json} (Firestore 는 중첩 배열을 못 담아 문자열로 저장)
    async loadGame() { const d = (await fs.getDoc(fs.doc(db, "game", "main"))).data(); return d ? JSON.parse(d.json) : null; },
    loadAsset: async id => (await fs.getDoc(fs.doc(db, "assets", id))).data()?.data,
    // ---- 관리자 전용 (권한은 firestore.rules 가 확인) ----
    isAdmin: async () => (await fs.getDoc(fs.doc(db, "admins", auth.currentUser.uid))).exists(),
    async publish(data, assets) {
      for (const [id, url] of Object.entries(assets)) {
        const ref = fs.doc(db, "assets", id);
        if (!(await fs.getDoc(ref)).exists()) await fs.setDoc(ref, { data: url });
      }
      const main = fs.doc(db, "game", "main"), old = (await fs.getDoc(main)).data();
      if (old) await fs.setDoc(fs.doc(db, "game", "backup"), old);   // 직전 게시본 보관
      await fs.setDoc(main, { json: JSON.stringify(data), at: Date.now() });
    },
    async loadBackup() { const d = (await fs.getDoc(fs.doc(db, "game", "backup"))).data(); return d ? JSON.parse(d.json) : null; },
    users: async () => (await fs.getDocs(fs.collection(db, "users"))).docs.map(d => ({ uid: d.id, ...d.data() })),
    adminSet: (uid, values) => fs.updateDoc(fs.doc(db, "users", uid), values),
    saveRank: data => fs.setDoc(fs.doc(db, "ranking", auth.currentUser.uid), data),
    topRank: async () => (await fs.getDocs(fs.query(fs.collection(db, "ranking"), fs.orderBy("score", "desc"), fs.limit(50)))).docs.map(d => ({ uid: d.id, ...d.data() })),
    saveSettings: (deck, skill) => update({ deck, skill }),
    saveProgress: (progress, delta) => update({ ...progress, ...inc(delta) }),
    // 계정 초기화: 닉네임만 남기고 문서를 통째로 새로 씀. resets = 초기화한 시각 목록 (하루 3번 제한 확인용)
    reset: (data, resets) => guarded(t => t.set(me(), { ...data, resets, session })),
    // 클리어 횟수와 보상을 한 번에 저장
    recordClear: (id, progress, delta) => update({ ...progress, ...inc(delta), ["clears." + id]: fs.increment(1) }),
  };
}
// 하루(24시간) 안에 계정 초기화를 몇 번까지 허용할지
const RESET_LIMIT = 3, DAY = 864e5;
const recentResets = (resets = [], now = Date.now()) => resets.filter(t => now - t < DAY);

// 옛 버전(version 1) 게시본·초안을 현재 규칙에 맞춤: 새 적 추가, 도감 글, 시작 캐릭터·클리어 보상 캐릭터 제거, 보상 규칙
function migrate(base, data) {
  const v = data.version || 1;
  const byId = (list, id) => list.find(x => x.id === id);
  if (v >= 2) {
    // 6 미만: 기존 캐릭터 생산 비용(등급별 재조정)·후반 경험치 보상(s8~s40)·반복 보상 규칙을 새 값으로 (이때 한 번만 덮어씀)
    // 7 미만: 기존 상시 6명 능력치를 신규 캐릭터와 같은 기준으로 (이때 한 번만 덮어씀)
    const old = v < 6, recost = ["prof", "udej", "son", "einstein", "locke", "kimjang"], STATS = ["cost", "cooldown", "hp", "atk", "speed"];
    const characters = addMissing(base.characters, data.characters).map(c => { const b = base.characters.find(x => x.id === c.id);
      return { ...c, ...(b?.dropPity && c.dropPity === undefined ? { dropPity: b.dropPity } : {}), ...(old && recost.includes(c.id) ? { cost: b.cost } : {}),
        ...(v < 7 && recost.includes(c.id) ? Object.fromEntries(STATS.map(k => [k, b[k]])) : {}),
        // 8 미만: 라이스트뤼고네스·버즈를 일반 → 상시 모집(희귀·영웅)으로
        ...(v < 8 && b && ["lais", "buzz"].includes(c.id) ? structuredClone(Object.fromEntries(["grade", "cost", "cooldown", "hp", "atk", "range", "interval", "speed", "mez", "forms", "desc"].map(k => [k, b[k]]))) : {}) }; });
    const stages = addStages(base, data).map(s => { const b = old && base.stages.find(x => x.id === s.id); return b && /^s(\d+)$/.test(s.id) && +s.id.slice(1) >= 8 ? { ...s, reward: structuredClone(b.reward), first: structuredClone(b.first) } : s; });
    return { ...data, version: base.version, config: { ...data.config, ...(old ? { repeat: base.config.repeat } : {}), ...(v < 9 ? { evolution: structuredClone(base.config.evolution) } : {}) }, enemies: addMissing(base.enemies, data.enemies), characters, stages: dropCave(stages) };
  }
  const enemies = data.enemies.map(e => ({ ...Object.fromEntries(["desc", "ability", "look", "boss"].filter(k => byId(base.enemies, e.id)?.[k] !== undefined).map(k => [k, byId(base.enemies, e.id)[k]])), ...e }));
  for (const e of base.enemies) if (!byId(enemies, e.id)) enemies.push(structuredClone(e));
  const characters = data.characters.map(c => {
    const b = byId(base.characters, c.id), out = { ...c };
    delete out.unlock; delete out.start;
    if (b?.start) out.start = true;
    // 외형을 바꾼 캐릭터는 새 그림으로
    if (b && ["locke", "kimjang", "udej"].includes(c.id) && ["blade", "pot", "dino"].includes(c.sprite)) Object.assign(out, { sprite: b.sprite, color: b.color });
    return out;
  });
  const stages = data.stages.map(s => { const b = byId(base.stages, s.id); return b ? { ...s, reward: structuredClone(b.reward), first: structuredClone(b.first) } : s; });
  return { ...data, version: base.version, enemies, characters: addMissing(base.characters, characters), config: { ...data.config, evolution: structuredClone(base.config.evolution) }, stages: dropCave(addStages(base, { ...data, stages })) };
}
// 9 미만: 진화의 동굴은 요일 재료 스테이지로 대체
const dropCave = list => list.filter(s => s.id !== "e1");
// 코드에 새로 생긴 캐릭터를 게시본에 추가
const addMissing = (base, list) => [...list, ...base.filter(x => !list.some(y => y.id === x.id)).map(x => structuredClone(x))];
// 코드에 새로 생긴 스테이지를 게시본에 추가 (메인은 코드에서 바로 앞 스테이지 뒤, 나머지는 끝)
function addStages(base, data) {
  const stages = [...data.stages];
  for (const s of base.stages) if (!stages.some(x => x.id === s.id)) {
    const before = base.stages.slice(0, base.stages.indexOf(s)).reverse().find(x => x.mode === "main" && stages.some(y => y.id === x.id));
    const at = s.mode !== "main" ? stages.length : before ? stages.findIndex(y => y.id === before.id) + 1 : stages.map(x => x.mode).lastIndexOf("main") + 1;
    stages.splice(at, 0, structuredClone(s));
  }
  return stages;
}
// 편집기에서 직접 만든 메인 스테이지(s_…)가 코드의 스테이지와 번호가 겹치면 뺌. 게시본 원본은 그대로
function dropTwins(base, stages) {
  const no = s => s.mode === "main" && /^\s*(\d+)\s*\./.exec(s.name)?.[1];
  const code = new Set(base.stages.map(s => s.id)), taken = new Set(stages.filter(s => code.has(s.id)).map(no));
  return stages.filter(s => code.has(s.id) || !no(s) || (!taken.has(no(s)) && taken.add(no(s))));
}
// 게시본·초안에 없는 설정값은 코드의 기본값으로 채움
function withDefaults(base, data) {
  // 12 미만: 게시본·초안에 남은 옛 모집 이름을 새 이름으로
  if ((data.version || 1) < 12) data = JSON.parse(JSON.stringify(data).replaceAll("느곰마", "신태일"));
  const from = data.version || 1;
  if (from < base.version) data = migrate(base, data);
  // 15 미만: 3~5장 적 편성 교체
  if (from >= 14 && from < 15) data = { ...data, stages: data.stages.map(s => { const b = /^s(\d+)$/.test(s.id) && +s.id.slice(1) > 80 && base.stages.find(x => x.id === s.id); return b ? { ...s, waves: structuredClone(b.waves) } : s; }) };
  // 16 미만: 3~5장 배경과 강림 세기 교체
  if (from < 16) data = { ...data, stages: data.stages.map(s => { const b = /^(s|adv)\d+$/.test(s.id) && base.stages.find(x => x.id === s.id); if (!b) return s; if (b.advent) return { ...s, waves: structuredClone(b.waves), desc: b.desc }; return +s.id.slice(1) > 80 ? { ...s, bg: b.bg } : s; }) };
  // 17 미만: 줄인 사거리를 게시본에도 적용
  if (from < 17) {
    const reach = list => u => { const b = list.find(x => x.id === u.id); return !b ? u : { ...u, range: b.range, ...(b.band ? { band: [...b.band] } : {}), ...(b.active && u.active ? { active: { ...u.active, ...(b.active.at !== undefined ? { at: b.active.at } : {}) } } : {}) }; };
    data = { ...data, characters: data.characters.map(reach(base.characters)), enemies: data.enemies.map(reach(base.enemies)) };
  }
  // 18 미만: 기본 캐릭터 8명·적 6종·1~20번을 새 설계로 (편집기에서 올린 그림·소리는 유지)
  if (from < 18) {
    const swap = (list, ids) => u => { const b = ids.includes(u.id) && list.find(x => x.id === u.id); return b ? { ...structuredClone(b), ...(u.image ? { image: u.image } : {}), ...(u.sound ? { sound: u.sound } : {}) } : u; };
    data = { ...data,
      characters: data.characters.map(swap(base.characters, ["dudu", "haenyeo", "minchul", "tupac", "camel", "bungeo", "tteok", "doraji"])),
      enemies: data.enemies.map(swap(base.enemies, ["slime", "rat", "boar", "crow", "golem", "boss"])),
      stages: data.stages.map(s => { const b = /^(s([1-9]|1\d|20)|adv\d+)$/.test(s.id) && base.stages.find(x => x.id === s.id); return b ? { ...s, ...(b.newStats ? { newStats: true } : {}), baseHp: b.baseHp, desc: b.desc, waves: structuredClone(b.waves) } : s; }) };
  }
  // 19 미만: 기본 캐릭터 재생산 시간을 연구력 0 기준으로
  if (from < 19) data = { ...data, characters: data.characters.map(u => { const b = ["dudu", "haenyeo", "minchul", "tupac", "camel", "bungeo", "tteok", "doraji"].includes(u.id) && base.characters.find(x => x.id === u.id); return b ? { ...u, cooldown: b.cooldown } : u; }) };
  // 14 미만: 성장 속도·레벨 제한을 새 규칙으로, 2~5장과 지역 탐사의 적 세기도 새 값으로
  if (from < 14) {
    const c = base.config;
    data = { ...data,
      // 원거리(사거리 150 이상) 너프를 옛 게시본에도 적용
      characters: data.characters.map(x => { const b = base.characters.find(y => y.id === x.id); return b && x.range >= 150 ? { ...x, atk: b.atk, range: b.range, ...(b.band ? { band: [...b.band] } : {}) } : x; }),
      config: { ...data.config, player: c.player, repeat: c.repeat, xpRate: c.xpRate, gacha: { ...c.gacha, ...data.config?.gacha, exchange: c.gacha.exchange } },
      stages: data.stages.map(s => { const b = (/^s(\d+)$/.test(s.id) && +s.id.slice(1) > 40 || s.id.startsWith("m_")) && base.stages.find(x => x.id === s.id); return b ? { ...s, waves: structuredClone(b.waves), desc: b.desc } : s; }) };
  }
  // 그림 키가 생기기 전에 게시한 데이터는 같은 id 의 기본 그림을 사용
  const art = (key, list) => list.map(x => ({ [key]: base.characters.concat(base.enemies, base.stages).find(y => y.id === x.id)?.[key], ...x }));
  const out = { ...base, ...data, config: { ...base.config, ...data.config, power: { ...base.config.power, ...data.config?.power } } };
  out.stages = dropTwins(base, out.stages);
  return { ...out, characters: art("sprite", out.characters), enemies: art("sprite", out.enemies), stages: art("bg", out.stages) };
}
if (typeof module !== "undefined") module.exports = { takenOver, isOpen, NICK_RE, RESET_LIMIT, recentResets, migrate, withDefaults };
