// 전투 화면 그리기만 담당. 전투 상태(B)를 읽기만 하고 바꾸지 않음.
const View = (() => {
  const seen = new Map();          // 유닛 → 지난 프레임 상태 (애니메이션 판단용)
  let battle = null, parts = [], fxSeen = new Set(), bases = null, lastTime = 0, shake = 0;

  function reset(B) {
    battle = B; PFX.clear(); seen.clear(); fxSeen = new Set(); parts = []; lastTime = 0; shake = 0;
    bases = [B.enemy, B.ally].map(b => ({ b, hp: b.hp, shown: b.hp, shake: 0 }));
  }

  // 3x5 숫자 글꼴
  const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
  function number(g, n, cx, y) {
    const s = String(n);
    let x = Math.round(cx - (s.length * 4 - 1) / 2);
    g.fillStyle = "#0b111c"; g.fillRect(x - 2, y - 2, s.length * 4 + 3, 9);
    g.fillStyle = "#fff";
    for (const ch of s) { [...DIGITS[+ch]].forEach((v, i) => { if (v === "1") g.fillRect(x + i % 3, y + (i / 3 | 0), 1, 1); }); x += 4; }
  }

  function draw(cv, B, assets) {
    if (B !== battle) reset(B);
    // 정수 배율: 낮은 해상도로 그린 뒤 CSS 로 k 배 (기기 픽셀 기준)
    const box = cv.parentElement, dpr = devicePixelRatio || 1;
    if (!box.clientWidth || !box.clientHeight) return;
    const k = Math.max(1, Math.floor(Math.min(box.clientHeight * dpr / 130, box.clientWidth * dpr / 340)));
    const w = Math.ceil(box.clientWidth * dpr / k), h = Math.ceil(box.clientHeight * dpr / k);
    const m = Math.min(2, k);   // 그림판은 m 배로 촘촘하게 (보스의 잔 도트용). 좌표는 그대로
    if (cv.width !== w * m || cv.height !== h * m) { cv.width = w * m; cv.height = h * m; }
    cv.style.width = w * k / dpr + "px"; cv.style.height = h * k / dpr + "px";
    const g = cv.getContext("2d");
    g.imageSmoothingEnabled = false;
    const dt = Math.max(0, B.time - lastTime), t = B.time;   // 일시정지하면 애니메이션도 멈춤
    lastTime = B.time;
    const ground = h - Math.max(26, Math.round(h * .18)), pad = 34;
    const X = x => Math.round(pad + x / battle.fieldWidth * (w - pad * 2)), sc = (w - pad * 2) / battle.fieldWidth;
    const rect = (x, y, wd, ht, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(wd), Math.round(ht)); };
    shake = Math.max(0, shake - dt);
    g.setTransform(m, 0, 0, m, shake ? (Math.floor(t * 45) % 2 ? 2 : -2) * m : 0, 0);
    g.clearRect(0, 0, w, h);
    // 그림 배경은 낮은 해상도 도트판 뒤에 기기 해상도로 따로 그림 (선명하게)
    let back = box.querySelector(".back");
    if (!back) { back = document.createElement("canvas"); back.className = "back"; box.insertBefore(back, cv); }
    const draw_ = Art.photo(B.stage.bg);
    back.hidden = !draw_;
    if (draw_) {
      const W = Math.round(box.clientWidth * dpr), H = Math.round(box.clientHeight * dpr), id = `${B.stage.bg},${W},${H},${ground},${k}`;
      if (back.dataset.id !== id) {
        back.width = W; back.height = H; back.style.width = box.clientWidth + "px"; back.style.height = box.clientHeight + "px";
        draw_(back.getContext("2d"), W, H, (ground + 4) * k); back.dataset.id = id;
      }
    } else g.drawImage(Art.background(B.stage.bg, w, h, ground), 0, 0);
    const custom = assets[B.stage.image];
    if (custom?.complete && custom.naturalWidth) {   // 지면 위를 비율 유지하며 가득 채움 (아래 정렬)
      const scale = Math.max(w / custom.naturalWidth, (ground - 1) / custom.naturalHeight);
      const iw = custom.naturalWidth * scale, ih = custom.naturalHeight * scale;
      g.save(); g.beginPath(); g.rect(0, 0, w, ground - 1); g.clip();
      g.drawImage(custom, (w - iw) / 2, ground - 1 - ih, iw, ih);
      g.restore();
    }

    // 기지
    bases.forEach((s, i) => {
      if (s.b.hp < s.hp) { s.shake = .25; if (i === 0) Sound.sfx("baseHit"); }
      s.hp = s.b.hp;
      s.shown += (s.hp - s.shown) * Math.min(1, dt * 6);
      s.shake = Math.max(0, s.shake - dt);
      const x = X(s.b.x) + (s.shake ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0);
      const img = Art.base(i === 0), y = ground - img.height + 2;
      g.drawImage(img, x - 22, y);
      if (s.shake > .18) g.drawImage(Art.tint(img, "#ffffffaa"), x - 22, y);
      const bx = Math.max(2, Math.min(w - 46, x - 22)), by = Math.max(2, y - 14);
      rect(bx - 1, by - 1, 46, 6, "#0b111c"); rect(bx, by, 44, 4, "#4a3b52");
      rect(bx, by, 44 * Math.max(0, s.shown) / s.b.max, 4, "#ffe082");
      rect(bx, by, 44 * Math.max(0, s.hp) / s.b.max, 4, i === 0 ? "#ef5350" : "#42a5f5");
      number(g, Math.max(0, Math.ceil(s.b.hp)), bx + 22, by + 8);
    });

    // 포격·강타 예고 범위: 시간이 지날수록 진해짐
    for (const u of B.units) if (u.charge) {
      const c = u.charge, q = 1 - c.t / c.max, cx = X(c.x), rx = c.r * sc;
      if (c.kind === "snipe") {   // 저격: 조준선과 표적 표시
        const tx = X(c.target.x), blink = Math.floor(c.t * 10) % 2;
        g.strokeStyle = `rgba(255, 23, 68, ${.3 + q * .6})`; g.lineWidth = 1; g.beginPath(); g.moveTo(X(u.x), ground - 14); g.lineTo(tx, ground - 14); g.stroke();
        g.strokeStyle = blink ? "#fff" : "#ff1744"; g.strokeRect(tx - 7, ground - 28, 14, 14); g.fillStyle = "#ff1744"; g.fillRect(tx - 1, ground - 22, 2, 2);
        continue;
      }
      g.fillStyle = `rgba(255, 23, 68, ${.15 + q * .35})`; g.beginPath(); g.ellipse(cx, ground + 6, rx, rx * .28, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = Math.floor(c.t * 10) % 2 ? "#fff" : "#ff1744"; g.lineWidth = 1; g.stroke();
      g.fillStyle = "#ff1744"; g.fillRect(cx - 1, ground - 2, 2, 8);
    }
    // 유닛
    const alive = new Set(B.units);
    for (const [u, s] of seen) if (!alive.has(u)) {
      if (u.side === "enemy") Sound.sfx("kill");
      if (u.side === "enemy") parts.push({ type: "coin", x: s.sx, y: s.sy - s.size, n: u.def.bounty, t: .8, max: .8 });
      for (let n = 0; n < 6; n++) parts.push({ type: "bit", x: s.sx, y: s.sy - s.size / 2, vx: (n - 2.5) * 22, color: u.def.color, t: .45, max: .45 });
      seen.delete(u); parts.push({ type: "die", x: s.sx, y: s.sy, img: s.img, size: s.size, dir: u.dir, t: .5, max: .5 }); }
    B.units.forEach((u, i) => {
      let s = seen.get(u);
      if (!s) seen.set(u, s = { x: u.x, hp: u.hp, cd: u.cd, move: 0, attack: 0, hit: 0, push: 0, i: seen.size });
      if (!s.born) { s.born = true; if (u.side === "ally") parts.push({ type: "summon", x: X(u.x), y: ground, color: u.def.color, t: .45, max: .45 }); if (u.side === "enemy" && (u.def.size || 1) >= 1.5) { shake = .5; parts.push({ type: "warn", t: 1.2, max: 1.2 }); } else parts.push({ type: "puff", x: X(u.x), y: ground - 8, t: .3, max: .3 }); }
      if (!!u.burrow !== !!s.under) { s.under = !!u.burrow; for (let n = -2; n <= 2; n++) parts.push({ type: "dust", x: X(u.x) + n * 4, y: ground + 3, t: .35, max: .35 }); }
      const moved = (u.x - s.x) * u.dir;
      if (moved > 0) s.move = .12;
      if (moved < -5) { s.push = .3; parts.push({ type: "puff", x: X(s.x), y: ground - 8, t: .3, max: .3 }); }
      if (u.cd > s.cd + .05) { s.attack = .22; if ((s.kind ||= motionOf(u.def)) === "slam") for (let n = -1; n <= 1; n += 2) parts.push({ type: "dust", x: X(u.x) + n * 10, y: ground + 3, t: .3, max: .3 }); }
      if (u.hp < s.hp) {
        s.hit = .12;
        if (parts.length < 120) parts.push({ type: "damage", x: X(u.x) + (s.i % 5) * 3 - 6, y: ground - 30, n: Math.round(s.hp - u.hp), t: .55, max: .55 });
      }
      if (s.move && !u.st.stop && Math.floor((t + s.i) * 6) !== Math.floor((t - dt + s.i) * 6)) parts.push({ type: "dust", x: X(u.x) - u.dir * 8, y: ground + 3, t: .25, max: .25 });
      s.x = u.x; s.hp = u.hp; s.cd = u.cd;
      for (const key of ["move", "attack", "hit", "push"]) s[key] = Math.max(0, s[key] - dt);

      const custom = assets[u.def.image], useCustom = custom?.complete && custom.naturalWidth;
      const img = useCustom ? custom : Art.sprite(u.def.sprite, u.def.color);
      const size = img.boss ? img.width / 2 : Math.round(26 * (u.def.size || 1));   // 보스 그림은 제 칸 수 그대로
      const stopped = !!u.st.stop, phase = (t + s.i * .13);
      let dx = 0, dy = 0, squash = 0, rot = 0, glow = false;
      s.kind ||= motionOf(u.def);
      if (!stopped) {
        // 공격 모션: 선딜(준비) → 타격 → 후딜(자세 회복). 종류마다 몸짓이 다름
        const c = u.charge, p = u.wind > 0 && u.windMax ? 1 - u.wind / u.windMax : c ? 1 - c.t / c.max : -1, e = p * p, d = u.dir;
        if (p >= 0) {
          glow = p > .72;
          if (s.kind === "melee") { dx = -d * Math.round(e * 5); rot = -e * .22; squash = Math.round(e * 2); }                  // 몸을 젖히며 웅크림
          else if (s.kind === "slam") { dy = -Math.round(Math.sin(p * Math.PI / 2) * 7); rot = -e * .1; squash = -Math.round(e * 2); }   // 뛰어올라 위로 늘어남
          else if (s.kind === "recoil") { dx = -d * Math.round(e * 3); rot = -e * .12; squash = Math.round(e); }                // 겨냥하며 살짝 뒤로
          else dy = -Math.round(e * 3);                                                                                          // 지원: 떠오름
        } else if (s.attack) {
          const k = Math.sin((1 - s.attack / .22) * Math.PI);
          if (s.kind === "melee") { dx = d * Math.round(k * 9); rot = k * .25; }                                                  // 앞으로 찌르듯 돌진
          else if (s.kind === "slam") { dy = Math.round(k * 2); squash = Math.round(k * 3); }                                     // 내리찍고 납작
          else if (s.kind === "recoil") { dx = -d * Math.round(k * 4); rot = -k * .1; }                                           // 발사 반동
          else dy = -Math.round(k * 2);
        } else if (u.rest > 0) rot = -.04 * Math.min(1, u.rest / .3);                                                             // 후딜: 숨 고르며 자세 회복
        else if (s.move) dy = -Math.round(Math.abs(Math.sin(phase * 9)) * 2);
        else squash = Math.floor(phase * 2.5) % 2;       // 대기: 숨쉬기
      }
      if (s.push) dy = -Math.round(Math.sin(s.push / .3 * Math.PI) * 5);
      const sx = X(u.x) + dx, sy = ground + 3 + (s.i % 3) * 3 + dy;
      Object.assign(s, { sx, sy, img, size });
      if (u.burrow) {   // 땅속: 흙더미만 보임
        const j = Math.floor(t * 12) % 2;
        rect(sx - 8, sy - 3, 16, 4, "#5d4037"); rect(sx - 5, sy - 5 - j, 10, 3, "#8d6e63"); rect(sx - 2, sy - 7 - j, 4, 2, "#a1887f");
        return;
      }
      rect(sx - size * .3, ground + 3 + (s.i % 3) * 3 - 1, size * .6, 2, "#00000050");
      // 아군/적 구분: 발밑 색 띠
      rect(sx - size * .25, ground + 4 + (s.i % 3) * 3, size * .5, 1, u.side === "ally" ? "#40c4ff" : "#ff5252");
      g.save();
      g.translate(sx, sy);
      // 그림은 오른쪽을 보게 그려져 있음. 올린 그림은 뒤집지 않음
      if (!useCustom) g.scale(u.dir, 1);
      if (s.push) g.rotate(-.25); else if (rot) g.rotate(rot);
      const paint = im => g.drawImage(im, -Math.round(size / 2), -size + squash, size, size - squash);
      paint(img);
      if (u.def.sprite === "dj" && !stopped) {   // DJ한선월: 주위를 도는 네온 점 + 머리 위 이퀄라이저
        const neon = ["#00e5ff", "#e040fb", "#76ff03", "#ffea00"];
        for (let n = 0; n < 4; n++) { const a = phase * 3 + n * 1.57; g.fillStyle = neon[n]; g.fillRect(Math.round(Math.cos(a) * size * .55) - 1, Math.round(-size * .55 + Math.sin(a) * size * .28) - 1, 2, 2); }
        for (let n = 0; n < 5; n++) { const h = 2 + Math.round(Math.abs(Math.sin(phase * 7 + n)) * 5); g.fillStyle = neon[n % 4]; g.fillRect(-7 + n * 3, -size - 1 - h, 2, h); }
      }
      if (glow && Math.floor(t * 16) % 2) paint(Art.tint(img, "#ffffff55"));   // 타격 직전 번쩍임
      if (stopped) paint(Art.tint(img, "#90caf988"));
      if (s.hit > .06) paint(Art.tint(img, "#ffffffcc"));
      if (u.phase >= 1 && Math.floor(t * 4) % 2) paint(Art.tint(img, "#ff174466"));   // 폭주: 붉게 깜빡임
      g.restore();
      const top = sy - size - 3;
      if (u.hp < u.max) {
        const r = Math.max(0, u.hp / u.max), gr = Juice.ghost(s, r, dt);
        const hw = img.boss ? 24 : 8, bw = hw * 2 - 2;
        rect(sx - hw, top, hw * 2, 3, "#0b111c");
        if (gr > r) rect(sx - hw + 1, top + 1, bw * gr, 1, u.side === "ally" ? "#b3e5fc" : "#ffcdd2");   // 밝은 잔상
        rect(sx - hw + 1, top + 1, bw * r, 1, u.side === "ally" ? "#40c4ff" : "#ff5252");
      }
      if (u.shield > 0) { rect(sx - 8, top + 3, 16, 3, "#0b111c"); rect(sx - 7, top + 4, 14 * u.shield / u.shieldMax, 1, "#b0bec5"); }
      if (u.buff && Math.floor(t * 5) % 2) { rect(sx - 1, top - 10, 2, 5, "#ffd54f"); rect(sx - 3, top - 8, 6, 1, "#ffd54f"); }
      if (u.def.form > 1) for (let n = 0; n < u.def.form; n++) rect(sx - u.def.form * 2 + n * 4 + 1, top - 3, 2, 2, "#ffd600");
      const states = Object.keys(u.st);
      states.forEach((key, n) => g.drawImage(Art.icon(key), sx - states.length * 5 + n * 10, top - 14));
      if (u.st.slow) rect(sx - 8 + Math.floor(phase * 6) % 14, sy - 2, 2, 2, "#4fc3f7");
    });

    // 공격 이펙트: battle.fx 를 처음 본 순간 도트 효과로 바꿈
    for (const f of B.fx) if (!fxSeen.has(f)) {
      PFX.fire(f, X(f.from), X(f.to), ground, (f.r || 0) * sc);
      if (f.kind === "wind") continue;                                     // 선딜 시작 신호: 이펙트만
      if (f.kind === "boom") { Sound.sfx("boom"); shake = .4; parts.push({ type: "boom", x: X(f.x), r: f.r * sc, color: f.color, t: .4, max: .4 }); continue; }
      if (f.kind === "march") { parts.push({ type: "boom", x: X(f.x), r: f.r * sc, color: f.color, t: .4, max: .4 }); continue; }
      if (f.kind === "phase") { shake = .7; parts.push({ type: "boom", x: X(f.x), r: f.r * sc, color: f.color, t: .5, max: .5 }); continue; }
      if (f.kind === "heal") { Sound.sfx("heal"); parts.push({ type: "heal", x: X(f.to), t: .5, max: .5 }); continue; }
      Sound.sfx(f.t > .3 ? "boom" : "hit");
      if (f.t > .3) shake = .25;
      if (f.t > .3) parts.push({ type: "wave", from: X(f.from), to: X(f.to), color: f.color, y: ground - 12, t: .45, max: .45 });
      else {
        if (Math.abs(X(f.to) - X(f.from)) > 40) parts.push({ type: "shot", from: X(f.from), to: X(f.to), color: f.color, y: ground - 14, t: .15, max: .15 });
        parts.push({ type: "hit", x: X(f.to), y: ground - 12, color: f.color, t: .18, max: .18 });
      }
    }
    fxSeen = new Set(B.fx);
    parts = parts.filter(p => p.t > 0);
    for (const p of parts) {
      const q = 1 - p.t / p.max;
      if (p.type === "hit") { const r = 3 + q * 6; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, -.7], [.7, -.7], [-.7, .7]]) rect(p.x + ax * r - 1, p.y + ay * r - 1, 2, 2, q < .5 ? "#fff" : p.color); }
      else if (p.type === "shot") { const x = p.from + (p.to - p.from) * q; rect(x - 3, p.y, 6, 3, p.color); rect(x - 1, p.y + 1, 2, 1, "#fff"); }
      else if (p.type === "summon") {   // 소환: 빛기둥이 좁아지며 사라지고 바닥에 원이 퍼짐
        const half = Math.round(9 - q * 7);
        g.globalAlpha = 1 - q; rect(p.x - half, p.y - 70 + q * 30, half * 2, 70 - q * 30, p.color); rect(p.x - Math.max(1, half - 3), p.y - 70 + q * 30, Math.max(2, half * 2 - 6), 70 - q * 30, "#ffffff");
        for (let n = 0; n < 10; n++) { const a = n / 10 * Math.PI * 2; rect(p.x + Math.cos(a) * (6 + q * 22) - 1, p.y + 2 + Math.sin(a) * (2 + q * 5), 3, 2, n % 2 ? "#fff" : p.color); }
        g.globalAlpha = 1;
      }
      else if (p.type === "puff") for (let n = -1; n <= 1; n++) rect(p.x + n * (3 + q * 8), p.y + 6 - q * 5 + n, 4 - q * 2, 4 - q * 2, "#ffffffcc");
      else if (p.type === "wave") { const x = p.from + (p.to - p.from) * q; rect(x - 2, p.y - 12, 4, 24, p.color); rect(x - 8 * Math.sign(p.to - p.from), p.y - 8, 2, 16, "#ffffffaa"); rect(Math.min(p.from, x), p.y + 12, Math.abs(x - p.from), 2, p.color); }
      else if (p.type === "boom") {
        g.fillStyle = `rgba(255, 255, 255, ${(1 - q) * .6})`; g.beginPath(); g.ellipse(p.x, ground + 6, p.r * (.4 + q * .6), p.r * .28 * (.4 + q * .6), 0, 0, Math.PI * 2); g.fill();
        for (let n = 0; n < 16; n++) { const a = n / 16 * Math.PI * 2; rect(p.x + Math.cos(a) * p.r * q, ground + 6 + Math.sin(a) * p.r * .28 * q - q * 14, 4 - q * 2, 4 - q * 2, n % 2 ? p.color : "#ffd54f"); }
      }
      else if (p.type === "heal") { const y = ground - 14 - q * 18; rect(p.x - 1, y - 3, 3, 9, "#69f0ae"); rect(p.x - 4, y, 9, 3, "#69f0ae"); rect(p.x, y - 2, 1, 7, "#fff"); }
      else if (p.type === "damage") number(g, p.n, p.x, p.y - q * 14);
      else if (p.type === "coin") { g.drawImage(Art.icon("coin"), p.x - 14, p.y - q * 18 - 2); number(g, p.n, p.x + 4, p.y - q * 18); }
      else if (p.type === "bit") rect(p.x + p.vx * q, p.y - 34 * q + 60 * q * q, 3, 3, p.color);
      else if (p.type === "dust") rect(p.x - 1, p.y - q * 4, 3 - q * 2, 3 - q * 2, "#ffffff99");
      else if (p.type === "warn") { if (Math.floor(p.t * 8) % 2) { rect(0, 0, w, 3, "#ff1744"); rect(0, h - 3, w, 3, "#ff1744"); g.drawImage(Art.icon("disable"), w / 2 - 15, ground - 90, 30, 30); } }
      else {  // 사망: 위로 떠오르며 사라짐
        g.globalAlpha = p.t / p.max;
        g.drawImage(p.img, p.x - p.size / 2, p.y - p.size - q * 14, p.size, p.size);
        g.globalAlpha = 1;
      }
      p.t -= dt;
    }
    PFX.render(g, w, h, dt);
  }

  // 몸짓 종류: melee 돌진 · slam 내리찍기(범위·보스·강타) · recoil 원거리 반동 · support 치료·지원
  function motionOf(d) {
    if (d.heal || /지원|회복/.test(d.role || "")) return "support";
    if (d.attack === "shell" || d.attack === "snipe" || d.range > 130) return "recoil";
    if (d.boss || d.smash || d.attack === "area" && d.range <= 100 || d.fore >= 1.2) return "slam";
    return "melee";
  }

  return { draw };
})();
