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

function menu() {
  const fill = (sel, list, label, isOn, click) => {
    $(sel).replaceChildren();
    list.forEach(x => {
      const b = el($(sel), label(x), () => { click(x); menu(); });
      b.className = isOn(x) ? "on" : ""; b.setAttribute("aria-pressed", isOn(x));
    });
  };
  const open = s => isOpen(D.stages, s, user.clears);
  fill("#stages", D.stages, s => (user.clears[s.id] ? "✔ " : open(s) ? "" : "🔒 ") + s.name + (s.difficulty ? " " + "★".repeat(Math.max(0, Math.min(5, s.difficulty))) : ""), s => pick.stage === s.id, s => pick.stage = s.id);
  [...$("#stages").children].forEach((b, i) => b.disabled = !open(D.stages[i]));
  $("#desc").textContent = D.stages.find(s => s.id === pick.stage).desc || "";
  const mine = D.characters.filter(c => Growth.owned(user, c));
  pick.deck = pick.deck.filter(id => mine.some(c => c.id === id));
  fill("#chars", mine, c => `${c.name} · ${c.role} · ${c.cost}`, c => pick.deck.includes(c.id), c => {
    const i = pick.deck.indexOf(c.id);
    if (i >= 0) pick.deck.splice(i, 1); else if (pick.deck.length < 8) pick.deck.push(c.id);
  });
  fill("#skills", D.baseSkills, s => `${s.name} (${s.uses}회)`, s => pick.skill === s.id, s => pick.skill = s.id);
  growthMenu();
  $("#count").textContent = `${pick.deck.length}/8`;
  $("#start").disabled = !pick.deck.length;
}

function grow(change) {
  if (!change()) return;
  const [progress, delta] = snapshot();
  if (account) save(() => account.saveProgress(progress, delta));
  menu();
}

function growthMenu() {
  const pl = Growth.playerLevel(D, user), cap = Growth.levelCap(D, user);
  $("#res").textContent = `플레이어 Lv${pl} (${user.playerXp % D.config.player.xpPerLevel}/${D.config.player.xpPerLevel}) · 캐릭터 레벨 제한 ${cap} · 경험치 ${user.xp} · 보석 ${user.gems} · 진화 재료 ${user.mats}`;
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
    row.append(info);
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
  if (account) save(() => account.saveSettings([...pick.deck], pick.skill));
  B = createBattle(Growth.battleData(D, user), pick.stage, pick.deck, pick.skill, Growth.playerLevel(D, user));
  paused = false;
  $("#menu").hidden = true; $("#battle").hidden = false; $("#over").hidden = true;
  $("#deck").replaceChildren(); $("#actives").replaceChildren();
  buttons = B.deck.map((s, i) => {
    const spawn = el($("#deck"), "", () => !paused && B.spawn(i));
    spawn.style.borderBottomColor = s.def.color;
    const active = s.def.active && el($("#actives"), "", () => !paused && B.useActive(i));
    return { spawn, active };
  });
}

function overlay(title) {
  const o = $("#over");
  o.replaceChildren(title); o.hidden = false;
  if (!B.result) el(o, "계속하기", () => { paused = false; o.hidden = true; });
  el(o, "다시 시작", start);
  el(o, "메뉴로", () => { B = null; $("#battle").hidden = true; $("#menu").hidden = false; menu(); });
}

const sec = t => Math.ceil(t) + "초";
const MEZ = { stop: "정", slow: "느", weaken: "약", disable: "불" };

function hud() {
  const alive = B.units.filter(u => u.side === "ally");
  $("#info").textContent = `자원 ${Math.floor(B.money)}/${B.walletMax()} · 출격 ${alive.length}/${B.stage.limit} · ${B.stage.name} · ${Math.floor(B.time)}초`;
  const up = B.upCost();
  $("#wallet").textContent = up === null ? `지갑 Lv${B.walletLv} 최대` : `지갑 Lv${B.walletLv}▲ ${up}`;
  $("#wallet").disabled = up === null || B.money < up;
  $("#skill").textContent = `${B.skill.name} ${B.skillUses}회` + (B.skillCd ? ` (${sec(B.skillCd)})` : "");
  $("#skill").disabled = !B.skillUses || B.skillCd > 0;
  B.deck.forEach((s, i) => {
    const { spawn, active } = buttons[i];
    spawn.textContent = `${s.def.name} ${s.cd ? sec(s.cd) : s.def.cost}`;
    spawn.disabled = !!B.spawnBlock(i);
    if (active) {
      active.textContent = `★${s.def.active.name}` + (s.activeCd ? ` ${sec(s.activeCd)}` : "");
      active.disabled = s.activeCd > 0 || !alive.some(u => u.def === s.def);
    }
  });
}

function draw() {
  const cv = $("canvas"), g = cv.getContext("2d"), r = devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  g.setTransform(r, 0, 0, r, 0, 0);
  const ground = h * .82, pad = 50, X = x => pad + x / D.config.field * (w - pad * 2);
  const k = Math.max(.7, Math.min(1.4, h / 260));
  const rect = (x, y, wd, ht, c) => { g.fillStyle = c; g.fillRect(x, y, wd, ht); };
  const text = (t, x, y, c = "#fff") => { g.fillStyle = c; g.fillText(t, x, y); };
  g.font = `${11 * k}px system-ui`; g.textAlign = "center";
  rect(0, 0, w, ground, "#9fd3f0"); rect(0, ground, w, h - ground, "#7a9a4a");
  for (const [base, color, name] of [[B.enemy, "#8d3b3b", "적 기지"], [B.ally, "#3b5c8d", "아군 기지"]]) {
    const x = X(base.x), bh = h * .45;
    rect(x - 28, ground - bh, 56, bh, color);
    for (let i = 0; i < 3; i++) rect(x - 28 + i * 22, ground - bh - 10, 12, 10, color);
    text(name, x, ground - bh / 2);
    text(`${Math.max(0, Math.ceil(base.hp))}`, x, ground - bh - 16, "#000");
  }
  B.units.forEach((u, i) => {
    const s = 22 * k * (u.def.size || 1), x = X(u.x), y = ground - s - (i % 4) * 5;
    const img = assets[u.def.image];
    if (img?.complete && img.naturalWidth) g.drawImage(img, x - s / 2, y, s, s);
    else {
    rect(x - s / 2, y, s, s, u.def.color);
    rect(x + u.dir * s * .15 - 4, y + s * .25, 3, 5, "#000"); rect(x + u.dir * s * .15 + 3, y + s * .25, 3, 5, "#000");
    }
    if (u.def.form > 1) { rect(x - s / 2, y - 3, s, 3, u.def.form > 2 ? "#ffd600" : "#eceff1"); text("★".repeat(u.def.form), x, y + s - 2, "#fff"); }
    rect(x - s / 2, y - 5, s, 3, "#0006"); rect(x - s / 2, y - 5, s * Math.max(0, u.hp / u.max), 3, u.side === "ally" ? "#2979ff" : "#e53935");
    const st = Object.keys(u.st).map(t => MEZ[t]).join("");
    if (st) text(st, x, y - 8, "#4a148c");
    if (u.side === "ally") text(u.def.name.slice(0, 3), x, ground + 14 + (i % 3) * 12 * k);
  });
  g.lineWidth = 3;
  for (const f of B.fx) { g.strokeStyle = f.color; g.beginPath(); g.moveTo(X(f.from), ground - 14); g.lineTo(X(f.to), ground - 14); g.stroke(); }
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
    hud(); draw();
  }
  requestAnimationFrame(loop);
}

$("#start").onclick = start;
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
  menu();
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
    clears: Object.fromEntries(D.stages.map(s => [s.id, 1])), chars: Object.fromEntries(D.characters.map(c => [c.id, { own: true }])), xp: 100000, gems: 100000, mats: 100 }));
} else if (!FIREBASE_CONFIG) enter({});
else createAccount(FIREBASE_CONFIG).then(a => { account = a; a.onUser(signedIn); })
  .catch(e => { console.error(e); screen("Firebase를 불러오지 못했습니다", "retry"); });
requestAnimationFrame(loop);
