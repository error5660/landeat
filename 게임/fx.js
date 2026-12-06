// 화면 연출만 담당 (게임 규칙·저장과 무관)
const FX = (() => {
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GRADE_COLORS = { 일반: "#b0bec5", 고급: "#81c784", 희귀: "#4fc3f7", 영웅: "#ba68c8", 신화: "#ff8a65", 전설: "#ffd54f", 리텍: "#ff4081" };

  // 화면 좌표에서 도트 조각이 터짐
  function burst(x, y, colors = ["#ffd54f", "#fff"], n = 24, reach = 120, layer = document.body) {
    if (still()) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i"), a = Math.random() * Math.PI * 2, d = reach * (.35 + Math.random() * .65), s = 4 + Math.floor(Math.random() * 3) * 3;
      p.className = "spark";
      p.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${colors[i % colors.length]}`;
      layer.append(p);
      p.animate([{ transform: "translate(-50%,-50%)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 40}px) rotate(180deg)`, opacity: 0 }],
        { duration: 500 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => p.remove();
    }
  }
  const burstAt = (node, colors, n, reach) => { const r = node.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, colors, n, reach); };

  // 위로 떠오르는 큰 글자
  function pop(text, node) {
    const r = node.getBoundingClientRect(), t = document.createElement("b");
    t.className = "pop"; t.textContent = text;
    t.style.left = r.left + r.width / 2 + "px"; t.style.top = r.top + r.height / 3 + "px";
    document.body.append(t);
    t.animate([{ transform: "translate(-50%,0) scale(.4)", opacity: 0 }, { transform: "translate(-50%,-20px) scale(1.2)", opacity: 1, offset: .3 }, { transform: "translate(-50%,-60px) scale(1)", opacity: 0 }],
      { duration: 900 }).onfinish = () => t.remove();
  }

  // 홈 화면: 마당에서 캐릭터들이 걸어다님
  function home(cv, allies, enemies, now, bg = "yard") {
    const k = Math.max(1, Math.floor(cv.clientHeight / 130)) || 1;
    const w = Math.ceil(cv.clientWidth / k), h = Math.ceil(cv.clientHeight / k);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d"), ground = h - 24, t = still() ? 0 : now / 1000;
    g.imageSmoothingEnabled = false;
    g.drawImage(Art.background(bg, w, h, ground), 0, 0);
    // 구름: 천천히 흘러감
    for (let i = 0; i < 6; i++) { const x = (i * 97 + t * (4 + i)) % (w + 40) - 30, y = 10 + (i * 23) % 40; g.fillStyle = "#ffffffaa"; g.fillRect(x, y, 22, 5); g.fillRect(x + 5, y - 3, 12, 4); }
    // 풀: 바람에 흔들림
    for (let i = 0; i < w / 14; i++) { const x = i * 14 + (i * 7) % 9, sway = Math.round(Math.sin(t * 2 + i) * 1.5); g.fillStyle = "#2e7d32"; g.fillRect(x + sway, ground + 2, 1, 3); g.fillRect(x + 2, ground + 3, 1, 2); g.fillStyle = "#66bb6a"; g.fillRect(x + sway, ground + 1, 1, 1); }
    g.drawImage(Art.base(true), 4, ground - 62); g.drawImage(Art.base(false), w - 48, ground - 62);
    // 깃발: 두 기지 꼭대기에서 펄럭임 (그림 속 깃발 위치에 덧그림)
    for (const [fx0, col] of [[4 + 22, "#3a1c2c"], [w - 48 + 22, "#42a5f5"]]) for (let i = 0; i < 9; i++) { g.fillStyle = col; g.fillRect(fx0 + i, ground - 62 + 3 + Math.round(Math.sin(t * 6 - i * .6) * 1.2), 1, 5 - (i > 6 ? 1 : 0)); }
    const walk = (list, dir, speed) => list.forEach((d, i) => {
      const span = w + 60, x = ((i * span / list.length + t * speed * (1 + i % 3 * .15)) % span);
      const px = dir > 0 ? x - 30 : w + 30 - x, hop = Math.round(Math.abs(Math.sin(t * 7 + i)) * 3), size = Math.round(26 * (d.size || 1));
      g.fillStyle = "#00000040"; g.fillRect(px - size * .3, ground + 7 + i % 3 * 3, size * .6, 2);
      g.save(); g.translate(Math.round(px), ground + 8 + i % 3 * 3 - hop); g.scale(dir, 1);
      g.drawImage(Art.sprite(d.sprite, d.color), -size / 2, -size, size, size); g.restore();
    });
    walk(enemies, 1, 14); walk(allies, -1, 18);
  }

  // 가차 연출: 캡슐을 세 번 두드리면 터짐. 누가 나왔는지는 "상세 보기"에서만 공개
  function gacha(got, order, showDetail) {
    const best = got.reduce((a, r) => Math.max(a, order.indexOf(r.def.grade)), 0), color = GRADE_COLORS[order[best]] || "#fff";
    const layer = document.createElement("div");
    layer.id = "show"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-label", "가차 연출");
    layer.style.setProperty("--grade", color);
    layer.innerHTML = '<div class="rays"></div><button class="capsule" aria-label="캡슐 두드리기"><span></span></button><p>캡슐을 두드려!</p><div class="after"><button class="primary">상세 보기</button><button>닫기</button></div>';
    document.body.append(layer);
    const capsule = layer.querySelector(".capsule"), hint = layer.querySelector("p"), [detail, close] = layer.querySelectorAll(".after button");
    let taps = 0;
    const open = () => {
      Sound.sfx("reveal"); layer.classList.add("open"); hint.textContent = best >= 3 ? "대박!!" : "획득!";
      for (let i = 0; i < 4; i++) setTimeout(() => burst(innerWidth * (.2 + Math.random() * .6), innerHeight * (.2 + Math.random() * .5), [color, "#fff", "#ffd54f"], 30 + best * 6, 190, layer), i * 180);
      burstAt(capsule, [color, "#fff"], 50, 220);
      detail.focus();
    };
    capsule.onclick = () => {
      if (layer.classList.contains("open")) return;
      taps++; Sound.sfx("tap");
      capsule.animate([{ transform: "rotate(0) scale(1)" }, { transform: "rotate(-18deg) scale(1.2)" }, { transform: "rotate(14deg) scale(1.1)" }, { transform: "rotate(0) scale(1)" }], 260);
      const r = capsule.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, ["#fff", taps > 1 ? color : "#ffd54f"], 10 * taps, 60 + taps * 30, layer);
      if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(30 * taps);
      capsule.style.setProperty("--crack", taps);
      if (taps >= 3) open();
    };
    detail.onclick = () => { layer.remove(); showDetail(); };
    close.onclick = () => layer.remove();
    capsule.focus();
  }

  // 모집 배너 (320×120 도트): 시리즈 분위기 배경 + 대표 캐릭터. theme: campus | stage | city | space
  function banner(cv, s, chars, pic, now) {
    const g = cv.getContext("2d"), w = cv.width, h = cv.height, t = now / 1000, floor = 108, rnd = i => Math.abs(Math.sin(i * 91.7) * 1e4) % 1;
    g.imageSmoothingEnabled = false;
    const sky = { campus: ["#8fd3ff", "#fff3d6"], stage: ["#12071f", s.color], city: ["#060a1c", "#1d2a5a"], space: ["#01040f", s.color] }[s.theme] || ["#2a1f45", s.color];
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, sky[0]); grad.addColorStop(1, sky[1]);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    if (s.theme === "campus") {
      for (let i = 0; i < 6; i++) { const x = i * 58 - 12, bh = 46 + rnd(i) * 30; g.fillStyle = i % 2 ? "#b0463c" : "#9a3b35"; g.fillRect(x, floor - bh, 50, bh);
        for (let y = floor - bh + 6; y < floor - 10; y += 12) for (let k = 0; k < 4; k++) { g.fillStyle = "#ffe9a8"; g.fillRect(x + 6 + k * 11, y, 6, 7); } }
      g.fillStyle = "#e0d6c0"; g.fillRect(150, 14, 20, floor - 14); g.fillStyle = "#c62828"; g.fillRect(146, 8, 28, 8); g.fillStyle = "#fff"; g.fillRect(155, 22, 10, 10);
      g.fillStyle = "#6ab04c"; g.fillRect(0, floor, w, h - floor); g.fillStyle = "#4a8a34"; g.fillRect(0, floor, w, 3);
      for (let i = 0; i < 28; i++) { g.fillStyle = [s.color, s.color2, "#fff", "#4fc3f7"][i % 4]; g.fillRect((rnd(i) * w + t * 10) % w, (rnd(i + 40) * h + t * (14 + i % 5 * 4)) % h, 2, 3); }
    } else if (s.theme === "stage") {
      for (let i = 0; i < 4; i++) { g.save(); g.translate(40 + i * 80, 0); g.rotate(Math.sin(t * 1.1 + i * 1.7) * .45); const c = g.createLinearGradient(0, 0, 0, h); c.addColorStop(0, s.color2 + "cc"); c.addColorStop(1, s.color2 + "00"); g.fillStyle = c; g.beginPath(); g.moveTo(-3, 0); g.lineTo(-26, h); g.lineTo(26, h); g.lineTo(3, 0); g.fill(); g.restore(); }
      g.fillStyle = "#2a1b3d"; g.fillRect(0, floor, w, h - floor); g.fillStyle = s.color2; g.fillRect(0, floor, w, 2);
      for (let i = 0; i < 20; i++) { g.fillStyle = (i + Math.floor(t * 3)) % 2 ? "#fff59d" : s.color2; g.fillRect(i * 17 + 4, 4, 5, 5); }
      for (let i = 0; i < 24; i++) { g.fillStyle = "#fff"; if (Math.sin(t * 4 + i * 2.3) > .6) g.fillRect(rnd(i) * w, rnd(i + 9) * floor, 2, 2); }
    } else if (s.theme === "city") {
      for (let i = 0; i < 9; i++) { const x = i * 38 - 8, bh = 40 + rnd(i + 3) * 48; g.fillStyle = i % 2 ? "#0e1533" : "#141c42"; g.fillRect(x, floor - bh, 34, bh);
        for (let y = floor - bh + 5; y < floor - 8; y += 9) for (let k = 0; k < 3; k++) if (rnd(i * 31 + y + k) > .45) { g.fillStyle = "#ffe082"; g.fillRect(x + 4 + k * 10, y, 5, 4); } }
      g.fillStyle = "#222a44"; g.fillRect(0, floor, w, h - floor); for (let x = 0; x < w; x += 24) { g.fillStyle = "#ffd54f"; g.fillRect(x, floor + 8, 12, 2); }
      const red = Math.sin(t * 7) > 0;
      for (const [x, c] of [[0, "#ff1744"], [w, "#2979ff"]]) { const r = g.createRadialGradient(x, 0, 2, x, 0, 130); r.addColorStop(0, c + ((x === 0) === red ? "bb" : "22")); r.addColorStop(1, c + "00"); g.fillStyle = r; g.fillRect(0, 0, w, h); }
    } else if (s.theme === "space") {
      for (let i = 0; i < 70; i++) { g.fillStyle = Math.sin(t * 2 + i) > -.3 ? "#fff" : "#678"; g.fillRect(rnd(i) * w, rnd(i + 70) * floor, i % 7 ? 1 : 2, i % 7 ? 1 : 2); }
      const pl = g.createRadialGradient(44, 34, 2, 44, 34, 24); pl.addColorStop(0, s.color2); pl.addColorStop(1, s.color); g.fillStyle = pl; g.beginPath(); g.arc(44, 34, 22, 0, 7); g.fill();
      g.strokeStyle = "#ffffff99"; g.lineWidth = 2; g.beginPath(); g.ellipse(44, 34, 36, 8, -.4, 0, 7); g.stroke();
      const sx = (t * 60) % 700 - 100; g.fillStyle = "#fff"; g.fillRect(sx, sx * .2 - 10, 3, 2); g.fillStyle = "#ffffff55"; g.fillRect(sx - 14, sx * .2 - 14, 14, 2);
      g.fillStyle = "#0b3a42"; g.beginPath(); g.ellipse(80, floor + 18, 110, 28, 0, 0, 7); g.ellipse(250, floor + 20, 130, 30, 0, 0, 7); g.fill(); g.fillStyle = "#14606b"; g.fillRect(0, floor + 8, w, h);
    } else { g.fillStyle = "#2a1f45"; g.fillRect(0, floor, w, h - floor); }
    // 대표 캐릭터: 뒤쪽부터, 마지막(대표)이 가장 크게
    const spots = [[.40, 46, 104], [.93, 58, 112], [.56, 62, 114], [.74, 94, 118]];
    const who = chars.slice(0, 4).map((d, i) => [d, spots[(i + 3) % 4]]).sort((a, b) => a[1][1] - b[1][1]);
    for (const [d, [fx, size, feet]] of who) {
      if (size === 94) { const r = g.createRadialGradient(fx * w, feet - size / 2, 4, fx * w, feet - size / 2, size * .8); r.addColorStop(0, s.color2 + (Math.sin(t * 3) > 0 ? "cc" : "88")); r.addColorStop(1, s.color2 + "00"); g.fillStyle = r; g.fillRect(0, 0, w, h); }
      g.fillStyle = "#0006"; g.fillRect(fx * w - size / 3, feet - 1, size * .66, 3);
      const im = pic(d), bob = Math.round(Math.sin(t * 3 + fx * 9) * 1.5);
      g.drawImage(im, Math.round(fx * w - size / 2), feet - size + bob, size, size);
    }
  }

  return { burst, burstAt, pop, home, gacha, banner, GRADE_COLORS };
})();
