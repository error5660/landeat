// 관리자 편집기. 초안은 이 브라우저(localStorage)에 저장, "게시하기"를 눌러야 플레이어에게 적용
const GRADES = ["일반", "고급", "희귀", "영웅", "신화", "전설", "리텍"];
const MEZ_NAMES = { push: "밀치기", stop: "정지", slow: "느려짐", weaken: "약화", disable: "불구(능력 봉인)" };

// 게시 전 검사. 문제 목록을 돌려줌
function validate(d) {
  const bad = [];
  const dupes = list => list.some((x, i) => list.findIndex(y => y.id === x.id) !== i);
  for (const [key, name] of [["characters", "캐릭터"], ["enemies", "적"], ["stages", "스테이지"]])
    if (!d[key].length || dupes(d[key])) bad.push(`${name}: 비었거나 id가 겹침`);
  for (const u of [...d.characters, ...d.enemies]) {
    const wrong = [];
    if (!u.name) wrong.push("이름");
    if (!(u.hp > 0)) wrong.push("체력");
    if (!(u.interval > 0)) wrong.push("공격 주기");
    if (![u.atk, u.range, u.speed].every(n => n >= 0)) wrong.push("공격력·사거리·이동 속도");
    if ((u.attack === "far" || u.attack === "shell" || u.attack === "snipe") && !(u.band?.[0] <= u.band?.[1])) wrong.push("원거리 구간");
    if ((u.attack === "area" || u.attack === "shell") && !(u.splash > 0)) wrong.push("범위 반경");
    if (u.dropStage && !(u.dropChance > 0 && u.dropChance <= 1)) wrong.push("얻을 확률");
    if (u.split && !d.enemies.some(e => e.id === u.split.into)) wrong.push("분열 대상");
    if ("grade" in u && !(u.cost >= 0 && u.cooldown >= 0)) wrong.push("생산 비용·재생산 대기");
    if (wrong.length) bad.push(`${u.name || u.id}: ${wrong.join(", ")} 확인`);
  }
  const ids = (d.config.series || []).map(s => s.id);
  for (const c of d.characters) if (c.series && !ids.includes(c.series)) bad.push(`${c.name}: 없는 시리즈 "${c.series}"`);
  for (const s of d.config.series || []) if (s.start && s.end && Date.parse(s.start) >= Date.parse(s.end)) bad.push(`${s.name}: 모집 시작이 끝보다 늦음`);
  if (d.config.speed !== undefined && !(d.config.speed >= 0.5 && d.config.speed <= 3)) bad.push("전투 속도 배수는 0.5~3");
  if (!d.characters.some(c => c.start)) bad.push("처음 보유 캐릭터가 하나 이상 필요");
  if (d.stages.find(s => s.mode === "main") === undefined) bad.push("메인 스토리 스테이지가 하나 이상 필요");
  for (const s of d.stages) {
    if (!(s.baseHp > 0 && s.limit >= 1 && s.reward)) bad.push(`${s.name}: 적 기지 체력·출격 제한·보상 확인`);
    if (s.reward?.xpMin > s.reward?.xp) bad.push(`${s.name}: 경험치 최소가 최대보다 큼`);
    if (s.waves.some(w => !d.enemies.some(e => e.id === w.enemy) || !(w.count >= 1 && w.count <= 500 && w.at >= 0 && w.every >= 0))) bad.push(`${s.name}: 적 출현 설정 확인`);
  }
  return bad;
}
// 밸런스 비교표. 범위 공격(area·far)은 한 번에 3마리를 맞힌다고 가정. 전투력 = √(체력 × 초당 피해)
function balanceRows(d) {
  const rows = d.characters.map(c => {
    const hits = c.attack === "area" || c.attack === "far" ? 3 : 1, dps = c.atk * hits / c.interval, power = Math.sqrt(c.hp * dps);
    return { c, single: c.atk, area: c.atk * hits, dps, mezRate: (c.mez || []).reduce((a, m) => a + m.chance, 0) / c.interval, power,
      perCost: power / Math.max(1, c.cost), perCooldown: dps / Math.max(1, c.cooldown), skill: c.active?.mult ? c.atk * c.active.mult * (c.active.hits || 1) : 0 };
  });
  for (const r of rows) { const same = rows.filter(x => x.c.grade === r.c.grade); r.diff = r.perCost / (same.reduce((a, x) => a + x.perCost, 0) / same.length) - 1; }
  return rows;
}
if (typeof module !== "undefined") module.exports = { validate, balanceRows };

if (typeof document !== "undefined") {
  const $ = s => document.querySelector(s);
  const TABS = { stages: "스테이지", characters: "캐릭터", series: "모집 시리즈", compare: "밸런스 비교", enemies: "적", baseSkills: "기지 기술", config: "게임 수치", users: "유저 관리" };
  let account = null, D = null, files = {}, tab = "stages", index = 0, users = [];

  Art.onLoad = () => { if (D) render(); };
  const say = t => $("#status").textContent = t;
  function keep() {
    try { localStorage.setItem("ttang-draft", JSON.stringify({ data: D, assets: files })); }
    catch (e) { say("초안 저장 실패: 그림·소리가 너무 많습니다. 지금 게시해 주세요"); }
  }
  const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
  const button = (text, onclick, className = "") => make("button", { type: "button", textContent: text, onclick, className });
  const group = (title, ...children) => make("fieldset", {}, make("legend", { textContent: title }), ...children);
  const bar = (...c) => make("div", { className: "bar wide" }, ...c);
  const row = (...c) => make("div", { className: "bar wide item" }, ...c);
  const changed = () => { keep(); render(); };

  // 입력 하나. 비우면 그 값을 지움(선택 항목)
  function field(obj, key, label, type = "number", options) {
    let input;
    const set = v => { if (v === "" || v === false || Number.isNaN(v)) delete obj[key]; else obj[key] = v; keep(); };
    if (options) {
      input = make("select", {}, ...options.map(([v, t]) => make("option", { value: v, textContent: t })));
      input.value = obj[key] ?? "";
      input.onchange = () => { set(input.value); render(); };
    } else if (type === "checkbox") {
      input = make("input", { type, checked: !!obj[key] });
      input.onchange = () => set(input.checked);
    } else {
      input = make(type === "area" ? "textarea" : "input", type === "area" ? { rows: 2 } : { type, step: "any" });
      input.value = obj[key] ?? (type === "color" ? "#888888" : "");
      input.onchange = () => { set(type === "number" ? input.valueAsNumber : input.value); if (["name", "color", "size"].includes(key)) render(); };
    }
    return make("label", { className: type === "area" ? "wide" : "" }, label, input);
  }

  // 그림은 128px 로 줄여 저장, 소리는 300KB 이하만
  // shortcut: 소리는 다시 압축하지 않음. 긴 음악이 필요하면 저장소 파일로
  function asset(obj, key, label, kind, max = 128) {
    const input = make("input", { type: "file", accept: kind + "/*" });
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      let url;
      try {
        if (kind === "image") {
          const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
          const cv = make("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
          cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
          url = cv.toDataURL("image/webp", .85);
        } else {
          if (file.size > 300_000) return say("소리 파일은 300KB 이하만 넣을 수 있습니다");
          url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
        }
      } catch (e) { return say("파일을 읽지 못했습니다"); }
      const id = "a_" + crypto.randomUUID();
      files[id] = url; obj[key] = id; changed();
    };
    const box = make("div", {}, make("label", {}, label, input));
    const url = files[obj[key]];
    if (obj[key]) box.append(bar(
      !url ? "(등록됨)" : kind === "image" ? make("img", { src: url, className: "thumb", alt: label }) : button("▶ 듣기", () => new Audio(url).play()),
      button("빼기", () => { delete obj[key]; changed(); }, "danger")));
    return box;
  }

  // ---- 그림 미리보기 (게임과 같은 art.js 사용) ----
  const uploaded = x => files[x?.image];
  const pic = (u, className = "px") => uploaded(u) ? make("img", { src: files[u.image], className, alt: "" }) : Art.img(Art.sprite(u.sprite, u.color || "#888888"), className);
  function scene(s) {
    const cv = make("canvas", { width: 200, height: 90, className: "px scene" }), g = cv.getContext("2d");
    g.drawImage(Art.background(s.bg, 200, 90, 70), 0, 0);
    const paint = () => {
      g.drawImage(Art.base(true), 6, 22, 33, 48); g.drawImage(Art.base(false), 161, 22, 33, 48);
    };
    if (uploaded(s)) { const im = new Image(); im.onload = () => { g.drawImage(im, 0, 0, 200, 70); paint(); }; im.src = files[s.image]; }
    else paint();
    return cv;
  }
  // 눌러서 고르는 그림 목록
  function picker(obj, key, title, entries, draw) {
    return group(title, bar(...entries.map(([k, v]) => {
      const b = button("", () => { obj[key] = k; changed(); }, "pick" + (obj[key] === k ? " on" : ""));
      b.setAttribute("aria-pressed", obj[key] === k);
      b.append(draw(k), make("span", { textContent: v.name }));
      return b;
    })));
  }
  function preview(u) {
    const forms = [u, ...[2, 3].map(n => ({ ...u, ...Object.fromEntries(Object.entries(u.forms?.[n] || {}).filter(([k, v]) => v && ["color", "image"].includes(k))) }))];
    const shown = "grade" in u ? forms : [u];
    return group("미리보기", bar(...shown.map((x, i) => make("figure", {}, pic(x, "px big"), make("figcaption", { textContent: shown.length > 1 ? `${i + 1}형태` : u.name })))));
  }

  function mezEditor(u, title = "고유 능력 (메즈)") {
    const list = u.mez || [];
    return group(title, ...list.map((m, i) => row(
      field(m, "type", "종류", "text", Object.entries(MEZ_NAMES)),
      field(m, "chance", "발동 확률 (0~1)"),
      ...(m.type === "push" ? [field(m, "value", "밀치는 거리")] : []),
      ...(m.type === "slow" || m.type === "weaken" ? [field(m, "value", "감소율 (0~1)")] : []),
      ...(m.type === "push" ? [] : [field(m, "duration", "지속 시간(초)")]),
      button("삭제", () => { list.splice(i, 1); changed(); }, "danger"))),
      bar(button("+ 능력 추가", () => { (u.mez ||= []).push({ type: "stop", chance: .3, duration: 2, value: .5 }); changed(); })));
  }

  // 적 특수 능력: 켜고 끌 수 있는 묶음 (없으면 그 능력이 없는 적)
  function specials(u) {
    const kinds = [
      ["split", "분열 (처치되면 작은 적으로 나뉨)", { into: u.id, count: 2 }, o => [field(o, "into", "분열해서 나올 적", "text", D.enemies.map(e => [e.id, e.name])), field(o, "count", "마릿수")]],
      ["burrow", "땅굴 이동", { every: 12, time: 2.5, speed: u.speed * 2, ready: 0.7 }, o => [field(o, "every", "사용 간격(초)"), field(o, "time", "땅속 시간(초)"), field(o, "speed", "땅속 이동 속도"), field(o, "ready", "나온 뒤 준비(초)")]],
      ["heal", "치료 (주변 동료)", { every: 7, radius: 130, count: 3, rate: 0.06 }, o => [field(o, "every", "치료 간격(초)"), field(o, "radius", "범위 반경"), field(o, "count", "최대 마릿수 (1~이 값 무작위)"), field(o, "exact", "항상 정확히 이 마릿수 (아군 지원형)", "checkbox"), field(o, "rate", "최대 체력 대비 회복 (0.06=6%)")]],
      ["shell", "포격 조준 시간", { delay: 1.2 }, o => [field(o, "delay", "착탄 표시 시간(초)")]],
      ["snipe", "저격 조준 시간", { delay: 1 }, o => [field(o, "delay", "조준선 표시 시간(초)")]],
      ["shield", "방패 (피해를 나눠 흡수)", { hp: 1000, absorb: 0.6 }, o => [field(o, "hp", "방패 내구도"), field(o, "absorb", "흡수 비율 (0.6 = 60%)")]],
      ["march", "진군 명령 (주변 동료 강화)", { every: 10, radius: 160, speed: 1.15, rate: 1.15, duration: 5 }, o => [field(o, "every", "사용 간격(초)"), field(o, "radius", "범위 반경"), field(o, "speed", "이동 속도 배수"), field(o, "rate", "공격 속도 배수"), field(o, "duration", "지속(초)")]],
      ["guard", "방어 태세 (잠시 받는 피해 감소: 확률 / 체력 이하 한 번 / 주기 중 하나만 채움)", { chance: 0.15, v: 0.25, duration: 2 }, o => [field(o, "chance", "맞을 때 발동 확률 (0~1)"), field(o, "below", "체력이 이 비율 이하일 때 한 번 (0.4=40%)"), field(o, "every", "이 간격(초)마다"), field(o, "v", "피해 감소 (0.25=25%)"), field(o, "duration", "지속(초)")]],
      ["smash", "강타 (n번째 공격 대신)", { every: 3, mult: 1.6, radius: 130, push: 70, delay: 1 }, o => [field(o, "every", "일반 공격 몇 번마다"), field(o, "mult", "공격력 배수"), field(o, "radius", "범위 반경"), field(o, "push", "밀치는 거리"), field(o, "delay", "준비 시간(초)")]],
    ];
    return kinds.filter(([k]) => (k !== "shell" || u.attack === "shell") && (k !== "snipe" || u.attack === "snipe") && (!("grade" in u) || ["heal", "march", "guard"].includes(k))).map(([key, title, start, fields]) => group(title, ...(u[key]
      ? [...fields(u[key]), bar(button("이 능력 없애기", () => { delete u[key]; changed(); }, "danger"))]
      : [bar(button("+ 이 능력 주기", () => { u[key] = start; changed(); }))])));
  }

  // 형태별로 바뀌는 능력 수치 (예: 3형태에서 회복량 5%→7%). 비워 둔 칸은 1형태 값 그대로
  function modEditor(u, f, n) {
    return ["guard", "heal", "march"].filter(k => u[k]).map(k => {
      const m = (f.mod ||= {})[k] ||= {};
      const keys = Object.keys(u[k]).filter(x => typeof u[k][x] === "number");
      return group(`${n}형태에서 바뀌는 ${{ guard: "방어 태세", heal: "치료", march: "진군 명령" }[k]} 수치 (비우면 그대로)`, ...keys.map(x => field(m, x, `${x} (기본 ${u[k][x]})`)));
    });
  }
  function unitForm(u, isEnemy) {
    const basic = group("기본 정보", field(u, "name", "이름", "text"), field(u, "desc", isEnemy ? "소개 (도감에 나옴)" : "설명", "area"), field(u, "color", "색 (그림이 없을 때)", "color"),
      field(u, "size", "크기 배수 (비우면 1)"), asset(u, "image", "올린 그림 (있으면 우선)", "image"), asset(u, "sound", "공격 소리", "audio"));
    if (isEnemy) basic.append(field(u, "bounty", "처치 보상 자원"), field(u, "boss", "보스 (치료 대상 제외)", "checkbox"), field(u, "hidden", "도감에 숨김", "checkbox"));
    else basic.append(field(u, "grade", "등급", "text", GRADES.map(g => [g, g])), field(u, "series", "시리즈 (신화·전설·리텍은 그 시리즈 모집에서만 나옴)", "text", [["", "없음 (상시 모집)"], ...(D.config.series || []).map(s => [s.id, s.name])]), field(u, "weight", "같은 등급 안 뽑힘 가중치 (비우면 1)"), field(u, "role", "역할", "text"), field(u, "start", "처음부터 보유", "checkbox"),
      field(u, "unlock", "이 스테이지를 처음 깨면 획득 (기본 캐릭터가 씀)", "text", [["", "없음"], ...D.stages.map(s => [s.id, s.name])]),
      field(u, "dropStage", "클리어하면 얻을 수 있음 (스테이지)", "text", [["", "없음"], ...D.stages.map(s => [s.id, s.name])]), field(u, "dropChance", "얻을 확률 (0.6 = 60%, 아직 없을 때만)"), field(u, "dropPity", "연속 실패 몇 번째 뒤 확정 (0이면 없음)"),
      field(u, "cost", "생산 비용"), field(u, "cooldown", "재생산 대기(초)"));
    const battle = group("전투 능력", field(u, "hp", "체력"), field(u, "atk", "공격력"), field(u, "speed", "이동 속도"), field(u, "kb", "히트백 횟수 (비우면 3, 1이면 없음)"), field(u, "interval", "공격 주기(초, 작을수록 빠름)"),
      field(u, "range", "사거리"), field(u, "attack", "공격 방식", "text", [["single", "한 명"], ["area", "대상 주변 범위"], ["far", "원거리 구간 전부"], ...(isEnemy ? [["shell", "포격 (아군 밀집 지점)"], ["snipe", "저격 (가장 뒤 아군)"]] : [])]));
    if (u.attack === "area" || u.attack === "shell") battle.append(field(u, "splash", "범위 반경"));
    if (u.attack === "area") battle.append(field(u, "reachAll", "사거리 안 전부 때리기 (켜면 범위 반경은 안 씀)", "checkbox"));
    if (u.attack === "far" || u.attack === "shell" || u.attack === "snipe") { u.band ||= [100, u.range]; battle.append(field(u.band, 0, "구간 시작 거리"), field(u.band, 1, "구간 끝 거리")); }
    else if (u.band) { battle.append(field(u.band, 0, "때릴 수 있는 최소 거리 (이보다 가까운 적은 못 때림)"), field(u.band, 1, "구간 끝 거리"), bar(button("최소 거리 없애기", () => { delete u.band; changed(); }, "danger"))); }
    else if (!isEnemy) battle.append(bar(button("+ 최소 사거리 주기 (원거리 단일·범위)", () => { u.band = [100, u.range]; changed(); })));
    u.mez ||= [];
    const out = [preview(u), basic,
      picker(u, "sprite", "기본 도트 그림 (그림을 올리면 올린 그림이 우선)", Object.entries(Art.SPRITES), k => Art.img(Art.sprite(k, u.color || "#888888"))),
      battle, mezEditor(u)];
    if (!isEnemy) out.push(...specials(u));
    if (isEnemy) {
      out.push(group("도감 글", field(u, "ability", "능력 설명", "area"), field(u, "look", "외형", "area")), ...specials(u));
      out.push(group("면역", ...Object.entries(MEZ_NAMES).map(([type, name]) => {
        const box = make("input", { type: "checkbox", checked: (u.immune || []).includes(type) });
        box.onchange = () => { u.immune = box.checked ? [...(u.immune || []), type] : u.immune.filter(t => t !== type); keep(); };
        return make("label", {}, name, box);
      })));
      return out;
    }
    out.push(group("액티브 스킬", ...(u.active
      ? [field(u.active, "name", "이름", "text"), field(u.active, "cooldown", "대기(초)"), field(u.active, "mult", "공격력 배수 (비우면 피해 없음)"), field(u.active, "radius", "범위 반경"), field(u.active, "at", "겨냥 지점: 앞 몇 (비우면 사거리)"),
         field(u.active, "hits", "타격 횟수 (비우면 1)"), field(u.active, "gap", "타격 간격(초)"), field(u.active, "stop", "범위 안 적 정지(초)"),
         ...(() => { const s = u.active.slowAll; return s ? [field(s, "value", "적 전체 느려짐 (0.35=35%)"), field(s, "duration", "느려짐 지속(초)"), bar(button("전체 느려짐 없애기", () => { delete u.active.slowAll; changed(); }, "danger"))] : [bar(button("+ 적 전체 느려짐", () => { u.active.slowAll = { value: .3, duration: 3 }; changed(); }))]; })(),
         bar(button("스킬 없애기", () => { delete u.active; changed(); }, "danger"))]
      : [bar(button("+ 스킬 추가", () => { u.active = { name: "새 스킬", cooldown: 20, mult: 2, radius: 100 }; changed(); }))])));
    u.forms ||= {};
    for (const n of [2, 3]) {
      const f = u.forms[n] ||= {}, common = D.config.evolution.forms[n];
      out.push(group(`${n}형태 (비우면 공통값, 배수 ×${common.hpMult})`, field(f, "name", "이름", "text"), field(f, "hpMult", "체력 배수"), field(f, "atkMult", "공격 배수"),
        field(f, "color", "색", "color"), asset(f, "image", "그림", "image")), mezEditor(f, `${n}형태에서 추가되는 능력`), ...modEditor(u, f, n));
    }
    return out;
  }

  function rewardFields(r) {
    const m = r.mats || { type: "leaf", count: 0 };
    const mats = [field(m, "type", "진화 재료 종류", "text", Object.entries(Growth.MATS)), field(m, "count", "진화 재료 개수")];
    mats.forEach(f => f.addEventListener("change", () => { if (m.count > 0) r.mats = { type: m.type || "leaf", count: m.count }; else delete r.mats; keep(); }));
    return [field(r, "gems", "보석"), field(r, "xpMin", "경험치 최소 (비우면 고정)"), field(r, "xp", "경험치 (최대)"), field(r, "playerXp", "플레이어 경험치"), ...mats];
  }

  function stageForm(s) {
    s.reward ||= {}; s.first ||= {};
    const total = s.waves.reduce((n, w) => n + (w.count || 0), 0);
    const end = Math.max(0, ...s.waves.map(w => (w.at || 0) + ((w.count || 1) - 1) * (w.every || 0)));
    return [
      group("미리보기", bar(scene(s)), make("p", { className: "wide", textContent: `적 ${total}마리 · 마지막 출현 약 ${end}초` }),
        bar(button("▶ 이 스테이지 해보기", () => tryOut(s.id), "main"))),
      picker(s, "bg", "전투 배경", Object.entries(Art.BACKGROUNDS), k => Art.img(Art.background(k, 96, 54, 42))),
      group("직접 그린 배경 (선택)", asset(s, "image", "배경 그림 (가로로 긴 그림, 지면 위에 깔림)", "image", 640)),
      group("기본 정보", field(s, "name", "이름", "text"), field(s, "desc", "설명", "area"),
        field(s, "mode", "종류", "text", [["main", "메인 스토리 (순서대로 해금)"], ["explore", "지역 탐사"], ["special", "특별 작전"]]),
        field(s, "difficulty", "난이도 별 (1~5)"), field(s, "baseHp", "적 기지 체력"), field(s, "allyHp", "아군 기지 추가 체력"), field(s, "limit", "동시 출격 제한")),
      group("적 출현", ...s.waves.map((w, i) => row(
        pic(D.enemies.find(e => e.id === w.enemy) || {}, "px mini"),
        field(w, "enemy", "적", "text", D.enemies.map(e => [e.id, e.name])), field(w, "at", "첫 등장(초)"), field(w, "count", "마릿수"), field(w, "every", "간격(초)"),
        field(w, "hpMult", "체력 배수"), field(w, "atkMult", "공격 배수"), field(w, "baseBelow", "적 기지 %이하일 때"),
        button("삭제", () => { s.waves.splice(i, 1); changed(); }, "danger"))),
        bar(button("+ 적 출현 추가", () => { s.waves.push({ enemy: D.enemies[0].id, at: 5, count: 5, every: 5 }); changed(); })),
        make("p", { className: "wide", textContent: "'적 기지 %이하'를 넣으면, 그 조건이 된 뒤부터 '첫 등장' 초를 셉니다." })),
      group("매번 받는 보상 (같은 스테이지를 또 깰수록 경험치가 줄어듦: 게임 수치 > 반복 보상)", ...rewardFields(s.reward)),
      group("첫 클리어 추가 보상", ...rewardFields(s.first)),
    ];
  }

  const LABELS = { juice: "손맛 연출 (on 1=켜짐 0=꺼짐)", press: "버튼 눌림", shrink: "줄어드는 %", drop: "내려가는 px", ms: "시간(ms)", hpGhost: "딜레이 체력바", wait: "잔상 대기(ms)", popup: "팝업 바운스", peak: "최대 크기 %", openMs: "열릴 때(ms)", closeMs: "닫힐 때(ms)", stagger: "순차 등장", gap: "간격(ms)", jitter: "간격 무작위 ±%", rise: "올라오는 px", spin: "회전 도", scale: "시작 크기 %", maxMs: "전체 최대(ms)", wipe: "와이프", slant: "기울기 %", on: "켜기(1/0)", speed: "전투 속도 배수", field: "전장 길이", playerBase: "아군 기지", hp: "체력", hpPerLevel: "플레이어 레벨당 체력", wallet: "지갑(전투 자원)", start: "시작값", max: "최대치", regen: "초당 충전",
    levels: "단계 수", maxPerLevel: "단계당 최대치", regenPerLevel: "단계당 충전", upCost: "강화 비용", upCostPerLevel: "단계당 비용 증가", growth: "성장", maxLevel: "최대 레벨",
    maxPlus: "최대 +레벨", plusRate: "+1당 증가율", cost: "비용", costPerLevel: "레벨당 비용 증가", segments: "성장 구간", upTo: "이 레벨까지", rate: "레벨당 증가율",
    evolution: "진화", forms: "형태", lv: "필요 레벨", mats: "필요 재료", crown: "전설·리텍 추가 왕관석", hpMult: "체력 배수", atkMult: "공격 배수", gacha: "가차", rates: "등급별 확률(%)", exchange: "중복 교환 경험치",
    player: "플레이어", research: "연구력", min: "최소(초)", xpPerLevel: "레벨당 필요 경험치", xpPerCharLevel: "캐릭터 레벨업당 경험치", stageCaps: "레벨 제한표 (1번=깬 스테이지 번호, 2번=캐릭터 제한)", xpRate: "경험치 배율", power: "영구 파워업", add: "단계당 증가", repeat: "반복 보상", decay: "클리어 1회당 경험치 감소율 (0.08=8%)", min: "최소 배수 (0.3=30%)" };
  // 숫자 설정은 구조를 따라 입력칸을 만듦
  function tree(obj, title) {
    const g = group(title);
    for (const [k, v] of Object.entries(obj)) {
      const label = Array.isArray(obj) ? `${+k + 1}번` : LABELS[k] || k;
      if (typeof v === "number") g.append(field(obj, k, label));
      else if (v && typeof v === "object" && k !== "sounds" && k !== "mez" && k !== "series") g.append(Object.assign(tree(v, label), { className: "wide" }));
    }
    return g;
  }

  const blank = {
    stages: () => ({ name: "새 스테이지", mode: "main", baseHp: 2000, limit: 10, reward: { xpMin: 50, xp: 150, playerXp: 100 }, first: { gems: 10 }, waves: [] }),
    characters: () => ({ name: "새 캐릭터", grade: "희귀", role: "", color: "#888888", cost: 100, cooldown: 5, hp: 300, atk: 30, range: 40, interval: 1.5, speed: 40, attack: "single", mez: [] }),
    enemies: () => ({ name: "새 적", color: "#888888", hp: 300, atk: 30, range: 40, interval: 1.5, speed: 40, bounty: 30, attack: "single", mez: [], immune: [] }),
  };
  function listButtons() {
    const list = D[tab];
    const add = item => {
      const at = list.length ? index + 1 : 0;
      list.splice(at, 0, { ...item, id: tab[0] + "_" + crypto.randomUUID().slice(0, 8) });
      index = at; changed();
    };
    const move = d => { const j = index + d; if (list[j]) { [list[index], list[j]] = [list[j], list[index]]; index = j; changed(); } };
    return bar(button("+ 새로", () => add(blank[tab]())), button("복제", () => list[index] && add({ ...structuredClone(list[index]), name: list[index].name + " 복사본" })),
      button("↑", () => move(-1)), button("↓", () => move(1)),
      button("삭제", () => {
        const x = list[index];
        if (!x) return;
        if (tab === "enemies" && D.stages.some(s => s.waves.some(w => w.enemy === x.id))) return say("스테이지에서 쓰는 적은 지울 수 없습니다");
        if (!confirm(`"${x.name}"을(를) 삭제할까요?`)) return;
        list.splice(index, 1);
        if (tab === "stages") D.characters.forEach(c => { if (c.unlock === x.id) delete c.unlock; });
        index = Math.max(0, index - 1); changed();
      }, "danger"));
  }

  // 모집 시리즈: 기간·색·대표 캐릭터. 소속 캐릭터는 캐릭터 탭에서 시리즈를 고름
  function seriesForm(s) {
    const mem = D.characters.filter(c => c.series === s.id), art = s.art ||= [];
    return [
      group("미리보기", bar(...mem.map(c => make("figure", {}, pic(c, "px big"), make("figcaption", { textContent: `${c.name} (${c.grade})` }))))),
      group("기본 정보", field(s, "name", "시리즈 이름", "text"), field(s, "tag", "한 줄 소개", "text"),
        field(s, "theme", "배너 분위기", "text", [["campus", "캠퍼스"], ["stage", "무대"], ["city", "어두운 도시"], ["space", "우주"], ["plain", "기본"]]),
        field(s, "color", "대표 색", "color"), field(s, "color2", "강조 색", "color"), asset(s, "image", "직접 그린 배너 (320×120 비율, 있으면 위에 덮어씀)", "image", 640)),
      group("모집 기간 (비우면 제한 없음)", field(s, "start", "시작", "datetime-local"), field(s, "end", "종료", "datetime-local"), field(s, "off", "모집 중단 (기간과 무관하게 끔)", "checkbox"),
        make("p", { className: "wide", textContent: "기간은 플레이어 기기 시계 기준입니다. 종료되면 이 시리즈 캐릭터는 어떤 모집에서도 나오지 않습니다." })),
      group("배너에 크게 보일 캐릭터 (뒤 → 앞, 마지막이 가장 큼)", ...[0, 1, 2, 3].map(i => field(art, i, `${i + 1}번째`, "text", [["", "없음"], ...mem.map(c => [c.id, c.name])]))),
      group("소속 캐릭터", make("p", { className: "wide", textContent: mem.map(c => `${c.grade} ${c.name}`).join(" · ") || "없음" })),
    ];
  }
  function compareForm() {
    const rows = balanceRows(D), pct = v => (v > 0 ? "+" : "") + Math.round(v * 100) + "%", n = v => Math.round(v * 10) / 10;
    const th = ["이름", "등급", "단일 피해", "범위 피해(3마리)", "초당 기대 피해", "메즈 발동/초", "스킬 1회 피해", "전투력", "비용", "비용 대비", "재생산(초)", "재생산당 피해/초", "같은 등급 평균 대비"];
    const body = rows.map(r => [r.c.name, r.c.grade, n(r.single), n(r.area), n(r.dps), n(r.mezRate), r.skill ? n(r.skill) : "-", Math.round(r.power), r.c.cost, n(r.perCost), r.c.cooldown, n(r.perCooldown), pct(r.diff)]);
    const table = make("table", { className: "wide compare" }, make("thead", {}, make("tr", {}, ...th.map(t => make("th", { textContent: t })))),
      make("tbody", {}, ...body.map((cells, i) => { const tr = make("tr", {}, ...cells.map(c => make("td", { textContent: c }))); if (Math.abs(rows[i].diff) > 0.4) tr.className = rows[i].diff > 0 ? "hot" : "cold"; return tr; })));
    return [group("밸런스 비교 (레벨 1 기준)", make("p", { className: "wide", textContent: "전투력 = √(체력 × 초당 피해). 비용 대비 = 전투력 ÷ 비용. 같은 등급 평균보다 40% 넘게 강하면 빨강, 약하면 파랑. 숫자는 참고용이고 실제 판단은 ▶ 미리 해보기로 하세요." }), table)];
  }

  function userForm(u) {
    const amounts = {};
    const change = async sign => {
      const wanted = ["gems", "xp", ...Object.keys(Growth.MATS)].filter(k => amounts[k] >= 1);
      if (!wanted.length) return say("수량을 입력해 주세요");
      if (!confirm(`${u.nickname}에게 ${sign > 0 ? "지급" : "회수"}할까요?`)) return;
      try {
        // 최신 값을 다시 읽고 바꿈
        const now = (await account.users()).find(x => x.uid === u.uid), values = {};
        const have = Growth.state(now).mats;
        for (const k of wanted) {
          if (k in Growth.MATS) (values.mats ||= have)[k] = Math.max(0, have[k] + sign * Math.floor(amounts[k]));
          else values[k] = Math.max(0, (now[k] ?? (k === "gems" ? 300 : 0)) + sign * Math.floor(amounts[k]));
        }
        await account.adminSet(u.uid, values);
        Object.assign(u, now, values); render(); say("반영했습니다. 유저가 다시 접속하면 보입니다");
      } catch (e) { console.error(e); say("실패: " + (e.code || e.message)); }
    };
    const name = (list, id) => list.find(x => x.id === id)?.name || id;
    const lines = (...t) => t.map(x => make("p", { className: "wide", textContent: x }));
    const input = (k, label) => { const i = make("input", { type: "number", min: 1 }); i.oninput = () => amounts[k] = i.valueAsNumber; return make("label", {}, label, i); };
    return [
      group(u.nickname || "(이름 없음)", ...lines(`보석 ${u.gems ?? 300} · 경험치 ${u.xp || 0} · ${Object.entries(Growth.state(u).mats).map(([k, v]) => `${Growth.MATS[k]} ${v}`).join(" · ")} · 플레이어 경험치 ${u.playerXp || 0}`, `uid: ${u.uid}`)),
      group("재화 지급·회수", input("gems", "보석"), input("xp", "경험치"), ...Object.entries(Growth.MATS).map(([k, n]) => input(k, n)), bar(button("지급", () => change(1), "main"), button("회수", () => change(-1), "danger"))),
      group("캐릭터", ...lines(...Object.entries(u.chars || {}).map(([id, c]) => `${name(D.characters, id)} Lv${c.lv || 1}+${c.plus || 0} · ${c.form || 1}형태 · 중복 ${c.dup || 0}${c.own ? " · 가차 획득" : ""}`), "시작·클리어 보상 캐릭터는 자동 보유")),
      group("진행", ...lines(...Object.entries(u.clears || {}).map(([id, n]) => `${name(D.stages, id)}: ${n}회 클리어`), `출전 덱: ${(u.deck || []).map(id => name(D.characters, id)).join(", ")}`, `계정 초기화 기록: ${(u.resets || []).length}번 (24시간 안: ${recentResets(u.resets).length}번)`)),
    ];
  }

  function tryOut(stage) {
    keep();
    open("index.html?preview=1" + (stage ? "&stage=" + encodeURIComponent(stage) : ""), "ttang-preview");
  }

  const search = Object.assign(document.createElement("input"), { type: "search", placeholder: "이름 검색", ariaLabel: "이름 검색" });
  const filter = () => document.querySelectorAll("#list .entry").forEach(b => b.hidden = !b.textContent.includes(search.value.trim()));
  search.oninput = filter;

  function render() {
    $("#tabs").replaceChildren(
      ...Object.entries(TABS).map(([k, t]) => button(t, async () => {
        tab = k; index = 0; search.value = ""; say("");
        if (k === "users") { try { users = await account.users(); } catch (e) { users = []; say("유저 목록 실패: " + (e.code || e.message)); } }
        render();
      }, tab === k ? "on" : "")),
      make("span", { className: "space" }),
      button("▶ 미리 해보기", () => tryOut()),
      button("게시본 불러오기", () => reload("loadGame", "지금 게시된 내용")),
      button("직전 게시본", () => reload("loadBackup", "직전에 게시했던 내용")),
      button("게시하기", publish, "main"));
    const list = tab === "users" ? users : tab === "config" || tab === "compare" ? [] : tab === "series" ? D.config.series ||= [] : D[tab];
    index = Math.min(index, Math.max(0, list.length - 1));
    const item = list[index];
    $("#list").hidden = tab === "config" || tab === "compare";
    $("#list").replaceChildren(
      ...(blank[tab] ? [listButtons()] : []),
      ...(list.length ? [search] : []),
      ...list.map((x, i) => {
        const b = button("", () => { index = i; render(); }, "entry" + (i === index ? " on" : ""));
        if (tab === "characters" || tab === "enemies") b.append(pic(x));
        if (tab === "stages") b.append(Art.img(Art.background(x.bg, 48, 30, 23)));
        if (tab === "baseSkills") b.append(Art.img(Art.icon(x.id)));
        b.append(make("span", { textContent: x.name || x.nickname || x.uid }));
        return b;
      }));
    filter();
    let content = [];
    if (tab === "config") {
      const sounds = D.config.sounds ||= {};
      content = [group("승리·패배 소리", asset(sounds, "win", "승리", "audio"), asset(sounds, "lose", "패배", "audio")), tree(D.config, "게임 수치")];
    } else if (tab === "compare") content = compareForm();
    else if (item) {
      content = tab === "stages" ? stageForm(item) : tab === "series" ? seriesForm(item) : tab === "users" ? userForm(item)
        : tab === "baseSkills" ? [group(item.name, field(item, "name", "이름", "text"), field(item, "cooldown", "대기(초)"), field(item, "uses", "사용 횟수"), field(item, "power", "위력·배수·거리"),
            ...("range" in item ? [field(item, "range", "닿는 거리")] : []), ...("duration" in item ? [field(item, "duration", "지속(초)")] : []))]
        : unitForm(item, tab === "enemies");
    }
    const y = scrollY;
    $("#form").replaceChildren(...content);
    scrollTo(0, y);
  }

  const assetIds = () => [...new Set(JSON.stringify(D).match(/a_[0-9a-f-]{36}/g) || [])];
  async function fetchAssets() {
    for (const id of assetIds()) if (!files[id] && account) files[id] = await account.loadAsset(id);
  }
  async function reload(method, what) {
    if (!confirm(`${what}을(를) 불러올까요? 지금 초안은 사라집니다.`)) return;
    try {
      const data = await account[method]();
      if (!data) return say("불러올 게시본이 없습니다");
      D = withDefaults(GAME_DATA, data); await fetchAssets(); changed(); say("불러왔습니다");
    } catch (e) { console.error(e); say("불러오기 실패: " + (e.code || e.message)); }
  }
  async function publish() {
    const bad = validate(D);
    if (bad.length) return say("게시할 수 없습니다\n" + bad.join("\n"));
    if (new Blob([JSON.stringify(D)]).size > 900_000) return say("게임 데이터가 너무 큽니다 (1MB 제한)");
    if (!confirm("게시하면 모든 플레이어에게 바로 적용됩니다. 게시할까요?")) return;
    say("게시 중…");
    try {
      await account.publish(D, Object.fromEntries(assetIds().filter(id => files[id]).map(id => [id, files[id]])));
      say("게시했습니다. 플레이어가 새로고침하면 적용됩니다");
    } catch (e) { console.error(e); say("게시 실패: " + (e.code || e.message)); }
  }

  async function openEditor() {
    const local = JSON.parse(localStorage.getItem("ttang-draft") || "null");
    files = local?.assets || {};
    D = withDefaults(GAME_DATA, structuredClone(local?.data || (account && await account.loadGame()) || GAME_DATA));
    await fetchAssets();
    $("#login").hidden = true; $("#tabs").hidden = false; $("main").hidden = false;
    say(local ? "이 브라우저에 저장된 초안을 열었습니다" : "");
    render();
  }

  $("#login").onclick = () => account.signIn().catch(e => say("로그인 실패: " + (e.code || e.message)));
  createAccount(FIREBASE_CONFIG).then(a => {
    account = a;
    a.onUser(async user => {
      $("#tabs").hidden = true; $("main").hidden = true; $("#login").hidden = !!user;
      if (!user) return say("관리자 구글 계정으로 로그인해 주세요");
      try {
        if (!await a.isAdmin()) return say(`관리자가 아닙니다.\n관리자로 등록하려면 Firebase 콘솔의 admins 컬렉션에 문서 ID "${a.uid()}" 를 만드세요.`);
        await openEditor();
      } catch (e) { console.error(e); say("불러오지 못했습니다 (보안 규칙을 새로 게시했는지 확인): " + (e.code || e.message)); }
    });
  }).catch(e => { console.error(e); say("Firebase를 불러오지 못했습니다"); });
  window.openEditor = openEditor;   // 로그인 없이 화면만 확인할 때 (게시는 보안 규칙이 막음)
}
