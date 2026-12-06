const $ = s => document.querySelector(s);
let D = GAME_DATA;
const PREVIEW = new URLSearchParams(location.search).has("preview");   // 편집기의 초안 미리 해보기 (저장 안 함)
const assets = {};   // id → Image 또는 Audio
const CUR = ["xp", "gems", "mats"];
let synced = {};
function snapshot() {
  const progress = Growth.state(user), delta = {};
  for (const k of CUR) { delta[k] = progress[k] - synced[k]; synced[k] = progress[k]; delete progress[k]; }
  return [progress, delta];
}
async function useData(data, load) {
  D = withDefaults(GAME_DATA, data);
  const ids = new Set(JSON.stringify(D).match(/a_[0-9a-f-]{36}/g) || []);
  await Promise.all([...ids].map(async id => {
    const url = await load(id);
    if (url) assets[id] = url.startsWith("data:audio") ? new Audio(url) : Object.assign(new Image(), { src: url });
  }));
  pick.deck = D.characters.filter(c => c.start).map(c => c.id);
  pick.skill = D.baseSkills[0].id;
}
const played = {};
function play(id) {
  const a = assets[id];
  // 같은 소리는 0.1초 안에 겹쳐 틀지 않음
  if (!a?.play || performance.now() - (played[id] || 0) < 100) return;
  played[id] = performance.now();
  a.cloneNode().play().catch(() => {});
}
const pick = { stage: D.stages[0].id, deck: D.characters.filter(c => c.start).map(c => c.id), skill: D.baseSkills[0].id };
let account = null, user = { ...Growth.state({}), clears: {} }, B = null, paused = false, last = 0, buttons = [];

const el = (parent, text, onclick) => {
  const b = document.createElement("button");
  b.textContent = text; b.onclick = onclick;
  parent.append(b);
  return b;
};
const make = (tag, className, ...children) => { const n = document.createElement(tag); n.className = className; n.append(...children); return n; };
const portrait = def => assets[def.image]?.src ? Object.assign(new Image(), { src: assets[def.image].src, className: "px", alt: "" }) : Art.img(Art.sprite(def.sprite, def.color));

// 화면 전환: home | stages | deck | gacha | grow
const TITLES = { home: "땅따먹기", stages: "전투", deck: "편성", gacha: "가차", grow: "성장" };
let page = "home";
function go(name) {
  page = name;
  for (const key in TITLES) $("#page-" + key).hidden = key !== name;
  $("#title").textContent = TITLES[name];
  $("#back").hidden = name === "home";
  menu();
}

function menu() {
  const fill = (sel, list, render, isOn, click) => {
    $(sel).replaceChildren();
    list.forEach(x => {
      const b = el($(sel), "", () => { click(x); menu(); });
      b.append(...render(x));
      b.className = "card" + (isOn(x) ? " on" : ""); b.setAttribute("aria-pressed", isOn(x));
    });
  };
  const open = s => isOpen(D.stages, s, user.clears);
  fill("#stages", D.stages, s => [make("span", "thumb"), make("b", "", (user.clears[s.id] ? "✔ " : open(s) ? "" : "🔒 ") + s.name),
    make("small", "", s.difficulty ? "★".repeat(Math.max(0, Math.min(5, s.difficulty))) : "")], s => pick.stage === s.id, s => pick.stage = s.id);
  [...$("#stages").children].forEach((b, i) => {
    b.disabled = !open(D.stages[i]);
    b.firstChild.style.backgroundImage = `url(${Art.background(D.stages[i].bg, 160, 90, 72).toDataURL()})`;
  });
  $("#desc").textContent = D.stages.find(s => s.id === pick.stage).desc || "";
  const mine = D.characters.filter(c => Growth.owned(user, c));
  pick.deck = pick.deck.filter(id => mine.some(c => c.id === id));
  fill("#chars", mine, c => [portrait(c), make("b", "", c.name), make("small", "", `${c.role} · ${c.cost}`)], c => pick.deck.includes(c.id), c => {
    const i = pick.deck.indexOf(c.id);
    if (i >= 0) pick.deck.splice(i, 1); else if (pick.deck.length < 8) pick.deck.push(c.id);
    saveDeck();
  });
  fill("#skills", D.baseSkills, s => [Art.img(Art.icon(s.id)), make("b", "", s.name), make("small", "", `${s.uses}회`)], s => pick.skill === s.id, s => { pick.skill = s.id; saveDeck(); });
  growthMenu();
  $("#res").textContent = `Lv${Growth.playerLevel(D, user)} · 보석 ${user.gems} · 경험치 ${user.xp} · 재료 ${user.mats}`;
  $("#count").textContent = `${pick.deck.length}/8`;
  $("#start").disabled = !pick.deck.length;
}
function saveDeck() {
  const deck = [...pick.deck], skill = pick.skill;
  if (account) save(() => account.saveSettings(deck, skill));
}

function grow(change) {
  if (!change()) return;
  const [progress, delta] = snapshot();
  if (account) save(() => account.saveProgress(progress, delta));
  menu();
}

function growthMenu() {
  const pl = Growth.playerLevel(D, user), cap = Growth.levelCap(D, user);
  $("#level").textContent = `플레이어 Lv${pl} (${user.playerXp % D.config.player.xpPerLevel}/${D.config.player.xpPerLevel}) · 캐릭터 레벨 제한 ${cap}`;
  $("#power").replaceChildren();
  for (const [key, name] of [["max", "지갑 최대치"], ["regen", "충전 속도"]]) {
    const cost = Growth.powerCost(D, user, key);
    const b = el($("#power"), `${name} ${user.power[key]}단계 ▲ ${cost === null ? "최대" : cost}`, () => grow(() => Growth.powerUp(D, user, key)));
    b.disabled = cost === null || user.xp < cost;
  }
  $("#grow").replaceChildren();
  for (const n of [1, 10]) {
    const b = $("#pull" + n), price = D.config.gacha.cost * n;
    b.textContent = `${n}회 뽑기 (보석 ${price})`; b.disabled = user.gems < price;
  }
  $("#odds").textContent = Object.entries(D.config.gacha.rates).map(([g, r]) => `${g} ${r}%`).join(" · ");
  for (const def of D.characters.filter(d => Growth.owned(user, d))) {
    const c = Growth.char(user, def.id), g = Growth.grown(D, user, def), n = Growth.nextForm(D, user, def.id);
    const row = document.createElement("div");
    row.className = "row";
    const info = document.createElement("span");
    info.textContent = `[${def.grade}] ${def.name} ${"★".repeat(c.form)} Lv${c.lv}${c.plus ? "+" + c.plus : ""} · 체력 ${g.hp} · 공격 ${g.atk}`;
    row.append(portrait(g), info);
    const cost = Growth.levelCost(D, c.lv);
    el(row, c.lv >= cap ? "레벨 제한" : `레벨업 ${cost}`, () => grow(() => Growth.levelUp(D, user, def.id)))
      .disabled = c.lv >= cap || user.xp < cost;
    if (n) el(row, `${n.form}형태 진화 (Lv${n.lv}${n.mats ? ", 재료 " + n.mats : ""})`, () => grow(() => Growth.evolve(D, user, def.id)))
      .disabled = c.lv < n.lv || user.mats < n.mats;
    if (c.dup) el(row, `교환 +${D.config.gacha.exchange[def.grade]} 경험치`, () => grow(() => Growth.exchange(D, user, def.id)));
    if (c.dup) el(row, `+강화 (중복 ${c.dup})`, () => grow(() => Growth.usePlus(D, user, def.id)))
      .disabled = c.plus >= D.config.growth.maxPlus;
    $("#grow").append(row);
  }
}

function gacha(n) {
  grow(() => {
    const got = Growth.pull(D, user, n);
    if (got) {
      $("#results").replaceChildren(...got.map(r => Object.assign(document.createElement("li"), { textContent: `[${r.def.grade}] ${r.def.name}` })));
      $("#got").hidden = false;
    }
    return !!got;
  });
}
$("#got").onclick = () => $("#detail").showModal();
$("#pull1").onclick = () => gacha(1);
$("#pull10").onclick = () => gacha(10);

function start() {
  saveDeck();
  B = createBattle(Growth.battleData(D, user), pick.stage, pick.deck, pick.skill, Growth.playerLevel(D, user));
  paused = false; money = null;
  $("#menu").hidden = true; $("#battle").hidden = false; $("#over").hidden = true;
  $("#stage-name").textContent = B.stage.name;
  $("#deck").replaceChildren(); $("#actives").replaceChildren();
  $("#skill-icon").src = Art.icon(B.skill.id).toDataURL();
  $("#skill-name").textContent = B.skill.name;
  buttons = Array.from({ length: 8 }, (_, i) => {
    const s = B.deck[i];
    if (!s) { $("#deck").append(make("div", "slot empty")); return null; }
    const spawn = el($("#deck"), "", () => !paused && B.spawn(i));
    spawn.className = "slot";
    const cool = make("span", "cool"), wait = make("span", "wait");
    spawn.append(portrait(s.def), make("span", "name", s.def.name), make("span", "cost", Art.img(Art.icon("coin")), String(s.def.cost)), cool, wait);
    let active = null;
    if (s.def.active) {
      active = el($("#actives"), "", () => !paused && B.useActive(i));
      active.className = "active";
      active.append(portrait(s.def), make("span", "", s.def.active.name), make("span", "wait"));
    }
    return { spawn, cool, wait, active };
  });
}

function overlay(title) {
  const panel = make("div", "panel", make("h2", "", title));
  $("#over").replaceChildren(panel); $("#over").hidden = false;
  if (!B.result) el(panel, "전투 재개", () => { paused = false; $("#over").hidden = true; });
  el(panel, "전투 재시작", start);
  el(panel, "나가기", () => { B = null; $("#battle").hidden = true; $("#menu").hidden = false; go("stages"); });
}

const sec = t => Math.ceil(t) + "초";
const clock = t => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
let money = null;
// 값이 바뀔 때만 DOM 갱신
const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };

function hud() {
  const alive = B.units.filter(u => u.side === "ally");
  const now = Math.floor(B.money);
  set($("#money"), String(now)); set($("#money-max"), `/${B.walletMax()}`);
  // 한 번에 크게 늘어난 경우(처치 보상)만 튐
  if (money !== null && now - money >= 10) $("#money").animate([{ transform: "scale(1.35)", color: "#fff59d" }, { transform: "scale(1)" }], 250);
  money = now;
  set($("#units"), `${alive.length}/${B.stage.limit}`);
  set($("#time"), clock(B.time));
  const up = B.upCost();
  set($("#wallet-level"), `지갑 Lv${B.walletLv}`);
  set($("#wallet-cost"), up === null ? "최대" : `▲ ${up}`);
  $("#wallet").disabled = up === null || B.money < up;
  set($("#skill-uses"), `${B.skillUses}회`);
  set($("#skill-wait"), B.skillCd ? sec(B.skillCd) : "");
  $("#skill").disabled = !B.skillUses || B.skillCd > 0;
  B.deck.forEach((s, i) => {
    const { spawn, cool, wait, active } = buttons[i], block = B.spawnBlock(i);
    spawn.disabled = !!block;
    spawn.dataset.state = block || "ready";
    cool.style.height = s.cd ? `${s.cd / s.def.cooldown * 100}%` : "0";
    set(wait, s.cd ? sec(s.cd) : block === "limit" ? "가득" : "");
    if (active) {
      const out = alive.some(u => u.def === s.def);
      active.hidden = !out && !s.activeCd;
      active.disabled = s.activeCd > 0 || !out;
      set(active.lastChild, s.activeCd ? sec(s.activeCd) : "");
    }
  });
}

function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0);
  last = now;
  if (B) {
    if (!paused && !B.result) {
      const old = new Set(B.fx);
      B.step(dt);
      for (const x of B.fx) if (!old.has(x)) play(x.sound);
      if (B.result) play(D.config.sounds?.[B.result]);
      let got = "";
      if (B.result === "win") {
        const id = B.stage.id, firstClear = !user.clears[id];
        const before = D.characters.filter(c => Growth.owned(user, c));
        user.clears[id] = (user.clears[id] || 0) + 1;
        const r = Growth.reward(user, B.stage, firstClear), [progress, delta] = snapshot();
        const fresh = D.characters.filter(c => Growth.owned(user, c) && !before.includes(c)).map(c => c.name);
        got = `${fresh.length ? " 새 캐릭터: " + fresh.join(", ") + " ·" : ""} 보석 +${r.gems} · 경험치 +${r.xp}${r.mats ? " · 진화 재료 +" + r.mats : ""}`;
        if (account) save(() => account.recordClear(id, progress, delta));
      }
      if (B.result) overlay(B.result === "win" ? "승리!" + got : "패배…");
    }
    hud(); View.draw($("canvas"), B, assets);
  }
  requestAnimationFrame(loop);
}

$("#start").onclick = start;
$("#back").onclick = () => go("home");
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
document.querySelectorAll("[data-icon]").forEach(n => n.src = Art.icon(n.dataset.icon).toDataURL());
$("#wallet").onclick = () => !paused && B.upgradeWallet();
$("#skill").onclick = () => !paused && B.useSkill();
$("#pause").onclick = () => { if (!B.result) { paused = true; overlay("일시정지"); } };
document.addEventListener("visibilitychange", () => { if (document.hidden && B && !B.result) { paused = true; overlay("일시정지"); } });
// ---- 로그인·저장 ----
// 실패한 저장은 순서대로 남겨 두고 다음 저장 때(또는 버튼으로) 다시 시도
const pending = [];
let saving = false;
async function save(job) {
  if (job) pending.push(job);
  if (saving) return;
  saving = true;
  try {
    while (pending.length) { await pending[0](); pending.shift(); }
    $("#saved").textContent = "저장됨";
  } catch (e) {
    console.error(e);
    $("#saved").replaceChildren("저장 실패 ");
    el($("#saved"), "다시 저장", () => save());
  }
  saving = false;
}
addEventListener("beforeunload", e => { if (pending.length) e.preventDefault(); });

function screen(message, show) {
  $("#gate").hidden = false; $("#menu").hidden = true; $("#battle").hidden = true; B = null;
  $("#msg").textContent = message;
  for (const id of ["login", "nickform", "retry"]) $("#" + id).hidden = id !== show;
}
function enter(data) {
  user = { ...data, ...Growth.state(data), clears: data.clears || {} };
  const deck = (data.deck || []).filter(id => D.characters.some(c => c.id === id));
  // 보유하지 않은 캐릭터를 빼고, 남는 게 없으면 보유 캐릭터로 채움
  const mine = D.characters.filter(c => Growth.owned(user, c)).map(c => c.id), kept = deck.filter(id => mine.includes(id));
  pick.deck = (kept.length ? kept : mine).slice(0, 8);
  if (D.baseSkills.some(s => s.id === data.skill)) pick.skill = data.skill;
  // 열려 있는 마지막 스테이지를 기본 선택
  pick.stage = D.stages.filter(s => s.mode === "main" && isOpen(D.stages, s, user.clears)).pop().id;
  $("#who").textContent = PREVIEW ? "미리 해보기 (저장 안 됨)" : data.nickname || "시험 모드 (저장 안 됨)";
  $("#logout").hidden = !account;
  $("#got").hidden = true;
  synced = Growth.state(user);
  $("#gate").hidden = true; $("#menu").hidden = false;
  go("home");
}
async function signedIn(u) {
  pending.length = 0; $("#saved").textContent = "";
  if (!u) return screen("구글 계정으로 로그인해 주세요", "login");
  screen("불러오는 중…");
  try {
    // 게시본이 있으면 코드의 기본 데이터 대신 사용
    // 새 보안 규칙을 아직 게시하지 않았으면 기본 데이터로 진행
    const game = await account.loadGame().catch(e => { if (e.code !== "permission-denied") throw e; });
    if (game) await useData(game, account.loadAsset);
    const data = await account.load();
    if (data) {
      // 재화 필드가 없는 예전 계정은 증감 저장 전에 현재 값을 먼저 기록
      const full = Growth.state(data), missing = CUR.filter(k => data[k] === undefined);
      if (missing.length) await account.saveProgress(Object.fromEntries(missing.map(k => [k, full[k]])), {});
      enter(data);
    } else screen("처음 오셨네요. 닉네임을 정해 주세요", "nickform");
  } catch (e) { console.error(e); screen("불러오지 못했습니다. 인터넷과 Firebase 설정을 확인해 주세요", "retry"); }
}
$("#login").onclick = () => account.signIn().catch(e => $("#msg").textContent = "로그인 실패: " + (e.code || e.message));
$("#logout").onclick = () => account.signOut();
$("#retry").onclick = () => location.reload();
$("#nickform").onsubmit = async e => {
  e.preventDefault();
  const nick = $("#nick").value.trim(), button = e.target.querySelector("button");
  if (!NICK_RE.test(nick)) return $("#msg").textContent = "한글·영문·숫자 2~10자로 입력해 주세요";
  button.disabled = true;
  try {
    const data = { nickname: nick, deck: pick.deck, skill: pick.skill, clears: {}, ...Growth.state({}) };
    await account.create(nick, data);
    enter(data);
  } catch (err) {
    $("#msg").textContent = err.code === "permission-denied" ? "저장이 거부됐습니다. 다른 닉네임을 써 보세요" : err.message;
  }
  button.disabled = false;
};

if (PREVIEW) {
  const local = JSON.parse(localStorage.getItem("ttang-draft") || "null");
  useData(local?.data || GAME_DATA, id => local?.assets[id]).then(() => enter({   // 전부 해금·보유
    clears: Object.fromEntries(D.stages.map(s => [s.id, 1])), chars: Object.fromEntries(D.characters.map(c => [c.id, { own: true }])), xp: 100000, gems: 100000, mats: 100 })).then(() => {
    const stage = new URLSearchParams(location.search).get("stage");
    if (D.stages.some(s => s.id === stage)) { pick.stage = stage; go("stages"); }
  });
} else if (!FIREBASE_CONFIG) enter({});
else createAccount(FIREBASE_CONFIG).then(a => { account = a; a.onUser(signedIn); })
  .catch(e => { console.error(e); screen("Firebase를 불러오지 못했습니다", "retry"); });
requestAnimationFrame(loop);
