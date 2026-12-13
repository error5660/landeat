const $ = s => document.querySelector(s);
let D = GAME_DATA;
const PREVIEW = new URLSearchParams(location.search).has("preview");   // 편집기의 초안 미리 해보기 (저장 안 함)
const assets = {};   // id → Image 또는 Audio
const CUR = ["xp", "gems"];
let synced = {};
function snapshot() {
  const progress = Growth.state(user), delta = {};
  for (const k of CUR) { delta[k] = progress[k] - synced[k]; synced[k] = progress[k]; delete progress[k]; }
  for (const k in Growth.MATS) if (progress.mats[k] !== synced.mats[k]) delta["mats." + k] = progress.mats[k] - synced.mats[k];
  synced.mats = progress.mats; delete progress.mats;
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
const TITLES = { home: "땅따먹기", stages: "전투", deck: "편성", gacha: "모집", grow: "성장", codex: "도감" };
let page = "home";
const chapterOf = s => s.chapter ? "main" + s.chapter : s.mode;
const CHAPTERS = [["main", "메인 스토리 1장", "castle", "순서대로 땅을 넓혀라"], ["main2", "메인 스토리 2장", "img_moon", "달을 삼킨 자"], ["main3", "메인 스토리 3장", "img_ashtown", "잿빛 왕국"], ["main4", "메인 스토리 4장", "img_skyisle", "하늘섬"], ["main5", "메인 스토리 5장", "img_lavacastle", "끝의 땅"], ["explore", "지역 탐사", "cave", "진화 재료와 강림 보스"], ["special", "특별 작전", "house", "특별한 전장"]];
let chapter = null, focus = null;
function go(name) {
  if (name === "stages" && page !== "deck") chapter = null;
  page = name;
  for (const key in TITLES) $("#page-" + key).hidden = key !== name;
  $("#back").hidden = name === "home"; $("#menu").classList.toggle("home", name === "home");
  menu();
  const list = { deck: "#chars", grow: "#roster", codex: "#codex-list" }[name];
  if (list) { Juice.arm(list); Juice.flush(); }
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
    const list = D.stages.filter(s => chapterOf(s) === mode), locked = list.length && !list.some(open);
    const b = make("button", "chapter", make("b", "", name), make("small", "", text),
      make("span", "", locked ? `🔒 ${mode.slice(4) - 1}장을 모두 깨면 열려요` : list.length ? `${list.filter(s => user.clears[s.id]).length}/${list.length} 클리어` : "준비 중"));
    b.disabled = !list.length || locked;
    b.style.backgroundImage = `linear-gradient(#0b111c55, #0b111cdd), url(${Art.background(bg, 120, 150, 120).toDataURL()})`;
    b.onclick = () => { chapter = mode; const open_ = list.filter(open); pick.stage = (open_.find(s => !user.clears[s.id]) || open_.pop()).id; menu(); };
    return b;
  }));
  const shown = D.stages.filter(s => chapterOf(s) === chapter);
  if (chapter && !shown.some(s => s.id === pick.stage && open(s))) pick.stage = shown.find(open)?.id;
  if (chapter === "explore") shown.sort((a, b) => open(b) - open(a) || !!b.advent - !!a.advent);   // 오늘 열린 곳, 강림 순
  fill("#stages", shown, s => [make("span", "thumb", ...(s.reward.mats ? [Art.img(Art.mat(s.reward.mats.type), "px mat")] : s.advent ? [Art.img(Art.sprite(s.advent, D.enemies.find(e => e.id === s.advent).color), "px mat")] : [])), make("b", "", (!open(s) ? "🔒 " : user.clears[s.id] ? "✔ " : "") + s.name),
    make("small", "", s.difficulty ? "★".repeat(Math.max(0, Math.min(5, s.difficulty))) : "")], s => pick.stage === s.id, s => pick.stage = s.id);
  [...$("#stages").children].forEach((b, i) => {
    b.disabled = !open(shown[i]);
    b.firstChild.style.backgroundImage = `url(${Art.background(shown[i].bg, 160, 90, 72).toDataURL()})`;
  });
  $("#desc").textContent = D.stages.find(s => s.id === pick.stage)?.desc || "";
  const mine = D.characters.filter(c => Growth.owned(user, c));
  pick.deck = pick.deck.filter(id => mine.some(c => c.id === id));
  $("#chars").replaceChildren(...sorted("#deck-filter", "#chars", mine).map((c, n) => {
    const i = pick.deck.indexOf(c.id), g = Growth.grown(D, user, c);
    return rowCard(c, n, { on: i >= 0, badge: i >= 0 ? String(i + 1) : "", label: i >= 0 ? `${c.name}, 덱 ${i + 1}번째` : c.name,
      stats: [["코스트", c.cost, "cost"], ["재사용", Growth.recharge(D, user, c.cooldown) + "초"], ["체력", g.hp], ["공격", g.atk]], click: () => {
        if (i >= 0) pick.deck.splice(i, 1);
        else if (pick.deck.length < 8) pick.deck.push(c.id);
        else { Sound.sfx("deny"); return $("#slots").animate([{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], 180); }
        saveDeck(); menu();
      } });
  }));
  $("#deck-sum").textContent = `코스트 합계 ${pick.deck.reduce((t, id) => t + (D.characters.find(c => c.id === id)?.cost || 0), 0)}`;
  fill("#skills", D.baseSkills, s => [Art.img(Art.icon(s.id)), make("b", "", s.name), make("small", "", `${s.uses}회`)], s => pick.skill === s.id, s => { pick.skill = s.id; saveDeck(); });
  growthMenu(); codexMenu(); gachaMenu(); comboMenu();
  swapIn($("#hero"), focus); swapIn($("#codex-view"), codexTab + codexFocus);
  header(); lobby();
  $("#count").textContent = `${pick.deck.length}/8`;
  $("#start").disabled = !pick.deck.length || !pick.stage;
}
// ---- 메인 로비: 헤더(레벨·재화), 배너(현재 스테이지), 소식 ----
const NEWS = ["모든 캐릭터와 적의 공격에 도트 이펙트가 생겼어요", "지역 탐사에 강림 보스 10종이 나타났어요", "3~5장에 새 적과 보스 35종이 나타났어요", "캐릭터 레벨 상한이 스토리 진행에 따라 열려요", "원거리 캐릭터의 공격력과 사거리를 조정했어요"];
// 숫자가 바뀌면 세어 올라가며 튐
function tick(node, to) {
  const from = Number(node.dataset.v);
  node.dataset.v = to;
  if (Number.isNaN(from) || from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return void (node.textContent = to);
  const t0 = performance.now();
  node._t = t0;
  node.classList.remove("bump"); void node.offsetWidth; node.classList.add("bump");
  const step = n => { if (node._t !== t0) return; const q = Math.min(1, (n - t0) / 450); node.textContent = Math.round(from + (to - from) * q); if (q < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function header() {
  const pl = Growth.playerLevel(D, user), per = D.config.player.xpPerLevel;
  $("#lvnum").textContent = "Lv" + pl;
  $("#who").dataset.title = Quest.title(user);
  $("#lvfill").style.width = user.playerXp % per / per * 100 + "%";
  $("#lv").title = `다음 레벨까지 ${per - user.playerXp % per} 경험치`;
  tick($("#cur-gems"), user.gems); tick($("#cur-xp"), user.xp); for (const k in Growth.MATS) tick($("#cur-mat-" + k), user.mats[k]);
  const lead = D.characters.find(c => c.id === pick.deck[0]) || D.characters.find(c => Growth.owned(user, c));
  if (lead) $("#avatar").src = portrait(lead).src;
}
// 지금 해야 할 메인 스토리: 열려 있는 첫 미클리어, 다 깼으면 마지막
function nextStory() {
  const main = D.stages.filter(s => s.mode === "main"), open = main.filter(s => isOpen(D.stages, s, user.clears));
  return { main, stage: open.find(s => !user.clears[s.id]) || main[main.length - 1], done: main.every(s => user.clears[s.id]) };
}
function lobby() {
  const { main, stage, done } = nextStory(), cleared = main.filter(s => user.clears[s.id]).length, m = /^(\d+)\.\s*(.*)$/.exec(stage.name);
  $("#story-chap").textContent = `메인 스토리 ${stage.chapter || 1}장`;
  $("#story-name").textContent = m ? `스테이지 ${m[1]} · ${m[2]}` : stage.name;
  $("#story-fill").style.width = cleared / main.length * 100 + "%";
  $("#story-text").textContent = `메인 스토리 ${cleared} / ${main.length}${done ? " · 모두 클리어" : ""}`;
  $("#story-go").textContent = done ? "다시 도전" : "전투 시작"; $("#story-go").disabled = !pick.deck.length;
  $("#news").replaceChildren(...NEWS.map(t => make("li", "", t)));
  questMenu();
  const slots = [...Array(8)].map((_, i) => {
    const c = D.characters.find(x => x.id === pick.deck[i]);
    const b = c ? make("button", "", portrait(c)) : make("button", "empty");
    if (c) { b.title = c.name + " (누르면 빼기)"; b.onclick = () => { pick.deck.splice(i, 1); saveDeck(); menu(); }; } else b.disabled = true;
    return b;
  });
  $("#slots").replaceChildren(...slots);
}
// ---- 캐릭터 조합 ----
const comboText = c => c.type === "money" ? `시작 자금 +${c.v}` : c.type === "cooldown" ? `재생산 대기 -${Math.round((1 - c.v) * 100)}%` : `${{ hp: "체력", atk: "공격력", speed: "이동 속도" }[c.type]} +${Math.round((c.v - 1) * 100)}%`;
function comboMenu() {
  const on = Growth.combos(D, pick.deck), char = id => D.characters.find(c => c.id === id);
  $("#combo-on").textContent = on.length ? on.map(c => `${c.name}: ${comboText(c)}`).join(" · ") : "발동한 조합 없음";
  const rank = c => on.includes(c) ? 2 : c.chars.every(id => Growth.owned(user, char(id))) ? 1 : 0;
  $("#combo-list").replaceChildren(...(D.config.combos || []).filter(c => c.chars.every(char)).sort((a, b) => rank(b) - rank(a)).map(c => {
    const use = make("button", rank(c) === 1 ? "primary" : "", rank(c) === 2 ? "발동 중" : rank(c) ? "편성하기" : "미보유");
    use.disabled = rank(c) !== 1;
    // 조합 캐릭터를 덱 앞에 넣고, 넘치면 뒤에서 뺌
    use.onclick = () => { pick.deck = [...c.chars, ...pick.deck.filter(id => !c.chars.includes(id))].slice(0, 8); saveDeck(); menu(); };
    return make("div", "quest" + (rank(c) === 2 ? " today" : "") + (rank(c) ? "" : " got"),
      make("span", "", make("b", "", `${c.name} · ${comboText(c)}`), make("small", "", c.chars.map(id => Growth.owned(user, char(id)) ? char(id).name : "???").join(" + "))), use);
  }));
}
$("#open-combos").onclick = () => $("#combo-dialog").showModal();
// ---- 랭킹 ----
function publishRank() {
  if (!account || PREVIEW) return;
  const stories = D.stages.filter(s => s.mode === "main" && user.clears[s.id]).length;
  // 저장 대기열에 넣지 않음: 랭킹이 실패해도 게임 저장은 계속돼야 함
  account.saveRank({ nickname: user.nickname, title: Quest.title(user), stories, level: Growth.playerLevel(D, user), score: stories * 1e7 + Math.min(user.playerXp, 1e7 - 1) })
    .catch(e => console.warn("랭킹 저장 실패", e));
}
$("#open-rank").onclick = async () => {
  const say = text => $("#rank-list").replaceChildren(make("p", "", text));
  $("#rank-dialog").showModal();
  if (!account || PREVIEW) return say("로그인하면 랭킹을 볼 수 있어요.");
  say("불러오는 중…");
  try {
    const list = await account.topRank();
    if (!list.length) return say("아직 기록이 없어요.");
    $("#rank-list").replaceChildren(...list.map((r, i) => make("div", "quest" + (r.uid === account.uid() ? " today" : ""),
      make("em", "", `${i + 1}위`), make("span", "", make("b", "", String(r.nickname)), make("small", "", r.title ? String(r.title) : "")),
      make("em", "", `${r.stories}스테이지 · Lv${r.level}`))));
  } catch (e) { console.error(e); say("랭킹을 불러오지 못했어요. 잠시 뒤에 다시 해 주세요."); }
};
// ---- 출석 · 미션 ----
let questTab = "att";
const PERIODS = [["att", "출석", ""], ["day", "일일", "매일 0시에 새로 시작해요"], ["week", "주간", "월요일 0시에 새로 시작해요"], ["month", "월간", "매달 1일에 새로 시작해요"], ["ach", "업적", "업적을 받으면 칭호를 달 수 있어요"]];
const achStats = () => ({ story: D.stages.filter(s => s.mode === "main" && user.clears[s.id]).length, ch1: +!!user.clears.s40, ch2: +!!user.clears.s80, owned: D.characters.filter(c => Growth.owned(user, c)).length });
const rewardText = r => [r.gems && `보석 ${r.gems}`, r.xp && `경험치 ${r.xp}`, ...Object.entries(r.mats || {}).map(([k, v]) => `${Growth.MATS[k]} ${v}`)].filter(Boolean).join(" · ");
function questMenu() {
  const att = Quest.attendance(user), achs = Quest.achievements(user, achStats()), achReady = achs.filter(a => a.ready).length, ready = Quest.claimable(user) + achReady;
  const card = (id, text, hot) => { $(id + " small").textContent = text; $(id).classList.toggle("hot", hot); };
  card("#open-att", att.ready ? "오늘 보상을 받으세요!" : "오늘은 받았어요", att.ready);
  card("#open-mission", ready ? `받을 보상 ${ready}개!` : "일일 · 주간 · 월간 · 업적", ready > 0);
  $("#quest-tabs").replaceChildren(...PERIODS.map(([id, name]) => {
    const n = id === "att" ? +att.ready : id === "ach" ? achReady : Quest.list(user, id).filter(m => m.ready).length;
    const b = make("button", questTab === id ? "on" : "", name + (n ? ` (${n})` : ""));
    b.setAttribute("aria-pressed", questTab === id);
    b.onclick = () => { questTab = id; menu(); };
    return b;
  }));
  const claim = (label, enabled, run) => {
    const b = make("button", enabled ? "primary" : "", label);
    b.disabled = !enabled; b.onclick = () => { Sound.sfx("upgrade"); grow(run); };
    return b;
  };
  if (questTab === "att") {
    $("#quest-note").textContent = `지금까지 ${att.total}일 출석. 하루 빠져도 이어서 받아요.`;
    $("#quest-list").replaceChildren(...Quest.ATT.map((r, i) => {
      const today = i === att.index, got = i < att.index || (today && !att.ready);
      return make("div", "quest" + (today ? " today" : "") + (got ? " got" : ""),
        make("span", "", make("b", "", `${i + 1}일차`), make("small", "", rewardText(r))),
        today && att.ready ? claim("받기", true, () => Quest.checkIn(user)) : make("em", "", got ? "✓ 받음" : ""));
    }));
  } else if (questTab === "ach") {
    $("#quest-note").textContent = PERIODS.find(x => x[0] === questTab)[2];
    $("#quest-list").replaceChildren(...achs.map(a => make("div", "quest" + (a.worn ? " today" : ""),
      make("span", "", make("b", "", `「${a.title}」 ${a.name}`), make("small", "", rewardText(a.reward)), bar(a.have, a.goal)),
      a.got ? claim(a.worn ? "칭호 떼기" : "칭호 달기", true, () => Quest.wear(user, a.id) && (setTimeout(publishRank), true))
        : claim(a.ready ? "받기" : `${a.have}/${a.goal}`, a.ready, () => Quest.claimAch(user, a.id, achStats())))));
  } else {
    $("#quest-note").textContent = PERIODS.find(x => x[0] === questTab)[2];
    $("#quest-list").replaceChildren(...Quest.list(user, questTab).map(m => make("div", "quest" + (m.got ? " got" : ""),
      make("span", "", make("b", "", m.name), make("small", "", rewardText(m.reward)), bar(m.have, m.goal)),
      m.got ? make("em", "", "✓ 받음") : claim(m.ready ? "받기" : `${m.have}/${m.goal}`, m.ready, () => Quest.claim(user, questTab, m.id)))));
  }
}
for (const [id, tab] of [["#open-att", "att"], ["#open-mission", "day"]]) $(id).onclick = () => { questTab = tab; menu(); $("#quest-dialog").showModal(); };
$("#story-go").onclick = () => { pick.stage = nextStory().stage.id; start(); };
$("#settings").onclick = () => { $("#coupon-msg").textContent = ""; $("#settings-dialog").showModal(); };
$("#coupon").onsubmit = e => {
  e.preventDefault();
  grow(() => {
    const before = user.gems;
    $("#coupon-msg").textContent = Growth.redeem(user, $("#coupon-code").value.trim());
    return user.gems !== before;
  });
  $("#coupon-code").value = "";
};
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
  if (!ok) return Sound.sfx("deny");
  Sound.sfx("upgrade");
  FX.burstAt($("#hero .portrait") || $("#hero"), ["#ffd54f", "#fff", "#80deea"], 36, 140);
  FX.pop(label, $("#hero"));
}

function growthMenu() {
  const pl = Growth.playerLevel(D, user), cap = Growth.levelCap(D, user), per = D.config.player.xpPerLevel;
  $("#level").replaceChildren(make("b", "", `플레이어 Lv${pl}`), bar(user.playerXp % per, per), make("span", "", `캐릭터 레벨 제한 ${cap}` + (Growth.nextCap(D, user) ? ` (${Growth.nextCap(D, user)[0]}번 깨면 ${Growth.nextCap(D, user)[1]})` : "")));

  const mine = D.characters.filter(d => Growth.owned(user, d));
  const powers = [["max", "지갑 최대치", "coin"], ["regen", "충전 속도", "boost"], ["research", "연구력", "research"]];
  if (!mine.some(d => d.id === focus) && !powers.some(p => "power:" + p[0] === focus)) focus = mine[0]?.id;
  const pick_ = id => () => { focus = id; menu(); };
  $("#roster").replaceChildren(
    ...powers.map(([key, name, icon], n) => unitCard({ name, tag: "기지", color: "#ffd54f" }, n, { pic: Art.img(Art.icon(icon)), meta: [make("span", "", `${user.power[key] + (key === "research" ? 1 : 0)}단계`)], on: focus === "power:" + key, click: pick_("power:" + key) })),
    ...sorted("#grow-filter", "#roster", mine).map((d, n) => {
      const c = Growth.char(user, d.id), ready = Growth.nextForm(D, user, d.id);
      return unitCard(d, n + 2, { extra: make("span", "umeter", Object.assign(make("i", ""), { style: `width:${Math.min(100, c.lv / cap * 100)}%` })), pic: portrait(Growth.grown(D, user, d)), on: focus === d.id, click: pick_(d.id),
        meta: [make("span", "lvl", `Lv${c.lv}${c.plus ? "+" + c.plus : ""}`), make("span", "star", "★".repeat(c.form))],
        badge: ready && c.lv >= ready.lv && Growth.canPay(user, ready.mats) ? "진화" : "" });
    }));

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
      make("div", "info", make("h2", "", name), make("p", "", key === "research" ? `${now + 1} / ${p.levels + 1} 단계` : `${now} / ${p.levels} 단계`), bar(now, p.levels),
        make("p", "", key === "research" ? `모든 아군 재생산 -${(p.add * now).toFixed(1)}초${cost === null ? "" : ` → -${(p.add * (now + 1)).toFixed(1)}초`} (최소 ${p.min}초)` : `전투 ${name} +${p.add * now}${cost === null ? "" : ` → +${p.add * (now + 1)}`}`)),
      make("div", "buys", buy("파워업", cost === null ? "최대" : `경험치 ${cost}`, cost === null || user.xp < cost, () => upgrade(() => Growth.powerUp(D, user, key), "POWER UP!"))));
    return;
  }
  const def = mine.find(d => d.id === focus);
  if (!def) return hero.replaceChildren();
  const c = Growth.char(user, def.id), g = Growth.grown(D, user, def), n = Growth.nextForm(D, user, def.id), cost = Growth.levelCost(D, c.lv);
  // 다음 레벨 수치: 레벨만 올린 가상의 상태로 계산
  // 최대 레벨업: 복사본에 끝까지 올려 보고 몇 레벨·얼마인지 계산
  const sim = structuredClone(user); let up = 0;
  while (Growth.levelUp(D, sim, def.id)) up++;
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
      buy("레벨 업", c.lv >= cap ? "레벨 제한" : `경험치 ${cost}`, c.lv >= cap || user.xp < cost, () => upgrade(() => Growth.levelUp(D, user, def.id) && Quest.add(user, { lvup: 1 }), "LEVEL UP!")),
      buy("최대 레벨업", up ? `Lv${c.lv + up}까지 · 경험치 ${user.xp - sim.xp}` : c.lv >= cap ? "레벨 제한" : "경험치 부족", !up, () => upgrade(() => { let n = 0; while (Growth.levelUp(D, user, def.id)) n++; return n > 0 && Quest.add(user, { lvup: n }); }, `Lv${c.lv + up}!`), ""),
      ...(n ? [buy(`${n.form}형태 진화`, `Lv${n.lv}${Object.entries(n.mats).map(([k, v]) => ` · ${Growth.MATS[k]} ${user.mats[k]}/${v}`).join("")}`, c.lv < n.lv || !Growth.canPay(user, n.mats), () => evolveShow(def), "evolve")] : []),
      ...(c.dup ? [buy("+강화", `중복 ${c.dup}`, c.plus >= D.config.growth.maxPlus, () => upgrade(() => Growth.usePlus(D, user, def.id), "+1!"), ""),
        buy("교환", `경험치 +${D.config.gacha.exchange[def.grade]}`, false, () => upgrade(() => Growth.exchange(D, user, def.id), "경험치!"), "")] : [])));
  hero.querySelector(".stage-box img").classList.add("portrait");
}
// ---- 진화 연출: 힘을 모으다 번쩍 → 새 모습과 달라진 점 (화면 아무 데나 누르면 건너뜀) ----
function evolveShow(def) {
  const before = Growth.grown(D, user, def);
  let ok = false;
  grow(() => ok = Growth.evolve(D, user, def.id));
  if (!ok) return Sound.sfx("deny");
  const after = Growth.grown(D, user, def), form = after.form, color = FX.GRADE_COLORS[def.grade];
  const layer = make("div", "evo"); layer.id = "show";
  layer.setAttribute("role", "dialog"); layer.setAttribute("aria-label", `${form}형태 진화`);
  layer.style.setProperty("--grade", color);
  const pic = make("div", "evo-pic", portrait(before));
  const line = (k, a, b) => a === b ? "" : make("li", "", make("span", "", k), `${a} → `, make("b", "", String(b)));
  const fresh = after.mez.filter(m => !before.mez.some(b => b.type === m.type && b.chance === m.chance)).map(m => `${MEZ[m.type]} ${Math.round(m.chance * 100)}%`);
  const ok_ = make("button", "primary", "확인");
  layer.append(make("div", "rays"), make("div", "flash"), make("p", "evo-title", "진화 중…"), pic,
    make("div", "after", make("h2", "", "★".repeat(form) + "☆".repeat(3 - form) + ` ${after.name}`),
      make("ul", "", line("체력", before.hp, after.hp), line("공격", before.atk, after.atk), ...fresh.map(t => make("li", "", make("span", "", "새 효과"), make("b", "", t)))), ok_));
  document.body.append(layer);
  const timers = [0, 450, 800, 1050, 1250, 1400, 1520].map(t => setTimeout(() => Sound.sfx("tap"), t));
  pic.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px) scale(1.04)" }, { transform: "translateX(6px) scale(1.08)" }, { transform: "translateX(0) scale(1.12)", filter: "brightness(3)" }],
    { duration: 1600, easing: "ease-in" });
  let done = false;
  const reveal = () => {
    if (done) return; done = true; timers.forEach(clearTimeout);
    pic.replaceChildren(portrait(after));
    layer.querySelector(".evo-title").textContent = `${form}형태 진화!`;
    layer.classList.add("open");
    Sound.sfx("reveal"); setTimeout(() => Sound.sfx("upgrade"), 350);
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([60, 40, 120]);
    for (let i = 0; i < 6; i++) setTimeout(() => FX.burst(innerWidth * (.15 + Math.random() * .7), innerHeight * (.15 + Math.random() * .6), [color, "#fff", "#ffd54f"], 40, 220, layer), i * 160);
    FX.burstAt(pic, [color, "#fff"], 70, 260);
    ok_.focus();
  };
  const timer = setTimeout(reveal, 1650);
  layer.onclick = e => { if (!done) { clearTimeout(timer); reveal(); } else if (e.target === ok_) layer.remove(); };
}
// ---- 등급·유형 분류 (편성·도감 공용) ----
// 역할 이름이 제각각이라 낱말로 묶음 ("회복 지원" → 지원)
const sortBy = { grade: "", role: "", order: "grade" }, GRADES = Object.keys(FX.GRADE_COLORS), TYPES = ["고기방패", "방어", "돌격", "원거리", "범위", "메즈", "지원", "특수"];
const ORDERS = { grade: ["등급순", (a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade)], cost: ["코스트순", (a, b) => a.cost - b.cost], name: ["이름순", (a, b) => a.name.localeCompare(b.name, "ko")] };
const lastFilter = {};
// 분류 버튼을 그리고 걸러 정렬한 목록을 돌려줌. 조건이 바뀐 순간에만 카드가 차례로 튀어나옴
function sorted(sel, gridSel, list) {
  const has = (c, key, v) => !v || (key === "grade" ? c.grade === v : c.role?.includes(v));
  const count = (key, v) => list.filter(c => has(c, key, v) && has(c, key === "grade" ? "role" : "grade", sortBy[key === "grade" ? "role" : "grade"])).length;
  const group = (title, key, values) => make("div", "fgroup", make("span", "flabel", title), ...values.map(([v, text]) => {
    const n = key === "order" ? null : count(key, v), b = make("button", "chip" + (sortBy[key] === v ? " on" : ""), text, n === null ? "" : make("small", "", String(n)));
    if (key === "grade" && v) b.style.setProperty("--grade", FX.GRADE_COLORS[v]);
    b.disabled = n === 0 && sortBy[key] !== v;
    b.setAttribute("aria-pressed", sortBy[key] === v);
    b.onclick = () => { sortBy[key] = v; menu(); };
    return b;
  }));
  $(sel).replaceChildren(
    group("등급", "grade", [["", "전체"], ...GRADES.filter(g => list.some(c => c.grade === g)).map(g => [g, g])]),
    group("유형", "role", [["", "전체"], ...TYPES.filter(t => list.some(c => c.role?.includes(t))).map(t => [t, t])]),
    group("정렬", "order", Object.entries(ORDERS).map(([k, [t]]) => [k, t])));
  const key = sortBy.grade + "|" + sortBy.role + "|" + sortBy.order;
  const changed = sel in lastFilter && lastFilter[sel] !== key;
  $(gridSel).classList.toggle("fresh", changed && !Juice.on("stagger"));
  if (changed) { Juice.arm(gridSel); queueMicrotask(Juice.flush); }
  lastFilter[sel] = key;
  return list.filter(c => has(c, "grade", sortBy.grade) && has(c, "role", sortBy.role)).sort(ORDERS[sortBy.order][1]);
}
// 캐릭터 카드 (편성·성장·도감 공용): 위 띠 = 등급색, 아래 = 이름과 요약
function unitCard(d, n, { pic, meta = [], on = false, locked = false, badge = "", label, click, extra = "" }) {
  const color = d.color && d.tag ? d.color : FX.GRADE_COLORS[d.grade] || "#9e9e9e";
  const b = make("button", "ucard" + (on ? " on" : "") + (locked ? " locked" : ""),
    make("span", "utag", d.tag || d.grade || ""), make("span", "upic", pic), make("b", "uname", locked ? "???" : d.name), make("span", "umeta", ...(locked ? [] : meta)), extra);
  if (badge) b.append(make("i", "ubadge", badge));
  b.style.setProperty("--grade", color); b.style.setProperty("--i", Math.min(n, 30));
  b.disabled = locked; b.onclick = click;
  b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", locked ? "아직 모르는 캐릭터" : label || d.name);
  return b;
}
// 편성용 가로 카드: 고르면서 능력치를 바로 견줘 볼 수 있음
function rowCard(d, n, { stats, on, badge, label, click }) {
  const b = make("button", "rcard" + (on ? " on" : ""), make("span", "rpic", portrait(d)),
    make("span", "rname", make("b", "", d.name), make("small", "", `${d.grade} ${d.role}`)),
    ...stats.map(([k, v, cls]) => make("span", "rstat" + (cls ? " " + cls : ""), make("small", "", k), String(v))));
  if (badge) b.append(make("i", "ubadge", badge));
  b.style.setProperty("--grade", FX.GRADE_COLORS[d.grade] || "#9e9e9e"); b.style.setProperty("--i", Math.min(n, 30));
  b.onclick = click; b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", label);
  return b;
}
// 오른쪽 상세 칸: 보던 대상이 바뀔 때만 살짝 밀려 들어옴
function swapIn(node, key) {
  if (node.dataset.key === String(key)) return;
  node.dataset.key = key;
  node.animate([{ opacity: 0, transform: "translateX(14px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.9,.3,1.2)" });
}
// ---- 적 도감 ----
const MEZ = { push: "밀치기", stop: "정지", slow: "느려짐", weaken: "약화", disable: "불구" };
let codexFocus = null, codexTab = "ally";
document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { codexTab = b.dataset.tab; codexFocus = null; menu(); });
function codexMenu() {
  const ally = codexTab === "ally", list = ally ? sorted("#codex-filter", "#codex-list", D.characters) : D.enemies.filter(e => !e.hidden), known = d => !ally || Growth.owned(user, d);
  document.querySelectorAll("[data-tab]").forEach(b => { b.classList.toggle("on", b.dataset.tab === codexTab); b.setAttribute("aria-pressed", b.dataset.tab === codexTab); });
  $("#codex-filter").hidden = !ally;
  const got = D.characters.filter(d => Growth.owned(user, d)).length;
  $("#codex-prog").hidden = !ally;
  $("#codex-prog").replaceChildren(make("b", "", "수집"), bar(got, D.characters.length), make("span", "", `${got} / ${D.characters.length}`));
  if (!list.some(e => e.id === codexFocus && known(e))) codexFocus = list.find(known)?.id;
  $("#codex-list").replaceChildren(...list.map((e, n) => unitCard(ally ? e : { ...e, tag: e.boss ? "보스" : "적", color: e.boss ? "#e53935" : "#8d6e63" }, n, {
    pic: portrait(e), locked: !known(e), on: e.id === codexFocus, click: () => { codexFocus = e.id; menu(); },
    meta: [make("span", "", ally ? e.role : `체력 ${e.hp}`)] })));
  const e = list.find(x => x.id === codexFocus);
  if (!e) return $("#codex-view").replaceChildren();
  const way = { single: "한 명", area: e.reachAll ? "범위 (사거리 안 전부)" : `범위 (반경 ${e.splash})`, far: `원거리 구간 ${e.band?.join("~")}`, snipe: `저격 (거리 ${e.band?.join("~")}, 가장 뒤 아군)`, shell: `포격 (반경 ${e.splash}, 거리 ${e.band?.join("~")})` }[e.attack] || e.attack || "한 명";
  const reach = ["shell", "far", "snipe"].includes(e.attack) ? e.band.join("~") : e.range;
  const stats = ally
    ? [["등급", e.grade], ["역할", e.role], ["코스트", e.cost], ["체력", e.hp], ["공격력", e.atk], ["공격 방식", way], ["사거리", reach], ["공격 주기", e.interval + "초"], ["이동 속도", e.speed]]
    : [["체력", e.hp], ["공격력", e.atk], ["공격 방식", way], ["사거리", reach], ["공격 주기", e.interval + "초"], ["이동 속도", e.speed], ["처치 보상", e.bounty]];
  const line = (title, text) => text ? make("div", "block", make("h3", "", title), make("p", "", text)) : "";
  const extra = [...(e.mez || []).map(m => `${MEZ[m.type]} ${Math.round(m.chance * 100)}%`), ...(e.immune || []).map(t => `${MEZ[t]} 면역`)];
  const tag = e.boss ? make("span", "grade", "보스") : "";
  tag && (tag.style.background = "#b71c1c");
  $("#codex-view").replaceChildren(
    Object.assign(portrait(e), { className: "px portrait" }),
    make("div", "info", make("h2", "", e.name, " ", tag), line("소개", e.desc),
      make("div", "facts", ...stats.map(([k, v]) => make("span", "", make("em", "", k), String(v)))),
      line("능력", ally ? e.active && `${e.active.name} (재사용 ${e.active.cooldown}초)` : e.ability), line("부가 효과·면역", extra.join(" · ")), line("외형", e.look)));
}
function bar(value, max) {
  const fill = make("i", "");
  fill.style.width = Math.min(100, value / (max || 1) * 100) + "%";
  return make("span", "meter", fill);
}

// ---- 모집 배너: 상시 모집 + 지금 열려 있는 시리즈 ----
let bannerId = "";   // 고른 시리즈 id ("" = 상시 모집)
const PLAIN = { id: "", name: "상시 모집", tag: "언제나 열려 있는 모집", theme: "plain", color: "#5b91a3", color2: "#ffd54f", art: [] };
const when = t => new Date(t).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
function bannerInfo() {
  const list = Growth.activeSeries(D);
  if (bannerId && !list.some(s => s.id === bannerId)) bannerId = "";
  return { list, s: list.find(x => x.id === bannerId) || PLAIN };
}
function gachaMenu() {
  const { list, s } = bannerInfo();
  $("#g-tabs").replaceChildren(...[PLAIN, ...list].map(t => {
    const b = make("button", "tab" + (t.id === s.id ? " on" : ""), t.name);
    b.style.setProperty("--c", t.color); b.setAttribute("aria-pressed", t.id === s.id);
    b.onclick = () => { bannerId = t.id; menu(); };
    return b;
  }));
  const bn = $("#g-banner"); bn.style.setProperty("--c", s.color); bn.style.setProperty("--c2", s.color2);
  $("#b-tag").textContent = s.tag; $("#b-name").textContent = s.name;
  $("#b-period").textContent = !s.id ? "기간 제한 없음" : s.end ? `모집 기간 ${s.start ? when(s.start) : "지금"} ~ ${when(s.end)}` : "모집 기간 제한 없음";
  const g = D.config.gacha, ranks = Object.entries(g.rates).filter(([gr]) => Growth.pool(D, gr, s.id).length);
  const total = ranks.reduce((a, [, r]) => a + r, 0);
  $("#b-chips").replaceChildren(...ranks.filter(([gr]) => ["신화", "전설", "리텍"].includes(gr)).map(([gr]) => {
    const c = make("span", "", `${gr} ${Growth.pool(D, gr, s.id).length}명`); c.style.setProperty("--g", FX.GRADE_COLORS[gr]); return c;
  }));
  for (const n of [1, 10]) {
    const b = $("#pull" + n), price = g.cost * n;
    b.textContent = `${n}회 모집 (보석 ${price})`; b.disabled = user.gems < price;
  }
  $("#odds").textContent = ranks.map(([gr, r]) => `${gr} ${+(r / total * 100).toFixed(2)}%`).join(" · ");
  $("#rate-list").replaceChildren(...ranks.map(([gr, r]) => {
    const list = Growth.pool(D, gr, s.id), sum = list.reduce((a, c) => a + (c.weight ?? 1), 0), p = make("p", "");
    p.style.setProperty("--g", FX.GRADE_COLORS[gr]);
    p.append(make("b", "", `${gr} ${+(r / total * 100).toFixed(2)}%`), " — ", list.length > 12 ? `${list.length}명 (공통 풀, 각 ${+(r / total * 100 / sum).toFixed(2)}%)` : list.map(c => `${c.name} ${+(r / total * 100 * (c.weight ?? 1) / sum).toFixed(2)}%`).join(" · "));
    return p;
  }));
}
function bannerFrame(now) {
  const { s } = bannerInfo(), ids = s.art?.length ? s.art : Growth.pool(D, "신화", s.id).map(c => c.id);
  const chars = ids.map(id => D.characters.find(c => c.id === id)).filter(Boolean);
  const cv = $("#banner-cv");
  FX.banner(cv, s, chars, d => assets[d.image]?.naturalWidth ? assets[d.image] : Art.sprite(d.sprite, d.color), now);
  if (assets[s.image]?.naturalWidth) cv.getContext("2d").drawImage(assets[s.image], 0, 0, cv.width, cv.height);   // 직접 그린 배너가 있으면 덮어씀
}
function gacha(n) {
  let got = null;
  grow(() => !!(got = Growth.pull(D, user, n, Math.random, bannerId)) && Quest.add(user, { pull: n }));
  if (!got) return menu();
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

let sceneBg = null;
function sceneFrame(now) {
  const s = nextStory().stage, ids = [...new Set(s.waves.map(w => w.enemy))], cv = $("#scene");
  const foes = ids.map(id => D.enemies.find(e => e.id === id)).filter(Boolean).slice(0, 4);
  const team = pick.deck.map(id => D.characters.find(c => c.id === id)).filter(Boolean);
  if (sceneBg !== s.id) { if (sceneBg) { cv.classList.remove("swap"); void cv.offsetWidth; cv.classList.add("swap"); } sceneBg = s.id; }
  FX.home(cv, team.length ? team : D.characters.filter(c => Growth.owned(user, c)).slice(0, 6), foes.length ? foes : D.enemies.slice(0, 4), now, s.bg);
}
function start() {
  saveDeck();
  B = createBattle(Growth.battleData(D, user, pick.deck), pick.stage, pick.deck, pick.skill, Growth.playerLevel(D, user));
  PFX.prepare([...pick.deck, ...B.stage.waves.map(w => w.enemy), ...D.enemies.filter(e => e.split).map(e => e.split.into)]);
  paused = false; money = null;
  const seen = localStorage.getItem("tips");
  if (seen === "again" || (!seen && !Object.keys(user.clears).length)) { paused = true; showTip(0); } else showTip(-1);
  $("#menu").hidden = true; $("#battle").hidden = false; $("#over").hidden = true;
  $("#stage-name").textContent = B.stage.name;
  banner(["전투 시작!", ...Growth.combos(D, pick.deck).map(c => c.name)].join(" · "));
  $("#deck").replaceChildren(); $("#actives").replaceChildren();
  $("#skill-icon").src = Art.icon(B.skill.id).toDataURL();
  $("#skill-name").textContent = B.skill.name;
  buttons = Array.from({ length: 8 }, (_, i) => {
    const s = B.deck[i];
    if (!s) { $("#deck").append(make("div", "slot empty")); return null; }
    const spawn = el($("#deck"), "", () => {
      if (paused) return;
      if (!B.spawn(i)) return Sound.sfx("deny");
      Sound.sfx("spawn", s.def.cost >= 500);
      spawn.animate([{ transform: "scale(.86)", filter: "brightness(2)" }, { transform: "scale(1.07)", filter: "brightness(1.3)", offset: .45 }, { transform: "none", filter: "none" }], 220);
    });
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

// ---- 첫 판 안내: 전투를 멈춘 채 버튼을 하나씩 짚어 줌 ----
const TIPS = [
  [null, "땅따먹기에 오신 걸 환영해요", "내 캐릭터를 보내서 왼쪽의 적 기지를 부수면 승리해요. 오른쪽 내 기지가 부서지면 져요."],
  ["#deck", "캐릭터 내보내기", "아래 캐릭터를 누르면 돈을 쓰고 출격해요. 돈은 시간이 지나면 저절로 모여요."],
  ["#wallet", "지갑 올리기", "지갑 레벨을 올리면 돈이 더 빨리, 더 많이 모여요. 초반에 한두 번 올리면 좋아요."],
  ["#skill", "기지 기술", "위험할 때 누르세요. 횟수가 정해져 있어요."],
  ["#speed", "2배속", "전투를 두 배 빠르게 볼 수 있어요. 이제 시작해 볼까요?"],
];
let tip = -1;
function showTip(i) {
  document.querySelector(".spot")?.classList.remove("spot");
  tip = i;
  const t = TIPS[i];
  $("#tips").hidden = !t;
  if (!t) return;
  const [target, head, text] = t;
  if (target) $(target).classList.add("spot");
  $("#tips b").textContent = head; $("#tips p").textContent = text;
  $("#tip-next").textContent = i === TIPS.length - 1 ? "시작!" : "다음";
}
function endTips() { showTip(-1); paused = false; localStorage.setItem("tips", "done"); }
$("#tip-next").onclick = () => tip === TIPS.length - 1 ? endTips() : showTip(tip + 1);
$("#tip-skip").onclick = endTips;
$("#set-tips").onclick = () => { localStorage.setItem("tips", "again"); $("#set-tips").textContent = "다음 전투에서 보여 드려요"; };

function overlay(title) {
  const panel = make("div", "panel", make("h2", "", title));
  $("#over").replaceChildren(panel); $("#over").hidden = false;
  if (!B.result) el(panel, "전투 재개", () => { paused = false; $("#over").hidden = true; });
  el(panel, "전투 재시작", start);
  el(panel, "나가기", () => { B = null; $("#battle").hidden = true; $("#menu").hidden = false; const mode = chapterOf(D.stages.find(s => s.id === pick.stage) || {}); go("stages"); chapter = mode; menu(); });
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
  // 보스: 처음 나타날 때 화면이 잠깐 어두워지고 이름이 뜸. 이후 위쪽에 체력바
  const boss = B.units.find(u => u.side === "enemy" && u.def.boss && u.hp > 0);
  if (boss && !B.bossSeen) {
    B.bossSeen = true; banner("보스 등장: " + boss.def.name);
    // 최종 보스전: 전투 음악을 끄고 등장 음악 → 끝나면 The Last Stand. 그 밖의 보스전: 전투 음악 위에 덮어 틀기
    if (B.stage.final) { B.hold = true; const mine = B; Sound.stinger("bossIntro", () => { mine.hold = false; }); } else Sound.stinger("bossIntro");
    $("#dim").animate([{ opacity: 0 }, { opacity: .6, offset: .2 }, { opacity: .6, offset: .7 }, { opacity: 0 }], 1500);
  }
  $("#bossbar").hidden = !boss;
  if (boss) { $("#boss-name").textContent = boss.def.name; $("#boss-fill").style.width = Math.max(0, boss.hp / boss.max * 100) + "%"; }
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

// 지금 상황에 맞는 배경음악
function mood() {
  if (B) return B.result ? (B.result === "win" ? "win" : "lose") : B.hold ? null : Sound.stageTrack(B.stage, D, B.bossSeen);
  if ($("#menu").hidden) return "lobby";
  return ["deck", "grow", "codex"].includes(page) ? "prep" : "lobby";
}
function loop(now) {
  Sound.music(mood());
  const dt = Math.min(.05, (now - last) / 1000 || 0);
  last = now;
  if (B) {
    if (!paused && !B.result) {
      const old = new Set(B.fx);
      for (let n = fast ? 2 : 1; n && !B.result; n--) B.step(dt * (D.config.speed || 1));
      for (const x of B.fx) if (!old.has(x)) play(x.sound);
      if (B.result) play(D.config.sounds?.[B.result]);
      let got = "";
      if (B.result) Quest.add(user, { kill: B.kills, boss: B.bossKills, win: +(B.result === "win"), mat: +(B.result === "win" && !!B.stage.reward.mats) });
      if (B.result === "lose") { const [progress, delta] = snapshot(); if (account) save(() => account.saveProgress(progress, delta)); }
      if (B.result === "win") {
        const id = B.stage.id, prior = user.clears[id] || 0;
        const before = D.characters.filter(c => Growth.owned(user, c));
        user.clears[id] = prior + 1;
        const r = Growth.reward(D, user, B.stage, prior, Math.random, { hp: B.ally.hp / B.ally.max, time: B.time }), [progress, delta] = snapshot();
        const fresh = D.characters.filter(c => Growth.owned(user, c) && !before.includes(c)).map(c => c.name);
        // 확률 보상이 있는 스테이지는 못 얻었어도 알려 줌
        const missed = D.characters.filter(c => c.dropStage === id && !Growth.owned(user, c)).map(c => `${c.name} 획득 실패 (${Math.round(c.dropChance * 100)}%)`);
        got = `${fresh.length ? " 새 캐릭터 획득: " + fresh.join(", ") + " ·" : ""}${missed.length ? " " + missed.join(", ") + " ·" : ""}${r.gems ? " 보석 +" + r.gems + " ·" : ""} 경험치 +${r.xp}${Object.entries(r.mats).map(([k, v]) => ` · ${Growth.MATS[k]} +${v}`).join("")}${r.bonus ? ` (실력 보너스 +${r.bonus})` : ""}`;
        if (account) save(() => account.recordClear(id, progress, delta));
        publishRank();
      }
      if (B.result) Juice.wipe(() => {
        overlay(B.result === "win" ? "승리!" + got : "패배…");
        $("#over .panel").classList.add(B.result);
        if (B.result === "win") for (let i = 0; i < 6; i++) setTimeout(() => FX.burst(innerWidth * Math.random(), innerHeight * Math.random() * .6, ["#ffd54f", "#ff4081", "#4fc3f7", "#fff"], 28, 160), i * 220);
      });
    }
    hud(); View.draw($("#field canvas:not(.back)"), B, assets);
  }
  else if (!$("#menu").hidden && page === "home")
    sceneFrame(now);
  else if (!$("#menu").hidden && page === "gacha") bannerFrame(now);
  requestAnimationFrame(loop);
}

$("#start").onclick = start;
addEventListener("pointerdown", e => { if (e.target.closest?.("#menu button:not(:disabled), #gate button")) Sound.sfx(e.target.closest("#back") ? "back" : "click"); if (e.target.closest?.("#menu button:not(:disabled), #gate button")) FX.burst(e.clientX, e.clientY, ["#ffd54f", "#fff"], 8, 36); });
$("#back").onclick = back;
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
document.querySelectorAll("[data-icon]").forEach(n => n.src = Art.icon(n.dataset.icon).toDataURL());
document.querySelectorAll("[data-mat]").forEach(n => n.src = Art.mat(n.dataset.mat).toDataURL());
document.querySelectorAll("[data-big]").forEach(n => n.getContext("2d").drawImage(Art.big(n.dataset.big), 0, 0));
$("#wallet").onclick = () => !paused && Sound.sfx(B.upgradeWallet() ? "upgrade" : "deny");
$("#skill").onclick = () => !paused && Sound.sfx(B.useSkill() ? "skill" : "deny");
let fast = localStorage.getItem("fast") === "1";
const speedLabel = () => { $("#speed").textContent = fast ? "▶▶ 2배" : "▶ 1배"; $("#speed").setAttribute("aria-pressed", fast); };
$("#speed").onclick = () => { fast = !fast; localStorage.setItem("fast", fast ? "1" : "0"); speedLabel(); };
speedLabel();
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
    if (e.message === "kicked") { saving = false; return kicked(); }
    console.error(e);
    $("#saved").replaceChildren("저장 실패 ");
    el($("#saved"), "다시 저장", () => save());
  }
  saving = false;
}
addEventListener("beforeunload", e => { if (pending.length) e.preventDefault(); });

// 다른 기기(탭)가 접속하면 이 화면은 멈춤. 다시 접속하면 이쪽이 최신 기기가 됨
function kicked() {
  pending.length = 0;
  document.querySelectorAll("dialog[open]").forEach(d => d.close());
  screen("다른 기기에서 접속했어요. 여기서 계속하려면 다시 접속해 주세요", "retry");
}
async function checkSession() {
  if (!account || $("#menu").hidden && $("#battle").hidden) return;
  if (!await account.alive().catch(() => true)) kicked();
}
setInterval(checkSession, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkSession(); });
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
  if (Growth.clampLevels(D, user)) { const [progress, delta] = snapshot(); if (account && !PREVIEW) save(() => account.saveProgress(progress, delta)); }
  $("#gate").hidden = true; $("#menu").hidden = false;
  go("home");
  publishRank();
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
    let data = await account.load();
    if (data) {
      await account.claim();         // 자리를 차지한 뒤 다시 읽어야 다른 기기의 마지막 저장까지 들어옴
      data = await account.load();
      // 재화 필드가 없는 예전 계정은 증감 저장 전에 현재 값을 먼저 기록
      const full = Growth.state(data), missing = CUR.filter(k => data[k] === undefined);
      if (typeof data.mats !== "object") missing.push("mats");   // 숫자였던 재료는 5종 형태로 먼저 저장
      if (missing.length) await account.saveProgress(Object.fromEntries(missing.map(k => [k, full[k]])), {});
      enter(data);
    } else screen("처음 오셨네요. 닉네임을 정해 주세요", "nickform");
  } catch (e) { console.error(e); screen("불러오지 못했습니다. 인터넷과 Firebase 설정을 확인해 주세요", "retry"); }
}
$("#login").onclick = () => account.signIn().catch(e => $("#msg").textContent = "로그인 실패: " + (e.code || e.message));
const soundLabels = () => { $("#set-sfx").textContent = "효과음 · " + (Sound.on.sfx ? "켬" : "끔"); $("#set-music").textContent = "음악 · " + (Sound.on.music ? "켬" : "끔"); };
$("#set-sfx").onclick = () => { Sound.set("sfx", !Sound.on.sfx); soundLabels(); Sound.sfx("click"); };
$("#set-music").onclick = () => { Sound.set("music", !Sound.on.music); soundLabels(); };
soundLabels();
$("#logout").onclick = () => account.signOut();
// ---- 계정 초기화: 되돌릴 수 없음, 24시간에 RESET_LIMIT번까지 ----
function resetInfo() {
  const recent = recentResets(user.resets), left = RESET_LIMIT - recent.length;
  const wait = left > 0 ? 0 : Math.ceil((Math.min(...recent) + 864e5 - Date.now()) / 6e4);
  return { recent, left, wait };
}
$("#reset").onclick = () => {
  $("#settings-dialog").close();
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
  catch (err) { if (err.message === "kicked") return kicked(); console.error(err); $("#reset-text").textContent = "초기화하지 못했습니다: " + (err.code || err.message); return; }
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
    clears: Object.fromEntries(D.stages.map(s => [s.id, 1])), chars: Object.fromEntries(D.characters.map(c => [c.id, { own: true }])), xp: 100000, gems: 100000, mats: { leaf: 100, fire: 100, water: 100, shadow: 100, crown: 100 } })).then(() => {
    const stage = new URLSearchParams(location.search).get("stage");
    const found = D.stages.find(s => s.id === stage);
    if (found) { go("stages"); chapter = chapterOf(found); pick.stage = stage; menu(); }
  });
} else if (!FIREBASE_CONFIG) enter({});
else createAccount(FIREBASE_CONFIG).then(a => { account = a; a.onUser(signedIn); })
  .catch(e => { console.error(e); screen("Firebase를 불러오지 못했습니다", "retry"); });
requestAnimationFrame(loop);
