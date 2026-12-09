// 손맛 연출 4종. 설정은 게임 데이터 config.juice (편집기 "게임 수치"에서 켜고 끄고 숫자로 조절).
// on: 1 = 켜짐, 0 = 꺼짐. 값이 없으면 아래 기본값.
const Juice = (() => {
  const DEF = {
    press:   { on: 1, shrink: 13, drop: 4, ms: 200 },                                           // 버튼 눌림: 13% 작아지고 4px 내려갔다가 튕겨 복귀
    hpGhost: { on: 1, wait: 600, ms: 300 },                                                     // 딜레이 체력바: 잔상은 600ms 기다렸다 300ms 동안 따라 줄어듦
    popup:   { on: 1, peak: 115, openMs: 350, closeMs: 200 },                                   // 팝업: 0→115%→100%, 닫힐 땐 ease-in 으로 줄임
    wipe:    { on: 1, ms: 500, slant: 30 },                                                             // 와이프: 비스듬한 검은 면이 왼→오로 쓸어 덮고 걷어냄 (ms=덮는 시간=걷는 시간)
    stagger: { on: 1, gap: 120, jitter: 30, rise: 24, spin: 6, scale: 70, ms: 350, maxMs: 1500 }, // 순차 등장
  };
  const cfg = k => ({ ...DEF[k], ...((typeof D !== "undefined" && D?.config?.juice) || {})[k] });
  const on = k => cfg(k).on !== 0 && cfg(k).on !== false;

  // ease-out-back: 1 + (s+1)(t-1)^3 + s(t-1)^2. s 가 클수록 더 튀어 오름
  const backAt = (t, s) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
  const peakOf = s => { let m = 1; for (let i = 1; i <= 100; i++) m = Math.max(m, backAt(i / 100, s)); return m; };
  const overshootFor = peak => {                         // 가장 크게 튀었을 때 peak 배가 되는 s (이분법)
    let lo = 0.1, hi = 12;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (peakOf(mid) < peak) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const S_BACK = 1.70158;
  // from → to 를 ease-out-back 으로 오가는 키프레임 (여러 값을 한 번에)
  function frames(from, to, s, extra) {
    const out = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, e = backAt(t, s), v = k => from[k] + (to[k] - from[k]) * e;
      out.push({ transform: `translateY(${v("y")}px) rotate(${v("rot")}deg) scale(${v("sc")})`, ...(extra ? extra(t) : {}), offset: t });
    }
    return out;
  }
  const IDLE = { y: 0, rot: 0, sc: 1 };

  // 1. 버튼 눌림 ---------------------------------------------------------
  let pressed = null;
  function sync() { document.body.classList.toggle("juice-press", on("press")); }
  document.addEventListener("pointerdown", e => {
    sync();
    if (!on("press")) return;
    const b = e.target.closest?.("button");
    if (!b || b.disabled) return;
    const c = cfg("press");
    pressed = b;
    b.style.transition = "transform 50ms ease-out";
    b.style.transform = `translateY(${c.drop}px) scale(${1 - c.shrink / 100})`;
  }, true);
  const release = () => {
    if (!pressed) return;
    const b = pressed, c = cfg("press");
    pressed = null;
    b.style.transition = "none"; b.style.transform = "";
    b.animate(frames({ y: c.drop, rot: 0, sc: 1 - c.shrink / 100 }, IDLE, S_BACK), { duration: c.ms, easing: "linear" });
  };
  document.addEventListener("pointerup", release, true);
  document.addEventListener("pointercancel", release, true);

  // 2. 딜레이 체력바: 유닛 상태(s)에 잔상 비율을 들고 있다가 돌려줌 ------------
  function ghost(s, r, dt) {
    const c = cfg("hpGhost");
    if (!on("hpGhost")) return r;
    if (s.gr === undefined) { s.gr = r; s.gp = r; s.gw = 0; s.gt = -1; }
    if (r < s.gp - 1e-6) { s.gw = c.wait / 1000; s.gt = -1; }          // 새 피해: 기다림부터 다시
    s.gp = r;
    if (s.gw > 0) { s.gw -= dt; if (s.gw <= 0) { s.gt = 0; s.gf = s.gr; } }
    else if (s.gt >= 0) {
      s.gt += dt; const q = Math.min(1, s.gt / (c.ms / 1000));
      s.gr = s.gf + (r - s.gf) * q; if (q >= 1) s.gt = -1;
    }
    return s.gr = Math.max(s.gr, r);
  }

  // 3. 팝업 바운스 ----------------------------------------------------------
  function popIn(node) {
    if (!node || !on("popup")) return;
    const c = cfg("popup"), s = overshootFor(c.peak / 100);
    node.animate(frames({ y: 0, rot: 0, sc: 0 }, IDLE, s), { duration: c.openMs, easing: "linear" });
  }
  new MutationObserver(list => {
    for (const m of list) {
      const n = m.target;
      if (n.tagName === "DIALOG" && n.open && m.oldValue === null) popIn(n);
      else if (n.id === "over" && !n.hidden && m.oldValue !== null) popIn(n.querySelector(".panel"));
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["open", "hidden"] });
  // 닫힐 때: 줄어든 뒤에 진짜로 닫음 (close() 호출·Esc·닫기 버튼 모두)
  const rawClose = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.close = function (value) {
    if (!on("popup") || !this.open || this._closing) return rawClose.call(this, value);
    this._closing = true;
    const a = this.animate([{ transform: "scale(1)" }, { transform: "scale(0)" }], { duration: cfg("popup").closeMs, easing: "ease-in", fill: "forwards" });
    const done = () => { if (!this._closing) return; this._closing = false; a.cancel(); rawClose.call(this, value); };
    a.finished.then(done, done); setTimeout(done, cfg("popup").closeMs + 150);   // 탭이 가려져 애니메이션이 멈춰도 닫힘
  };
  document.addEventListener("cancel", e => { if (on("popup") && e.target.tagName === "DIALOG") { e.preventDefault(); e.target.close(); } }, true);
  document.addEventListener("submit", e => {
    const d = e.target.closest?.("dialog");
    if (on("popup") && d && e.target.method === "dialog") { e.preventDefault(); d.close(e.submitter?.value); }
  }, true);

  // 4. 순차 등장: 목록 칸을 한 칸씩 아래에서 돌며 커져서 나타남 -----------------
  const armed = new Set();
  const arm = sel => armed.add(sel);
  function stagger(nodes) {
    if (!on("stagger")) return;
    const c = cfg("stagger"), list = [...nodes];
    if (!list.length) return;
    const gap = c.maxMs && c.gap * list.length > c.maxMs ? c.maxMs / list.length : c.gap;   // 칸이 많으면 전체가 maxMs 안에 끝나게
    let at = 0;
    for (const n of list) {
      const spin = (Math.random() < .5 ? -1 : 1) * c.spin;
      n.animate(frames({ y: c.rise, rot: spin, sc: c.scale / 100 }, IDLE, S_BACK, t => ({ opacity: Math.min(1, t / .3) })),
        { duration: c.ms, delay: at, easing: "linear", fill: "backwards" });
      at += gap * (1 + (Math.random() * 2 - 1) * c.jitter / 100);
    }
  }
  // 화면을 다 그린 뒤 한 번 호출: 예약된 목록만 등장시킴
  function flush() {
    sync();
    for (const sel of armed) stagger(document.querySelector(sel)?.children || []);
    armed.clear();
  }
  // 5. 와이프: 덮는 중간(완전히 가려진 순간)에 fn 을 실행 → 장면을 바꾼 뒤 같은 방향으로 걷어냄
  function wipe(fn) {
    if (!on("wipe")) return fn();
    const c = cfg("wipe"), s = c.slant;
    const d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;z-index:9999;background:#05080e";
    document.body.append(d);
    const run = (from, to, easing) => { const a = d.animate([{ clipPath: from }, { clipPath: to }], { duration: c.ms, easing, fill: "forwards" }); return Promise.race([a.finished, new Promise(r => setTimeout(r, c.ms + 150))]); };   // 타이머는 탭이 가려져 애니메이션이 멈췄을 때의 안전장치
    run(`polygon(0 0,0 0,${-s}% 100%,0 100%)`, `polygon(0 0,${100 + s}% 0,100% 100%,0 100%)`, "ease-in")
      .then(() => { fn(); return run(`polygon(0 0,100% 0,100% 100%,${-s}% 100%)`, `polygon(${100 + s}% 0,100% 0,100% 100%,100% 100%)`, "ease-out"); })
      .then(() => d.remove(), () => d.remove());
  }
  return { cfg, on, ghost, popIn, stagger, arm, flush, wipe, DEF };
})();
