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
  function home(cv, allies, enemies, now) {
    const k = Math.max(1, Math.floor(cv.clientHeight / 130)) || 1;
    const w = Math.ceil(cv.clientWidth / k), h = Math.ceil(cv.clientHeight / k);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d"), ground = h - 24, t = still() ? 0 : now / 1000;
    g.imageSmoothingEnabled = false;
    g.drawImage(Art.background("yard", w, h, ground), 0, 0);
    g.drawImage(Art.base(true), 4, ground - 62); g.drawImage(Art.base(false), w - 48, ground - 62);
    for (let i = 0; i < 6; i++) { g.fillStyle = "#ffffffaa"; g.fillRect((i * 97 + t * (6 + i)) % (w + 30) - 20, 12 + (i * 23) % 40, 18, 4); }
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
      layer.classList.add("open"); hint.textContent = best >= 3 ? "대박!!" : "획득!";
      for (let i = 0; i < 4; i++) setTimeout(() => burst(innerWidth * (.2 + Math.random() * .6), innerHeight * (.2 + Math.random() * .5), [color, "#fff", "#ffd54f"], 30 + best * 6, 190, layer), i * 180);
      burstAt(capsule, [color, "#fff"], 50, 220);
      detail.focus();
    };
    capsule.onclick = () => {
      if (layer.classList.contains("open")) return;
      taps++;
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

  return { burst, burstAt, pop, home, gacha, GRADE_COLORS };
})();
