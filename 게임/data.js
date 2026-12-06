// 게임 데이터 (모든 수치는 임시값. 나중에 편집기/Firestore가 이 형식 그대로 읽고 씀 — 순수 JSON만 사용)
// 거리: px(전장 길이 = field), 시간: 초
// 유닛 공통: id, name, color, hp, atk, range(사거리), interval(공격 주기), speed(px/초)
//   attack: "single" | "area"(대상 중심 splash 반경) | "far"(band:[최소,최대] 거리 구간 전부)
//   mez: [{type:"push"|"stop"|"slow"|"weaken"|"disable", chance:0~1, value:거리 또는 감소율, duration:초}]
// 캐릭터: grade(등급), start?(처음 보유), unlock?(그 스테이지 첫 클리어 보상. 지금은 아무도 안 씀), role, cost, cooldown(재생산), active?:{name,cooldown,mult(공격력 배수),radius}
// 적: bounty(처치 보상), immune:[메즈 type], boss?(치료 대상 제외), hidden?(도감에 안 나옴), desc·ability·look(도감 글)
//   특수 능력(있는 것만): split{into,count} 처치 시 분열 / burrow{every,time,speed,ready} 땅굴 이동 / heal{every,radius,count,rate} 치료
//   attack "shell"(band 구간 안 아군 밀집 지점에 splash 반경 포격, shell{delay} 조준 시간) / smash{every,mult,radius,push,delay} n번째 공격 대신 강타
// 진화 형태별 추가 효과: 캐릭터 forms:{2|3:{hpMult,atkMult,color,mez}} (없으면 config.evolution.forms 값)
// 스테이지 보상 reward:{xpMin~xp(경험치 재화, 이 사이 무작위), playerXp, gems?, mats?:{chance,count}(진화 재료)}, first:{gems...}(첫 클리어에만 추가)
//   config.repeat: 이미 클리어한 횟수가 늘수록 경험치 보상이 줄어듦
// 스테이지: mode("main" 메인 스토리=순서대로 | "explore" 지역 탐사 | "special" 특별 작전=자유), baseHp(적 기지), limit(동시에 살아있는 아군 수), waves:[{enemy,at,count,every,hpMult,atkMult}]
// 편집기에서 추가: size(그림 크기 배수), desc, image·sound(assets 문서 id), 스테이지 desc/difficulty/allyHp/first(첫 클리어 추가 보상), waves[].baseBelow(적 기지 %), config.sounds
// 그림: 캐릭터·적 sprite, 스테이지 bg (art.js 의 키). image 를 올리면 sprite 대신 사용
const GAME_DATA = {
  version: 2,
  config: {
    field: 1000,
    speed: 1.3,   // 전투 진행 속도 배수
    playerBase: { hp: 2000, hpPerLevel: 200 },          // 플레이어 레벨로만 증가
    wallet: { start: 50, max: 500, regen: 25, levels: 8, maxPerLevel: 250, regenPerLevel: 8, upCost: 120, upCostPerLevel: 120 },
    // 성장·진화 (수치는 임시값)
    growth: { maxLevel: 90, maxPlus: 30, plusRate: 0.2, cost: 50, costPerLevel: 10, segments: [{ upTo: 60, rate: 0.2 }, { upTo: 80, rate: 0.1 }, { upTo: 90, rate: 0.05 }] },
    evolution: { forms: { 2: { lv: 40, mats: 0, hpMult: 1.2, atkMult: 1.2 }, 3: { lv: 60, mats: 3, hpMult: 1.5, atkMult: 1.5 } } },
    player: { xpPerLevel: 100, xpPerCharLevel: 10, caps: [[1, 10], [30, 20], [100, 80], [120, 90]] },   // caps=[플레이어 레벨, 캐릭터 제한]
    repeat: { decay: 0.08, min: 0.3 },   // 같은 스테이지를 깬 횟수 × decay 만큼 경험치 보상이 줄어듦 (최소 min 배)
    // 가차: rates=등급별 확률(%), exchange=중복 1장 교환 경험치 (일반은 가차에 안 나옴)
    gacha: { cost: 100, rates: { 희귀: 59.7, 영웅: 25, 신화: 10, 전설: 5, 리텍: 0.3 },
      exchange: { 일반: 50, 고급: 100, 희귀: 200, 영웅: 500, 신화: 1000, 전설: 2000, 리텍: 5000 } },
    power: { max: { levels: 10, add: 50, cost: 200 }, regen: { levels: 10, add: 3, cost: 200 } },     // 비용 = cost × 다음 단계
  },
  baseSkills: [
    { id: "shock",  name: "충격파",    cooldown: 30, uses: 2, power: 150, range: 400 },   // power=밀리는 거리, 면역 무시
    { id: "zap",    name: "전기 방전", cooldown: 30, uses: 2, power: 250, range: 400 },   // power=피해
    { id: "heal",   name: "회복",      cooldown: 35, uses: 2, power: 300 },
    { id: "boost",  name: "가속 장치", cooldown: 40, uses: 1, power: 1.6, duration: 8 },  // power=이속·공속 배수
  ],
  characters: [
    { id: "prof", sprite: "scholar",    name: "교수님",            grade: "리텍", role: "특수형",   color: "#7e57c2", cost: 300, cooldown: 12, hp: 450,  atk: 120, range: 280, interval: 2.4, speed: 30, attack: "far", band: [100, 280], mez: [{ type: "disable", chance: 0.5, duration: 5 }], active: { name: "기말고사", cooldown: 20, mult: 2, radius: 250 }, forms: { 3: { mez: [{ type: "stop", chance: 0.2, duration: 1.5 }] } } },
    { id: "dudu", sprite: "hedgehog",    name: "고슴도치 두두",     grade: "일반", start: true, role: "고기방패", color: "#a1887f", cost: 50,  cooldown: 2,  hp: 220,  atk: 15,  range: 30,  interval: 1.2, speed: 50, attack: "single", mez: [], forms: { 3: { mez: [{ type: "push", chance: 0.2, value: 30 }] } } },
    { id: "lais", sprite: "shield",    name: "라이스트뤼고네스",  grade: "일반", role: "방어형",   color: "#546e7a", cost: 200, cooldown: 7,  hp: 1400, atk: 45,  range: 45,  interval: 1.8, speed: 28, attack: "area", splash: 50, mez: [{ type: "push", chance: 0.25, value: 60 }], forms: { 3: { mez: [{ type: "slow", chance: 0.3, value: 0.4, duration: 3 }] } } },
    { id: "einstein", sprite: "clock",name: "어인슈타인",        grade: "영웅", role: "메즈",     color: "#26c6da", cost: 250, cooldown: 10, hp: 380,  atk: 60,  range: 200, interval: 2.0, speed: 35, attack: "single", mez: [{ type: "stop", chance: 0.4, duration: 2 }], forms: { 3: { mez: [{ type: "slow", chance: 0.5, value: 0.5, duration: 3 }] } } },
    { id: "locke", sprite: "locke",   name: "로크",              grade: "희귀", role: "돌격형",   color: "#00897b", cost: 150, cooldown: 5,  hp: 500,  atk: 110, range: 40,  interval: 1.1, speed: 70, attack: "single", mez: [], forms: { 3: { mez: [{ type: "push", chance: 0.2, value: 40 }] } } },
    { id: "kimjang", sprite: "jang", name: "김장철",            grade: "희귀", role: "메즈",     color: "#546e7a", cost: 175, cooldown: 8,  hp: 420,  atk: 50,  range: 110, interval: 1.7, speed: 40, attack: "area", splash: 60, mez: [{ type: "slow", chance: 0.6, value: 0.5, duration: 4 }], forms: { 3: { mez: [{ type: "weaken", chance: 0.4, value: 0.3, duration: 4 }] } } },
    { id: "udej", sprite: "worker",    name: "우데조셉축스",      grade: "신화", role: "돌격형",   color: "#fb8c00", cost: 350, cooldown: 14, hp: 900,  atk: 220, range: 60,  interval: 2.2, speed: 45, attack: "area", splash: 70, mez: [], active: { name: "전력 돌파", cooldown: 18, mult: 3, radius: 120 }, forms: { 3: { mez: [{ type: "stop", chance: 0.2, duration: 1 }] } } },
    { id: "son", sprite: "striker",     name: "송훙민",            grade: "전설", role: "특수형",   color: "#42a5f5", cost: 225, cooldown: 9,  hp: 400,  atk: 130, range: 170, interval: 1.6, speed: 80, attack: "single", mez: [{ type: "push", chance: 0.3, value: 40 }], active: { name: "감아차기", cooldown: 15, mult: 4, radius: 60 }, forms: { 3: { mez: [{ type: "stop", chance: 0.2, duration: 1 }] } } },
    { id: "buzz", sprite: "speaker",    name: "버즈",              grade: "일반", role: "메즈",     color: "#fbc02d", cost: 125, cooldown: 6,  hp: 300,  atk: 40,  range: 140, interval: 1.4, speed: 55, attack: "single", mez: [{ type: "weaken", chance: 0.6, value: 0.4, duration: 5 }], forms: { 3: { mez: [{ type: "disable", chance: 0.3, duration: 3 }] } } },
    { id: "shin", sprite: "buddy",    name: "신태일",            grade: "일반", role: "고기방패", color: "#ec407a", cost: 100, cooldown: 4,  hp: 600,  atk: 25,  range: 35,  interval: 1.5, speed: 40, attack: "single", mez: [], forms: { 3: { mez: [{ type: "weaken", chance: 0.3, value: 0.3, duration: 3 }] } } },
  ],
  enemies: [
    { id: "slime", sprite: "slime",  name: "말랑이",   color: "#8bc34a", hp: 200,  atk: 20,  range: 30,  interval: 1.3, speed: 35, bounty: 25,  attack: "single", mez: [], immune: [],
      desc: "어디서나 볼 수 있는 젤리 몬스터. 약하고 느리지만 떼로 몰려온다.", ability: "특별한 능력 없음. 수로 밀어붙인다.", look: "연둣빛 반투명 몸에 반짝이는 하이라이트, 동그란 두 눈." },
    { id: "rat", sprite: "rat",    name: "들쥐",     color: "#9e9e9e", hp: 120,  atk: 25,  range: 30,  interval: 0.9, speed: 75, bounty: 20,  attack: "single", mez: [], immune: [],
      desc: "먹을 걸 찾아 쏜살같이 달려드는 쥐.", ability: "이동 속도가 매우 빠르고 공격 주기가 짧다. 체력은 낮다.", look: "회색 털, 분홍 귀와 꼬리, 작고 날쌘 몸." },
    { id: "crow", sprite: "crow",   name: "까마귀",   color: "#37474f", hp: 260,  atk: 45,  range: 150, interval: 1.8, speed: 40, bounty: 40,  attack: "single", mez: [], immune: [],
      desc: "높은 곳에서 노려보다 멀리서 쪼아대는 새.", ability: "사거리 150으로 아군 앞줄 너머를 공격한다.", look: "검푸른 깃털, 주황색 부리, 붉은 눈." },
    { id: "boar", sprite: "boar",   name: "멧돼지",   color: "#795548", hp: 650,  atk: 70,  range: 40,  interval: 1.6, speed: 50, bounty: 70,  attack: "single", mez: [{ type: "push", chance: 0.4, value: 50 }], immune: [],
      desc: "성질 급한 들짐승. 부딪히면 아군이 튕겨 나간다.", ability: "공격 시 40% 확률로 아군을 50만큼 밀친다.", look: "갈색 털, 갈기, 하얀 엄니가 삐져나온 큰 코." },
    { id: "frog", sprite: "toad",   name: "독두꺼비", color: "#689f38", hp: 450,  atk: 40,  range: 130, interval: 1.7, speed: 30, bounty: 60,  attack: "area", splash: 50, mez: [{ type: "slow", chance: 0.5, value: 0.5, duration: 4 }], immune: ["slow"],
      desc: "독 침을 뱉어 한꺼번에 느리게 만드는 두꺼비.", ability: "범위 공격, 50% 확률로 4초간 느려짐. 느려짐에는 면역.", look: "녹색 몸에 보라색 독 반점, 툭 튀어나온 눈." },
    { id: "golem", sprite: "golem", size: 1.6,  name: "돌덩이",   color: "#607d8b", hp: 2000, atk: 90,  range: 45,  interval: 2.4, speed: 18, bounty: 150, attack: "area", splash: 60, mez: [], immune: ["push"],
      desc: "느리지만 단단한 돌 거인.", ability: "체력이 높고 범위 공격을 한다. 밀치기에 면역.", look: "회색 바윗덩이 몸, 노랗게 빛나는 눈." },
    { id: "ghost", sprite: "ghost",  name: "유령",     color: "#b0bec5", hp: 500,  atk: 60,  range: 100, interval: 2.0, speed: 45, bounty: 80,  attack: "single", mez: [{ type: "stop", chance: 0.3, duration: 1.5 }], immune: ["stop"],
      desc: "폐가를 떠도는 한 맺힌 영혼.", ability: "30% 확률로 아군을 1.5초 멈춰 세운다. 정지에는 면역.", look: "창백한 천 조각 같은 몸, 뻥 뚫린 눈과 입." },
    { id: "witch", sprite: "witch",  name: "마녀",     color: "#8e24aa", hp: 550,  atk: 80,  range: 300, interval: 3.0, speed: 25, bounty: 110, attack: "far", band: [120, 300], mez: [{ type: "weaken", chance: 0.5, value: 0.4, duration: 5 }], immune: ["weaken"],
      desc: "멀리서 저주를 거는 마법사.", ability: "거리 120~300 구간의 아군을 전부 공격하고, 50% 확률로 공격력을 40% 깎는다. 약화에는 면역.", look: "보라색 옷과 뾰족한 모자, 노란 별이 달린 지팡이." },
    { id: "jammer", sprite: "jammer", name: "방해꾼",   color: "#ff7043", hp: 700,  atk: 55,  range: 80,  interval: 1.8, speed: 40, bounty: 100, attack: "single", mez: [{ type: "disable", chance: 0.5, duration: 4 }], immune: ["disable"],
      desc: "아군의 능력을 훼방 놓는 얄미운 녀석.", ability: "50% 확률로 아군의 능력(메즈)을 4초간 봉인한다. 불구에는 면역.", look: "빨간 안대와 회색 두건, 붉은 십자가 그려진 하얀 방패." },
    { id: "boss", sprite: "king", size: 1.6,   name: "대왕",     color: "#b71c1c", hp: 5000, atk: 220, range: 90,  interval: 3.0, speed: 20, bounty: 400, attack: "area", splash: 90, mez: [{ type: "push", chance: 0.5, value: 80 }], immune: ["push", "stop"], boss: true,
      desc: "성을 지배하는 우두머리.", ability: "강력한 범위 공격, 50% 확률로 80만큼 밀침. 밀치기·정지에 면역. 치료 대상이 아님.", look: "금관을 쓴 붉은 왕, 보라색 망토와 커다란 검." },
    { id: "twin", sprite: "twin", name: "쌍둥이 말랑이", color: "#9ccc65", hp: 420, atk: 18, range: 45, interval: 2.5, speed: 40.25, bounty: 40, attack: "single", mez: [], immune: [], split: { into: "twinling", count: 2 },
      desc: "몸 하나에 말랑이 둘이 붙어 있는 이상한 녀석. 쓰러뜨려도 끝이 아니다.", ability: "처치되면 그 자리에서 작은 말랑이 2마리로 분열한다. 분열체는 다시 분열하지 않는다. 범위 공격이 효율적이다.", look: "머리 둘 달린 연두색 젤리 덩어리." },
    { id: "twinling", sprite: "slime", size: 0.65, name: "분열 말랑이", color: "#c5e1a5", hp: 180, atk: 9, range: 35, interval: 2.2, speed: 45.5, bounty: 15, attack: "single", mez: [], immune: [], hidden: true,
      desc: "쌍둥이 말랑이가 쪼개져 나온 작은 말랑이.", ability: "작고 빠르다. 더 이상 분열하지 않는다.", look: "연한 연두색의 작은 젤리." },
    { id: "mole", sprite: "mole", name: "땅굴두더지", color: "#8d6e63", hp: 700, atk: 48, range: 50, interval: 3.2, speed: 22.75, bounty: 70, attack: "single", mez: [], immune: [], burrow: { every: 12, time: 2.5, speed: 43.75, ready: 0.7 },
      desc: "땅속을 파고들어 전선을 우회하는 기습꾼.", ability: "12초마다 2.5초간 땅속으로 들어가 빠르게 이동한다. 땅속에서는 공격도 받지 않고 공격도 못 하며 새 메즈도 걸리지 않는다. 나올 때 아군 최전방 뒤에 나타나고, 0.7초 준비 뒤에 공격한다. 불구 상태에서는 땅굴을 쓰지 못한다.", look: "갈색 털, 분홍 코, 커다란 노란 앞발톱." },
    { id: "medic", sprite: "medic", name: "응급요원", color: "#e0e0e0", hp: 650, atk: 18, range: 55, interval: 2.8, speed: 24.5, bounty: 90, attack: "single", mez: [], immune: [], heal: { every: 7, radius: 130, count: 3, rate: 0.06 },
      desc: "전장 뒤에서 동료를 치료하는 지원병.", ability: "7초마다 반경 130 안의 적 1~3마리를 최대 체력의 6%씩 치료한다(체력이 낮은 순). 자기 자신과 보스는 치료하지 못하고, 불구 상태에서는 치료하지 못한다.", look: "하얀 가운과 모자에 붉은 십자, 빨간 구급 가방." },
    { id: "gunner", sprite: "gunner", size: 1.1, name: "포격병", color: "#6b7a52", hp: 800, atk: 90, range: 330, interval: 6.5, speed: 15.75, bounty: 120, attack: "shell", band: [180, 330], splash: 75, shell: { delay: 1.2 }, mez: [], immune: [],
      desc: "멀리서 박격포를 쏘는 포병.", ability: "거리 180~330 안에서 아군이 가장 많이 모인 곳에 포격한다. 1.2초 동안 착탄 지점이 표시되고, 반경 75 안의 아군이 모두 피해를 입는다. 조준 중 정지나 불구에 걸리면 포격이 취소된다.", look: "철모를 쓴 올리브색 군복, 어깨에 멘 긴 박격포." },
    { id: "ram", sprite: "ram", size: 2, name: "성문파괴자", color: "#6d4c41", hp: 12000, atk: 220, range: 90, interval: 4.5, speed: 12.25, bounty: 600, attack: "area", splash: 110, mez: [], immune: ["push", "stop"], boss: true,
      smash: { every: 3, mult: 1.6, radius: 130, push: 70, delay: 1 },
      desc: "성문을 부수러 온 거대한 공성 장비.", ability: "일반 공격(범위) 3번마다 공성강타를 쓴다. 1초 동안 범위가 표시된 뒤, 공격력 1.6배로 반경 130 안을 때리고 아군을 70만큼 밀친다. 밀치기·정지에 면역. 치료 대상이 아님.", look: "쇠로 감싼 통나무 망치와 나무 지붕, 붉은 눈이 번뜩이는 큰 수레." },
  ],
  stages: [
    { id: "s1", bg: "yard", mode: "main", name: "1. 앞마당", baseHp: 1500, limit: 15, reward: { xpMin: 100, xp: 200, playerXp: 100 }, first: { gems: 10 }, waves: [
      { enemy: "slime", at: 4, count: 12, every: 6 }, { enemy: "rat", at: 25, count: 6, every: 8 }] },
    { id: "s2", bg: "alley", mode: "main", name: "2. 뒷골목", baseHp: 2500, limit: 15, reward: { xpMin: 200, xp: 350, playerXp: 150 }, first: { gems: 10 }, waves: [
      { enemy: "slime", at: 3, count: 20, every: 5 }, { enemy: "rat", at: 10, count: 15, every: 5 }, { enemy: "crow", at: 25, count: 8, every: 9 }] },
    { id: "s3", bg: "swamp", mode: "main", name: "3. 늪지대", baseHp: 3500, limit: 12, reward: { xpMin: 300, xp: 500, playerXp: 200 }, first: { gems: 10 }, waves: [
      { enemy: "slime", at: 3, count: 20, every: 5, hpMult: 1.3, atkMult: 1.2 }, { enemy: "frog", at: 20, count: 8, every: 12 }, { enemy: "boar", at: 35, count: 6, every: 15 }, { enemy: "golem", at: 60, count: 2, every: 30 }] },
    { id: "s4", bg: "house", mode: "main", name: "4. 폐가", baseHp: 4500, limit: 12, reward: { xpMin: 450, xp: 700, playerXp: 250 }, first: { gems: 10 }, waves: [
      { enemy: "rat", at: 3, count: 25, every: 4, hpMult: 1.5, atkMult: 1.3 }, { enemy: "ghost", at: 15, count: 10, every: 10 }, { enemy: "witch", at: 30, count: 5, every: 18 }, { enemy: "jammer", at: 45, count: 5, every: 18 }] },
    { id: "s5", bg: "castle", mode: "main", name: "5. 대왕의 성", baseHp: 6000, limit: 10, reward: { xpMin: 650, xp: 1000, playerXp: 300 }, first: { gems: 10 }, waves: [
      { enemy: "slime", at: 3, count: 40, every: 4, hpMult: 1.8, atkMult: 1.5 }, { enemy: "boar", at: 20, count: 10, every: 14 }, { enemy: "witch", at: 40, count: 5, every: 20 }, { enemy: "golem", at: 50, count: 4, every: 30 }, { enemy: "boss", at: 90, count: 1, every: 1 }] },
    { id: "e1", bg: "cave", mode: "explore", name: "탐사. 진화의 동굴", baseHp: 3000, limit: 12, reward: { xpMin: 100, xp: 200, playerXp: 100, mats: { chance: 1, count: 1 } }, first: { gems: 10 }, waves: [
      { enemy: "slime", at: 3, count: 20, every: 5 }, { enemy: "boar", at: 20, count: 6, every: 14 }, { enemy: "golem", at: 45, count: 2, every: 30 }] },
  ],
};
if (typeof module !== "undefined") module.exports = GAME_DATA;
