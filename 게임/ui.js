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
Art.onLoad = () => { if (!$("#menu").hidden) menu(); };   // 늦게 도착한 배경 그림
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
const TITLES = { home: "땅따먹기", stages: "전투", deck: "편성", gacha: "가차", grow: "성장", codex: "적 도감" };
let page = "home";
const CHAPTERS = [["main", "메인 스토리", "castle", "순서대로 땅을 넓혀라"], ["explore", "지역 탐사", "cave", "진화 재료를 찾아라"], ["special", "특수 작전", "house", "특별한 전장"]];
let chapter = null, focus = null;
function go(name) {
  if (name === "stages" && page !== "deck") chapter = null;
  page = name;
  for (const key in TITLES) $("#page-" + key).hidden = key !== name;
  $("#back").hidden = name === "home";
  menu();
}
function back() {
  if (page === "stages" && chapter) { chapter = null; menu(); } else go("home");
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
  $("#title").textContent = page === "stages" && chapter ? CHAPTERS.find(c => c[0] === chapter)[1] : TITLES[page];
  $("#chapters").hidden = !!chapter; $("#stage-view").hidden = !chapter;
  $("#chapters").replaceChildren(...CHAPTERS.map(([mode, name, bg, text]) => {
    const list = D.stages.filter(s => s.mode === mode);
    const b = make("button", "chapter", make("b", "", name), make("small", "", text),
      make("span", "", list.length ? `${list.filter(s => user.clears[s.id]).length}/${list.length} 클리어` : "준비 중"));
    b.disabled = !list.length;
    b.style.backgroundImage = `linear-gradient(#1b142655, #1b1426dd), url(${Art.background(bg, 120, 150, 120).toDataURL()})`;
    b.onclick = () => { chapter = mode; const open_ = list.filter(open); pick.stage = (open_.find(s => !user.clears[s.id]) || open_.pop()).id; menu(); };
    return b;
  }));
  const shown = D.stages.filter(s => s.mode === chapter);
  if (chapter && !shown.some(s => s.id === pick.stage)) pick.stage = shown.find(open)?.id;
  fill("#stages", shown, s => [make("span", "thumb"), make("b", "", (user.clears[s.id] ? "✔ " : open(s) ? "" : "🔒 ") + s.name),
    make("small", "", s.difficulty ? "★".repeat(Math.max(0, Math.min(5, s.difficulty))) : "")], s => pick.stage === s.id, s => pick.stage = s.id);
  [...$("#stages").children].forEach((b, i) => {
    b.disabled = !open(shown[i]);
    b.firstChild.style.backgroundImage = `url(${Art.background(shown[i].bg, 160, 90, 72).toDataURL()})`;
  });
  $("#desc").textContent = D.stages.find(s => s.id === pick.stage)?.desc || "";
  const mine = D.characters.filter(c => Growth.owned(user, c));
  pick.deck = pick.deck.filter(id => mine.some(c => c.id === id));
  fill("#chars", mine, c => [portrait(c), make("b", "", c.name), make("small", "", `${c.role} · ${c.cost}`)], c => pick.deck.includes(c.id), c => {
    const i = pick.deck.indexOf(c.id);
    if (i >= 0) pick.deck.splice(i, 1); else if (pick.deck.length < 8) pick.deck.push(c.id);
    saveDeck();
  });
  fill("#skills", D.baseSkills, s => [Art.img(Art.icon(s.id)), make("b", "", s.name), make("small", "", `${s.uses}회`)], s => pick.skill === s.id, s => { pick.skill = s.id; saveDeck(); });
  growthMenu(); codexMenu();
  $("#res").textContent = `Lv${Growth.playerLevel(D, user)} · 보석 ${user.gems} · 경험치 ${user.xp} · 재료 ${user.mats}`;
  $("#count").textContent = `${pick.deck.length}/8`;
  $("#start").disabled = !pick.deck.length || !pick.stage;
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

// 구매 + 연출
function upgrade(change, label) {
  let ok = false;
  grow(() => ok = change());
  if (!ok) return;
  FX.burstAt($("#hero .portrait") || $("#hero"), ["#ffd54f", "#fff", "#80deea"], 36, 140);
  FX.pop(label, $("#hero"));
}

function growthMenu() {
  const pl = Growth.playerLevel(D, user), cap = Growth.levelCap(D, user), per = D.config.player.xpPerLevel;
  $("#level").replaceChildren(make("b", "", `플레이어 Lv${pl}`), bar(user.playerXp % per, per), make("span", "", `캐릭터 레벨 제한 ${cap}`));
  for (const n of [1, 10]) {
    const b = $("#pull" + n), price = D.config.gacha.cost * n;
    b.textContent = `${n}회 뽑기 (보석 ${price})`; b.disabled = user.gems < price;
  }
  $("#odds").textContent = Object.entries(D.config.gacha.rates).map(([g, r]) => `${g} ${r}%`).join(" · ");

  const mine = D.characters.filter(d => Growth.owned(user, d));
  const powers = [["max", "지갑 최대치", "coin"], ["regen", "충전 속도", "boost"]];
  if (!mine.some(d => d.id === focus) && !powers.some(p => "power:" + p[0] === focus)) focus = mine[0]?.id;
  const scroll = $("#roster").scrollLeft;
  const tile = (id, picture, name, level) => {
    const b = make("button", "unit" + (focus === id ? " on" : ""), picture, make("span", "", name), make("b", "", level));
    b.onclick = () => { focus = id; menu(); };
    b.setAttribute("aria-pressed", focus === id);
    return b;
  };
  $("#roster").replaceChildren(
    ...mine.map(d => { const c = Growth.char(user, d.id), b = tile(d.id, portrait(Growth.grown(D, user, d)), d.name, `Lv${c.lv}${c.plus ? "+" + c.plus : ""}`);
      b.style.setProperty("--grade", FX.GRADE_COLORS[d.grade]); return b; }),
    ...powers.map(([key, name, icon]) => tile("power:" + key, Art.img(Art.icon(icon)), name, `${user.power[key]}단계`)));
  $("#roster").scrollLeft = scroll;

  const hero = $("#hero");
  const buy = (title, cost, disabled, click, className = "primary") => {
    const b = make("button", "buy " + className, make("b", "", title), make("span", "", cost));
    b.disabled = disabled; b.onclick = click;
    return b;
  };
  const power = powers.find(p => "power:" + p[0] === focus);
  if (power) {
    const [key, name, icon] = power, p = D.config.power[key], cost = Growth.powerCost(D, user, key), now = user.power[key];
    hero.replaceChildren(
      make("div", "stage-box", Art.img(Art.icon(icon), "px portrait")),
      make("div", "info", make("h2", "", name), make("p", "", `${now} / ${p.levels} 단계`), bar(now, p.levels),
        make("p", "", `전투 ${name} +${p.add * now}${cost === null ? "" : ` → +${p.add * (now + 1)}`}`)),
      make("div", "buys", buy("파워업", cost === null ? "최대" : `경험치 ${cost}`, cost === null || user.xp < cost, () => upgrade(() => Growth.powerUp(D, user, key), "POWER UP!"))));
    return;
  }
  const def = mine.find(d => d.id === focus);
  if (!def) return hero.replaceChildren();
  const c = Growth.char(user, def.id), g = Growth.grown(D, user, def), n = Growth.nextForm(D, user, def.id), cost = Growth.levelCost(D, c.lv);
  // 다음 레벨 수치: 레벨만 올린 가상의 상태로 계산
  const next = c.lv < cap ? Growth.grown(D, { ...user, chars: { ...user.chars, [def.id]: { ...c, lv: c.lv + 1 } } }, def) : null;
  const top = Math.max(...D.characters.map(x => Growth.grown(D, user, x).hp)), topAtk = Math.max(...D.characters.map(x => Growth.grown(D, user, x).atk));
  const stat = (name, value, max, up) => make("div", "stat", make("span", "", name), bar(value, max), make("b", "", String(value)), make("em", "", up ? `+${up - value}` : ""));
  const grade = make("span", "grade", def.grade);
  grade.style.background = FX.GRADE_COLORS[def.grade];
  hero.replaceChildren(
    make("div", "stage-box", portrait(g)),
    make("div", "info", make("h2", "", grade, ` ${def.name}`), make("p", "stars", "★".repeat(c.form) + "☆".repeat(3 - c.form)),
      make("p", "lv", `Lv ${c.lv}${c.plus ? " +" + c.plus : ""}`), stat("체력", g.hp, top, next?.hp), stat("공격", g.atk, topAtk, next?.atk)),
    make("div", "buys",
      buy("레벨 업", c.lv >= cap ? "레벨 제한" : `경험치 ${cost}`, c.lv >= cap || user.xp < cost, () => upgrade(() => Growth.levelUp(D, user, def.id), "LEVEL UP!")),
      ...(n ? [buy(`${n.form}형태 진화`, `Lv${n.lv}${n.mats ? " · 재료 " + n.mats : ""}`, c.lv < n.lv || user.mats < n.mats, () => upgrade(() => Growth.evolve(D, user, def.id), "진화!"), "evolve")] : []),
      ...(c.dup ? [buy("+강화", `중복 ${c.dup}`, c.plus >= D.config.growth.maxPlus, () => upgrade(() => Growth.usePlus(D, user, def.id), "+1!"), ""),
        buy("교환", `경험치 +${D.config.gacha.exchange[def.grade]}`, false, () => upgrade(() => Growth.exchange(D, user, def.id), "경험치!"), "")] : [])));
  hero.querySelector(".stage-box img").classList.add("portrait");
}
// ---- 적 도감 ----
const MEZ = { push: "밀치기", stop: "정지", slow: "느려짐", weaken: "약화", disable: "불구" };
let codexFocus = null;
function codexMenu() {
  const list = D.enemies.filter(e => !e.hidden);
  if (!list.some(e => e.id === codexFocus)) codexFocus = list[0]?.id;
  $("#codex-list").replaceChildren(...list.map(e => {
    const b = make("button", "card" + (e.id === codexFocus ? " on" : ""), portrait(e), make("b", "", e.name));
    b.onclick = () => { codexFocus = e.id; menu(); };
    b.setAttribute("aria-pressed", e.id === codexFocus);
    return b;
  }));
  const e = list.find(x => x.id === codexFocus);
  if (!e) return $("#codex-view").replaceChildren();
  const way = { single: "한 명", area: `범위 (반경 ${e.splash})`, far: `원거리 구간 ${e.band?.join("~")}`, shell: `포격 (반경 ${e.splash}, 거리 ${e.band?.join("~")})` }[e.attack] || e.attack;
  const stats = [["체력", e.hp], ["공격력", e.atk], ["공격 방식", way], ["사거리", e.attack === "shell" || e.attack === "far" ? e.band.join("~") : e.range], ["공격 주기", e.interval + "초"], ["이동 속도", e.speed], ["처치 보상", e.bounty]];
  const line = (title, text) => text ? make("div", "block", make("h3", "", title), make("p", "", text)) : "";
  const extra = [...(e.mez || []).map(m => `${MEZ[m.type]} ${Math.round(m.chance * 100)}%`), ...(e.immune || []).map(t => `${MEZ[t]} 면역`)];
  const tag = e.boss ? make("span", "grade", "보스") : "";
  tag && (tag.style.background = "#b71c1c");
  $("#codex-view").replaceChildren(
    make("div", "", Object.assign(portrait(e), { className: "px portrait" })),
    make("div", "info", make("h2", "", e.name, " ", tag), line("소개", e.desc),
      make("div", "facts", ...stats.map(([k, v]) => make("span", "", make("em", "", k), String(v)))),
      line("능력", e.ability), line("부가 효과·면역", extra.join(" · ")), line("외형", e.look)));
}
function bar(value, max) {
  const fill = make("i", "");
  fill.style.width = Math.min(100, value / (max || 1) * 100) + "%";
  return make("span", "meter", fill);
}

function gacha(n) {
  let got = null;
  grow(() => !!(got = Growth.pull(D, user, n)));
  if (!got) return;
  $("#results").replaceChildren(...got.map((r, i) => {
    const li = make("li", "", portrait(r.def), make("b", "", r.def.name), make("small", "", r.def.grade));
    li.style.setProperty("--grade", FX.GRADE_COLORS[r.def.grade]); li.style.animationDelay = i * 90 + "ms";
    return li;
  }));
  $("#got").hidden = false;
  FX.gacha(got, Object.keys(D.config.gacha.exchange), () => $("#detail").showModal());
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
  banner("전투 시작!");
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

function banner(text) {
  const b = $("#banner");
  b.textContent = text;
  b.animate([{ transform: "translateX(-100%)", opacity: 0 }, { transform: "none", opacity: 1, offset: .25 }, { transform: "none", opacity: 1, offset: .75 }, { transform: "translateX(100%)", opacity: 0 }], 1300);
}

function overlay(title) {
  const panel = make("div", "panel", make("h2", "", title));
  $("#over").replaceChildren(panel); $("#over").hidden = false;
  if (!B.result) el(panel, "전투 재개", () => { paused = false; $("#over").hidden = true; });
  el(panel, "전투 재시작", start);
  el(panel, "나가기", () => { B = null; $("#battle").hidden = true; $("#menu").hidden = false; const mode = D.stages.find(s => s.id === pick.stage)?.mode; go("stages"); chapter = mode; menu(); });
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
      B.step(dt * (D.config.speed || 1));
      for (const x of B.fx) if (!old.has(x)) play(x.sound);
      if (B.result) play(D.config.sounds?.[B.result]);
      let got = "";
      if (B.result === "win") {
        const id = B.stage.id, prior = user.clears[id] || 0;
        const before = D.characters.filter(c => Growth.owned(user, c));
        user.clears[id] = prior + 1;
        const r = Growth.reward(D, user, B.stage, prior), [progress, delta] = snapshot();
        const fresh = D.characters.filter(c => Growth.owned(user, c) && !before.includes(c)).map(c => c.name);
        got = `${fresh.length ? " 새 캐릭터: " + fresh.join(", ") + " ·" : ""}${r.gems ? " 보석 +" + r.gems + " ·" : ""} 경험치 +${r.xp}${r.mats ? " · 진화 재료 +" + r.mats : ""}`;
        if (account) save(() => account.recordClear(id, progress, delta));
      }
      if (B.result) {
        overlay(B.result === "win" ? "승리!" + got : "패배…");
        $("#over .panel").classList.add(B.result);
        if (B.result === "win") for (let i = 0; i < 6; i++) setTimeout(() => FX.burst(innerWidth * Math.random(), innerHeight * Math.random() * .6, ["#ffd54f", "#ff4081", "#4fc3f7", "#fff"], 28, 160), i * 220);
      }
    }
    hud(); View.draw($("#field canvas:not(.back)"), B, assets);
  }
  else if (!$("#menu").hidden && page === "home")
    FX.home($("#scene"), D.characters.filter(c => Growth.owned(user, c)).slice(0, 6), D.enemies.slice(0, 4), now);
  requestAnimationFrame(loop);
}

$("#start").onclick = start;
addEventListener("pointerdown", e => { if (e.target.closest?.("#menu button:not(:disabled), #gate button")) FX.burst(e.clientX, e.clientY, ["#ffd54f", "#fff"], 8, 36); });
$("#back").onclick = back;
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
  $("#logout").hidden = !account; $("#reset").hidden = !account || PREVIEW;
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
// ---- 계정 초기화: 되돌릴 수 없음, 24시간에 RESET_LIMIT번까지 ----
function resetInfo() {
  const recent = recentResets(user.resets), left = RESET_LIMIT - recent.length;
  const wait = left > 0 ? 0 : Math.ceil((Math.min(...recent) + 864e5 - Date.now()) / 6e4);
  return { recent, left, wait };
}
$("#reset").onclick = () => {
  const { left, wait } = resetInfo();
  $("#reset-text").textContent = left > 0
    ? `캐릭터·레벨·재화·클리어 기록이 전부 사라지고 처음 상태로 돌아갑니다. 절대 되돌릴 수 없습니다. 24시간 동안 남은 초기화 횟수: ${left}번`
    : `24시간 동안 ${RESET_LIMIT}번을 모두 썼습니다. 약 ${Math.floor(wait / 60)}시간 ${wait % 60}분 뒤에 다시 할 수 있습니다.`;
  $("#reset-word").value = ""; $("#reset-word").hidden = $("#reset-go").hidden = left <= 0; $("#reset-ask").hidden = left <= 0;
  $("#reset-go").disabled = true;
  $("#reset-dialog").showModal();
};
$("#reset-word").oninput = () => $("#reset-go").disabled = $("#reset-word").value.trim() !== "초기화";
$("#reset-go").onclick = async e => {
  e.preventDefault();
  const { recent, left } = resetInfo();
  if (left <= 0 || $("#reset-word").value.trim() !== "초기화") return;
  const resets = [...recent, Date.now()];
  const data = { nickname: user.nickname, deck: D.characters.filter(c => c.start).map(c => c.id), skill: D.baseSkills[0].id, clears: {}, ...Growth.state({}) };
  $("#reset-go").disabled = true;
  pending.length = 0;
  while (saving) await new Promise(r => setTimeout(r, 50));   // 진행 중인 저장이 끝난 뒤 덮어씀
  try { await account.reset(data, resets); }
  catch (err) { console.error(err); $("#reset-text").textContent = "초기화하지 못했습니다: " + (err.code || err.message); return; }
  $("#reset-dialog").close();
  enter({ ...data, resets });
};
$("#reset-cancel").onclick = () => $("#reset-dialog").close();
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
    const found = D.stages.find(s => s.id === stage);
    if (found) { go("stages"); chapter = found.mode; pick.stage = stage; menu(); }
  });
} else if (!FIREBASE_CONFIG) enter({});
else createAccount(FIREBASE_CONFIG).then(a => { account = a; a.onUser(signedIn); })
  .catch(e => { console.error(e); screen("Firebase를 불러오지 못했습니다", "retry"); });
requestAnimationFrame(loop);
