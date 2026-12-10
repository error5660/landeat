// 도트 그림 전부 코드로 생성 (외부 이미지 없음). 데이터의 sprite(캐릭터·적), bg(스테이지) 키로 고름.
// 편집기에서 그림을 올리면 그 그림이 우선. 새 키를 추가하려면 SPRITES / BACKGROUNDS 에 한 항목.
const Art = (() => {
  const OUT = "#0b111c";
  const cache = {};
  function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  // 도형: [x,y,w,h,색]. 얼굴 방향은 오른쪽(+x) 기준. "m"=몸 색(데이터의 color)
  const eyes = (x, y, gap = 4) => [[x, y, 1, 2, OUT], [x + gap, y, 1, 2, OUT]];
  const legs = (x1, x2, y, c = OUT) => [[x1, y, 2, 3, c], [x2, y, 2, 3, c]];
  const SPRITES = {
    // ---- 아군 ----
    scholar: { name: "학사모", p: [...legs(8, 13, 20), [6, 11, 11, 9, "m"], [11, 11, 1, 9, "#fff"], [7, 4, 9, 7, "#f2c9a0"], [5, 2, 13, 2, "#23202e"], [8, 0, 7, 2, "#23202e"], [17, 3, 1, 5, "#ffd54f"],
      [9, 6, 3, 3, "#fff"], [13, 6, 3, 3, "#fff"], ...eyes(10, 7), [17, 13, 4, 6, "#c62828"], [18, 14, 2, 1, "#fff"]] },
    hedgehog: { name: "고슴도치", p: [[4, 8, 12, 10, "#6d4c41"], [3, 10, 2, 7, "#6d4c41"], [5, 6, 2, 2, "#6d4c41"], [9, 5, 2, 3, "#6d4c41"], [13, 6, 2, 2, "#6d4c41"], [2, 8, 2, 2, "#6d4c41"],
      [12, 11, 7, 7, "m"], [18, 14, 3, 3, "m"], [20, 14, 2, 2, OUT], ...eyes(14, 12, 3), ...legs(6, 14, 18, "#4e342e")] },
    shield: { name: "방패병", p: [...legs(7, 12, 19), [5, 7, 11, 12, "m"], [6, 2, 9, 6, "#b0bec5"], [8, 0, 5, 2, "#ef5350"], [8, 5, 7, 2, OUT], [9, 5, 1, 1, "#ffeb3b"], [13, 5, 1, 1, "#ffeb3b"],
      [14, 6, 6, 14, "#90a4ae"], [15, 7, 4, 12, "#cfd8dc"], [16, 11, 2, 4, "m"]] },
    clock: { name: "백발 박사", p: [...legs(8, 13, 20), [7, 12, 9, 8, "#eceff1"], [11, 12, 1, 8, "m"], [7, 5, 9, 7, "#f2c9a0"], [4, 2, 5, 6, "#fafafa"], [6, 0, 11, 5, "#fafafa"], [15, 3, 4, 5, "#fafafa"],
      ...eyes(10, 7), [10, 10, 6, 2, "#cfd8dc"], [17, 12, 5, 5, "m"], [18, 13, 3, 3, "#fff"], [19, 13, 1, 2, OUT]] },
    blade: { name: "돌격병", p: [...legs(6, 13, 19), [7, 10, 9, 9, "m"], [8, 3, 8, 7, "#f2c9a0"], [7, 1, 9, 3, "#4e342e"], [3, 4, 5, 3, "#ffeb3b"], [1, 6, 4, 2, "#ffeb3b"], ...eyes(11, 5, 3),
      [15, 12, 3, 3, "#f2c9a0"], [18, 4, 2, 11, "#eceff1"], [16, 14, 6, 2, "#8d6e63"]] },
    // 로크: 노란 머리 남자, 보라 선글라스, 망토(m), 큰 못을 듦
    locke: { name: "망토 사내", p: [[2, 10, 6, 11, "m"], [3, 20, 5, 2, "#00695c"], [2, 9, 4, 2, "m"], ...legs(8, 13, 19, "#2b2f3a"), [7, 22, 5, 2, OUT], [12, 22, 5, 2, OUT],
      [8, 10, 9, 9, "#1e4fd0"], [7, 9, 3, 10, "m"], [15, 9, 3, 10, "m"], [11, 10, 3, 3, "#f2c9a0"], [8, 3, 9, 7, "#f2c9a0"], [7, 0, 11, 4, "#f5d442"], [6, 3, 3, 5, "#f5d442"], [9, 0, 8, 1, "#ffe97a"],
      [10, 5, 3, 2, "#7e57c2"], [14, 5, 3, 2, "#7e57c2"], [13, 5, 1, 1, OUT], [12, 8, 4, 1, OUT], [13, 9, 2, 1, "#c95c5c"],
      [17, 11, 3, 3, "#f2c9a0"], [18, 3, 4, 2, "#cfd8dc"], [19, 5, 2, 9, "#b0bec5"], [19, 14, 2, 1, "#78909c"]] },
    // 강민철: 검은 머리, 파란 더블 정장, 흰 셔츠
    minchul: { name: "정장 청년", p: [...legs(8, 13, 19, "#16327a"), [7, 22, 5, 2, OUT], [12, 22, 5, 2, OUT], [7, 10, 10, 9, "m"], [10, 10, 5, 7, "#fff"], [8, 10, 2, 8, "#16327a"], [15, 10, 2, 8, "#16327a"], [9, 15, 1, 1, OUT], [15, 15, 1, 1, OUT],
      [8, 2, 9, 8, "#f1d0b0"], [7, 0, 11, 4, "#15131a"], [7, 3, 2, 3, "#15131a"], [9, 3, 8, 1, "#15131a"], ...eyes(11, 6, 3), [12, 9, 3, 1, "#b0645c"],
      [17, 12, 3, 4, "#f1d0b0"], [17, 11, 3, 2, "m"], [4, 12, 3, 5, "m"], [4, 16, 3, 2, "#f1d0b0"]] },
    // 투팍: 흰 두건, 짙은 피부, 금목걸이, 남색·흰 상의
    tupac: { name: "두건 사내", p: [...legs(8, 13, 19, "#2b2f3a"), [7, 22, 5, 2, "#fafafa"], [12, 22, 5, 2, "#fafafa"], [7, 10, 10, 9, "m"], [7, 10, 3, 9, "#fafafa"], [14, 10, 3, 9, "#fafafa"], [10, 10, 5, 1, "#ffd54f"], [11, 11, 3, 1, "#ffd54f"],
      [8, 3, 9, 7, "#6b4226"], [7, 0, 11, 4, "#f5f5f5"], [5, 2, 3, 3, "#f5f5f5"], [7, 3, 11, 1, "#cfd8dc"], [10, 6, 2, 1, "#fff"], [14, 6, 2, 1, "#fff"], [11, 6, 1, 1, OUT], [15, 6, 1, 1, OUT], [12, 9, 3, 1, "#3e1f10"],
      [17, 12, 3, 4, "#6b4226"], [17, 11, 3, 2, "m"], [4, 12, 3, 5, "m"], [4, 16, 3, 2, "#6b4226"]] },
    // 도라지: 지팡이를 짚은 졸린 뿌리 할아버지, 머리에 잎과 빨간 열매
    doraji: { name: "도라지 영감", p: [[11, 3, 2, 5, "#2e7d32"], [6, 0, 6, 3, "#43a047"], [13, 1, 6, 3, "#43a047"], [18, 0, 3, 3, "#e53935"], [4, 7, 15, 14, "m"], [6, 9, 6, 6, "#ead9ac"], [14, 12, 4, 7, "#b79a62"],
      [8, 13, 3, 1, OUT], [13, 13, 3, 1, OUT], [8, 15, 8, 2, "#b79a62"], [10, 18, 4, 1, "#8d7a4d"], [5, 21, 5, 2, "#b79a62"], [13, 21, 5, 2, "#b79a62"], [2, 13, 2, 10, "#6d4c41"], [2, 12, 4, 2, "#d9c08a"]] },
    // 김장철: 검은 머리, 황인 남성, 평범한 셔츠와 넥타이
    jang: { name: "회사원", p: [...legs(8, 13, 19, "#37474f"), [7, 22, 5, 2, OUT], [12, 22, 5, 2, OUT], [7, 10, 10, 9, "m"], [10, 10, 4, 2, "#fff"], [11, 12, 2, 6, "#c62828"],
      [8, 2, 9, 8, "#efc98a"], [7, 0, 11, 4, "#15131a"], [7, 3, 2, 4, "#15131a"], [9, 3, 7, 1, "#15131a"], ...eyes(11, 6, 3), [12, 9, 3, 1, "#a1665e"],
      [17, 12, 3, 4, "#efc98a"], [17, 11, 3, 2, "m"], [4, 12, 3, 5, "m"], [4, 16, 3, 2, "#efc98a"]] },
    // 우데조셉축스: 안전모·작업 조끼를 입은 이주 노동자, 큰 망치
    worker: { name: "현장 노동자", p: [...legs(8, 13, 19, "#37474f"), [7, 22, 5, 2, "#3e2723"], [12, 22, 5, 2, "#3e2723"], [7, 10, 10, 9, "#78909c"], [7, 10, 3, 9, "m"], [14, 10, 3, 9, "m"], [7, 14, 10, 1, "#fff59d"],
      [8, 3, 9, 7, "#6d4428"], [7, 0, 11, 4, "#fbc02d"], [6, 3, 13, 2, "#f9a825"], [11, 0, 2, 3, "#f57f17"], [11, 6, 2, 2, "#fff"], [15, 6, 2, 2, "#fff"], [12, 6, 1, 2, OUT], [16, 6, 1, 2, OUT], [13, 9, 3, 1, "#3e1f10"],
      [16, 12, 3, 3, "#ffb300"], [19, 5, 2, 14, "#8d6e63"], [17, 3, 7, 4, "#90a4ae"]] },
    striker: { name: "축구 선수", p: [[7, 18, 3, 5, "#f2c9a0"], [13, 17, 3, 4, "#f2c9a0"], [6, 22, 4, 2, OUT], [14, 20, 4, 2, OUT], [7, 15, 10, 3, "#fff"], [7, 9, 10, 6, "m"], [11, 10, 2, 4, "#fff"],
      [8, 2, 9, 7, "#f2c9a0"], [7, 0, 10, 3, "#23202e"], ...eyes(12, 4, 3), [18, 18, 5, 5, "#fff"], [20, 20, 2, 2, OUT]] },
    speaker: { name: "확성기", p: [...legs(8, 13, 20), [6, 9, 11, 11, "m"], [8, 3, 8, 6, "#fff8e1"], [7, 1, 2, 3, "m"], [15, 1, 2, 3, "m"], ...eyes(10, 5), [15, 11, 3, 5, "#607d8b"], [18, 9, 3, 9, "#90a4ae"],
      [21, 8, 2, 11, "#cfd8dc"], [8, 15, 5, 2, OUT]] },
    buddy: { name: "친구", p: [...legs(8, 13, 20), [6, 9, 11, 11, "m"], [7, 2, 10, 8, "#f2c9a0"], [6, 0, 11, 3, "#3e2723"], ...eyes(11, 4, 4), [12, 8, 4, 1, OUT], [17, 11, 4, 3, "#f2c9a0"], [4, 11, 2, 6, "#f2c9a0"]] },
    // ---- 적 ----
    slime: { name: "말랑이", p: [[4, 14, 15, 9, "m"], [6, 11, 11, 3, "m"], [9, 9, 5, 2, "m"], [6, 13, 3, 2, "#ffffffaa"], ...eyes(12, 15, 4), [12, 19, 4, 1, OUT]] },
    rat: { name: "들쥐", p: [[0, 15, 6, 1, "#f48fb1"], [4, 13, 11, 8, "m"], [13, 11, 7, 8, "m"], [19, 15, 4, 3, "m"], [22, 15, 1, 2, "#f48fb1"], [12, 7, 4, 4, "#f48fb1"], ...eyes(15, 13, 3), ...legs(6, 13, 21)] },
    crow: { name: "까마귀", p: [[6, 9, 10, 9, "m"], [2, 12, 5, 4, "m"], [4, 6, 9, 5, "#546e7a"], [12, 4, 8, 8, "m"], [19, 8, 4, 3, "#ffb300"], [15, 6, 2, 2, "#fff"], [16, 6, 1, 1, "#d50000"], [9, 18, 1, 5, "#ffb300"], [13, 18, 1, 5, "#ffb300"]] },
    boar: { name: "멧돼지", p: [[2, 10, 15, 10, "m"], [4, 7, 8, 3, "#4e342e"], [13, 11, 8, 8, "m"], [20, 14, 3, 5, "#bcaaa4"], [19, 18, 2, 3, "#fff"], [14, 8, 3, 3, "m"], ...eyes(16, 13, 3), ...legs(4, 12, 20, "#3e2723")] },
    toad: { name: "두꺼비", p: [[3, 14, 17, 8, "m"], [6, 11, 12, 3, "m"], [7, 7, 5, 5, "m"], [14, 7, 5, 5, "m"], [9, 8, 2, 2, OUT], [16, 8, 2, 2, OUT], [9, 18, 11, 1, OUT], [5, 16, 2, 2, "#ab47bc"], [9, 13, 2, 2, "#ab47bc"], ...legs(3, 18, 21, "#33691e")] },
    golem: { name: "돌덩이", p: [...legs(6, 15, 20, "#455a64"), [5, 6, 14, 14, "m"], [8, 2, 9, 6, "m"], [1, 8, 4, 10, "#78909c"], [19, 8, 4, 10, "#78909c"], [11, 4, 2, 2, "#ffeb3b"], [15, 4, 2, 2, "#ffeb3b"], [8, 11, 4, 1, OUT], [11, 12, 1, 4, OUT], [7, 7, 3, 2, "#b0bec5"]] },
    ghost: { name: "유령", p: [[6, 5, 12, 14, "m"], [8, 3, 8, 2, "m"], [6, 19, 3, 3, "m"], [11, 19, 3, 3, "m"], [16, 19, 2, 2, "m"], [3, 12, 3, 3, "m"], [18, 11, 4, 3, "m"], [11, 8, 2, 4, OUT], [15, 8, 2, 4, OUT], [12, 14, 4, 3, OUT]] },
    witch: { name: "마녀", p: [[7, 12, 10, 10, "m"], [5, 19, 14, 3, "m"], [9, 7, 8, 6, "#c5e1a5"], [5, 6, 15, 2, "#311b92"], [8, 3, 9, 3, "#311b92"], [8, 0, 4, 3, "#311b92"], ...eyes(12, 9, 3), [20, 6, 1, 17, "#8d6e63"], [19, 4, 3, 3, "#ffeb3b"]] },
    jammer: { name: "방해꾼", p: [...legs(8, 13, 20), [6, 11, 11, 9, "m"], [7, 3, 10, 8, "#546e7a"], [8, 0, 1, 3, OUT], [7, 0, 3, 1, "#ff1744"], [10, 5, 7, 3, "#ff1744"], [17, 12, 5, 5, "#fff"], [18, 13, 3, 1, "#d50000"], [19, 12, 1, 5, "#d50000"]] },
    twin: { name: "쌍둥이 말랑이", p: [[1, 15, 10, 8, "m"], [3, 12, 6, 3, "m"], [12, 13, 11, 10, "m"], [14, 10, 7, 3, "m"], [9, 17, 5, 5, "m"], [3, 14, 2, 2, "#ffffffaa"], [15, 12, 2, 2, "#ffffffaa"],
      ...eyes(3, 17, 3), ...eyes(15, 16, 3), [4, 20, 3, 1, OUT], [16, 19, 3, 1, OUT]] },
    mole: { name: "두더지", p: [[2, 21, 20, 2, "#6d4c41"], [4, 12, 14, 9, "m"], [13, 10, 8, 9, "m"], [20, 14, 4, 4, "#f48fb1"], [23, 15, 1, 2, "#4e342e"], [16, 12, 1, 2, OUT], [18, 11, 1, 2, OUT],
      [17, 18, 5, 3, "#ffcc80"], [19, 20, 1, 2, "#fff3e0"], [21, 20, 1, 2, "#fff3e0"], [6, 9, 5, 3, "#6d4c41"], [8, 7, 2, 2, "#6d4c41"], [3, 15, 2, 6, "m"]] },
    medic: { name: "응급요원", p: [...legs(8, 13, 19, "#546e7a"), [7, 22, 5, 2, OUT], [12, 22, 5, 2, OUT], [7, 10, 10, 10, "m"], [11, 12, 2, 6, "#e53935"], [9, 14, 6, 2, "#e53935"],
      [8, 3, 9, 7, "#f2c9a0"], [7, 0, 11, 4, "#fff"], [11, 1, 3, 1, "#e53935"], [12, 0, 1, 3, "#e53935"], ...eyes(11, 6, 3), [12, 9, 3, 1, OUT],
      [17, 13, 5, 6, "#c62828"], [19, 14, 1, 4, "#fff"], [18, 15, 3, 1, "#fff"], [17, 12, 3, 2, "#f2c9a0"]] },
    gunner: { name: "포병", p: [...legs(8, 13, 19, "#3e4a3a"), [7, 22, 5, 2, OUT], [12, 22, 5, 2, OUT], [7, 10, 10, 9, "m"], [7, 14, 10, 1, "#3e4a3a"],
      [8, 4, 9, 6, "#f2c9a0"], [7, 0, 11, 4, "#546e7a"], [6, 3, 13, 2, "#455a64"], ...eyes(11, 6, 3), [12, 9, 3, 1, OUT],
      [15, 6, 4, 11, "#455a64"], [16, 3, 2, 4, "#ffb300"], [13, 17, 9, 3, "#37474f"], [16, 11, 2, 2, "#263238"], [15, 12, 3, 3, "#f2c9a0"]] },
    ram: { name: "공성 수레", p: [[3, 19, 5, 5, "#37474f"], [4, 20, 3, 3, "#78909c"], [15, 19, 5, 5, "#37474f"], [16, 20, 3, 3, "#78909c"], [2, 9, 18, 11, "m"], [3, 3, 16, 7, "#a1887f"], [3, 5, 16, 1, "#795548"], [3, 8, 16, 1, "#795548"],
      [0, 13, 24, 5, "#8d6e63"], [0, 14, 24, 1, "#a1887f"], [19, 11, 5, 9, "#90a4ae"], [23, 12, 1, 2, "#cfd8dc"], [23, 17, 1, 2, "#cfd8dc"], [7, 10, 3, 3, "#ffeb3b"], [12, 10, 3, 3, "#ffeb3b"], [8, 11, 1, 1, "#d50000"], [13, 11, 1, 1, "#d50000"]] },
    bulwark: { name: "방패병", p: [...legs(6, 11, 19, "#455a64"), [5, 22, 5, 2, OUT], [10, 22, 5, 2, OUT], [5, 9, 10, 11, "m"], [4, 2, 10, 8, "#f2c9a0"], [3, 0, 12, 5, "#90a4ae"], [3, 4, 2, 4, "#90a4ae"], [6, 5, 5, 1, OUT], [7, 6, 1, 1, "#fff"], [10, 6, 1, 1, "#fff"],
      [13, 4, 10, 18, "#37474f"], [14, 5, 8, 16, "#78909c"], [14, 5, 8, 2, "#cfd8dc"], [17, 10, 2, 6, "#ffd54f"], [15, 12, 6, 2, "#ffd54f"], [13, 20, 10, 2, "#263238"]] },
    standard: { name: "깃발병", p: [...legs(6, 11, 19, "#5d4037"), [5, 22, 5, 2, OUT], [10, 22, 5, 2, OUT], [5, 10, 10, 9, "m"], [8, 10, 4, 9, "#ffd54f"], [4, 3, 10, 8, "#f2c9a0"], [3, 0, 12, 4, "#8d6e63"], [3, 3, 2, 4, "#8d6e63"], [6, 6, 1, 2, OUT], [10, 6, 1, 2, OUT], [7, 9, 3, 1, OUT],
      [15, 11, 3, 3, "#f2c9a0"], [17, 0, 1, 23, "#6d4c41"], [18, 1, 6, 7, "#d32f2f"], [18, 1, 6, 1, "#ff8a80"], [20, 3, 2, 2, "#ffd54f"]] },
    marksman: { name: "저격수", p: [...legs(6, 11, 19, "#33401f"), [5, 22, 5, 2, OUT], [10, 22, 5, 2, OUT], [4, 9, 11, 11, "m"], [4, 0, 11, 6, "m"], [3, 3, 3, 7, "m"], [6, 4, 7, 4, "#0b111c"], [10, 5, 2, 1, "#ff5252"], [7, 5, 1, 1, "#ff5252"], [9, 10, 3, 2, "#33401f"],
      [10, 12, 13, 2, "#37474f"], [15, 10, 4, 2, "#263238"], [16, 9, 2, 1, "#ff5252"], [9, 12, 3, 3, "#f2c9a0"], [21, 11, 2, 4, "#37474f"]] },
    king: { name: "대왕", p: [...legs(6, 15, 20), [2, 10, 5, 11, "#4a148c"], [5, 9, 14, 11, "m"], [7, 2, 11, 8, "#f2c9a0"], [7, 0, 2, 3, "#ffd600"], [11, 0, 3, 3, "#ffd600"], [16, 0, 2, 3, "#ffd600"], [7, 2, 11, 2, "#ffd600"],
      [11, 5, 2, 2, OUT], [15, 5, 2, 2, OUT], [10, 8, 8, 3, "#6d4c41"], [11, 12, 2, 8, "#ffd600"], [19, 7, 3, 12, "#90a4ae"], [18, 5, 5, 5, "#607d8b"]] },
    // ---- 상시 모집 신규 5명 ----
    // 최저격: 사막 위장복, 자주색 베레모, 선글라스, 문신 팔, 녹색 소음기 달린 저격총
    choi: { name: "베레모 저격수", p: [...legs(8, 13, 19, "#7a6a45"), [7, 22, 5, 2, OUT], [12, 22, 5, 2, OUT], [7, 10, 10, 9, "m"], [8, 12, 2, 2, "#9c8456"], [13, 15, 3, 2, "#9c8456"], [9, 17, 2, 1, "#a8915f"],
      [8, 3, 9, 7, "#e0b58f"], [7, 1, 10, 3, "#8e2340"], [6, 2, 4, 3, "#8e2340"], [8, 0, 7, 1, "#a8365a"], [15, 2, 1, 1, "#ffd54f"],
      [10, 5, 7, 2, OUT], [11, 5, 1, 1, "#90caf9"], [15, 5, 1, 1, "#90caf9"], [12, 8, 3, 1, "#8d5a40"],
      [6, 12, 4, 3, "#5d4037"], [10, 12, 12, 1, "#263238"], [14, 10, 5, 2, "#37474f"], [18, 10, 1, 2, "#4fc3f7"], [21, 11, 3, 3, "#6b8e23"], [22, 12, 2, 1, "#33401f"],
      [15, 13, 4, 2, "#e0b58f"], [16, 13, 1, 2, "#37474f"], [18, 13, 1, 1, "#37474f"]] },
    // 밤: 초록 모자와 금색 고글을 쓴 해골 폭탄병, 불붙은 폭탄을 듦
    bomber: { name: "해골 폭탄병", p: [[9, 19, 1, 3, "#ece6d6"], [14, 19, 1, 3, "#ece6d6"], [8, 22, 3, 1, "#ece6d6"], [13, 22, 3, 1, "#ece6d6"],
      [11, 11, 2, 8, "#ece6d6"], [8, 12, 8, 1, "#ece6d6"], [8, 14, 8, 1, "#ece6d6"], [9, 16, 6, 1, "#ece6d6"], [9, 18, 6, 1, "#ece6d6"],
      [7, 3, 10, 8, "#ece6d6"], [6, 0, 12, 4, "m"], [8, 0, 4, 1, "#81c784"], [16, 3, 4, 1, "m"],
      [9, 4, 4, 4, "#ffc107"], [13, 4, 4, 4, "#ffc107"], [10, 5, 2, 2, "#eceff1"], [14, 5, 2, 2, "#eceff1"], [11, 6, 1, 1, OUT], [15, 6, 1, 1, OUT],
      [10, 9, 6, 2, "#d7ccc8"], [11, 9, 1, 1, OUT], [13, 9, 1, 1, OUT], [15, 9, 1, 1, OUT],
      [16, 12, 7, 7, "#263238"], [17, 13, 2, 2, "#78909c"], [19, 10, 1, 2, "#8d6e63"], [20, 9, 1, 1, "#ffeb3b"], [19, 8, 1, 1, "#ff7043"], [14, 14, 3, 2, "#ece6d6"]] },
    // 기간제 보건선생: 창백한 가면 얼굴, 텅 빈 검은 눈과 입, 갈색 올림머리, 청진기, 핏자국
    nurse: { name: "괴물 보건선생", p: [...legs(8, 13, 19, "#cfd8dc"), [7, 22, 5, 2, "#eceff1"], [12, 22, 5, 2, "#eceff1"], [6, 10, 12, 10, "m"], [11, 12, 1, 8, "#a5cbbd"],
      [8, 2, 9, 9, "#e6efe9"], [7, 0, 11, 3, "#4e3b2a"], [6, 2, 2, 5, "#4e3b2a"], [3, 1, 4, 4, "#4e3b2a"],
      [13, 4, 3, 3, OUT], [9, 5, 2, 1, OUT], [11, 8, 5, 3, OUT], [12, 9, 3, 1, "#8e1b1b"], [9, 7, 2, 1, "#f8bbd0"],
      [9, 3, 2, 1, "#b71c1c"], [16, 8, 1, 2, "#b71c1c"], [8, 14, 1, 2, "#b71c1c"], [15, 17, 2, 1, "#b71c1c"],
      [9, 11, 1, 5, "#37474f"], [14, 11, 1, 4, "#37474f"], [13, 15, 2, 2, "#90a4ae"], [17, 4, 3, 6, "m"], [17, 2, 3, 2, "#e6efe9"]] },
    // 이대철: 조선 갑옷(붉은 술 투구, 털 장식, 비늘 갑옷, 붉은 소매·치마, 파란 허리띠), 총통을 듦
    joseon: { name: "조선 갑옷 사수", p: [[8, 22, 3, 2, OUT], [13, 22, 3, 2, OUT], [9, 20, 2, 2, "#3e2f1c"], [13, 20, 2, 2, "#3e2f1c"],
      [12, 0, 1, 2, "#e53935"], [11, 0, 1, 1, "#d32f2f"], [12, 2, 1, 1, "#ffd54f"], [9, 2, 7, 3, "#3a2d22"], [9, 4, 7, 1, "#ffd54f"],
      [9, 6, 7, 4, "#e0b58f"], [8, 5, 9, 1, "#b08a5a"], [8, 5, 1, 5, "#b08a5a"], [16, 5, 1, 5, "#b08a5a"], ...eyes(11, 7, 3), [11, 9, 4, 1, OUT],
      [6, 10, 12, 6, "#4a3427"], [7, 11, 1, 1, "#d4a017"], [9, 12, 1, 1, "#d4a017"], [11, 11, 1, 1, "#d4a017"], [13, 12, 1, 1, "#d4a017"], [15, 11, 1, 1, "#d4a017"], [8, 14, 1, 1, "#d4a017"], [12, 14, 1, 1, "#d4a017"], [16, 14, 1, 1, "#d4a017"],
      [4, 10, 3, 5, "m"], [4, 15, 3, 1, "#b08a5a"], [6, 16, 12, 2, "#283593"], [15, 17, 2, 4, "#283593"],
      [7, 18, 8, 3, "m"], [8, 19, 1, 1, "#ffd54f"], [11, 19, 1, 1, "#ffd54f"], [7, 21, 8, 1, "#b08a5a"],
      [13, 12, 10, 2, "#8d6e3f"], [21, 11, 3, 4, "#6d4c2a"], [16, 12, 1, 2, "#c9a227"], [19, 12, 1, 2, "#c9a227"], [14, 13, 2, 2, "#e0b58f"], [16, 10, 3, 2, "m"]] },
    // DJ한선월: 묶은 흑갈색 머리(네온 브릿지), 밝은 미소, 크림 가디건, 네온 헤드폰, 반짝이는 디제잉 장비
    dj: { name: "네온 DJ", p: [...legs(8, 13, 19, "#263238"), [7, 22, 5, 2, "m"], [12, 22, 5, 2, "m"], [7, 10, 10, 9, "#f3e3c8"], [11, 10, 3, 3, "#b3c7d6"], [10, 13, 1, 1, "#fff"], [10, 16, 1, 1, "#fff"],
      [3, 4, 4, 8, "#2b1d16"], [4, 5, 1, 6, "m"], [8, 2, 9, 8, "#f6d9c6"], [7, 0, 11, 3, "#2b1d16"], [6, 2, 3, 8, "#2b1d16"], [8, 0, 9, 1, "#4a3428"], [6, 0, 2, 3, "#e0e0e0"], [5, 3, 4, 5, "#e0e0e0"], [6, 4, 2, 3, "m"],
      [11, 6, 2, 1, OUT], [14, 6, 2, 1, OUT], [10, 7, 1, 1, "#f48fb1"], [16, 7, 1, 1, "#f48fb1"], [12, 8, 4, 1, "#fff"], [12, 9, 4, 1, "#c2185b"],
      [14, 15, 10, 4, "#cfd8dc"], [14, 15, 10, 1, "m"], [15, 14, 4, 1, "#263238"], [20, 14, 3, 1, "#263238"], [16, 17, 1, 1, "#e040fb"], [18, 17, 1, 1, "m"], [20, 17, 1, 1, "#76ff03"], [22, 17, 1, 1, "#e040fb"], [15, 12, 2, 3, "#f6d9c6"]] },
  };


  // ---- 시리즈 캐릭터 도트 (임시 그림: 사람·로봇·외계인 틀에 특징을 얹음. 진짜 그림은 편집기에서 올리면 우선) ----
  // 사람 틀: build(normal|big|thin|small), hair(short|long|bald|afro|bun), hat 색, glasses, extra=덧그림
  const person = (o = {}) => {
    const skin = o.skin || "#f1d0b0", hair = o.hair || "#15131a", bottom = o.bottom || "#37474f", big = o.build === "big", thin = o.build === "thin";
    const bx = big ? 5 : thin ? 8 : 7, bw = big ? 14 : thin ? 8 : 10, hx = 8;
    const p = [...legs(thin ? 9 : 8, thin ? 13 : 13, 19, o.legs || bottom), [7, 22, 5, 2, o.shoes || OUT], [12, 22, 5, 2, o.shoes || OUT],
      [bx, 10, bw, 9, o.top || "m"], [hx, 2, 9, 8, skin]];
    if (o.hair !== "none") {
      if (o.style === "afro") p.push([5, 0, 15, 5, hair], [5, 3, 3, 4, hair]);
      else if (o.style === "bald") p.push([8, 1, 9, 2, skin]);
      else p.push([7, 0, 11, 4, hair], [7, 3, 2, 4, hair]);
      if (o.style === "long") p.push([6, 3, 3, 12, hair], [16, 3, 2, 8, hair]);
      if (o.style === "bun") p.push([10, -1, 5, 3, hair]);
    }
    if (o.hat) p.push([6, 0, 13, 3, o.hat], [16, 2, 5, 1, o.hat]);
    p.push(...eyes(11, 6, 3), [12, 9, 3, 1, "#b0645c"]);
    if (o.glasses) p.push([10, 5, 3, 1, OUT], [14, 5, 3, 1, OUT], [13, 6, 1, 1, OUT], [10, 7, 3, 1, o.glasses === true ? "#80cbc4" : o.glasses]);
    p.push([bx + bw, 12, 3, 4, skin], [bx - 3, 12, 3, 5, o.sleeve || o.top || "m"], [bx - 3, 16, 3, 2, skin]);
    p.push(...(o.extra || []));
    return o.build === "small" ? p.map(([x, y, w, h, c]) => [x, y + 3, w, h, c]) : p;
  };
  // 로봇 틀
  const bot = (o = {}) => [[4, 19, 16, 4, "#37474f"], [5, 20, 3, 2, "#78909c"], [10, 20, 3, 2, "#78909c"], [15, 20, 3, 2, "#78909c"], [5, 7, 14, 12, "m"], [6, 8, 12, 2, "#ffffff55"],
    [8, 1, 8, 6, o.head || "#cfd8dc"], [10, 3, 2, 2, "#ffeb3b"], [13, 3, 2, 2, "#ffeb3b"], [11, 0, 2, 2, o.lamp || "#ff5252"], ...(o.extra || [])];
  const stripe = (x, y, w, h, a, b) => { const r = []; for (let i = 0; i < w; i += 3) r.push([x + i, y, Math.min(3, w - i), h, i / 3 % 2 ? a : b]); return r; };
  Object.assign(SPRITES, {
    univ1: { name: "책상 수호자", p: person({ hair: "#15131a", glasses: "#263238", top: "m", extra: [[7, 13, 10, 1, "#fff"], [15, 6, 8, 14, "#8d6e63"], [16, 7, 6, 12, "#a1887f"], [17, 10, 4, 1, "#6d4c41"], [17, 14, 4, 1, "#6d4c41"]] }) },
    univ2: { name: "꾀죄죄한 학생", p: person({ hair: "#4e342e", skin: "#e0b890", top: "m", bottom: "#546e7a", extra: [[5, 1, 2, 3, "#4e342e"], [17, 1, 1, 19, "#bdbdbd"], [16, 0, 6, 4, "#2e5d3a"], [11, 12, 2, 2, "#8d7b68"]] }) },
    univ3: { name: "실험실 연구원", p: person({ hair: "#6d4c41", top: "#fafafa", glasses: "#80deea", extra: [[11, 10, 2, 8, "m"], [17, 9, 4, 5, "#76ff03"], [18, 8, 2, 2, "#cfd8dc"], [19, 4, 1, 4, "#b0bec5"]] }) },
    univ4: { name: "육상부 에이스", p: person({ build: "big", hair: "#15131a", top: "m", bottom: "#1565c0", legs: "#e0ac84", skin: "#e0ac84", extra: [[7, 2, 11, 1, "#e53935"], [7, 12, 3, 2, "#fff"], [16, 12, 2, 2, "#e53935"]] }) },
    univ5: { name: "학생회장", p: person({ hair: "#5d4037", style: "long", top: "m", extra: [[13, 12, 3, 2, "#e53935"], [4, 12, 3, 2, "#fff"], [17, 11, 5, 7, "#fff8e1"], [18, 12, 3, 1, "#90a4ae"]] }) },
    univ6: { name: "시험 감독관", p: person({ hair: "#212121", glasses: true, top: "m", extra: [[11, 10, 2, 7, "#fff"], [12, 11, 1, 6, "#c62828"], [17, 11, 5, 6, "#eceff1"], [18, 12, 3, 1, "#455a64"], [4, 13, 2, 2, "#ffd54f"]] }) },
    univ7: { name: "방송 교수", p: person({ hair: "#cfd8dc", style: "bun", top: "m", glasses: "#ffd54f", extra: [[16, 9, 6, 6, "#eceff1"], [21, 8, 2, 8, "#cfd8dc"], [18, 10, 2, 4, "#455a64"], [12, 0, 1, 1, "#ff5252"]] }) },
    ent1: { name: "무대 댄서", p: person({ hair: "#e91e63", style: "long", top: "m", bottom: "#f8bbd0", extra: [[17, 11, 2, 6, "#b0bec5"], [16, 9, 4, 3, "#455a64"], [9, 3, 7, 1, "#ffeb3b"], [8, 12, 2, 2, "#fff59d"]] }) },
    ent2: { name: "소주병 사내", p: person({ build: "small", hair: "#15131a", glasses: "#263238", top: "m", extra: [[17, 11, 3, 7, "#1e88e5"], [18, 9, 1, 3, "#1e88e5"], [18, 12, 1, 3, "#bbdefb"], [11, 10, 2, 2, "#fff"]] }) },
    ent3: { name: "행동대장", p: person({ build: "big", hair: "#3e2723", style: "long", top: "m", bottom: "#212121", sleeve: "m" }) },
    ent4: { name: "일진 힙합", p: person({ build: "thin", hair: "#15131a", top: "m", bottom: "#212121", hat: "#212121", extra: [[9, 11, 6, 1, "#ffd54f"], [10, 12, 1, 2, "#ffd54f"], [8, 10, 8, 3, "#607d8b"]] }) },
    ent5: { name: "후드 아이돌", p: person({ hair: "#15131a", top: "m", hat: "#212121", extra: [[7, 10, 10, 2, "#9e9e9e"], [11, 12, 2, 5, "#bdbdbd"], [17, 10, 3, 2, "#fff59d"]] }) },
    ent6: { name: "뿔테 방송인", p: person({ hair: "#15131a", top: "m", glasses: "#000", extra: [[11, 10, 2, 7, "#fff"], [17, 12, 5, 3, "#66bb6a"], [18, 13, 3, 1, "#1b5e20"], [10, 5, 7, 1, OUT]] }) },
    ent7: { name: "난닝구 수장", p: person({ build: "small", hair: "#2b2118", top: "m", sleeve: "#f1d0b0", extra: [[8, 12, 2, 2, "#f1d0b0"], [14, 12, 2, 2, "#f1d0b0"], [17, 11, 2, 7, "#b0bec5"], [16, 9, 4, 3, "#455a64"], [18, 8, 2, 1, "#ffd54f"]] }) },
    pol1: { name: "바리케이트봇", p: bot({ head: "#eceff1", extra: [[1, 12, 22, 6, "#fff"], ...stripe(1, 12, 22, 6, "#ff6f00", "#fff"), [1, 18, 2, 4, "#455a64"], [21, 18, 2, 4, "#455a64"], [11, 0, 2, 2, "#ff1744"]] }) },
    pol2: { name: "탐정", p: person({ hair: "#4e342e", top: "m", hat: "#8d6e63", extra: [[7, 10, 10, 1, "#a1887f"], [11, 10, 2, 8, "#6d4c41"], [17, 11, 4, 4, "#80deea"], [20, 10, 1, 1, "#fff"], [17, 15, 1, 4, "#5d4037"]] }) },
    pol3: { name: "사이렌 요원", p: person({ hair: "#4fc3f7", style: "long", top: "m", extra: [[10, -1, 5, 2, "#ff1744"], [11, 0, 3, 1, "#ff8a80"], [2, 12, 3, 6, "#4fc3f7"], [18, 3, 3, 3, "#ffee58"], [12, 13, 2, 2, "#ffee58"]] }) },
    pol4: { name: "순찰 라이더", p: person({ hair: "none", top: "m", hat: "#263238", extra: [[8, 3, 9, 4, "#263238"], [9, 5, 7, 2, "#4dd0e1"], [1, 19, 7, 5, OUT], [16, 19, 7, 5, OUT], [2, 20, 5, 3, "#9e9e9e"], [17, 20, 5, 3, "#9e9e9e"], [3, 17, 18, 2, "#ff1744"], [4, 12, 5, 2, "#ffeb3b"]] }) },
    pol5: { name: "여성 지휘관", p: person({ hair: "#3e2723", style: "bun", top: "m", hat: "#1a237e", extra: [[13, 12, 3, 3, "#ffd54f"], [9, 10, 6, 1, "#fff"], [17, 12, 4, 3, "#455a64"]] }) },
    pol6: { name: "교통 담당", p: person({ hair: "#15131a", top: "m", hat: "#f5f5f5", extra: [[7, 10, 2, 9, "#ffeb3b"], [15, 10, 2, 9, "#ffeb3b"], [17, 5, 3, 13, "#ff6f00"], [17, 5, 3, 2, "#fff"], [17, 9, 3, 2, "#fff"]] }) },
    pol7: { name: "끝판왕 경찰", p: person({ build: "big", hair: "#9e9e9e", top: "m", hat: "#1a237e", glasses: "#000", extra: [[14, 12, 3, 2, "#ffd54f"], [10, 10, 4, 1, "#ffd54f"], [17, 11, 5, 3, "#263238"], [20, 9, 2, 2, "#ff1744"]] }) },
    space1: { name: "중력 탐사봇", p: bot({ head: "#b2dfdb", extra: [[2, 8, 3, 11, "#546e7a"], [19, 8, 3, 11, "#546e7a"], [9, -1, 6, 5, "#f1d0b0"], [8, -1, 2, 3, "#ff80ab"], [14, -1, 2, 3, "#ff80ab"], [10, 1, 1, 1, OUT], [13, 1, 1, 1, OUT]] }) },
    space2: { name: "다리 여덟 외계인", p: [[5, 1, 13, 10, "#9ccc65"], [4, 4, 2, 5, "#9ccc65"], [7, 5, 4, 5, "#111"], [12, 5, 4, 5, "#111"], [8, 6, 1, 1, "#fff"], [13, 6, 1, 1, "#fff"], [8, 11, 8, 6, "m"], [0, 14, 2, 8, "#9ccc65"], [3, 16, 2, 6, "#9ccc65"], [6, 17, 2, 6, "#9ccc65"], [9, 17, 2, 6, "#9ccc65"], [13, 17, 2, 6, "#9ccc65"], [16, 17, 2, 6, "#9ccc65"], [19, 16, 2, 6, "#9ccc65"], [22, 14, 2, 8, "#9ccc65"], [14, 12, 9, 2, "#37474f"], [20, 11, 3, 4, "#00e5ff"]] },
    space3: { name: "외계생물학자", p: person({ hair: "#6d4c41", top: "#f5f5f5", glasses: "#76ff03", extra: [[17, 9, 4, 6, "#ce93d8"], [18, 8, 2, 2, "#cfd8dc"], [11, 10, 2, 8, "m"], [18, 11, 2, 2, "#e1bee7"]] }) },
    space4: { name: "드론 탐험가", p: person({ skin: "#6b4226", hair: "#15131a", style: "afro", top: "m", extra: [[7, 10, 10, 2, "#ffb300"], [7, 12, 10, 1, "#e53935"], [17, 3, 5, 3, "#90a4ae"], [18, 2, 3, 1, "#ff5252"], [1, 5, 4, 2, "#90a4ae"], [20, 9, 3, 2, "#90a4ae"]] }) },
    space5: { name: "수리 로봇", p: bot({ head: "#ffe082", extra: [[17, 10, 2, 9, "#90a4ae"], [16, 8, 5, 3, "#ffd54f"], [5, 12, 4, 2, "#e53935"], [9, 12, 3, 2, "#43a047"]] }) },
    space6: { name: "운석 기술자", p: person({ hair: "none", top: "m", hat: "#8d6e63", extra: [[8, 3, 9, 3, "#ff8a65"], [16, 0, 7, 7, "#8d6e63"], [17, 1, 3, 2, "#a1887f"], [20, 4, 2, 2, "#5d4037"], [17, 7, 2, 1, "#ff6f00"]] }) },
    space7: { name: "차원 이동자", p: person({ hair: "#7c4dff", top: "m", extra: [[8, 3, 9, 4, "#e8eaf6"], [9, 5, 7, 2, "#7c4dff"], [16, 5, 7, 1, "#b388ff"], [16, 13, 7, 1, "#b388ff"], [16, 5, 1, 9, "#b388ff"], [22, 5, 1, 9, "#b388ff"], [18, 8, 3, 3, "#ea80fc"], [11, 10, 2, 8, "#b388ff"]] }) },
  });

  // 24x24 도트: 큰 면마다 빛이 위왼쪽에서 오는 단계 음영(밝은 쪽은 따뜻하게, 어두운 쪽은 남보라로) + 주변 색을 머금은 1px 외곽선
  const rgb = h => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map(c => c + c).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const mixc = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));
  const LIGHT = [255, 240, 200], SHADE = [22, 38, 72], INK = [11, 17, 28];
  const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  function sprite(key, color) {
    const k = key + color;
    if (cache[k]) return cache[k];
    const def = SPRITES[key] || SPRITES.buddy;
    const c = canvas(26, 26), g = c.getContext("2d");
    for (const [x, y, w, h, col] of def.p) {
      const base = col === "m" ? color : col;
      g.fillStyle = base; g.fillRect(x + 1, y + 1, w, h);
      // 반투명·어두운 표식·작은 조각은 그대로 둠
      if (w < 4 || h < 4 || base.length > 7) continue;
      const rc = rgb(base);
      if (rc[0] * .3 + rc[1] * .6 + rc[2] * .1 < 55) continue;
      g.fillStyle = css(mixc(rc, LIGHT, .24)); g.fillRect(x + 1, y + 1, w - 1, 1); g.fillRect(x + 1, y + 2, 1, h - 2);
      g.fillStyle = css(mixc(rc, SHADE, .3)); g.fillRect(x + 2, y + h, w - 1, 1); g.fillRect(x + w, y + 1, 1, h - 1);
    }
    const img = g.getImageData(0, 0, 26, 26), a = img.data.slice();
    const at = (x, y) => (y * 26 + x) * 4;
    const solid = (x, y) => x >= 0 && x < 26 && y >= 0 && y < 26 && a[at(x, y) + 3] > 0;
    for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) {
      if (solid(x, y)) continue;
      // 이웃 색을 어둡게 섞은 외곽선. 발밑·몸 아래는 가장 짙게
      const n = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([dx, dy]) => solid(x + dx, y + dy));
      if (!n) continue;
      const i = at(x + n[0], y + n[1]), under = n[1] === -1;
      img.data.set([...mixc([a[i], a[i + 1], a[i + 2]], INK, under ? 1 : .82), 255], at(x, y));
    }
    g.putImageData(img, 0, 0);
    return cache[k] = c;
  }
  // 피격 반짝임·정지 표현용 단색 실루엣
  function tint(src, color) {
    const c = canvas(src.width, src.height), g = c.getContext("2d");
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-atop"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // ---- 배경 ----
  const BACKGROUNDS = {
    yard:   { name: "앞마당", sky: ["#8fd3ff", "#b6e3ff", "#dff4ff"], far: "#8cc084", mid: "fence", ground: "#6ab04c", edge: "#8bd05f", dirt: "#8d6e4a" },
    alley:  { name: "뒷골목", sky: ["#f6a77a", "#f9c08d", "#fddcae"], far: "#8a6f8f", mid: "city", ground: "#8d8d99", edge: "#b0b0bd", dirt: "#55525f" },
    swamp:  { name: "늪지대", sky: ["#4d6660", "#5f7a70", "#7b9684"], far: "#34483f", mid: "reeds", ground: "#4b6b3c", edge: "#6d8f4a", dirt: "#3a3a2a", pool: "#35524f" },
    house:  { name: "폐가",   sky: ["#2b2745", "#3d355c", "#574a75"], far: "#241f38", mid: "ruins", ground: "#5f564f", edge: "#7c7168", dirt: "#38302c", moon: "#e8e6c8" },
    castle: { name: "대왕의 성", sky: ["#7a2f45", "#a8474c", "#d9795a"], far: "#4a2438", mid: "castle", ground: "#77717f", edge: "#9a93a3", dirt: "#3f3a49" },
    cave:   { name: "진화의 동굴", sky: ["#1d1830", "#282040", "#342a52"], far: "#171226", mid: "crystal", ground: "#4d4466", edge: "#6d6190", dirt: "#2a2340" },
  };
  // 그림 파일 배경 (게임/bg). gy = 그림에서 땅(발 닿는 곳)의 높이 비율, zoom = 1보다 작을수록 멀리서 본 듯 작게 (남는 위쪽은 하늘색으로 채움)
  const PHOTO = {
    meadow: ["잔디 들판", .81, .85], street: ["도시 거리", .83, .85], marsh: ["안개 늪", .85, .9], manor: ["달밤 저택", .9, .7], fort: ["성벽 요새", .895, .7],
    crystal: ["수정 동굴", .92, .85], factory: ["밤의 공장", .88, .75], desert: ["사막", .857, .9], moon: ["달 기지", .77, .8], temple: ["벚꽃 궁궐", .835, .7],
    school: ["학교 운동장", .85, .85], beach: ["여름 해변", .85, .85], sunset: ["석양 해안", .85, .85], autumn: ["단풍 산길", .85, .85], sakura: ["벚꽃 강변", .85, .85],
    snow: ["설산", .85, .85], aurora: ["오로라 설원", .85, .85], blizzard: ["눈보라 고개", .85, .85], volcano: ["화산 지대", .85, .85], nightdesert: ["사막 달밤", .85, .85],
    sandstorm: ["모래 폭풍", .85, .85], jungle: ["반딧불 정글", .85, .85], bamboo: ["대나무 숲", .85, .85], grave: ["한밤의 묘지", .85, .85], festival: ["야시장 축제", .85, .85],
    neon: ["네온 시티", .85, .85], rain: ["비 오는 골목", .85, .85], reef: ["바닷속 산호초", .85, .85], alien: ["외계 행성", .85, .85], windmill: ["풍차 언덕", .85, .85]
  };
  for (const [k, [name, gy, zoom]] of Object.entries(PHOTO)) BACKGROUNDS["img_" + k] = { name, img: `bg/${k}.webp`, gy, zoom, tone: "#5a6a8a" };
  const pics = {};
  let notify = null, timer = 0;
  function picture(src) {
    if (pics[src]) return pics[src];
    const im = pics[src] = new Image();
    // 늦게 도착한 그림은 화면을 다시 그리게 알림
    im.onload = () => { clearTimeout(timer); timer = setTimeout(() => notify?.(), 80); };
    im.src = src;
    return im;
  }
  // 그림의 땅을 feet(발 높이)에 맞춰 g(W×H)에 그림. 위·아래가 남으면 그림 가장자리 색으로 채움
  function fitPhoto(g, im, b, W, H, feet) {
    const iw = im.naturalWidth, ih = im.naturalHeight;
    const s = Math.max(feet / (b.gy * ih) * b.zoom, W / iw), x = (W - iw * s) / 2, y = feet - b.gy * ih * s;
    const edge = (sy, from, to) => { const c = canvas(8, 1); c.getContext("2d").drawImage(im, 0, sy, iw, 2, 0, 0, 8, 1); g.imageSmoothingEnabled = true; g.drawImage(c, 0, from, W, to - from); };
    if (y > 0) edge(0, 0, Math.ceil(y) + 1);
    if (y + ih * s < H) edge(ih - 2, Math.floor(y + ih * s) - 1, H);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(im, x, y, iw * s, ih * s);
  }
  function imageBackground(b, w, h, ground) {
    const im = picture(b.img);
    if (!im.complete || !im.naturalWidth) { const c = canvas(w, h), g = c.getContext("2d"); g.fillStyle = b.tone; g.fillRect(0, 0, w, h); return c; }   // 불러오는 동안 (저장 안 함)
    const k = `bg${b.img},${w},${h},${ground}`;
    if (cache[k]) return cache[k];
    const c = canvas(w, h);
    fitPhoto(c.getContext("2d"), im, b, w, h, ground + 4);
    return cache[k] = c;
  }
  // 전투 화면용: 그림 배경이면 선명하게(기기 해상도로) 그리는 함수를, 아니면 null
  function photo(key) {
    const b = BACKGROUNDS[key];
    if (!b?.img) return null;
    const im = picture(b.img);
    return im.complete && im.naturalWidth ? (g, W, H, feet) => fitPhoto(g, im, b, W, H, feet) : null;
  }
  // 고정된 모양이 나오도록 위치로 계산하는 가짜 난수
  const noise = n => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
  function background(key, w, h, ground) {
    const k = `bg${key},${w},${h}`;
    if (cache[k]) return cache[k];
    const b = BACKGROUNDS[key] || BACKGROUNDS.yard;
    if (b.img) return imageBackground(b, w, h, ground);
    const c = canvas(w, h), g = c.getContext("2d");
    const r = (x, y, wd, ht, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(wd), Math.round(ht)); };
    b.sky.forEach((col, i) => r(0, i * ground / 3, w, ground / 3 + 1, col));
    // 하늘 색 경계를 4x4 규칙 점무늬로 섞어 줄무늬 대신 부드러운 단계로
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let i = 1; i < b.sky.length; i++) {
      const y0 = Math.round(i * ground / 3) - 4;
      for (let y = 0; y < 8; y++) for (let x = 0; x < w; x++) if ((y + .5) / 8 * 16 > BAYER[(y % 4) * 4 + x % 4]) r(x, y0 + y, 1, 1, b.sky[i]);
    }
    if (b.moon) { r(w * .68, 14, 12, 16, b.moon); r(w * .68 - 2, 16, 16, 12, b.moon); }
    if (b.mid === "fence" || b.mid === "city") for (let i = 0; i < w / 90 + 1; i++) { const x = i * 90 + noise(i) * 40, y = 10 + noise(i + 9) * 25; r(x, y, 28, 6, "#ffffffbb"); r(x + 6, y - 4, 14, 4, "#ffffffbb"); }
    // 원경: 계단형 언덕
    for (let x = 0; x < w; x += 4) { const y = ground - 38 - Math.sin(x / 47) * 10 - Math.sin(x / 19) * 5; r(x, Math.round(y / 2) * 2, 4, ground - y + 2, b.far); }
    // 중경 장식
    for (let i = 0, x = 4; x < w; i++) {
      const n = noise(i + 1);
      if (b.mid === "fence") {
        if (i % 3 === 0) { r(x + 8, ground - 30, 5, 30, "#7a5230"); r(x, ground - 48, 21, 20, "#4f9a46"); r(x + 4, ground - 54, 13, 6, "#4f9a46"); r(x + 3, ground - 44, 6, 5, "#6fbb58"); }
        for (let j = 0; j < 4; j++) { r(x + 24 + j * 8, ground - 14, 4, 14, "#d9b382"); r(x + 25 + j * 8, ground - 16, 2, 2, "#d9b382"); }
        r(x + 22, ground - 10, 34, 2, "#b98d5c"); x += 60;
      } else if (b.mid === "city" || b.mid === "ruins") {
        const ht = 34 + n * 34, bw = 28 + noise(i + 5) * 18, col = b.mid === "city" ? ["#6d5a78", "#7d6270", "#5c5470"][i % 3] : "#3f3750";
        r(x, ground - ht, bw, ht, col); r(x - 2, ground - ht, bw + 4, 3, "#2f2a40");
        if (b.mid === "ruins") for (let j = 0; j < 5; j++) r(x + j * bw / 10, ground - ht - 10 + j * 2, bw - j * bw / 5, 2, "#2a2438");
        for (let wy = ground - ht + 7; wy < ground - 10; wy += 11) for (let wx = x + 4; wx < x + bw - 6; wx += 10) r(wx, wy, 4, 5, noise(wx * wy) > (b.mid === "city" ? .6 : .9) ? "#ffe082" : "#2f2a40");
        x += bw + 6 + (b.mid === "ruins" ? 22 : 0);
      } else if (b.mid === "reeds") {
        if (i % 3 === 0) { r(x + 8, ground - 44, 4, 44, "#2c3a2e"); r(x, ground - 34, 10, 3, "#2c3a2e"); r(x + 12, ground - 40, 9, 3, "#2c3a2e"); }
        for (let j = 0; j < 4; j++) { const ht = 8 + noise(i * 7 + j) * 12; r(x + 22 + j * 5, ground - ht, 2, ht, "#77905a"); r(x + 21 + j * 5, ground - ht - 4, 4, 5, "#7a5a3a"); }
        x += 52;
      } else if (b.mid === "castle") {
        r(x, ground - 34, 46, 34, "#6b4a5e"); for (let j = 0; j < 4; j++) r(x + j * 12, ground - 40, 8, 6, "#6b4a5e");
        if (i % 2 === 0) { r(x + 14, ground - 66, 18, 32, "#7d5a6c"); for (let j = 0; j < 3; j++) r(x + 14 + j * 7, ground - 71, 4, 5, "#7d5a6c"); r(x + 21, ground - 58, 4, 8, "#ffd180"); r(x + 22, ground - 82, 1, 11, OUT); r(x + 23, ground - 82, 9, 6, "#e53935"); }
        for (let j = 0; j < 3; j++) r(x + 4 + j * 15, ground - 20 - (j % 2) * 8, 8, 2, "#533849");
        x += 46;
      } else {
        const ht = 10 + n * 22, col = i % 2 ? "#5ee7d8" : "#c58cff";
        r(x, ground - ht, 6, ht, col); r(x + 1, ground - ht - 4, 4, 4, col); r(x + 7, ground - ht * .6, 4, ht * .6, col); r(x + 1, ground - ht + 2, 2, ht - 4, "#ffffff88");
        r(x + 14, 0, 8 + n * 6, 8 + noise(i + 3) * 22, "#120e1f"); r(x + 16, 8 + noise(i + 3) * 22, 4, 6, "#120e1f");
        x += 38;
      }
    }
    // 지면(전투 공간)과 아래 지형
    r(0, ground, w, 12, b.ground); r(0, ground, w, 2, b.edge); r(0, ground - 1, w, 1, OUT);
    r(0, ground + 12, w, h - ground - 12, b.dirt); r(0, ground + 12, w, 2, "#00000044");
    for (let i = 0; i < w / 6; i++) { r(noise(i) * w, ground + 3 + noise(i + 50) * 7, 3, 1, b.edge); r(noise(i + 20) * w, ground + 16 + noise(i + 70) * Math.max(1, h - ground - 20), 3, 2, "#00000038"); }
    if (b.pool) for (let i = 0; i < w / 80; i++) { const x = i * 80 + noise(i) * 40; r(x, ground + 5, 26, 5, b.pool); r(x + 4, ground + 6, 8, 1, "#8fb7a8"); }
    return cache[k] = c;
  }

  // ---- 기지 (44x64) ----
  function base(enemy) {
    const k = "base" + enemy;
    if (cache[k]) return cache[k];
    const c = canvas(44, 64), g = c.getContext("2d");
    const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const box = (x, y, w, h, col) => { r(x - 1, y - 1, w + 2, h + 2, OUT); r(x, y, w, h, col); r(x + w - 3, y, 3, h, "#00000040"); r(x, y, 2, h, "#ffffff30"); };
    if (enemy) {
      for (const x of [3, 17, 31]) box(x, 15, 10, 9, "#a9343a");
      box(4, 24, 36, 39, "#c0444a"); box(13, 8, 18, 18, "#a9343a");
      r(16, 13, 4, 3, "#ffeb3b"); r(24, 13, 4, 3, "#ffeb3b"); r(21, 1, 1, 7, OUT); r(22, 1, 9, 5, "#3a1c2c");
      box(14, 44, 16, 19, "#3a1c2c"); for (let x = 16; x < 30; x += 4) r(x, 44, 1, 19, "#8a8a99");
      for (const [x, y] of [[8, 30], [30, 30], [19, 35], [7, 46], [33, 50]]) r(x, y, 5, 2, "#8c2a35");
    } else {
      box(5, 26, 34, 37, "#d9e2ef"); box(2, 20, 10, 43, "#4d7fd1"); box(32, 20, 10, 43, "#4d7fd1");
      for (const x of [2, 32]) { box(x + 2, 13, 6, 6, "#2d5ba8"); r(x + 4, 9, 2, 4, "#2d5ba8"); r(x + 3, 30, 4, 7, "#ffe082"); }
      box(13, 16, 18, 12, "#4d7fd1"); r(21, 3, 1, 13, OUT); r(22, 3, 11, 7, "#42a5f5"); r(25, 5, 3, 3, "#fff");
      box(15, 46, 14, 17, "#8d5a33"); r(26, 54, 2, 2, "#ffd54f"); r(19, 32, 6, 8, "#4d7fd1"); r(21, 34, 2, 4, "#fff");
    }
    return cache[k] = c;
  }

  // ---- 아이콘 (8x8) ----
  const ICONS = {
    coin: ["#ffd54f", "..XXXX..", ".XXXXXX.", "XXX..XXX", "XX.XXXXX", "XX.XXXXX", "XXX..XXX", ".XXXXXX.", "..XXXX.."],
    people: ["#bbdefb", "..XX....", "..XX.XX.", ".....XX.", ".XXXX...", "XXXXXXXX", "XXXXXXXX", "XX.X.XXX", "........"],
    pause: ["#ffffff", ".XX..XX.", ".XX..XX.", ".XX..XX.", ".XX..XX.", ".XX..XX.", ".XX..XX.", ".XX..XX.", ".XX..XX."],
    shock: ["#ffe082", "X..X....", ".X.XX...", "..XXXX..", "XXXXXXXX", "..XXXX..", ".X.XX...", "X..X....", "........"],
    zap: ["#fff176", "....XXX.", "...XXX..", "..XXX...", ".XXXXXX.", "...XXX..", "..XXX...", "..XX....", "..X....."],
    heal: ["#a5d6a7", "..XXXX..", "..XXXX..", "XXXXXXXX", "XXXXXXXX", "XXXXXXXX", "XXXXXXXX", "..XXXX..", "..XXXX.."],
    boost: ["#80deea", "X...X...", "XX..XX..", ".XX..XX.", "..XX..XX", "..XX..XX", ".XX..XX.", "XX..XX..", "X...X..."],
    skill: ["#ffab91", "...XX...", "...XX...", "XXXXXXXX", ".XXXXXX.", "..XXXX..", ".XXXXXX.", ".XX..XX.", "X......X"],
    stop: ["#ffeb3b", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX...", "...XX...", "..X..X..", ".X.XX.X.", "XXXXXXXX"],
    slow: ["#4fc3f7", "..XXXX..", "..XXXX..", "..XXXX..", "..XXXX..", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX..."],
    weaken: ["#ff8a65", "......X.", ".....XX.", "....XX..", "........", "X.X.....", ".X......", "X.X.....", "........"],
    gem: ["#4dd0e1", "..XXXX..", ".XXXXXX.", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX...", "........", "........"],
    star: ["#ffd54f", "...XX...", "...XX...", "XXXXXXXX", ".XXXXXX.", "..XXXX..", ".XX..XX.", "XX....XX", "........"],
    cube: ["#bcaaa4", "XXXXXXXX", "XXXXXXXX", "XX.XX.XX", "XXXXXXXX", "XXXXXXXX", "XX.XX.XX", "XXXXXXXX", "XXXXXXXX"],
    gear: ["#cfd8dc", "...XX...", "X.XXXX.X", ".XX..XX.", "XX....XX", "XX....XX", ".XX..XX.", "X.XXXX.X", "...XX..."],
    lock: ["#9e92b8", "..XXXX..", ".XX..XX.", ".XX..XX.", "XXXXXXXX", "XXXXXXXX", "XXX..XXX", "XXX..XXX", "XXXXXXXX"],
    disable: ["#e040fb", "XX....XX", "XXX..XXX", ".XXXXXX.", "..XXXX..", "..XXXX..", ".XXXXXX.", "XXX..XXX", "XX....XX"],
  };
  function icon(key) {
    const k = "icon" + key;
    if (cache[k]) return cache[k];
    const [col, ...rows] = ICONS[key] || ICONS.skill;
    const c = canvas(10, 10), g = c.getContext("2d");
    for (const [ox, oy, color] of [[0, 1, OUT], [2, 1, OUT], [1, 0, OUT], [1, 2, OUT], [1, 1, col]])
      rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "X") { g.fillStyle = color; g.fillRect(x + ox, y + oy, 1, 1); } }));
    return cache[k] = c;
  }

  // ---- 큰 메뉴 아이콘 (20x20, 여러 색): 칠하는 순서대로 [x, y, w, h, 색] 또는 [x0, y0, x1, y1, 굵기, 색] ----
  const BIG = {
    battle: [[3, 3, 14, 14, 2, "#eceff1"], [10, 14, 14, 10, 2, "#ffd54f"], [14, 14, 17, 17, 2, "#8d5a33"],
      [16, 3, 5, 14, 2, "#cfd8dc"], [6, 9, 10, 13, 2, "#ffd54f"], [5, 14, 2, 17, 2, "#8d5a33"], [3, 3, 8, 8, 1, "#ffffff"]],
    deck: [[1, 6, 8, 11, "#3f6fb0"], [5, 3, 8, 11, "#5b8fd6"], [9, 5, 9, 12, "#f5e6c8"], [12, 8, 3, 3, "#f2c9a0"], [11, 12, 5, 4, "#d34a4a"], [11, 7, 5, 1, "#3a2a20"]],
    gacha: [[6, 2, 8, 2, "#e5534b"], [4, 4, 12, 6, "#e5534b"], [4, 10, 12, 6, "#f5f5f5"], [6, 16, 8, 2, "#f5f5f5"], [4, 9, 12, 2, "#37474f"], [6, 5, 3, 2, "#ff9a94"], [12, 13, 3, 3, "#cfd8dc"], [16, 2, 2, 2, "#ffd54f"], [2, 14, 2, 2, "#ffd54f"]],
    grow: [[8, 2, 4, 2, "#66bb6a"], [6, 4, 8, 2, "#66bb6a"], [4, 6, 12, 2, "#66bb6a"], [8, 8, 4, 8, "#66bb6a"], [3, 16, 14, 3, "#ffd54f"], [9, 4, 2, 2, "#a5d6a7"], [9, 9, 1, 6, "#a5d6a7"]],
    codex: [[3, 3, 14, 15, "#8e4a3a"], [5, 4, 11, 13, "#f5e6c8"], [3, 3, 3, 15, "#6d3328"], [8, 7, 6, 1, "#a1887f"], [8, 10, 6, 1, "#a1887f"], [8, 13, 4, 1, "#a1887f"], [14, 3, 2, 6, "#e5534b"]],
  };
  function big(key) {
    const k = "big" + key;
    if (cache[k]) return cache[k];
    const c = canvas(20, 20), g = c.getContext("2d");
    for (const s of BIG[key]) {
      const seg = s.length === 6, col = s[s.length - 1];
      if (seg) {
        const [x0, y0, x1, y1, t] = s, n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (const [pad, color] of [[1, OUT], [0, col]]) for (let i = 0; i <= n; i++) { g.fillStyle = color; g.fillRect(Math.round(x0 + (x1 - x0) * i / n) - pad, Math.round(y0 + (y1 - y0) * i / n) - pad, t + pad * 2, t + pad * 2); }
      } else {
        const [x, y, w, h] = s;
        g.fillStyle = OUT; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = col; g.fillRect(x, y, w, h);
      }
    }
    return cache[k] = c;
  }

  // 캔버스를 <img> 로 (카드·버튼용)
  function img(source, className = "px") {
    const n = new Image();
    n.src = source.toDataURL(); n.className = className; n.alt = "";
    return n;
  }

  return { photo, set onLoad(fn) { notify = fn; }, SPRITES, BACKGROUNDS, sprite, tint, background, base, icon, big, img };
})();
