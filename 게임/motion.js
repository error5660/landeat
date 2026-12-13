// 캐릭터별 공격 모션 (그리기 전용). 준비 자세 a → 때리는 순간 b → 제자리.
// 자세 = [앞으로, 아래로(음수=위), 기울기(양수=앞으로), 가로 배율, 세로 배율]
const MOTION = (() => {
  const MOVES = {
    bite:   { a: [-3, 0, -.15, .9, 1.1],  b: [7, 0, .2, 1.2, .85] },     // 물기
    charge: { a: [-7, 0, -.25, 1, 1],     b: [12, 0, .35, 1.15, .9] },   // 돌진
    swing:  { a: [-2, -1, -.6, 1, 1],     b: [4, 0, .7, 1, 1] },         // 휘두르기
    stab:   { a: [-5, 0, 0, .85, 1],      b: [9, 0, .05, 1.3, .9] },     // 찌르기
    shoot:  { a: [2, 0, .12, 1, 1],       b: [-5, 0, -.25, .95, 1.05] }, // 사격 반동
    throw:  { a: [-4, -2, -.5, 1, 1.05],  b: [5, -3, .45, 1, 1] },       // 던지기
    slam:   { a: [0, -9, -.3, .9, 1.15],  b: [4, 0, .15, 1.3, .7] },     // 내려찍기
    stomp:  { a: [0, -4, -.12, 1, 1.2],   b: [2, 0, 0, 1.25, .75] },     // 쿵 밟기
    cast:   { a: [0, -2, 0, .8, 1.2],     b: [0, -5, 0, 1.2, 1.1] },     // 주문
    shout:  { a: [0, 0, -.1, .8, 1.15],   b: [1, 0, .05, 1.3, 1.15] },   // 음파
    spin:   { a: [-2, 0, -.3, 1, 1],      b: [3, -4, 0, 1, 1], spin: true },
    pounce: { a: [-3, 0, 0, 1.15, .75],   b: [9, -6, .3, .95, 1.1] },    // 덮치기
    peck:   { a: [-2, -5, -.35, 1, 1],    b: [6, 2, .6, 1, 1] },         // 쪼기
  };
  const GROUPS = {
    bite: "rat flytrap sprout imugi cinderdog voidmite wormking skydragon leviathan",
    charge: "dudu univ4 pol4 ijang camel boar ram tractor thunderbeast",
    swing: "locke univ2 univ6 ent4 pol6 haenyeo boss flagger mummy rabbit ferryman ashknight digger reaper ashlord",
    stab: "tupac nurse space5 medic shieldbearer crab scorpion whiteknight",
    shoot: "minchul choi daechul space2 space4 posu hunter gunner sniper icearcher",
    throw: "kimjang doraji bam univ3 ent2 ent6 space3 kkachi bungeo monkey snowman ballista imp",
    slam: "lais udej space1 kkaebi tteok golem kingx kraken yeti goblinlord elderwood lavaking",
    stomp: "univ1 ent3 pol1 frost jarlord drummer magmaman gatelord skywhale starcolossus",
    cast: "einstein univ5 pol2 pol5 pol7 space6 space7 jangdok yongyong chasa ghost witch jelly shaman pharaoh eclipse lantern priest spark wraith highpriest icequeen voidemperor",
    shout: "buzz dj univ7 ent1 ent7 pol3 jammer ufo cloudling voideye",
    spin: "son ent5 miho snowball gumiho scarecrow",
    pounce: "ttubi haechi slime frog twin twinling mole toadking blacktiger darkhaetae voidblob",
    peck: "prof crow magpiequeen vulture harpy gryphon",
  };
  const MAP = {};
  for (const [move, ids] of Object.entries(GROUPS)) for (const id of ids.split(" ")) MAP[id] = move;
  const REST = [0, 0, 0, 1, 1];
  const of = def => MOVES[MAP[def.id] || (def.attack === "far" ? "shoot" : def.attack === "area" ? "slam" : "bite")];
  // w: 준비 진행 0~1, p: 때린 뒤 진행 0~1 (둘 중 하나만)
  function pose(def, w, p) {
    const m = of(def), [from, to, k] = p === null ? [REST, m.a, w * w] : [m.b, REST, p * p];
    const [dx, dy, rot, kx, ky] = from.map((v, i) => v + (to[i] - v) * k);
    return { dx, dy, rot, kx, ky, turn: p !== null && m.spin ? p * Math.PI * 2 : 0 };
  }
  return { MOVES, MAP, pose };
})();
if (typeof module !== "undefined") module.exports = MOTION;
