// 보스 도트 그림: 모양 → 입체(가장자리 거리로 만든 법선) → 재질 → 빛 순서로 계산해서 그림.
// 좌표는 0~100 (실제 칸 수와 무관). 오른쪽을 보고, 발은 y=97. BOSS_ART[key] 에 보스를 하나씩 정의
const BOSS_ART = {};
const BossArt = (() => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const DARK = [16, 8, 30], WARM = [255, 238, 200], INK = [8, 5, 14];
  const ramp = base => { const raw = rgb(base), y = raw[0] * .3 + raw[1] * .6 + raw[2] * .1, c = mix(mix(raw, [y, y, y], .22), DARK, .08); return [mix(c, DARK, .72), mix(c, DARK, .5), mix(c, DARK, .25), c, mix(c, WARM, .24), mix(c, WARM, .55)]; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const L = (() => { const v = [.45, -.65, .62], n = Math.hypot(...v); return v.map(x => x / n); })();
  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

  function painter(N, key) {
    const S = N / 100, U = 2, col = new Array(N * N), lit = new Uint8Array(N * N);   // lit: 스스로 빛나는 칸
    const put = (i, c, e = 0) => { col[i] = c; lit[i] = e; };

    // 모양을 감싸는 칸 범위만 훑음 (휴대폰에서도 빨리 그리려고)
    const box = (pts, pad = 0) => {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      return [Math.max(0, Math.floor((Math.min(...xs) - pad) * S) - 2), Math.max(0, Math.floor((Math.min(...ys) - pad) * S) - 2),
        Math.min(N, Math.ceil((Math.max(...xs) + pad) * S) + 2), Math.min(N, Math.ceil((Math.max(...ys) + pad) * S) + 2)];
    };

    // inside(x, y) 가 참인 칸을 한 덩어리로 칠함. 가장자리에서 안쪽으로 둥글게 솟은 입체
    function part(inside, m, o = {}, [x0, y0, x1, y1] = [0, 0, N, N]) {
      const mask = new Uint8Array(N * N), d = new Float32Array(N * N);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (inside((x + .5) / S, (y + .5) / S)) { mask[y * N + x] = 1; d[y * N + x] = 1e9; }
      const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N) ? 0 : d[y * N + x];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (mask[y * N + x]) d[y * N + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
      for (let y = y1 - 1; y >= y0; y--) for (let x = x1 - 1; x >= x0; x--) if (mask[y * N + x]) d[y * N + x] = Math.min(d[y * N + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
      const R = (o.round ?? 9) * S, h = (x, y) => { const q = Math.min(1, at(x, y) / R); return Math.sqrt(q * (2 - q)) * R; };
      const r = ramp(m.c);
      // 아래 깔린 부분에 그림자
      if (!o.flat) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * N + x; if (mask[i] || !col[i] || lit[i]) continue;
        if (at(x + 2, y - 4) || at(x, y - 2)) col[i] = mix(col[i], DARK, .45);
      }
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * N + x; if (!mask[i]) continue;
        const u = x / S, v = y / S;
        let nx = (h(x - 1, y) - h(x + 1, y)) / 2, ny = (h(x, y - 1) - h(x, y + 1)) / 2, len = Math.hypot(nx, ny, 1);
        const diff = (nx * L[0] + ny * L[1] + L[2]) / len;
        let t = 1.1 + diff * 2.9 + (o.shade || 0) - Math.max(0, v - 62) / 45;   // 아래로 갈수록 어둡게
        if (m.metal) t = 1.9 + (diff - .62) * 6.5 + (hash(Math.floor((u + v) / 7), 3) - .5) + (o.shade || 0);
        t += (TEX[m.tex]?.(u * 1.45, v * 1.45) || 0) + (hash(x >> 1, y >> 1) - .5) * (m.metal ? .35 : .65) + (hash(x, y) > .965 ? -.9 : 0);
        const k = Math.max(0, Math.min(5, Math.floor(t + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5) * .45)));
        put(i, d[i] <= 1.4 && !o.flat ? mix(r[Math.max(0, k - 2)], INK, .35) : d[i] <= 3 && !o.flat && diff > .55 ? r[Math.min(5, k + 1)] : r[k]);
      }
    }
    const TEX = {
      scale: (u, v) => { const row = Math.floor(v / 4.2), cx = ((u + (row % 2) * 2.6) % 5.2) - 2.6, cy = (v % 4.2); const d = Math.hypot(cx, cy * .9); return d > 2.7 ? -1.2 : cy < 1.3 && d < 1.8 ? .6 : 0; },
      plate: (u, v) => (v % 9 < 1.3 ? -1.6 : v % 9 < 2.6 ? .8 : 0) + (Math.abs((u % 13) - 6) < .7 && v % 9 > 4 && v % 9 < 5.5 ? 1.6 : 0),
      fur: (u, v) => { const n = hash(Math.floor(u / 1.8), Math.floor((v + hash(Math.floor(u / 1.8), 1) * 9) / 4.5)); return n < .25 ? -.9 : n > .8 ? .8 : 0; },
      stone: (u, v) => { const n = hash(Math.floor((u + Math.floor(v / 8) * 5) / 9), Math.floor(v / 8)); return (v % 8 < 1.1 || (u + Math.floor(v / 8) * 5) % 9 < 1.1 ? -1.3 : (n - .5) * 1.4) + (hash(u | 0, v | 0) > .93 ? -.8 : 0); },
      bark: (u, v) => { const w = u + Math.sin(v / 6 + u / 9) * 2.2; return w % 5.5 < 1.2 ? -1.4 : w % 5.5 < 2.4 ? .7 : 0; },
      cloth: (u, v) => { const w = Math.sin(u / 2.6 + Math.sin(v / 14) * 2); return w < -.65 ? -1.1 : w > .7 ? .7 : 0; },
      wood: (u, v) => v % 7 < 1.1 ? -1.6 : hash(Math.floor(u / 9), Math.floor(v / 7)) > .6 ? -.5 : (Math.sin(u / 3 + v) > .93 ? .9 : 0),
    };

    const inPoly = pts => (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [p, q] = pts[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
    const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return { t, d: Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) }; };

    const P = {
      N, part,
      ell: (cx, cy, rx, ry, m, o = {}) => part((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, m, { round: Math.min(rx, ry), ...o }, box([[cx - rx, cy - ry], [cx + rx, cy + ry]])),
      poly: (pts, m, o) => part(inPoly(pts), m, o, box(pts)),
      // 굵기가 변하는 팔다리·뿔·촉수: [[x, y, 반지름], ...]
      limb: (pts, m, o = {}) => part((x, y) => pts.some((a, i) => { const b = pts[i + 1]; if (!b) return false; const s = seg(x, y, a, b); return s.d <= Math.max(.5 / S, a[2] + (b[2] - a[2]) * s.t); }), m, { round: Math.max(...pts.map(p => p[2])), ...o }, box(pts, Math.max(...pts.map(p => p[2])) + 1)),
      // 단색 선 (흠집·무늬·이빨 틈)
      line: (pts, color, w = 1.2, e = 0) => {
        const c = rgb(color), [x0, y0, x1, y1] = box(pts, w);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (pts.some((a, i) => pts[i + 1] && seg((x + .5) / S, (y + .5) / S, a, pts[i + 1]).d <= Math.max(.55 / S, w / 2))) put(y * N + x, c, e);
      },
      // 스스로 빛나는 것 + 주변으로 번지는 빛
      glow: (cx, cy, rx, ry, color, halo = 2.4) => {
        const c = rgb(color), hot = mix(c, [255, 255, 255], .7), ex = Math.max(rx, .6 / S) * halo, ey = Math.max(ry, .6 / S) * halo, [x0, y0, x1, y1] = box([[cx - ex, cy - ey], [cx + ex, cy + ey]]);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const i = y * N + x, q = Math.hypot(((x + .5) / S - cx) / Math.max(rx, .6 / S), ((y + .5) / S - cy) / Math.max(ry, .6 / S));
          if (q <= 1) put(i, q < .55 ? hot : c, 1);
          else if (q < halo && col[i] && !lit[i]) { const k = (1 - (q - 1) / (halo - 1)) * .55; if (k * 16 > BAYER[(y & 3) * 4 + (x & 3)] * .6) col[i] = mix(col[i], c, k); }
        }
      },
      // 빛나는 다각형 (찢어진 눈·입·균열)
      flare: (pts, color) => { const c = rgb(color), hot = mix(c, [255, 255, 255], .6), f = inPoly(pts), my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const [x0, y0, x1, y1] = box(pts);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (f((x + .5) / S, (y + .5) / S)) put(y * N + x, Math.abs((y + .5) / S - my) < 1 ? hot : c, 1); },
      // 눈 하나를 칸 단위로: 흰자 → 결이 있는 홍채 → 동공 → 눈꺼풀 → 반짝임. tilt = 바깥쪽이 올라가는 기울기
      eye: (cx, cy, rx, ry, o) => {
        const iris = rgb(o.iris), white = rgb(o.white || "#1a0a12"), lid = o.lid ?? .25, side = o.side || 1, tilt = o.tilt || 0;
        const ir = o.ir ?? Math.min(rx * .7, ry * 1.25);
        const [x0, y0, x1, y1] = box([[cx - rx * 1.4, cy - ry * 2.2], [cx + rx * 1.4, cy + ry * 2.2]]);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const i = y * N + x, dx = (x + .5) / S - cx, dy = (y + .5) / S - cy + dx * side * tilt, q = Math.hypot(dx / rx, dy / ry);
          if (q > 1.45) continue;
          const top = -ry + ry * 2 * lid - dx * side / rx * ry * (o.angry ?? .45);
          if (q > 1 || dy < top) { if (q <= 1.45 && col[i]) put(i, mix(col[i], INK, q > 1 ? .65 - (q - 1) : .85)); continue; }
          const d = Math.hypot(dx, dy) / ir, a = Math.atan2(dy, dx);
          let p = mix(white, INK, Math.max(0, q - .55) * 1.1);
          if (o.veins && d > 1.05 && hash(Math.floor(a * 9), 7) > .62 && hash(x, y) > .25) p = mix(p, [150, 16, 30], .75);
          if (d <= 1) p = d > .82 ? mix(iris, INK, .55) : mix(mix(iris, [255, 255, 230], Math.max(0, .75 - d) + Math.max(0, dy / ry) * .25), INK, hash(Math.floor(a * 14), 3) * .35);
          const pu = o.pupil || "slit";
          if ((pu === "slit" && (dx / (ir * .17)) ** 2 + (dy / (ry * .95)) ** 2 <= 1) || (pu === "bar" && (dx / (ir * .8)) ** 2 + (dy / (ry * .2)) ** 2 <= 1)
            || (pu === "dot" && d < .28) || (pu === "cross" && (Math.abs(dx) + Math.abs(dy) * 4 < ir * .9 || Math.abs(dx) * 4 + Math.abs(dy) < ir * .9))) p = pu === "cross" ? [255, 255, 255] : [6, 2, 8];
          if (Math.hypot(dx + ir * .38, dy + ir * .38) < ir * .16) p = [255, 250, 235];
          put(i, p, 1);
        }
      },
      // 보스마다 다른 눈 (EYES 표). cx, cy = 두 눈 가운데, gap = 눈 사이, w = 눈 폭
      eyes: (cx, cy, gap, w, color) => {
        const type = EYES[key] || "slit", h = gap / 2;
        const socket = (x, y, rx, ry) => P.ell(x, y, rx, ry, { c: "#07030a" }, { flat: true });
        const pair = fn => { for (const s of [-1, 1]) fn(cx + s * h, s); };
        if (type === "slit") pair((x, s) => P.eye(x, cy, w * .55, w * .3, { iris: color, side: s, tilt: .25 }));
        else if (type === "cat") pair((x, s) => { P.eye(x, cy, w * .62, w * .27, { iris: color, white: "#2a0c08", side: s, tilt: .42, lid: .15 }); P.line([[x - s * w * .5, cy + w * .2], [x - s * w * .8, cy + w * .75]], "#07030a", .7); });
        else if (type === "goat") pair((x, s) => P.eye(x, cy, w * .52, w * .34, { iris: color, pupil: "bar", side: s, tilt: .12, lid: .32 }));
        else if (type === "frog") pair((x, s) => { P.ell(x, cy, w * .72, w * .6, { c: "#54682c" }); P.eye(x, cy, w * .55, w * .45, { iris: color, white: "#6a5a20", pupil: "bar", veins: true, side: s, lid: .34, angry: .2, ir: w * .42 }); });
        else if (type === "bulge") { P.eye(cx - h, cy, w * .55, w * .5, { iris: color, white: "#c8bca0", pupil: "dot", veins: true, lid: .1, angry: .1, ir: w * .24 }); P.eye(cx + h, cy + w * .08, w * .38, w * .26, { iris: color, white: "#8a7a60", pupil: "dot", veins: true, side: 1, lid: .3 }); }
        else if (type === "socket") pair((x, s) => { socket(x, cy, w * .52, w * .44); P.line([[x - w * .55, cy - w * (.55 - s * .15)], [x + w * .55, cy - w * (.55 + s * .15)]], "#1a1008", 1); P.glow(x + s * w * .05, cy + w * .06, w * .13, w * .13, color, 3.2); P.line([[x, cy + w * .42], [x - s * w * .2, cy + w * .95]], "#1c1008", .6); });
        else if (type === "visor") { P.poly([[cx - h - w * .7, cy - w * .4], [cx, cy - w * .1], [cx + h + w * .7, cy - w * .4], [cx + h + w * .5, cy + w * .15], [cx, cy + w * .42], [cx - h - w * .5, cy + w * .15]], { c: "#05030a" }, { flat: true }); P.line([[cx - h - w * .45, cy - w * .16], [cx, cy + w * .14], [cx + h + w * .45, cy - w * .16]], color, 1, 1); pair(x => P.glow(x, cy - w * .02, w * .16, w * .09, color, 3)); }
        else if (type === "cluster") for (const [dx, dy, r, t] of [[-.95, .1, .34, 0], [.9, -.05, .42, 1], [-.35, -.7, .2, 1], [.2, -.45, .14, 0], [-1.55, -.45, .16, 1], [1.6, .4, .18, 0], [.45, .55, .12, 1]]) P.eye(cx + dx * h, cy + dy * w, w * r, w * r * .8, { iris: color, pupil: t ? "slit" : "dot", veins: r > .3, lid: .12, angry: 0, ir: w * r * .65 });
        else if (type === "blind") pair((x, s) => { P.eye(x, cy, w * .55, w * .26, { iris: color, white: color, pupil: "none", side: s, tilt: .3, ir: w * .5 }); P.line([[x, cy - w * .7], [x + s * w * .12, cy + w * .15], [x - s * w * .05, cy + w * .8]], "#dcf4ff", .5, 1); });
        else if (type === "flame") pair((x, s) => { socket(x, cy, w * .55, w * .34); P.flare([[x - s * w * .45, cy + w * .18], [x + s * w * .1, cy - w * .2], [x + s * w * 1.05, cy - w * .85], [x + s * w * .55, cy - w * .15], [x + s * w * .45, cy + w * .2]], color); P.glow(x, cy + w * .04, w * .2, w * .14, color, 2.6); });
        else if (type === "third") { pair((x, s) => P.eye(x, cy, w * .46, w * .2, { iris: color, side: s, tilt: .35, lid: .2 })); P.eye(cx, cy - w * .85, w * .24, w * .5, { iris: color, white: "#2a0424", lid: 0, angry: 0, ir: w * .3 }); }
        else if (type === "void") pair((x, s) => { socket(x, cy, w * .5, w * .4); for (let a = 0; a < 7; a++) P.line([[x, cy], [x + Math.cos(a * .9) * w * .5, cy + Math.sin(a * .9) * w * .42]], color, .45, 1); P.glow(x, cy, w * .14, w * .14, "#ffffff", 3); });
        else if (type === "star") pair((x, s) => P.eye(x, cy, w * .5, w * .32, { iris: color, white: "#04060e", pupil: "cross", side: s, lid: .1, angry: .3 }));
      },
      // 입: 검붉은 잇몸 + 들쭉날쭉한 누런 이빨 + 늘어진 침
      maw: (x0, x1, y, h, inner = "#2c0610", tooth = "#c9b790", n = 6) => {
        P.poly([[x0, y], [(x0 + x1) / 2, y - 1.5], [x1, y], [x1 - 2, y + h * .8], [(x0 + x1) / 2 + 3, y + h * 1.12], [x0 + 3, y + h * .85]], { c: inner }, { flat: true });
        const m = Math.round(n * 1.4), w = (x1 - x0 - 2) / m;
        for (let i = 0; i < m; i++) {
          const a = x0 + 1 + w * i, r = hash(i, x0 | 0), q = hash(x1 | 0, i), fang = i === 1 || i === m - 2;
          P.poly([[a, y - .5], [a + w * .9, y - .5], [a + w * (.2 + r * .6), y + h * (fang ? .95 : .2 + r * .45)]], { c: tooth }, { flat: true });
          P.poly([[a + w * .3, y + h * .95], [a + w * 1.2, y + h * .95], [a + w * (.4 + q * .7), y + h * (fang ? .25 : .75 - q * .35)]], { c: tooth }, { flat: true });
        }
        P.line([[x0, y - 1], [(x0 + x1) / 2, y - 2], [x1, y - 1]], "#4a0a12", 1.3);
        for (const [k, len] of [[.3, 6], [.68, 9]]) { const x = x0 + (x1 - x0) * k; P.line([[x, y + h * .8], [x + .5, y + h + len]], "#8f9a86", .8); P.line([[x + .5, y + h + len], [x + .5, y + h + len + 1.5]], "#d4dcc8", 1.4); }
      },
      both: (fn, c = 50) => { fn(-1, x => c - x); fn(1, x => c + x); },
      // 외곽선 + 뒤에서 비추는 색 테두리
      done(rim) {
        // 흉터·핏줄: 몸 위를 구불구불 기어가는 어두운 골 + 붉은 살
        for (let k = 0; k < N / 7; k++) {
          let x = Math.floor(hash(k, 5) * N), y = Math.floor(hash(k, 9) * N);
          for (let j = 0, len = 8 + hash(k, 2) * 20; j < len; j++) {
            const i = y * N + x; if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1 || !col[i] || lit[i]) break;
            col[i] = mix(col[i], INK, .5); if (col[i + N] && !lit[i + N]) col[i + N] = mix(col[i + N], [150, 36, 48], .38);
            x += hash(k, j) < .5 ? 1 : hash(j, k) < .5 ? -1 : 0; y += hash(j + 3, k) < .65 ? 1 : 0;
          }
        }
        const out = col.slice(), solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !!col[y * N + x], rc = rim && rgb(rim);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const i = y * N + x;
          if (!col[i]) { if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out[i] = INK; }
          else if (rc && !lit[i] && (!solid(x - U - 1, y) || !solid(x - U, y - U))) out[i] = mix(col[i], rc, .45);
        }
        return out;
      },
    };
    return P;
  }

  const EYES = { king: "visor", kingx: "third", ram: "flame", kraken: "cluster", flytrap: "goat", frostking: "blind", pharaoh: "socket", toadking: "frog", jarlord: "flame", tractor: "bulge",
    goblinlord: "bulge", magpiequeen: "slit", imugi: "slit", blacktiger: "cat", ferryman: "socket", darkhaetae: "goat", gumiho: "cat", gatelord: "flame", whiteknight: "visor", ashlord: "socket",
    highpriest: "third", thunderbeast: "star", starcolossus: "star", lavaking: "void", icequeen: "blind", voidemperor: "void" };
  const sizeOf = key => BOSS_ART[key].n;   // 화면에서의 크기. 그림 칸 수는 그 2배
  function pixels(key) { const def = BOSS_ART[key], P = painter(def.n * 2, key); def.draw(P); return P.done(def.rim); }
  return { painter, pixels, sizeOf, has: key => Object.hasOwn(BOSS_ART, key) };
})();
// n = 칸 수, rim = 뒤에서 비추는 테두리 색
const boss = (key, n, rim, draw) => { BOSS_ART[key] = { n, rim, draw }; };
if (typeof module !== "undefined") module.exports = { BossArt, BOSS_ART, boss };
