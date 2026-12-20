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
// 스테이지 보상 reward:{xpMin~xp(경험치 재화, 이 사이 무작위), playerXp, gems?, mats?:{type,count}(진화 재료: leaf·fire·water·shadow·crown)}, days?:[요일 0=일~6=토](그 요일에만 열림), bonus?:{hp,time}(기지 체력 비율 이상·초 이내로 깨면 재료 +1씩), first:{gems...}(첫 클리어에만 추가)
//   config.repeat: 이미 클리어한 횟수가 늘수록 경험치 보상이 줄어듦
// 스테이지: mode("main" 메인 스토리=순서대로 | "explore" 지역 탐사 | "special" 특별 작전=자유), baseHp(적 기지), limit(동시에 살아있는 아군 수), waves:[{enemy,at,count,every,hpMult,atkMult}]
// 편집기에서 추가: size(그림 크기 배수), desc, image·sound(assets 문서 id), 스테이지 desc/difficulty/allyHp/first(첫 클리어 추가 보상), waves[].baseBelow(적 기지 %), config.sounds
// 그림: 캐릭터·적 sprite, 스테이지 bg (art.js 의 키). image 를 올리면 sprite 대신 사용
// 메즈 도우미 (결과는 순수 JSON)
const MZ = {
  slow: (chance, value, duration) => ({ type: "slow", chance, value, duration }),
  weaken: (chance, value, duration) => ({ type: "weaken", chance, value, duration }),
  stop: (chance, duration) => ({ type: "stop", chance, duration }),
  disable: (chance, duration) => ({ type: "disable", chance, duration }),
  push: (chance, value) => ({ type: "push", chance, value }),
};
// ---- 2장 · 달을 삼킨 자 (41~80): 다섯 지역 × 8, 지역의 마지막은 보스 ----
// [이름, 배경, 나오는 적..., 설명]. 적마다 기본 출현 방식(CH2_WAVE)이 있고, 스테이지 세기는 CH2_POWER 한 숫자로 정함
// CH2_POWER 는 자동 전투로 맞춘 값: 41번은 Lv20, 80번은 Lv60·2형태 덱이 겨우 깨는 세기
const CH2_WAVE = { // 적: [마릿수, 간격(초), 첫 등장(초)]
  slime: [30, 4, 3], rat: [24, 5, 4], crow: [12, 9, 14], boar: [10, 11, 16], frog: [8, 12, 18], golem: [3, 25, 40], ghost: [10, 10, 15], witch: [5, 17, 30], jammer: [5, 15, 25],
  medic: [3, 20, 45], gunner: [4, 20, 35], shieldbearer: [5, 18, 20], flagger: [2, 30, 50], sniper: [3, 25, 55], mole: [6, 14, 20], twin: [10, 10, 10],
  crab: [6, 15, 12], jelly: [7, 13, 18], monkey: [22, 5, 4], shaman: [3, 22, 35], yeti: [4, 19, 25], snowman: [9, 10, 8], scorpion: [8, 12, 15], mummy: [11, 9, 6], rabbit: [24, 4.5, 3], ufo: [3, 22, 45],
  kraken: [1, 0, 35], flytrap: [1, 0, 35], frost: [1, 0, 35], pharaoh: [1, 0, 35], eclipse: [1, 0, 40],
  // 3~5장
  cinderdog: [20, 5, 4], ashknight: [5, 16, 16], scarecrow: [8, 12, 12], digger: [6, 14, 20], lantern: [8, 11, 18], vulture: [9, 10, 24], drummer: [2, 28, 35], harpy: [12, 8, 10], cloudling: [7, 13, 15], gryphon: [4, 20, 30], priest: [3, 22, 35], spark: [9, 11, 12], ballista: [3, 22, 40], imp: [22, 4.5, 4], magmaman: [3, 24, 30], wraith: [9, 10, 14], icearcher: [3, 24, 45], voidblob: [7, 13, 10], voidmite: [14, 7, 8], reaper: [4, 20, 28], gatelord: [1, 0, 35], wormking: [1, 0, 35], elderwood: [1, 0, 35], whiteknight: [1, 0, 35], ashlord: [1, 0, 35], skywhale: [1, 0, 35], highpriest: [1, 0, 35], thunderbeast: [1, 0, 35], starcolossus: [1, 0, 35], skydragon: [1, 0, 35], lavaking: [1, 0, 35], icequeen: [1, 0, 35], voideye: [1, 0, 35], leviathan: [1, 0, 35], voidemperor: [1, 0, 35],
};
const CH2_STAGES = [
  // 첫째 지역: 안개 바다
  ["부서진 부두", "img_sunset", "slime rat crab", "대왕이 쓰러진 뒤 달이 검게 변했습니다. 단서를 쫓아 바다를 건넙니다. 갑옷게의 등딱지는 꾸준히 두드려야 깨집니다."],
  ["백사장 상륙", "img_beach", "slime crab crow", "상륙 지점을 확보하세요. 까마귀가 앞줄 너머를 노립니다."],
  ["물 빠진 갯벌", "img_beach", "slime frog crab", "두꺼비의 독에 느려지면 갑옷게를 뚫기 어렵습니다."],
  ["해파리 만", "img_reef", "rat jelly crab", "전기 해파리가 처음 등장합니다. 감전되기 전에 붙어서 처치하세요."],
  ["가라앉은 마을", "img_reef", "slime jelly twin medic", "분열하는 적과 치료병이 함께 나옵니다. 범위 공격이 필요합니다."],
  ["산호 미로", "img_reef", "crab jelly boar flagger", "깃발병이 갑옷게를 몰아붙입니다. 깃발병을 먼저 잡으세요."],
  ["폭풍의 뱃길", "img_rain", "rat crab jelly gunner", "후방에서 포격이 날아옵니다. 뭉치지 말고 빠른 캐릭터로 파고드세요."],
  ["심해의 문", "img_reef", "slime crab jelly kraken", "보스전 · 심해 대왕문어. 내려치기 표시가 보이면 물러설 수 없으니 튼튼한 앞줄을 계속 보충하세요."],
  // 둘째 지역: 삼키는 밀림
  ["밀림 어귀", "img_jungle", "monkey slime boar", "도둑 원숭이는 아주 빠릅니다. 싼 방패 캐릭터로 막으세요."],
  ["덩굴 다리", "img_jungle", "monkey frog mole", "두더지가 뒤로 파고듭니다. 후방을 비워 두지 마세요."],
  ["대나무 함정", "img_bamboo", "monkey crow jammer", "방해꾼에게 맞으면 메즈가 봉인됩니다."],
  ["주술사의 제단", "img_bamboo", "monkey shaman boar", "정글 주술사가 동료를 되살립니다. 화력을 모아 한 번에 쓰러뜨리세요."],
  ["반딧불 늪", "img_marsh", "frog shaman monkey golem", "바위와 주술사의 조합은 오래 끌수록 불리합니다."],
  ["잊힌 사원", "img_temple", "monkey shaman witch shieldbearer", "방패 뒤에서 마녀가 저주합니다. 사거리가 긴 캐릭터가 유리합니다."],
  ["거대수 뿌리", "img_jungle", "monkey shaman mole flagger boar", "사방에서 몰려옵니다. 출격 수를 아껴 쓰세요."],
  ["꽃의 심장", "img_jungle", "monkey shaman frog flytrap", "보스전 · 식인꽃 여왕. 능력이 봉인돼도 버틸 수 있는 편성이 필요합니다."],
  // 셋째 지역: 얼어붙은 산맥
  ["단풍 고갯길", "img_autumn", "slime snowman boar", "눈사람은 부서지면 둘로 갈라집니다."],
  ["첫눈 마을", "img_snow", "snowman rat yeti", "설인이 처음 등장합니다. 밀려나지 않게 앞줄을 두텁게 하세요."],
  ["얼음 호수", "img_snow", "snowman yeti crow medic", "느려진 상태에서는 보충이 늦어집니다."],
  ["눈보라 고개", "img_blizzard", "snowman yeti ghost", "유령의 정지와 눈사람의 둔화가 겹칩니다."],
  ["얼어붙은 요새", "img_fort", "shieldbearer yeti gunner snowman", "단단한 앞줄 뒤에 포병이 있습니다."],
  ["빙벽 협곡", "img_blizzard", "yeti snowman sniper flagger", "저격수가 뒤쪽의 비싼 캐릭터를 노립니다."],
  ["오로라 설원", "img_aurora", "yeti snowman witch shaman rabbit", "처음으로 달토끼가 보입니다. 달에서 무언가 내려오고 있습니다."],
  ["거인의 옥좌", "img_aurora", "snowman yeti medic frost", "보스전 · 서리 거인. 얼음 갑옷이 켜진 동안은 버티고, 꺼지면 몰아치세요."],
  // 넷째 지역: 잠든 사막
  ["모래 입구", "img_desert", "rat mummy scorpion", "미라는 쓰러지기 직전에 잠깐 아주 단단해집니다."],
  ["신기루 길", "img_desert", "mummy scorpion crow twin", "전갈이 모래 밑으로 파고들어 뒤를 칩니다."],
  ["모래 폭풍", "img_sandstorm", "mummy scorpion gunner boar", "포격과 기습이 동시에 옵니다."],
  ["달빛 사막", "img_nightdesert", "scorpion mummy ghost sniper", "밤의 사막에서는 뒤쪽도 안전하지 않습니다."],
  ["도굴꾼의 갱도", "img_crystal", "mummy mole scorpion golem jammer", "두더지와 전갈이 번갈아 파고듭니다."],
  ["왕의 계곡", "img_nightdesert", "mummy shieldbearer witch flagger medic", "지원병이 모두 모였습니다. 장거리 범위 공격이 빛납니다."],
  ["피라미드 내부", "img_temple", "mummy scorpion shaman sniper yeti", "좁은 통로에서 정예들이 쏟아집니다."],
  ["태양의 방", "img_sandstorm", "mummy scorpion medic pharaoh", "보스전 · 태양왕. 멀리서 태우므로 빠르게 붙어야 합니다."],
  // 다섯째 지역: 검은 달
  ["불타는 발사대", "img_volcano", "rabbit boar golem gunner", "달로 가는 문은 화산 꼭대기에 있습니다."],
  ["하늘 축제장", "img_festival", "rabbit ufo twin flagger", "감시 비행체가 가장 뒤의 아군을 저격합니다."],
  ["네온 정거장", "img_neon", "rabbit ufo jammer shieldbearer", "방해 전파 속에서 방패병을 뚫어야 합니다."],
  ["외계 황무지", "img_alien", "rabbit ufo scorpion jelly yeti", "지나온 땅의 괴물들이 월식에게 불려 왔습니다."],
  ["달의 앞면", "img_moon", "rabbit ufo mummy shaman crab", "중력이 약한 땅, 적은 끝없이 몰려옵니다."],
  ["달의 뒷면", "img_moon", "rabbit ufo witch sniper snowman golem", "빛이 닿지 않는 곳. 원거리 적이 겹겹이 서 있습니다."],
  ["월식의 문", "img_alien", "rabbit ufo shieldbearer medic flagger kraken", "마지막 문지기가 막아섭니다. 바다의 괴물이 되살아났습니다."],
  ["달을 삼킨 자", "img_moon", "rabbit ufo mummy yeti shaman eclipse", "보스전 · 2장 최종 보스 월식. 세 번의 변화를 버티고 달을 되찾으세요."],
];
const CH2_POWER = [
  5.5, 5.41, 5.59, 4.84, 5.62, 4.16, 3.88, 3.95,
  2.71, 3.4, 3.38, 3.31, 4.08, 3.93, 3.2, 4.21,
  6.19, 6.49, 4.51, 5.5, 6.6, 7.26, 2.4, 7.5,
  6.85, 5.74, 6.56, 5.65, 5.86, 6.89, 4.97, 8.3,
  2.6, 2.83, 2.92, 2.41, 2.88, 2.86, 3.09, 3,
];
function chapter2() {
  return CH2_STAGES.map(([name, bg, foes, desc], i) => {
    const n = i + 41, boss = i % 8 === 7, k = CH2_POWER[i], r = v => Math.round(v * 100) / 100;
    return {
      id: "s" + n, bg, mode: "main", chapter: 2, name: `${n}. ${name}`, difficulty: 5, desc,
      baseHp: 32000 + i * 1500 + (boss ? 6000 : 0), limit: i < 16 ? 8 : 7, ...(i === 39 ? { final: true } : {}),
      reward: { gems: 4 + Math.floor(i / 10), xpMin: 2100 + i * 60, xp: 3000 + i * 90, playerXp: 560 + i * 8 },
      first: { gems: boss ? 50 : 25, xp: 500 + i * 20, playerXp: 200 + i * 5 },
      waves: foes.split(" ").map(id => {
        const [count, every, at] = CH2_WAVE[id], isBoss = every === 0;
        // 보스는 졸개보다 완만하게 강해짐
        const m = r(isBoss ? .4 + k * .5 : k);
        return { enemy: id, at, count: isBoss ? 1 : Math.round(count * (1 + (i % 8) * .06)), every: isBoss ? 1 : every, hpMult: m, atkMult: m };
      }),
    };
  });
}
// 3~5장: 지역마다 [이름, 배경, 적 목록, 보스, 스테이지 이름 8개, 설명]. 8번째는 보스전, 장의 마지막은 보스 둘
// CH2_POWER·CH_POWER 는 자동 전투로 맞춘 값: 2장 Lv18→34, 3장 26→36, 4장 38→52, 5장 52→70 덱이 겨우 깨는 세기
const CH_REGIONS = [
  // 3장: 잿빛 왕국
  ["잿빛 마을", "img_ashtown", "cinderdog slime ashknight scarecrow rat digger lantern", "gatelord", "무너진 성문,재 내린 골목,불탄 시장,종이 멈춘 광장,검은 우물,잿빛 언덕길,마지막 봉화,재의 영주", "재거인이 성문을 막고 있습니다. 새로운 적들이 기다립니다."],
  ["깊은 광산", "img_mine", "digger golem cinderdog ashknight rat drummer vulture", "wormking", "갱도 입구,녹슨 선로,무너진 버팀목,수정 갱,지하 호수,끝없는 내리막,잠긴 화약고,심연의 주인", "해골 광부가 땅속으로 파고듭니다. 뒤를 비우지 마세요."],
  ["마른 숲", "img_deadwood", "scarecrow crow vulture lantern frog cinderdog drummer", "elderwood", "가지만 남은 길,까마귀 둥지,뿌리 늪,주술사의 터,뒤틀린 고목,잿빛 덩굴,숲의 비명,굶주린 뿌리", "도깨비불이 발을 묶습니다. 멈추기 전에 밀어붙이세요."],
  ["얼어붙은 국경", "img_blizzard", "ashknight boar lantern vulture ghost scarecrow digger", "whiteknight", "눈 덮인 초소,언 강,얼음 다리,설원 감시탑,눈사태 골짜기,서릿발 요새,북쪽 관문,돌아온 서리 거인", "잿빛 기사의 방패를 두드려 깨야 합니다."],
  ["잿빛 왕성", "img_manor", "ashknight slime drummer scarecrow medic vulture cinderdog lantern", "ashlord", "왕성 외곽,불 꺼진 정원,긴 회랑,무기고,기사의 방,종탑,알현실 앞,잿빛 왕", "왕국을 태운 재의 군주가 기다립니다."],
  // 4장: 하늘섬
  ["구름 바다", "img_skyisle", "harpy crow cloudling spark jelly ballista priest", "skywhale", "구름 나루,떠 있는 바위,바람 다리,하늘 고래 길,흰 절벽,무지개 끝,폭풍의 눈,구름 삼키는 것", "하피가 빠르게 파고듭니다. 앞줄을 두텁게 하세요."],
  ["천공 신전", "img_skytemple", "gryphon golem priest harpy medic ballista spark", "highpriest", "신전 계단,부서진 기둥,기도의 방,해시계 마당,황금 회랑,봉인된 문,제단,신전의 태양", "타락한 신관이 적을 되살립니다. 신관부터 노리세요."],
  ["번개 평원", "img_storm", "spark monkey cloudling harpy boar gryphon priest", "thunderbeast", "먹구름 들,벼락 맞은 나무,피뢰침 언덕,젖은 초원,돌개바람 길,천둥 협곡,번개 둥지,폭풍의 거인", "번개 도깨비가 능력을 봉인합니다."],
  ["별똥별 분화구", "img_alien", "ballista rabbit gryphon cloudling mummy spark harpy", "starcolossus", "첫 번째 운석,식지 않은 땅,별가루 길,월식의 조각,보랏빛 안개,중력의 골,검은 핵,조각난 월식", "머리 위로 바위와 별이 쏟아집니다."],
  ["용의 둥지", "img_volcano", "gryphon boar priest harpy slime cloudling ballista spark", "skydragon", "불길 어귀,용암 다리,달궈진 바위,재의 둥지,끓는 호수,화산 심장,불의 관문,타오르는 뿌리", "하늘용의 둥지입니다. 힘을 아끼지 마세요."],
  // 5장: 끝의 땅
  ["용암 왕국", "img_lavacastle", "imp mummy magmaman icearcher golem reaper wraith", "lavaking", "검붉은 성벽,녹는 문,화염 시장,용광로,쇠사슬 다리,불의 근위대,왕좌의 불씨,불타는 태양왕", "용암 임프와 골렘이 성벽을 지킵니다."],
  ["얼음 궁전", "img_icepalace", "wraith snowman icearcher imp yeti voidmite reaper", "icequeen", "수정 문,거울 복도,얼음 정원,언 분수,서리 계단,침묵의 방,얼음 왕좌,영원한 서리", "서리 망령이 발을 얼립니다."],
  ["공허의 틈", "img_void", "voidmite ghost voidblob reaper twin wraith icearcher", "voideye", "금 간 하늘,뒤집힌 길,떠도는 잔해,소리 없는 들,그림자 다리,끝없는 낙하,틈의 눈,다시 뜬 월식", "쓰러뜨려도 갈라지는 공허의 적들입니다."],
  ["잊힌 바다", "img_reef", "voidblob crab wraith magmaman jelly imp voidmite", "leviathan", "가라앉은 항구,산호 무덤,난파선 길,해류의 문,검은 산호,심해 절벽,파도의 끝,바다의 옛 주인", "잊힌 바다 밑에서 해룡이 깨어납니다."],
  ["마지막 성", "img_void", "voidblob slime reaper magmaman ghost icearcher wraith imp", "voidemperor", "마지막 언덕,첫 번째 관문,두 번째 관문,세 번째 관문,근위대의 방,끝의 회랑,왕좌 앞,땅의 끝", "끝의 땅. 공허의 황제를 쓰러뜨리세요."],
];
const CH_POWER = [
  3.43, 6.6, 6.78, 6.96, 3.09, 3.25, 3.12, 3.02,
  4.68, 5.1, 4.14, 7.23, 7.62, 4.39, 3.51, 3.64,
  6.78, 7.46, 4.66, 4.73, 3.95, 4.16, 3.9, 3.51,
  10.97, 7.07, 5.65, 5.9, 6.02, 5.86, 5.56, 4.16,
  17.47, 10.23, 7.87, 5.18, 5.27, 4.44, 4.39, 6.22,
  7, 10.12, 8.48, 9.14, 6.7, 8.85, 5.18, 5.65,
  11.7, 15.2, 15.12, 11.21, 9.7, 9, 7.62, 10.01,
  8.76, 7.3, 8.35, 10.34, 8.62, 9.05, 6.85, 6.81,
  5.96, 5.96, 8.95, 8, 5.35, 5.33, 5.65, 5.38,
  13.96, 15.37, 12.74, 14.11, 9.86, 10.23, 9.96, 9.65,
  7.7, 18.43, 17.66, 13.16, 8.53, 8.53, 8.67, 9.14,
  19.45, 9.29, 7.54, 7.54, 12.54, 13.09, 9, 7.03,
  13.81, 24.74, 19.45, 23.58, 17.76, 14.49, 17.57, 14.57,
  21.53, 18.63, 12.41, 9.49, 9.19, 9.1, 10.74, 10.16,
  31.48, 30.92, 31.65, 18.2, 13.09, 10.12, 10.91, 10.01,
];
// 강림: 지역 탐사의 보스전. 깨면 30% 확률로 전용 캐릭터. ADV_POWER 는 자동 전투로 맞춘 적 배수
const ADV = [
  ["폭식의 두꺼비왕", "toadking", "slime", "frog", "두꺼비 장군 뚜비", 25],
  ["성난 장독대 거인", "jarlord", "rat", "twin", "장독대 할머니", 30],
  ["폭주 경운기", "tractor", "boar", "rat", "경운기 이장님", 35],
  ["한밤의 도깨비대왕", "goblinlord", "ghost", "monkey", "방망이 깨비", 40],
  ["폭풍 까치여왕", "magpiequeen", "crow", "jelly", "까치 우체부", 45],
  ["천년 이무기", "imugi", "jelly", "frog", "아기 이무기 용용", 52],
  ["검은 산군", "blacktiger", "boar", "monkey", "산군 잡는 포수", 60],
  ["저승 뱃사공", "ferryman", "ghost", "mummy", "저승차사 김차사", 68],
  ["타락한 해태", "darkhaetae", "golem", "slime", "아기 해태", 76],
  ["천호 구미호", "gumiho", "ghost", "rabbit", "꼬마 구미호 미호", 85],
];
const ADV_POWER = [
  9.26, 11.96, 7.29, 8.4, 13.67, 6.82, 17.87, 24.89, 30.75, 24.54,
];
function adventStages() {
  const bgs = ["img_deadwood", "img_ashtown", "img_mine", "img_manor", "img_storm", "img_reef", "img_blizzard", "img_void", "img_skytemple", "img_lavacastle"];
  return ADV.map(([name, boss, a, b, reward, lv], i) => {
    const k = ADV_POWER[i], r = v => Math.round(v * 100) / 100, xp = 2000 + i * 700;
    return {
      id: "adv" + (i + 1), bg: bgs[i], mode: "explore", advent: boss, name: `강림 · ${name}`, difficulty: 5, baseHp: 20000 + i * 9000, limit: 10,
      desc: `권장 Lv${lv}. ${name}을(를) 쓰러뜨리고 성을 부수면 30% 확률로 「${reward}」이(가) 동료가 됩니다.`,
      reward: { xpMin: Math.round(xp * .7), xp, playerXp: 300 + i * 60 }, first: { gems: 100 },
      waves: [
        { enemy: a, at: 3, count: 20, every: 5, hpMult: r(k), atkMult: r(k) },
        { enemy: b, at: 20, count: 8, every: 11, hpMult: r(k), atkMult: r(k) },
        { enemy: boss, at: 30, count: 1, every: 1, hpMult: r(k), atkMult: r(.4 + k * .5) },
      ],
    };
  });
}
function laterChapters() {
  return CH_REGIONS.flatMap(([, bg, pool, boss, names, desc], reg) => names.split(",").map((name, j) => {
    const i = reg * 8 + j, n = i + 81, ch = 3 + Math.floor(i / 40), isBossStage = j === 7, k = CH_POWER[i], r = v => Math.round(v * 100) / 100;
    const list = pool.split(" "), foes = Array.from({ length: Math.min(list.length, 3 + Math.floor(j / 2)) }, (_, x) => list[(j + x) % list.length]);
    const bosses = isBossStage ? [boss] : [];
    return {
      id: "s" + n, bg, mode: "main", chapter: ch, name: `${n}. ${name}`, difficulty: 5, desc: isBossStage ? "보스전 · " + desc : desc,
      baseHp: 90000 + i * 800 + (isBossStage ? 8000 : 0), limit: ch === 3 ? 8 : 7, ...(i % 40 === 39 ? { final: true } : {}),
      reward: { gems: 7, xpMin: 4200 + i * 70, xp: 6000 + i * 100, playerXp: 880 + i * 8 },
      first: { gems: isBossStage ? 50 : 25, xp: 1300 + i * 30, playerXp: 400 + i * 5 },
      waves: [...foes, ...bosses].map((id, w) => {
        const [count, every, at] = CH2_WAVE[id], one = every === 0;
        // 보스는 체력을 졸개만큼, 공격력은 완만하게. 한 방에 쓰러지지 않게
        return { enemy: id, at: one && w > foes.length ? at + 45 : at, count: one ? 1 : Math.round(count * (1 + j * .06)), every: one ? 1 : every, hpMult: r(k), atkMult: r(one ? .4 + k * .5 : k) };
      }),
    };
  }));
}
// 요일 재료 스테이지: 재료 5종 × 난이도 7단계. 토·일은 전부 열림 (수치는 임시값)
function matStages() {
  const KINDS = [
    // [재료, 이름, 평일 요일, 요일 글자, 배경, 졸개, 중간, 큰 적]
    ["leaf", "새싹석", 1, "월", "cave", "slime", "boar", "golem"],
    ["fire", "불씨석", 2, "화", "cave", "rat", "boar", "shieldbearer"],
    ["water", "물방울석", 3, "수", "cave", "rat", "crow", "gunner"],
    ["shadow", "그림자석", 4, "목", "cave", "slime", "ghost", "witch"],
    ["crown", "왕관석", 5, "금", "castle", "slime", "shieldbearer", "sniper"],
  ];
  const TIERS = [
    // [이름, 재료 수, 권장 레벨, 별, 적 배수, 기지 체력, 출격 제한, 보너스 시간, 경험치]
    ["초급", 1, 5, 2, 1.5, 4000, 12, 120, 300],
    ["중급", 3, 20, 3, 3.5, 12000, 10, 150, 900],
    ["상급", 6, 45, 5, 10, 55000, 8, 180, 2000],
    // 특급 위는 적 배수를 재료마다 MAT_POWER 로 정함 (자동 전투로 맞춘 값: Lv45·58·72·88)
    ["특급", 10, 45, 5, 0, 80000, 8, 210, 3000],
    ["극한", 15, 58, 5, 0, 110000, 8, 240, 4200],
    ["지옥", 21, 72, 5, 0, 150000, 7, 270, 5600],
    ["신화", 28, 88, 5, 0, 200000, 7, 300, 7200],
  ];
  const MAT_POWER = [
    [14.33, 21.53, 32.86, 40.92],
    [13.23, 16.74, 27.99, 32.34],
    [13.59, 19.24, 30.49, 35.99],
    [12.34, 17.38, 25.55, 27.99],
    [24.35, 32.68, 51.79, 54.35],
  ];
  return KINDS.flatMap(([type, name, day, dayName, bg, small, mid, big], m) => TIERS.map(([tier, count, lv, stars, base, baseHp, limit, time, xp], i) => {
    const k = base || MAT_POWER[m][i - 3], j = Math.min(i, 2), high = Math.max(0, i - 2);
    return {
    id: `m_${type}${i + 1}`, bg, mode: "explore", name: `${name} · ${tier}`, difficulty: stars, days: [day, 6, 0], baseHp, limit,
    reward: { xpMin: Math.round(xp * .7), xp, playerXp: Math.round(xp * .25), mats: { type, count } }, first: { gems: 10 * (i + 1) }, bonus: { hp: .5, time },
    desc: `${name} ${count}개 · 권장 Lv${lv} · ${dayName}·토·일에 열림. 기지 체력을 절반 이상 남기면 +1개, ${time}초 안에 깨면 +1개.`,
    waves: [
      { enemy: small, at: 3, count: 20 + j * 10 + high * 6, every: 5 - j, hpMult: k, atkMult: k },
      { enemy: mid, at: 15 - j * 4, count: 6 + j * 3 + high * 2, every: 12 - j * 2, hpMult: k, atkMult: k },
      { enemy: big, at: 40 - j * 10, count: 2 + j * 2 + high, every: 25 - j * 4, hpMult: k, atkMult: k },
      ...(high ? [{ enemy: "medic", at: 30, count: high * 2, every: 18, hpMult: k, atkMult: k }] : []),
    ],
    };
  }));
}
const GAME_DATA = {
  version: 15,
  config: {
    field: 1000,
    speed: 1.3,   // 전투 진행 속도 배수
    // 손맛 연출: on 1=켜짐 0=꺼짐, 나머지는 세기 (juice.js 의 DEF 참고)
    juice: {
      press: { on: 1, shrink: 13, drop: 4, ms: 200 },
      hpGhost: { on: 1, wait: 600, ms: 300 },
      popup: { on: 1, peak: 115, openMs: 350, closeMs: 200 },
      stagger: { on: 1, gap: 120, jitter: 30, rise: 24, spin: 6, scale: 70, ms: 350, maxMs: 1500 },
      wipe: { on: 1, ms: 500, slant: 30 },
    },
    playerBase: { hp: 2000, hpPerLevel: 200 },          // 플레이어 레벨로만 증가
    wallet: { start: 50, max: 500, regen: 25, levels: 8, maxPerLevel: 250, regenPerLevel: 8, upCost: 120, upCostPerLevel: 120 },
    // 성장·진화 (수치는 임시값)
    growth: { maxLevel: 90, maxPlus: 30, plusRate: 0.2, cost: 50, costPerLevel: 10, segments: [{ upTo: 60, rate: 0.2 }, { upTo: 80, rate: 0.1 }, { upTo: 90, rate: 0.05 }] },
    evolution: { forms: { 2: { lv: 40, mats: 0, hpMult: 1.2, atkMult: 1.2 }, 3: { lv: 60, mats: 12, crown: 3, hpMult: 1.5, atkMult: 1.5 } } },
    player: { xpPerLevel: 3000, xpPerCharLevel: 10, maxLevel: 100, stageCaps: [[0, 20], [20, 30], [40, 35], [80, 45], [120, 60], [160, 75], [200, 90]] },   // stageCaps=[깬 메인 스테이지 번호, 캐릭터 제한]
    xpRate: 0.3,   // 스테이지에서 얻는 캐릭터 경험치 배율
    repeat: { decay: 0.2, min: 0.1 },   // 같은 스테이지를 깬 횟수 × decay 만큼 경험치 보상이 줄어듦 (최소 min 배)
    // 가차: rates=등급별 확률(%), exchange=중복 1장 교환 경험치 (일반은 가차에 안 나옴)
    gacha: { cost: 100, rates: { 희귀: 59.7, 영웅: 25, 신화: 10, 전설: 5, 리텍: 0.3 },
      exchange: { 일반: 15, 고급: 30, 희귀: 60, 영웅: 150, 신화: 300, 전설: 600, 리텍: 1500 } },
    // 모집 시리즈: start/end 는 "2026-12-20T00:00" 형식 (비우면 제한 없음), off:true 면 끔. art=배너에 크게 보일 대표 캐릭터 id, image=직접 그린 배너 그림(assets id)
    series: [
      { id: "univ",  name: "우당탕탕 대학교 점령기", tag: "교정이 뒤집어졌다! 학생회·교수·체육부 총출동", theme: "campus", color: "#c62828", color2: "#ffca28", start: "", end: "", art: ["univ7", "univ1", "univ5", "univ4"] },
      { id: "ent",   name: "신태일엔터테인먼트",     tag: "오늘 밤 무대의 주인공은 누구?", theme: "stage", color: "#7b1fa2", color2: "#ff4081", start: "", end: "", art: ["ent7", "ent5", "ent1", "ent3"] },
      { id: "pol",   name: "비리경찰팀",             tag: "우리만의 규칙으로 전장을 통제한다", theme: "city", color: "#1a237e", color2: "#ff1744", start: "", end: "", art: ["pol7", "pol5", "pol1", "pol3"] },
      { id: "space", name: "모종지구탐험대",         tag: "미지의 행성에서 온 신호를 따라서", theme: "space", color: "#006064", color2: "#7c4dff", start: "", end: "", art: ["space7", "space6", "space1", "space2"] },
    ],
    // 캐릭터 조합: chars 를 모두 편성하면 아군 전체에 적용. hp·atk·speed 는 배수, cooldown 은 재생산 대기 배수, money 는 시작 자금 추가
    combos: [
      { name: "동네 친구들", chars: ["dudu", "minchul", "tupac"], type: "hp", v: 1.1 },
      { name: "총알 세례", chars: ["choi", "daechul"], type: "atk", v: 1.1 },
      { name: "보건실 단골", chars: ["nurse", "einstein"], type: "hp", v: 1.12 },
      { name: "밤샘 파티", chars: ["dj", "bam"], type: "speed", v: 1.2 },
      { name: "먹거리 장터", chars: ["bungeo", "tteok", "kimjang"], type: "money", v: 300 },
      { name: "탐험대", chars: ["haenyeo", "hunter", "camel"], type: "atk", v: 1.15 },
      { name: "힘센 사람들", chars: ["lais", "locke"], type: "atk", v: 1.08 },
      { name: "운동부", chars: ["son", "univ4"], type: "speed", v: 1.15 },
      { name: "시험 기간", chars: ["univ2", "univ6"], type: "cooldown", v: 0.9 },
      { name: "캠퍼스 최강", chars: ["univ5", "univ7"], type: "atk", v: 1.2 },
      { name: "교수 회의", chars: ["prof", "univ7"], type: "cooldown", v: 0.85 },
      { name: "무대 위", chars: ["ent1", "ent5"], type: "speed", v: 1.2 },
      { name: "방송 사고", chars: ["ent4", "ent6"], type: "atk", v: 1.12 },
      { name: "순찰 중", chars: ["pol1", "pol6"], type: "hp", v: 1.15 },
      { name: "수사반", chars: ["pol2", "pol5"], type: "cooldown", v: 0.9 },
      { name: "우주선 정비", chars: ["space1", "space5"], type: "hp", v: 1.12 },
      { name: "별똥별", chars: ["space2", "space6"], type: "atk", v: 1.12 },
    ],
    power: { max: { levels: 10, add: 50, cost: 200 }, regen: { levels: 10, add: 3, cost: 200 } },     // 비용 = cost × 다음 단계
  },
  baseSkills: [
    { id: "shock",  name: "충격파",    cooldown: 30, uses: 2, power: 150, range: 400 },   // power=밀리는 거리, 면역 무시
    { id: "zap",    name: "전기 방전", cooldown: 30, uses: 2, power: 250, range: 400 },   // power=피해
    { id: "heal",   name: "회복",      cooldown: 35, uses: 2, power: 300 },
    { id: "boost",  name: "가속 장치", cooldown: 40, uses: 1, power: 1.6, duration: 8 },  // power=이속·공속 배수
  ],
  characters: [
    { id: "prof", sprite: "scholar",    name: "교수님",            grade: "리텍", role: "특수형",   color: "#7e57c2", cost: 1600, cooldown: 40, hp: 3700,  atk: 420, range: 240, interval: 2.4, fore: 0.95, back: 0.6, speed: 30, attack: "far", band: [90, 240], mez: [{ type: "disable", chance: 0.5, duration: 5 }], active: { name: "기말고사", cooldown: 20, mult: 2, radius: 250 }, forms: { 3: { mez: [{ type: "stop", chance: 0.2, duration: 1.5 }] } } },
    { id: "dudu", sprite: "hedgehog",    name: "고슴도치 두두",     grade: "일반", start: true, role: "고기방패", color: "#a1887f", cost: 50,  cooldown: 2,  hp: 220,  atk: 15,  range: 30,  interval: 1.2, fore: 0.4, back: 0.35, speed: 50, attack: "single", mez: [], forms: { 3: { mez: [{ type: "push", chance: 0.2, value: 30 }] } } },
    { id: "lais", sprite: "shield",    name: "라이스트뤼고네스",  grade: "희귀", role: "방어형",   color: "#546e7a", cost: 600, cooldown: 18, hp: 3200, atk: 120, range: 45,  interval: 2.4, fore: 0.85, back: 0.7, speed: 28, attack: "area", splash: 50, mez: [MZ.push(0.25, 60)],
      desc: "큰 방패로 전선을 버티는 거인. 체력이 높고 주변 적을 함께 때리며 가끔 밀쳐낸다.", forms: { 3: { mez: [MZ.slow(0.3, 0.4, 3)] } } },
    { id: "einstein", sprite: "clock",name: "어인슈타인",        grade: "영웅", role: "메즈",     color: "#26c6da", cost: 950, cooldown: 26, hp: 2400,  atk: 195,  range: 200, interval: 2.0, fore: 0.6, back: 0.4, speed: 30, attack: "single", mez: [{ type: "stop", chance: 0.4, duration: 2 }], forms: { 3: { mez: [{ type: "slow", chance: 0.5, value: 0.5, duration: 3 }] } } },
    { id: "locke", sprite: "locke",   name: "로크",              grade: "희귀", role: "돌격형",   color: "#00897b", cost: 550, cooldown: 14,  hp: 2000,  atk: 130, range: 40,  interval: 1.1, fore: 0.2, back: 0.2, speed: 56, attack: "single", mez: [], forms: { 3: { mez: [{ type: "push", chance: 0.2, value: 40 }] } } },
    { id: "kimjang", sprite: "jang", name: "김장철",            grade: "희귀", role: "메즈",     color: "#546e7a", cost: 620, cooldown: 16,  hp: 1900,  atk: 110,  range: 110, interval: 1.7, fore: 0.7, back: 0.45, speed: 32, attack: "area", splash: 60, mez: [{ type: "slow", chance: 0.6, value: 0.5, duration: 4 }], forms: { 3: { mez: [{ type: "weaken", chance: 0.4, value: 0.3, duration: 4 }] } } },
    { id: "udej", sprite: "worker",    name: "우데조셉축스",      grade: "신화", role: "돌격형",   color: "#fb8c00", cost: 1000, cooldown: 27, hp: 3200,  atk: 380, range: 60,  interval: 2.2, fore: 0.9, back: 0.55, speed: 40, attack: "area", splash: 70, mez: [], active: { name: "전력 돌파", cooldown: 18, mult: 3, radius: 120 }, forms: { 3: { mez: [{ type: "stop", chance: 0.2, duration: 1 }] } } },
    { id: "son", sprite: "striker",     name: "송훙민",            grade: "전설", role: "특수형",   color: "#42a5f5", cost: 1200, cooldown: 30,  hp: 2900,  atk: 315, range: 170, interval: 1.6, fore: 0.5, back: 0.3, speed: 50, attack: "single", mez: [{ type: "push", chance: 0.3, value: 40 }], active: { name: "감아차기", cooldown: 15, mult: 4, radius: 60 }, forms: { 3: { mez: [{ type: "stop", chance: 0.2, duration: 1 }] } } },
    { id: "buzz", sprite: "speaker",    name: "버즈",              grade: "영웅", role: "메즈",     color: "#fbc02d", cost: 900, cooldown: 24, hp: 2200, atk: 175, range: 180, interval: 2.0, fore: 0.6, back: 0.4, speed: 32, attack: "single", mez: [MZ.weaken(0.5, 0.35, 4)],
      desc: "윙윙거리는 소리로 적의 공격력을 떨어뜨린다. 3형태에서는 특수 능력까지 막는다.", forms: { 3: { mez: [MZ.disable(0.3, 3)] } } },
    { id: "minchul", dropPity: 3, sprite: "minchul", name: "강민철", grade: "일반", role: "원거리형", color: "#1f4aa8", cost: 430, cooldown: 13, hp: 1250, atk: 145, range: 190, interval: 2.8, fore: 0.85, back: 0.55, speed: 30, attack: "single", dropStage: "s10", dropChance: 0.6, desc: "안정적인 원거리 공격수. 적과 거리를 두고 앞의 적을 하나씩 공격한다. 체력이 높지 않아 방패 캐릭터의 보호가 필요하다.", mez: [], forms: { 3: { mez: [{ type: "weaken", chance: 0.2, value: 0.15, duration: 2 }] } } },
    { id: "tupac", dropPity: 3, sprite: "tupac", name: "투팍", grade: "일반", role: "돌격형", color: "#1c2a5a", cost: 390, cooldown: 9, hp: 1150, atk: 125, range: 45, interval: 1.15, fore: 0.25, back: 0.25, speed: 62, attack: "single", dropStage: "s25", dropChance: 0.45, desc: "빠르게 적에게 달려드는 공격수. 공격 간격이 짧아 꾸준히 피해를 주지만 강한 범위 공격에는 약하다. 후방의 적이나 적 기지를 빠르게 압박할 때 쓴다.", mez: [], forms: { 3: { mez: [{ type: "push", chance: 0.1, value: 20 }] } } },
    { id: "doraji", dropPity: 3, sprite: "doraji", name: "도라지", grade: "일반", role: "범위형", color: "#d9c08a", size: 1.1, cost: 590, cooldown: 17, hp: 1750, atk: 160, range: 140, interval: 3.4, fore: 1.35, back: 0.85, speed: 28, attack: "area", splash: 55, dropStage: "s40", dropChance: 0.35, desc: "여러 적을 한꺼번에 공격하는 범위 딜러. 가장 앞의 적 주변에 피해를 준다. 적이 몰려올 때 강하지만 비싸고 느리다.", mez: [], forms: { 3: { mez: [{ type: "slow", chance: 0.2, value: 0.2, duration: 2 }] } } },
    // ===== 상시 모집 신규 5명 (이동 속도 1.0 = 40) =====
    { id: "choi", sprite: "choi", name: "저격수 최저격", grade: "희귀", role: "원거리형", color: "#c9b27c", cost: 600, cooldown: 17, hp: 1800, atk: 195, range: 220, interval: 2.7, fore: 0.8, back: 0.55, speed: 26, attack: "single", mez: [],
      desc: "적당한 사거리에서 적 하나를 꾸준히 쏘는 원거리 사수. 강민철보다 세지만 비싸다. 근거리 캐릭터가 닿기 어려운 원거리 적 상대용.", forms: { 3: { mez: [MZ.slow(0.2, 0.25, 2)] } } },
    { id: "bam", sprite: "bomber", name: "밤", grade: "희귀", role: "범위형", color: "#43a047", cost: 650, cooldown: 19, hp: 2100, atk: 220, range: 140, interval: 3.2, fore: 1.3, back: 0.8, speed: 28, attack: "area", splash: 65, mez: [],
      desc: "폭탄을 던져 여러 적을 한꺼번에 때린다. 몰려오는 일반 적 처리용.", forms: { 3: { mez: [MZ.push(0.15, 25)] } } },
    { id: "nurse", sprite: "nurse", name: "기간제 보건선생", grade: "희귀", role: "지원형", color: "#d7efe6", cost: 700, cooldown: 22, hp: 1600, atk: 95, range: 110, interval: 3.0, fore: 0.9, back: 0.6, speed: 32, attack: "single", mez: [],
      desc: "응급 처치: 8초마다 반경 130 안에서 체력이 가장 낮은 아군 2명의 체력을 최대 체력의 3%만큼 회복(자신 제외). 방어형과 함께 장기전에 유용.",
      heal: { every: 8, radius: 130, count: 2, exact: true, rate: 0.03 }, forms: { 3: { mod: { heal: { rate: 0.04 } } } } },
    { id: "daechul", sprite: "joseon", name: "철갑사수 이대철", grade: "영웅", role: "원거리 단일", color: "#c62828", size: 1.1, cost: 1000, cooldown: 29, hp: 2300, atk: 420, range: 250, interval: 4.0, fore: 1.2, back: 0.8, speed: 22, attack: "single", mez: [MZ.weaken(0.25, 0.25, 3)],
      desc: "고출력 무기로 체력이 높은 적을 한 발씩 크게 때린다. 탱커·보스 상대용.", forms: { 3: { mez: [MZ.disable(0.2, 2)] } } },
    { id: "dj", sprite: "dj", name: "DJ한선월", grade: "영웅", role: "메즈", color: "#00e5ff", size: 1.1, cost: 1000, cooldown: 28, hp: 2800, atk: 210, range: 160, interval: 3.2, fore: 1.3, back: 0.8, speed: 26, attack: "area", splash: 85, mez: [MZ.slow(0.3, 0.35, 3)],
      desc: "음파 장치로 넓은 범위의 적을 느리게 만든다. 적이 몰려 있을 때 진형을 늦추는 역할.", forms: { 3: { mez: [MZ.stop(0.15, 1.5)] } } },
    // ===== 시리즈 캐릭터 28종 (능력치는 레벨 1 기준. 이동 속도는 말랑이 35 = 1.0 로 환산) =====
    // --- 우당탕탕 대학교 점령기 ---
    { id: "univ1", series: "univ", sprite: "univ1", name: "철벽남 수호형", grade: "신화", role: "방어형", color: "#b71c1c", size: 1.4, cost: 950, cooldown: 28, hp: 6000, atk: 210, range: 60, interval: 3.6, fore: 1.25, back: 1.1, speed: 14.7, attack: "single", mez: [],
      desc: "거대한 책상과 사물함으로 전선을 지키는 학교 수호 인물. 빨간 과잠에 안경, 지적인 인상. 맞을 때 15% 확률로 2초간 받는 피해 25% 감소.",
      guard: { chance: 0.15, v: 0.25, duration: 2 }, forms: { 3: { mod: { guard: { chance: 0.2, v: 0.3 } } } } },
    { id: "univ2", series: "univ", sprite: "univ2", name: "강의대리출석남", grade: "신화", role: "원거리 단일", color: "#6d6d5a", cost: 900, cooldown: 26, hp: 2200, atk: 390, range: 250, interval: 3.2, fore: 0.95, back: 0.65, speed: 21, attack: "single", mez: [MZ.weaken(0.25, 0.25, 3)],
      desc: "거대한 지시봉과 칠판으로 멀리서 공격하는 사내. 안 씻은 꾀죄죄한 몰골에 후줄근한 옷. 탱커 뒤에서 보스·고체력 적을 노린다.", forms: { 3: { mez: [MZ.weaken(0.35, 0.3, 3)] } } },
    { id: "univ3", series: "univ", sprite: "univ3", name: "제논", grade: "신화", role: "범위 메즈", color: "#e0e0e0", cost: 950, cooldown: 27, hp: 2500, atk: 220, range: 150, interval: 3.5, fore: 1.4, back: 0.9, speed: 22.75, attack: "area", splash: 95, mez: [MZ.slow(0.3, 0.35, 3)],
      desc: "실험 도구와 이상한 용액을 휘두르는 화학 실험실의 사람. 다수의 적을 느리게 만들고 공격력을 깎는다.", forms: { 3: { mez: [MZ.weaken(0.2, 0.2, 3)] } } },
    { id: "univ4", series: "univ", sprite: "univ4", name: "강불끈", grade: "신화", role: "고속 돌격", color: "#1565c0", cost: 780, cooldown: 21, hp: 2600, atk: 320, range: 55, interval: 1.6, fore: 0.3, back: 0.3, speed: 57.75, attack: "single", mez: [MZ.push(0.1, 20)],
      desc: "달리기에 지나치게 진심인 학생. 육상복에 덩치가 크고 몸이 좋다. 빠르게 접근해 공격을 반복한다.", forms: { 3: { mez: [MZ.push(0.2, 35)] } } },
    { id: "univ5", series: "univ", sprite: "univ5", name: "학생회 예멘", grade: "전설", role: "회복 지원", color: "#2e7d32", cost: 1000, cooldown: 30, hp: 3200, atk: 115, range: 160, interval: 3.0, fore: 0.9, back: 0.6, speed: 24.5, attack: "single", mez: [],
      desc: "여러 학생을 통솔하고 챙기는 학생회 임원. 8초마다 반경 140 안의 아군 최대 3명을 최대 체력의 5% 회복 (자기 자신 제외).",
      heal: { every: 8, radius: 140, count: 3, exact: true, rate: 0.05 }, forms: { 3: { mod: { heal: { rate: 0.07 } } } } },
    { id: "univ6", series: "univ", sprite: "univ6", name: "시험 감독관", grade: "전설", role: "원거리 메즈", color: "#37474f", cost: 1100, cooldown: 30, hp: 2600, atk: 315, range: 240, interval: 3.0, fore: 0.9, back: 0.6, speed: 19.25, attack: "single", mez: [MZ.disable(0.3, 2)],
      desc: "규칙을 어기는 적을 찾아내는 엄격한 감독관. 적의 특수 능력을 봉쇄하는 후방 메즈형.", forms: { 3: { mez: [MZ.weaken(0.2, 0.25, 3)] } } },
    { id: "univ7", series: "univ", sprite: "univ7", name: "최고의 교수 양화순", grade: "리텍", role: "원거리 범위 특수", color: "#6a1b9a", size: 1.3, cost: 1500, cooldown: 40, hp: 3800, atk: 360, range: 270, interval: 4.2, fore: 1.7, back: 1.05, speed: 17.5, attack: "far", band: [100, 270], mez: [MZ.stop(0.15, 1)],
      desc: "학교 전체에 방송을 송출하는 거대한 이동형 방송 장치. 후방 광역 공격과 특수 메즈를 함께 한다.",
      active: { name: "긴급 방송", cooldown: 32, mult: 2.5, radius: 130, at: 260 }, forms: { 3: { mez: [MZ.disable(0.2, 2)] } } },
    // --- 신태일엔터테인먼트 ---
    { id: "ent1", series: "ent", sprite: "ent1", name: "로봉순", grade: "신화", role: "원거리 범위", color: "#d81b60", cost: 900, cooldown: 25, hp: 2300, atk: 225, range: 230, interval: 3.0, fore: 1.2, back: 0.75, speed: 29.75, attack: "far", band: [90, 230], mez: [MZ.slow(0.25, 0.3, 2.5)],
      desc: "클럽을 다니며 잘 노는 여자처럼 생긴 공연자. 앞의 적에 막히지 않고 지정 거리의 적을 한꺼번에 공격한다.", forms: { 3: { mez: [MZ.weaken(0.2, 0.2, 2)] } } },
    { id: "ent2", series: "ent", sprite: "ent2", name: "승냥이", grade: "신화", role: "아군 지원", color: "#1e88e5", cost: 850, cooldown: 24, hp: 2600, atk: 180, range: 65, interval: 2.2, fore: 0.65, back: 0.45, speed: 38.5, attack: "single", mez: [],
      desc: "파란 소주병을 늘 들고 다니는 술주정뱅이. 머리가 짧고 키가 작으며 안경을 쓴다. 9초마다 반경 150 안 아군의 이동 속도를 15% 올린다 (3형태: 공격 속도 +10%도).",
      march: { every: 9, radius: 150, speed: 1.15, rate: 1, duration: 4 }, forms: { 3: { mod: { march: { rate: 1.1 } } } } },
    { id: "ent3", series: "ent", sprite: "ent3", name: "푸워", grade: "신화", role: "방어형", color: "#f5f5f5", size: 1.4, cost: 1000, cooldown: 30, hp: 6500, atk: 230, range: 60, interval: 3.7, fore: 1.3, back: 1.1, speed: 15.75, attack: "single", mez: [],
      desc: "덩치가 큰 행동대장. 흰 반팔에 생머리. 체력이 40% 이하가 되면 6초간 받는 피해 20% 감소 (전투당 1회).",
      guard: { below: 0.4, v: 0.2, duration: 6 }, forms: { 3: { mod: { guard: { v: 0.3 } } } } },
    { id: "ent4", series: "ent", sprite: "ent4", name: "최홍철", grade: "신화", role: "범위 메즈", color: "#455a64", cost: 930, cooldown: 27, hp: 2800, atk: 195, range: 150, interval: 3.2, fore: 1.3, back: 0.8, speed: 24.5, attack: "area", splash: 75, mez: [MZ.stop(0.2, 1.2)],
      desc: "긴 기럭지와 좋은 비율의 마른 몸, 일진 옷차림. 적의 전진을 끊고 공격 타이밍을 늦춘다.", forms: { 3: { mez: [MZ.slow(0.2, 0.25, 2)] } } },
    { id: "ent5", series: "ent", sprite: "ent5", name: "미니상", grade: "전설", role: "고화력 특수", color: "#757575", cost: 1200, cooldown: 32, hp: 2700, atk: 415, range: 240, interval: 3.6, fore: 1.1, back: 0.7, speed: 21, attack: "single", mez: [],
      desc: "아이돌 같은 외모를 무기로 삼는 회색 후드집업에 비니 차림. 평소엔 높은 단일 피해, 스킬로 순간 범위 피해.",
      active: { name: "최종 편집", cooldown: 28, mult: 3, radius: 110, at: 240 }, forms: { 3: { mez: [MZ.weaken(0.25, 0.3, 3)] } } },
    { id: "ent6", series: "ent", sprite: "ent6", name: "김윤태", grade: "전설", role: "원거리 메즈", color: "#212121", cost: 1250, cooldown: 32, hp: 2600, atk: 285, range: 260, interval: 4.0, fore: 1.6, back: 1, speed: 19.25, attack: "far", band: [100, 260], mez: [MZ.disable(0.3, 2)],
      desc: "뿔테안경을 쓰면 돈에 미친 방송인으로 자아가 바뀐다. 적의 특수 능력을 봉쇄하는 후방 메즈형.", forms: { 3: { mez: [MZ.stop(0.15, 1)] } } },
    { id: "ent7", series: "ent", sprite: "ent7", name: "신태일", grade: "리텍", role: "원거리 범위", color: "#fafafa", size: 1.5, cost: 1650, cooldown: 42, hp: 3900, atk: 525, range: 280, interval: 4.8, fore: 1.9, back: 1.2, speed: 15.75, attack: "far", band: [80, 280], mez: [MZ.slow(0.25, 0.3, 3)],
      desc: "신태일 엔터테인먼트의 수장. 가장 정신 나간 짓을 많이 한다. 작은 키, 준수한 외모, 후줄근한 난닝구 한 장.",
      active: { name: "앙코르 공연", cooldown: 35, mult: 2.2, radius: 150, at: 280 }, forms: { 3: { mez: [MZ.weaken(0.2, 0.25, 3)] } } },
    // --- 비리경찰팀 ---
    { id: "pol1", series: "pol", sprite: "pol1", name: "바리케이트봇", grade: "신화", role: "방어형", color: "#455a64", size: 1.5, cost: 1050, cooldown: 30, hp: 6500, atk: 220, range: 65, interval: 3.8, fore: 1.35, back: 1.15, speed: 14.7, attack: "single", mez: [],
      desc: "이동식 도로 차단벽을 단 대형 순찰 로봇. 12초마다 2초간 받는 피해 20% 감소.",
      guard: { every: 12, v: 0.2, duration: 2 }, forms: { 3: { mod: { guard: { v: 0.3 } } } } },
    { id: "pol2", series: "pol", sprite: "pol2", name: "셜혹롬즈", grade: "신화", role: "약화 메즈", color: "#6d4c41", cost: 950, cooldown: 27, hp: 2200, atk: 265, range: 230, interval: 2.8, fore: 0.85, back: 0.55, speed: 22.75, attack: "single", mez: [MZ.weaken(0.4, 0.3, 3)],
      desc: "수첩과 돋보기로 적의 약점을 분석하는 수사관. 위험한 적의 공격력을 낮추고 특수 능력까지 봉쇄한다.", forms: { 3: { mez: [MZ.disable(0.2, 2)] } } },
    { id: "pol3", series: "pol", sprite: "pol3", name: "사이렌", grade: "신화", role: "범위 메즈", color: "#1565c0", size: 1.2, cost: 1000, cooldown: 30, hp: 3000, atk: 195, range: 170, interval: 3.4, fore: 1.35, back: 0.85, speed: 24.5, attack: "area", splash: 80, mez: [MZ.slow(0.35, 0.4, 3)],
      desc: "사이렌과 경광등으로 적의 움직임을 방해하는, 세이렌의 모습을 한 경찰 팀원. 여러 적의 이동과 공격을 함께 방해한다.", forms: { 3: { mez: [MZ.weaken(0.2, 0.2, 2)] } } },
    { id: "pol4", series: "pol", sprite: "pol4", name: "딸키장인", grade: "신화", role: "고속 돌격", color: "#263238", cost: 780, cooldown: 20, hp: 1700, atk: 210, range: 70, interval: 1.3, fore: 0.25, back: 0.25, speed: 63, attack: "single", mez: [MZ.push(0.2, 25)],
      desc: "오토바이로 전장을 빠르게 누비는 순찰 인물. 적에게 빠르게 접근해 공격을 반복한다.", forms: { 3: { mez: [MZ.stop(0.1, 1)] } } },
    { id: "pol5", series: "pol", sprite: "pol5", name: "지휘관 고영선", grade: "전설", role: "특수 메즈", color: "#283593", cost: 1250, cooldown: 32, hp: 3000, atk: 420, range: 250, interval: 3.5, fore: 1.05, back: 0.7, speed: 19.25, attack: "single", mez: [MZ.disable(0.35, 3)],
      desc: "전장을 통제하고 까다로운 적을 검거하는 40대 여성 지휘관. 특수 능력 적과 보스전에 강하다.",
      active: { name: "현장 검거", cooldown: 30, mult: 1.8, radius: 120, at: 250, stop: 1 }, forms: { 3: { mez: [MZ.weaken(0.25, 0.25, 3)] } } },
    { id: "pol6", series: "pol", sprite: "pol6", name: "교통정리 김교통", grade: "전설", role: "원거리 메즈", color: "#f9a825", cost: 1200, cooldown: 30, hp: 3500, atk: 255, range: 260, interval: 3.5, fore: 1.4, back: 0.9, speed: 19.25, attack: "far", band: [120, 260], mez: [MZ.slow(0.3, 0.45, 4)],
      desc: "도로 통제 장비로 적의 진입을 차단하는 교통 담당자. 넓은 사거리에서 다수의 적을 견제한다.", forms: { 3: { mez: [MZ.disable(0.2, 1.5)] } } },
    { id: "pol7", series: "pol", sprite: "pol7", name: "비리경찰 나우아임상영", grade: "리텍", role: "광역 지원 특수", color: "#1a237e", size: 1.6, cost: 1700, cooldown: 43, hp: 4300, atk: 375, range: 280, interval: 4.5, fore: 1.8, back: 1.15, speed: 14, attack: "far", band: [80, 280], mez: [MZ.weaken(0.2, 0.4, 3)],
      desc: "비리경찰팀의 끝판왕인 키 큰 40대 남성. 스킬로 적 전체의 이동 속도를 잠시 늦춘다 (느려짐 면역 제외).",
      active: { name: "비상 통제 구역", cooldown: 40, radius: 0, slowAll: { value: 0.35, duration: 3 } }, forms: { 3: { mez: [MZ.stop(0.1, 1)] } } },
    // --- 모종지구탐험대 ---
    { id: "space1", series: "space", sprite: "space1", name: "뽀미", grade: "신화", role: "방어·범위", color: "#26a69a", size: 1.3, cost: 1050, cooldown: 30, hp: 5800, atk: 250, range: 65, interval: 3.8, fore: 1.35, back: 1.15, speed: 17.5, attack: "area", splash: 45, mez: [MZ.slow(0.2, 0.3, 2)],
      desc: "중력 제어 장치를 단 거대한 탐사봇에 탄 작은 꼬마 여자아이. 높은 체력과 근거리 범위 공격의 전방 방어형.", forms: { 3: { mez: [MZ.weaken(0.15, 0.2, 2)] } } },
    { id: "space2", series: "space", sprite: "space2", name: "플라스마", grade: "신화", role: "고화력 단일", color: "#7cb342", cost: 1050, cooldown: 30, hp: 2000, atk: 520, range: 290, interval: 4.2, fore: 1.25, back: 0.85, speed: 19.25, attack: "single", band: [140, 290], mez: [MZ.weaken(0.3, 0.25, 3)],
      desc: "고출력 에너지 소총을 쓰는 우주 저격수. 누구나 알 법한 외계인에 다리가 8개. 가까운 적은 못 맞히지만 한 방이 강하다.", forms: { 3: { mez: [MZ.disable(0.15, 1.5)] } } },
    { id: "space3", series: "space", sprite: "space3", name: "외계생물학자 범브르", grade: "신화", role: "범위 메즈", color: "#ab47bc", cost: 1000, cooldown: 29, hp: 2800, atk: 210, range: 170, interval: 3.6, fore: 1.45, back: 0.9, speed: 22.75, attack: "area", splash: 90, mez: [MZ.slow(0.35, 0.35, 3)],
      desc: "외계 생명체를 연구하고 특수 물질을 쓰는 연구원. 다수의 적에게 느려짐과 약화를 건다.", forms: { 3: { mez: [MZ.weaken(0.2, 0.25, 3)] } } },
    { id: "space4", series: "space", sprite: "space4", name: "드렁", grade: "신화", role: "원거리 범위", color: "#ff8f00", cost: 950, cooldown: 26, hp: 2300, atk: 195, range: 250, interval: 2.8, fore: 1.1, back: 0.7, speed: 31.5, attack: "far", band: [80, 250], mez: [],
      desc: "작은 정찰 드론을 여럿 부리는 이국적인 복장의 탐험가. 빠른 주기로 여러 적을 공격하지만 한 번의 피해는 낮다.", forms: { 3: { mez: [MZ.stop(0.15, 1)] } } },
    { id: "space5", series: "space", sprite: "space5", name: "자율수리로봇 꿀봇", grade: "전설", role: "회복 지원", color: "#ffb300", cost: 1200, cooldown: 30, hp: 3300, atk: 170, range: 130, interval: 3.0, fore: 0.9, back: 0.6, speed: 22.75, attack: "single", mez: [],
      desc: "탐사대의 장비와 아군을 관리하는 자율 수리 로봇. 7초마다 반경 150 안의 아군 최대 3명을 최대 체력의 4% 회복 (자기 자신 제외).",
      heal: { every: 7, radius: 150, count: 3, exact: true, rate: 0.04 }, forms: { 3: { mod: { heal: { rate: 0.06 } } } } },
    { id: "space6", series: "space", sprite: "space6", name: "운석제어 최운석", grade: "전설", role: "범위 공격", color: "#8d6e63", cost: 1250, cooldown: 32, hp: 2700, atk: 375, range: 220, interval: 4.2, fore: 1.7, back: 1.05, speed: 19.25, attack: "area", splash: 110, mez: [MZ.push(0.25, 45)],
      desc: "소형 운석을 불러내 떨어뜨리는 우주 기술자. 강한 범위 공격으로 적의 진형을 흐트러뜨린다.", forms: { 3: { mez: [MZ.slow(0.2, 0.3, 2.5)] } } },
    { id: "space7", series: "space", sprite: "space7", name: "모종", grade: "리텍", role: "원거리 범위 특수", color: "#3949ab", size: 1.2, cost: 1650, cooldown: 42, hp: 3600, atk: 390, range: 290, interval: 4.2, fore: 1.7, back: 1.05, speed: 21, attack: "far", band: [90, 290], mez: [MZ.stop(0.15, 1.2)],
      desc: "차원 이동 장치로 공간을 왜곡하는, 탐험대 최종 장비의 사용자. 후방 범위 공격과 순간 집중 화력을 갖췄다.",
      active: { name: "차원 붕괴", cooldown: 36, mult: 2.4, radius: 130, at: 300, hits: 2, gap: 0.8 }, forms: { 3: { mez: [MZ.slow(0.2, 0.3, 3)] } } },
    // ---- 강림 보상 (30%) ----
    { id: "ttubi", sprite: "ttubi", name: "두꺼비 장군 뚜비", grade: "영웅", role: "방어형", color: "#558b2f", cost: 800, cooldown: 22, hp: 5200, atk: 130, range: 60, interval: 2.4, fore: 0.85, back: 0.7, speed: 24, attack: "area", splash: 60, dropStage: "adv1", dropChance: 0.3, mez: [MZ.slow(0.4, 0.4, 3)],
      desc: "튼튼한 배로 버티며 적을 느리게 만든다." },
    { id: "jangdok", sprite: "jangdok", name: "장독대 할머니", grade: "영웅", role: "회복 지원", color: "#8d5a3c", cost: 900, cooldown: 30, hp: 2600, atk: 90, range: 150, interval: 3.0, fore: 0.9, back: 0.6, speed: 24, attack: "single", heal: { every: 7, radius: 170, count: 4, exact: true, rate: 0.06 }, dropStage: "adv2", dropChance: 0.3, mez: [],
      desc: "구수한 장맛으로 주변 동료를 회복시킨다." },
    { id: "ijang", sprite: "ijang", name: "경운기 이장님", grade: "영웅", role: "돌격형", color: "#c62828", cost: 850, cooldown: 24, hp: 3400, atk: 220, range: 55, interval: 2.0, fore: 0.8, back: 0.5, speed: 55, attack: "area", splash: 55, dropStage: "adv3", dropChance: 0.3, mez: [MZ.push(0.5, 50)],
      desc: "경운기를 몰고 돌진해 적을 밀어낸다." },
    { id: "kkaebi", sprite: "kkaebi", name: "방망이 깨비", grade: "신화", role: "범위 메즈", color: "#00838f", cost: 1000, cooldown: 28, hp: 3200, atk: 260, range: 90, interval: 2.6, fore: 1.05, back: 0.65, speed: 30, attack: "area", splash: 80, dropStage: "adv4", dropChance: 0.3, mez: [MZ.stop(0.3, 1.5)],
      desc: "금 나와라 뚝딱! 맞은 적을 멈춰 세운다." },
    { id: "kkachi", sprite: "kkachi", name: "까치 우체부", grade: "신화", role: "원거리형", color: "#283593", cost: 950, cooldown: 27, hp: 2200, atk: 300, range: 240, interval: 2.8, fore: 0.85, back: 0.55, speed: 40, attack: "single", dropStage: "adv5", dropChance: 0.3, mez: [MZ.weaken(0.3, 0.3, 3)],
      desc: "멀리서 편지를 던져 공격력을 깎는다." },
    { id: "yongyong", sprite: "yongyong", name: "아기 이무기 용용", grade: "신화", role: "범위 메즈", color: "#26a69a", cost: 1100, cooldown: 32, hp: 2900, atk: 280, range: 180, interval: 3.2, fore: 1.3, back: 0.8, speed: 24, attack: "area", splash: 90, dropStage: "adv6", dropChance: 0.3, mez: [MZ.slow(0.6, 0.5, 3)],
      desc: "물벼락으로 여러 적을 느리게 만든다." },
    { id: "posu", sprite: "posu", name: "산군 잡는 포수", grade: "전설", role: "원거리 단일", color: "#6d4c41", cost: 1300, cooldown: 36, hp: 2600, atk: 900, range: 250, interval: 4.5, fore: 1.35, back: 0.9, speed: 20, attack: "single", dropStage: "adv7", dropChance: 0.3, mez: [],
      desc: "한 발이 묵직해 보스 잡기에 좋다." },
    { id: "chasa", sprite: "chasa", name: "저승차사 김차사", grade: "전설", role: "특수형", color: "#311b92", cost: 1250, cooldown: 34, hp: 3400, atk: 320, range: 170, interval: 2.6, fore: 1.05, back: 0.65, speed: 30, attack: "area", splash: 60, dropStage: "adv8", dropChance: 0.3, mez: [MZ.disable(0.4, 4), MZ.weaken(0.4, 0.35, 4)],
      desc: "명부를 읽어 적의 능력과 힘을 봉인한다." },
    { id: "haechi", sprite: "haechi", name: "아기 해태", grade: "전설", role: "방어형", color: "#f9a825", cost: 1150, cooldown: 34, hp: 8000, atk: 200, range: 60, interval: 2.8, fore: 1, back: 0.85, speed: 18, attack: "area", splash: 70, shield: { hp: 2500, absorb: 0.6 }, dropStage: "adv9", dropChance: 0.3, mez: [MZ.push(0.25, 40)],
      desc: "갑주를 두른 든든한 수호수." },
    { id: "miho", sprite: "miho", name: "꼬마 구미호 미호", grade: "전설", role: "범위 메즈", color: "#ec407a", cost: 1500, cooldown: 40, hp: 3200, atk: 380, range: 260, interval: 3.5, fore: 1.4, back: 0.9, speed: 26, attack: "far", band: [80, 260], dropStage: "adv10", dropChance: 0.3, mez: [MZ.stop(0.25, 1.2), MZ.slow(0.5, 0.5, 3)],
      desc: "아홉 꼬리로 넓은 구간을 홀린다." },
    // ---- 2장 클리어 보상 (일반) ----
    { id: "haenyeo", sprite: "haenyeo", name: "해녀 순덕", grade: "일반", role: "방어형", color: "#37474f", cost: 450, cooldown: 11, hp: 3000, atk: 85, range: 55, interval: 2.2, fore: 0.75, back: 0.65, speed: 30, attack: "area", splash: 50, dropStage: "s48", dropChance: 0.5, dropPity: 3, mez: [], forms: { 3: { mez: [MZ.push(0.25, 40)] } },
      desc: "40년 물질로 다져진 체력. 앞에 서서 오래 버티며 태왁을 휘둘러 주변을 한꺼번에 때린다." },
    { id: "hunter", sprite: "hunter", name: "밀림 사냥꾼 보라", grade: "일반", role: "원거리형", color: "#558b2f", cost: 520, cooldown: 14, hp: 1300, atk: 220, range: 220, interval: 3.0, fore: 0.9, back: 0.6, speed: 30, attack: "single", dropStage: "s56", dropChance: 0.5, dropPity: 3, mez: [], forms: { 3: { mez: [MZ.slow(0.3, 0.4, 3)] } },
      desc: "멀리서 활로 한 명씩 정확히 맞힌다. 몸이 약해 앞줄이 필요하다." },
    { id: "bungeo", sprite: "bungeo", name: "붕어빵 장수 만복", grade: "일반", role: "범위 메즈", color: "#bf360c", cost: 560, cooldown: 16, hp: 1900, atk: 85, range: 150, interval: 3.0, fore: 1.2, back: 0.75, speed: 28, attack: "area", splash: 70, dropStage: "s64", dropChance: 0.45, dropPity: 3, mez: [MZ.slow(0.45, 0.45, 3)], forms: { 3: { mez: [MZ.stop(0.2, 1)] } },
      desc: "뜨거운 팥앙금을 던진다. 맞은 적들은 끈적여서 느려진다." },
    { id: "camel", sprite: "camel", name: "낙타 몰이꾼 알리", grade: "일반", role: "돌격형", color: "#c77f2e", cost: 480, cooldown: 11, hp: 2100, atk: 175, range: 50, interval: 1.3, fore: 0.25, back: 0.25, speed: 70, attack: "single", dropStage: "s72", dropChance: 0.45, dropPity: 3, mez: [MZ.push(0.15, 30)], forms: { 3: { mez: [MZ.push(0.3, 45)] } },
      desc: "낙타를 타고 빠르게 파고든다. 후방의 저격수를 잡는 데 좋다." },
    { id: "tteok", sprite: "tteok", name: "달토끼 떡순이", grade: "일반", role: "회복 지원", color: "#f48fb1", cost: 700, cooldown: 22, hp: 1800, atk: 90, range: 120, interval: 2.6, fore: 0.8, back: 0.5, speed: 32, attack: "single", dropStage: "s80", dropChance: 0.4, dropPity: 3, mez: [], heal: { every: 6, radius: 150, count: 3, rate: 0.08, exact: true }, forms: { 3: { mod: { heal: { rate: 0.12 } } } },
      desc: "월식에서 풀려난 달토끼. 갓 찧은 떡을 나눠 주며 아군 3명을 치료한다." },
  ],
  enemies: [
    { id: "slime", sprite: "slime",  name: "말랑이",   color: "#8bc34a", hp: 200,  atk: 20,  range: 30,  interval: 1.3, fore: 0.4, back: 0.35, speed: 35, bounty: 25,  attack: "single", mez: [], immune: [],
      desc: "어디서나 볼 수 있는 젤리 몬스터. 약하고 느리지만 떼로 몰려온다.", ability: "특별한 능력 없음. 수로 밀어붙인다.", look: "연둣빛 반투명 몸에 반짝이는 하이라이트, 동그란 두 눈." },
    { id: "rat", sprite: "rat",    name: "들쥐",     color: "#9e9e9e", hp: 120,  atk: 25,  range: 30,  interval: 0.9, fore: 0.2, back: 0.2, speed: 75, bounty: 20,  attack: "single", mez: [], immune: [],
      desc: "먹을 걸 찾아 쏜살같이 달려드는 쥐.", ability: "이동 속도가 매우 빠르고 공격 주기가 짧다. 체력은 낮다.", look: "회색 털, 분홍 귀와 꼬리, 작고 날쌘 몸." },
    { id: "crow", sprite: "crow",   name: "까마귀",   color: "#37474f", hp: 260,  atk: 45,  range: 150, interval: 1.8, fore: 0.55, back: 0.35, speed: 40, bounty: 40,  attack: "single", mez: [], immune: [],
      desc: "높은 곳에서 노려보다 멀리서 쪼아대는 새.", ability: "사거리 150으로 아군 앞줄 너머를 공격한다.", look: "검푸른 깃털, 주황색 부리, 붉은 눈." },
    { id: "boar", sprite: "boar",   name: "멧돼지",   color: "#795548", hp: 650,  atk: 70,  range: 40,  interval: 1.6, fore: 0.5, back: 0.4, speed: 50, bounty: 70,  attack: "single", mez: [{ type: "push", chance: 0.4, value: 50 }], immune: [],
      desc: "성질 급한 들짐승. 부딪히면 아군이 튕겨 나간다.", ability: "공격 시 40% 확률로 아군을 50만큼 밀친다.", look: "갈색 털, 갈기, 하얀 엄니가 삐져나온 큰 코." },
    { id: "frog", sprite: "toad",   name: "독두꺼비", color: "#689f38", hp: 450,  atk: 40,  range: 130, interval: 1.7, fore: 0.7, back: 0.45, speed: 30, bounty: 60,  attack: "area", splash: 50, mez: [{ type: "slow", chance: 0.5, value: 0.5, duration: 4 }], immune: ["slow"],
      desc: "독 침을 뱉어 한꺼번에 느리게 만드는 두꺼비.", ability: "범위 공격, 50% 확률로 4초간 느려짐. 느려짐에는 면역.", look: "녹색 몸에 보라색 독 반점, 툭 튀어나온 눈." },
    { id: "golem", sprite: "golem", size: 1.6,  name: "돌덩이",   color: "#607d8b", hp: 2000, atk: 90,  range: 45,  interval: 2.4, fore: 0.95, back: 0.6, speed: 18, bounty: 150, attack: "area", splash: 60, mez: [], immune: ["push"],
      desc: "느리지만 단단한 돌 거인.", ability: "체력이 높고 범위 공격을 한다. 밀치기에 면역.", look: "회색 바윗덩이 몸, 노랗게 빛나는 눈." },
    { id: "ghost", sprite: "ghost",  name: "유령",     color: "#b0bec5", hp: 500,  atk: 60,  range: 100, interval: 2.0, fore: 0.6, back: 0.5, speed: 45, bounty: 80,  attack: "single", mez: [{ type: "stop", chance: 0.3, duration: 1.5 }], immune: ["stop"],
      desc: "폐가를 떠도는 한 맺힌 영혼.", ability: "30% 확률로 아군을 1.5초 멈춰 세운다. 정지에는 면역.", look: "창백한 천 조각 같은 몸, 뻥 뚫린 눈과 입." },
    { id: "witch", sprite: "witch",  name: "마녀",     color: "#8e24aa", hp: 550,  atk: 80,  range: 300, interval: 3.0, fore: 1.2, back: 0.75, speed: 25, bounty: 110, attack: "far", band: [120, 300], mez: [{ type: "weaken", chance: 0.5, value: 0.4, duration: 5 }], immune: ["weaken"],
      desc: "멀리서 저주를 거는 마법사.", ability: "거리 120~300 구간의 아군을 전부 공격하고, 50% 확률로 공격력을 40% 깎는다. 약화에는 면역.", look: "보라색 옷과 뾰족한 모자, 노란 별이 달린 지팡이." },
    { id: "jammer", sprite: "jammer", name: "방해꾼",   color: "#ff7043", hp: 700,  atk: 55,  range: 80,  interval: 1.8, fore: 0.55, back: 0.45, speed: 40, bounty: 100, attack: "single", mez: [{ type: "disable", chance: 0.5, duration: 4 }], immune: ["disable"],
      desc: "아군의 능력을 훼방 놓는 얄미운 녀석.", ability: "50% 확률로 아군의 능력(메즈)을 4초간 봉인한다. 불구에는 면역.", look: "빨간 안대와 회색 두건, 붉은 십자가 그려진 하얀 방패." },
    { id: "boss", sprite: "king", size: 1.6,   name: "대왕",     color: "#b71c1c", hp: 5000, atk: 220, range: 90,  interval: 3.0, fore: 1.2, back: 0.9, speed: 20, bounty: 400, attack: "area", splash: 90, mez: [{ type: "push", chance: 0.5, value: 80 }], immune: ["push", "stop"], boss: true,
      desc: "성을 지배하는 우두머리.", ability: "강력한 범위 공격, 50% 확률로 80만큼 밀침. 밀치기·정지에 면역. 치료 대상이 아님.", look: "금관을 쓴 붉은 왕, 보라색 망토와 커다란 검." },
    { id: "twin", sprite: "twin", name: "쌍둥이 말랑이", color: "#9ccc65", hp: 420, atk: 18, range: 45, interval: 2.5, fore: 0.75, back: 0.65, speed: 40.25, bounty: 40, attack: "single", mez: [], immune: [], split: { into: "twinling", count: 2 },
      desc: "몸 하나에 말랑이 둘이 붙어 있는 이상한 녀석. 쓰러뜨려도 끝이 아니다.", ability: "처치되면 그 자리에서 작은 말랑이 2마리로 분열한다. 분열체는 다시 분열하지 않는다. 범위 공격이 효율적이다.", look: "머리 둘 달린 연두색 젤리 덩어리." },
    { id: "twinling", sprite: "slime", size: 0.65, name: "분열 말랑이", color: "#c5e1a5", hp: 180, atk: 9, range: 35, interval: 2.2, fore: 0.65, back: 0.55, speed: 45.5, bounty: 15, attack: "single", mez: [], immune: [], hidden: true,
      desc: "쌍둥이 말랑이가 쪼개져 나온 작은 말랑이.", ability: "작고 빠르다. 더 이상 분열하지 않는다.", look: "연한 연두색의 작은 젤리." },
    { id: "mole", sprite: "mole", name: "땅굴두더지", color: "#8d6e63", hp: 700, atk: 48, range: 50, interval: 3.2, fore: 0.95, back: 0.8, speed: 22.75, bounty: 70, attack: "single", mez: [], immune: [], burrow: { every: 12, time: 2.5, speed: 43.75, ready: 0.7 },
      desc: "땅속을 파고들어 전선을 우회하는 기습꾼.", ability: "12초마다 2.5초간 땅속으로 들어가 빠르게 이동한다. 땅속에서는 공격도 받지 않고 공격도 못 하며 새 메즈도 걸리지 않는다. 나올 때 아군 최전방 뒤에 나타나고, 0.7초 준비 뒤에 공격한다. 불구 상태에서는 땅굴을 쓰지 못한다.", look: "갈색 털, 분홍 코, 커다란 노란 앞발톱." },
    { id: "medic", sprite: "medic", name: "응급요원", color: "#e0e0e0", hp: 650, atk: 18, range: 55, interval: 2.8, fore: 0.85, back: 0.7, speed: 24.5, bounty: 90, attack: "single", mez: [], immune: [], heal: { every: 7, radius: 130, count: 3, rate: 0.06 },
      desc: "전장 뒤에서 동료를 치료하는 지원병.", ability: "7초마다 반경 130 안의 적 1~3마리를 최대 체력의 6%씩 치료한다(체력이 낮은 순). 자기 자신과 보스는 치료하지 못하고, 불구 상태에서는 치료하지 못한다.", look: "하얀 가운과 모자에 붉은 십자, 빨간 구급 가방." },
    { id: "gunner", sprite: "gunner", size: 1.1, name: "포격병", color: "#6b7a52", hp: 800, atk: 90, range: 330, interval: 6.5, back: 0.5, speed: 15.75, bounty: 120, attack: "shell", band: [180, 330], splash: 75, shell: { delay: 1.2 }, mez: [], immune: [],
      desc: "멀리서 박격포를 쏘는 포병.", ability: "거리 180~330 안에서 아군이 가장 많이 모인 곳에 포격한다. 1.2초 동안 착탄 지점이 표시되고, 반경 75 안의 아군이 모두 피해를 입는다. 조준 중 정지나 불구에 걸리면 포격이 취소된다.", look: "철모를 쓴 올리브색 군복, 어깨에 멘 긴 박격포." },
    { id: "ram", sprite: "ram", size: 2, name: "성문파괴자", color: "#6d4c41", hp: 12000, atk: 220, range: 90, interval: 4.5, fore: 1.8, back: 1.35, speed: 12.25, bounty: 600, attack: "area", splash: 110, mez: [], immune: ["push", "stop"], boss: true,
      smash: { every: 3, mult: 1.6, radius: 130, push: 70, delay: 1 },
      desc: "성문을 부수러 온 거대한 공성 장비.", ability: "일반 공격(범위) 3번마다 공성강타를 쓴다. 1초 동안 범위가 표시된 뒤, 공격력 1.6배로 반경 130 안을 때리고 아군을 70만큼 밀친다. 밀치기·정지에 면역. 치료 대상이 아님.", look: "쇠로 감싼 통나무 망치와 나무 지붕, 붉은 눈이 번뜩이는 큰 수레." },
    { id:  "shieldbearer",  sprite:  "bulwark",  size:  1.3,  name:  "방패병",  color:  "#78909c",  hp:  1800,  atk:  80,  range:  55,  interval:  3.2, fore: 0.95, back: 0.8,  speed:  15.75,  bounty:  200,  attack:  "single",  mez:  [],  immune:  [],  shield:  { hp:  1100,  absorb:  0.6 },  desc:  "커다란 방패를 든 중무장 병사.",  ability:  "방패 내구도 1, 100이 남아 있는 동안 받는 피해의 60%를 방패가 흡수한다(공격 100이면 방패 60,  본체 40). 방패가 부서지면 피해를 그대로 받고 방패는 회복되지 않는다. 모든 메즈가 통한다.",  look:  "회색 갑옷과 투구,  몸만 한 쇠 방패에 금빛 문장." },
    { id:  "flagger",  sprite:  "standard",  size:  1.1,  name:  "깃발병",  color:  "#c62828",  hp:  1300,  atk:  35,  range:  60,  interval:  3.0, fore: 0.9, back: 0.75,  speed:  19.25,  bounty:  150,  attack:  "single",  mez:  [],  immune:  [],  march:  { every:  10,  radius:  160,  speed:  1.15,  rate:  1.15,  duration:  5 },  desc:  "깃발을 높이 들어 부대를 몰아붙이는 지휘병.",  ability:  "진군 명령:  10초마다 반경 160 안의 동료(자신 포함)의 이동 속도와 공격 속도를 15% 올린다(5초,  겹치지 않고 시간만 갱신). 불구 상태에서는 쓰지 못한다. 모든 메즈가 통한다.",  look:  "붉은 깃발이 달린 긴 장대를 든 병사,  노란 어깨띠." },
    { id:  "sniper",  sprite:  "marksman",  size:  1.0,  name:  "저격수",  color:  "#556b2f",  hp:  950,  atk:  190,  range:  360,  interval:  6, back: 0.5,  speed:  12.25,  bounty:  180,  attack:  "snipe",  band:  [220,  360],  snipe:  { delay:  1 },  mez:  [],  immune:  [],  desc:  "먼 곳에서 뒤쪽을 노리는 저격 전문가.",  ability:  "후방 저격:  거리 220~360 안에서 가장 뒤에 있는 아군 한 명을 노린다. 1초 동안 조준선이 보이고,  끝나면 그 한 명에게만 피해를 준다. 조준 중 정지나 불구에 걸리면 취소된다. 모든 메즈가 통한다.",  look:  "올리브색 두건과 망토,  빨간 조준경이 달린 긴 소총." },
    { id:  "kingx",  sprite:  "king",  size:  2.2,  name:  "각성한 대왕",  color:  "#880e4f",  hp:  30000,  atk:  280,  range:  110,  interval:  4.2, fore: 1.7, back: 1.25,  speed:  10.5,  bounty:  1500,  attack:  "area",  splash:  120,  mez:  [],  immune:  ["push",  "stop"],  boss:  true,  phases:  [{ below:  0.65,  atk:  330,  interval:  3.5 },  { below:  0.3,  smash:  { every:  3,  mult:  1.4,  radius:  150,  push:  60,  delay:  1.2 } }],  desc:  "1장의 마지막 보스. 대왕이 힘을 폭주시켜 각성한 모습.",  ability:  "밀치기·정지 면역(느려짐·약화·불구는 통함). 1단계 왕의 위엄:  기본 범위 공격(반경 120). 2단계 왕권 폭주(체력 65% 이하):  공격 간격 4.2→3.5초,  공격력 280→330,  몸이 붉게 깜빡인다. 3단계 왕의 포효(체력 30% 이하):  3번 공격할 때마다 1.2초 준비 뒤 반경 150의 강타(공격력 1.4배,  아군을 60 밀침).",  look:  "붉은 기운을 두른 거대한 왕,  금관과 보라색 망토,  커다란 검." },
    // ---- 2장 · 달을 삼킨 자 ----
    { id: "crab", sprite: "crab", size: 1.15, name: "갑옷게", color: "#e64a19", hp: 1500, atk: 75, range: 45, interval: 2.4, fore: 0.7, back: 0.6, speed: 20, bounty: 170, attack: "single", mez: [], immune: ["push"], shield: { hp: 900, absorb: 0.6 },
      desc: "바닷가를 지키는 커다란 게. 등딱지가 쇠처럼 단단하다.", ability: "등딱지가 남아 있는 동안 받는 피해의 60%를 막는다. 밀치기에 면역.", look: "주황색 등딱지, 커다란 집게 두 개, 눈자루." },
    { id: "jelly", sprite: "jellyfish", name: "전기 해파리", color: "#80deea", hp: 520, atk: 55, range: 170, interval: 2.4, fore: 0.95, back: 0.6, speed: 30, bounty: 110, attack: "area", splash: 60, mez: [MZ.stop(0.25, 1.2)], immune: ["stop"],
      desc: "물 밖에서도 둥둥 떠다니는 해파리. 촉수에 전기가 흐른다.", ability: "사거리 170의 범위 공격, 25% 확률로 1.2초 감전(정지). 정지에 면역.", look: "하늘색 반투명 갓과 길게 늘어진 촉수." },
    { id: "kraken", sprite: "kraken", size: 2, name: "심해 대왕문어", color: "#8e44ad", hp: 16000, atk: 200, range: 120, interval: 3.6, fore: 1.45, back: 1.1, speed: 12, bounty: 900, attack: "area", splash: 120, mez: [MZ.slow(0.6, 0.5, 4)], immune: ["push", "stop"], boss: true, smash: { every: 4, mult: 1.6, radius: 150, push: 80, delay: 1.1 },
      desc: "바닷길을 막아선 거대한 문어.", ability: "느려지게 하는 넓은 범위 공격. 4번째마다 다리로 내려쳐 아군을 밀친다. 밀치기·정지에 면역.", look: "보랏빛 거대한 머리, 노란 눈, 꿈틀대는 다리." },
    { id: "monkey", sprite: "monkey", name: "도둑 원숭이", color: "#a1662f", hp: 330, atk: 48, range: 90, interval: 1.0, fore: 0.2, back: 0.2, speed: 80, bounty: 60, attack: "single", mez: [], immune: [],
      desc: "나무를 타고 순식간에 덤벼드는 원숭이.", ability: "아주 빠르고, 조금 떨어진 곳에서 돌을 던진다.", look: "갈색 털, 살구색 얼굴, 긴 꼬리." },
    { id: "shaman", sprite: "shaman", name: "정글 주술사", color: "#2e7d32", hp: 900, atk: 60, range: 190, interval: 3.0, fore: 1.2, back: 0.75, speed: 22, bounty: 160, attack: "area", splash: 50, mez: [MZ.weaken(0.4, 0.3, 4)], immune: ["weaken"], heal: { every: 6, radius: 160, count: 4, rate: 0.08 },
      desc: "가면을 쓰고 동료를 되살리는 주술사.", ability: "6초마다 주변 동료 최대 4명을 8%씩 치료한다. 공격은 약화를 건다. 약화에 면역.", look: "커다란 나무 가면, 풀잎 치마, 해골 지팡이." },
    { id: "flytrap", sprite: "flytrap", size: 2, name: "식인꽃 여왕", color: "#c2185b", hp: 20000, atk: 230, range: 130, interval: 3.8, fore: 1.5, back: 1.15, speed: 9, bounty: 1100, attack: "area", splash: 110, mez: [MZ.disable(0.5, 4)], immune: ["push", "stop", "disable"], boss: true, split: { into: "sprout", count: 3 },
      desc: "밀림 한가운데 뿌리내린 거대한 식인꽃.", ability: "물리면 50% 확률로 4초간 능력이 봉인된다. 쓰러지면 새싹 3마리가 튀어나온다.", look: "이빨이 가득한 분홍 꽃잎, 굵은 초록 줄기." },
    { id: "sprout", sprite: "flytrap", size: 0.8, name: "식인꽃 새싹", color: "#f06292", hp: 700, atk: 60, range: 40, interval: 1.6, fore: 0.5, back: 0.4, speed: 40, bounty: 30, attack: "single", mez: [], immune: [], hidden: true,
      desc: "식인꽃에서 떨어져 나온 새싹.", ability: "작지만 사납게 문다.", look: "작은 분홍 꽃." },
    { id: "yeti", sprite: "yeti", size: 1.6, name: "설인", color: "#e3f2fd", hp: 2600, atk: 130, range: 50, interval: 2.6, fore: 1.05, back: 0.65, speed: 24, bounty: 220, attack: "area", splash: 65, mez: [MZ.push(0.4, 60)], immune: ["slow"],
      desc: "눈 속에 숨어 살던 거대한 털북숭이.", ability: "단단한 몸으로 범위 공격, 40% 확률로 밀친다. 느려짐에 면역.", look: "하얀 털, 푸른 얼굴, 굵은 팔." },
    { id: "snowman", sprite: "snowman", name: "심술 눈사람", color: "#fafafa", hp: 700, atk: 50, range: 140, interval: 2.2, fore: 0.65, back: 0.45, speed: 28, bounty: 90, attack: "single", mez: [MZ.slow(0.6, 0.5, 3)], immune: ["slow"], split: { into: "snowball", count: 2 },
      desc: "눈을 뭉쳐 던지는 성격 나쁜 눈사람.", ability: "60% 확률로 느려지게 한다. 부서지면 눈덩이 2개로 갈라진다.", look: "당근 코, 빨간 목도리, 나뭇가지 팔." },
    { id: "snowball", sprite: "snowman", size: 0.65, name: "눈덩이", color: "#e1f5fe", hp: 220, atk: 25, range: 35, interval: 1.4, fore: 0.3, back: 0.3, speed: 60, bounty: 15, attack: "single", mez: [], immune: ["slow"], hidden: true,
      desc: "눈사람의 조각.", ability: "작고 빠르다.", look: "작은 눈뭉치." },
    { id: "frost", sprite: "frostking", size: 2.1, name: "서리 거인", color: "#4fc3f7", hp: 26000, atk: 260, range: 110, interval: 4.0, fore: 1.6, back: 1.2, speed: 10, bounty: 1300, attack: "area", splash: 130, mez: [MZ.stop(0.4, 1.5)], immune: ["push", "stop", "slow"], boss: true, guard: { every: 12, duration: 4, v: 0.6 },
      desc: "얼음 산맥의 주인.", ability: "12초마다 4초간 얼음 갑옷을 둘러 피해를 60% 줄인다. 공격에 40% 확률로 얼어붙는다.", look: "얼음 뿔과 수염을 가진 푸른 거인." },
    { id: "scorpion", sprite: "scorpion", size: 1.1, name: "모래 전갈", color: "#bf8f30", hp: 900, atk: 105, range: 55, interval: 2.2, fore: 0.65, back: 0.55, speed: 32, bounty: 120, attack: "single", mez: [MZ.weaken(0.5, 0.4, 4)], immune: [], burrow: { every: 11, time: 2.5, speed: 55, ready: 0.5 },
      desc: "모래 밑으로 파고드는 독전갈.", ability: "11초마다 땅속으로 숨어 전선 뒤로 파고든다. 독침은 공격력을 깎는다.", look: "황토색 갑각, 치켜든 독침, 두 집게." },
    { id: "mummy", sprite: "mummy", name: "미라 병사", color: "#d7ccc8", hp: 1300, atk: 80, range: 40, interval: 1.8, fore: 0.55, back: 0.45, speed: 26, bounty: 130, attack: "single", mez: [MZ.slow(0.4, 0.4, 3)], immune: ["weaken"], guard: { below: 0.35, duration: 5, v: 0.8 },
      desc: "천 년 동안 무덤을 지킨 병사.", ability: "체력이 35% 아래가 되면 5초간 피해를 80% 줄이며 버틴다. 약화에 면역.", look: "누런 붕대 사이로 빛나는 초록 눈." },
    { id: "pharaoh", sprite: "pharaoh", size: 1.8, name: "태양왕", color: "#ffb300", hp: 28000, atk: 240, range: 320, interval: 4.5, fore: 1.8, back: 1.35, speed: 10, bounty: 1500, attack: "far", band: [60, 320], mez: [MZ.weaken(0.6, 0.4, 5)], immune: ["push", "stop", "weaken"], boss: true, march: { every: 9, radius: 220, speed: 1.3, rate: 1.25, duration: 5 },
      desc: "사막 아래에서 깨어난 고대의 왕.", ability: "넓은 구간을 태양빛으로 태워 약화시키고, 9초마다 부하들을 빠르게 만든다.", look: "금색과 파란 줄무늬 관, 황금 지팡이." },
    { id: "rabbit", sprite: "moonrabbit", name: "달토끼 돌격병", color: "#b39ddb", hp: 600, atk: 90, range: 35, interval: 0.9, fore: 0.2, back: 0.2, speed: 90, bounty: 70, attack: "single", mez: [], immune: [],
      desc: "월식에 홀린 달토끼. 눈이 붉게 빛난다.", ability: "매우 빠르고 연달아 때린다.", look: "보랏빛 털, 긴 귀, 붉은 눈, 작은 절굿공이." },
    { id: "ufo", sprite: "ufo", size: 1.2, name: "감시 비행체", color: "#7e57c2", hp: 1400, atk: 260, range: 380, interval: 5.5, back: 0.5, speed: 16, bounty: 220, attack: "snipe", band: [200, 380], snipe: { delay: 1.1 }, mez: [], immune: ["push"],
      desc: "달의 지배자가 띄운 감시 장치.", ability: "거리 200~380 안에서 가장 뒤의 아군을 광선으로 저격한다. 밀치기에 면역.", look: "은색 접시 모양, 보라색 유리 돔, 붉은 광선구." },
    { id: "eclipse", sprite: "eclipse", size: 2.4, name: "월식", color: "#4527a0", hp: 48000, atk: 300, range: 150, interval: 4.2, fore: 1.7, back: 1.25, speed: 8, bounty: 3000, attack: "area", splash: 150, mez: [MZ.disable(0.3, 3)], immune: ["push", "stop", "disable"], boss: true,
      phases: [{ below: 0.7, atk: 360, interval: 3.6 }, { below: 0.4, smash: { every: 3, mult: 1.5, radius: 180, push: 90, delay: 1.1 } }, { below: 0.15, atk: 460, interval: 2.8 }],
      desc: "달을 삼킨 자. 1장의 대왕을 뒤에서 조종한 진짜 주인.", ability: "세 번 변한다. 70%에서 공격이 빨라지고, 40%부터 3번째마다 대지를 내려치며, 15%에서 폭주한다.", look: "검은 달 몸체에 보랏빛 불꽃 고리, 하나뿐인 금빛 눈." },
    // ---- 강림 보스 ----
    { id: "toadking", sprite: "toadking", size: 2.3, name: "폭식의 두꺼비왕", color: "#6d9b3a", hp: 30000, atk: 180, range: 90, interval: 3.5, fore: 1.4, back: 1.05, speed: 12, bounty: 2000, attack: "area", splash: 110, boss: true, mez: [MZ.slow(0.5, 0.45, 4)], immune: ["push", "stop"],
      desc: "무엇이든 삼켜 버리는 늪의 왕.", ability: "넓은 범위 공격으로 느리게 만든다.", look: "왕관을 쓴 거대한 두꺼비." },
    { id: "jarlord", sprite: "jarlord", size: 2.3, name: "성난 장독대 거인", color: "#8a5a3c", hp: 34000, atk: 200, range: 80, interval: 4.0, fore: 1.6, back: 1.2, speed: 9, bounty: 2000, attack: "area", splash: 120, shield: { hp: 8000, absorb: 0.6 }, boss: true, mez: [], immune: ["push", "stop"],
      desc: "백 년 묵은 장독이 깨어났다.", ability: "두꺼운 장독 껍질이 피해를 막는다.", look: "장독 몸통에 화난 눈." },
    { id: "tractor", sprite: "tractor", size: 2.1, name: "폭주 경운기", color: "#d64533", hp: 32000, atk: 190, range: 70, interval: 2.2, fore: 0.9, back: 0.65, speed: 30, bounty: 2000, attack: "area", splash: 90, boss: true, mez: [MZ.push(0.5, 70)], immune: ["push", "stop"],
      desc: "주인 없이 내달리는 경운기.", ability: "빠르게 달려와 밀쳐 낸다.", look: "붉은 차체와 커다란 바퀴." },
    { id: "goblinlord", sprite: "goblinlord", size: 2.3, name: "한밤의 도깨비대왕", color: "#3d7a8a", hp: 38000, atk: 230, range: 100, interval: 3.2, fore: 1.3, back: 0.95, speed: 15, bounty: 2000, attack: "area", splash: 120, smash: { every: 3, mult: 1.6, radius: 160, push: 80, delay: 1.1 }, boss: true, mez: [MZ.stop(0.25, 1.5)], immune: ["push", "stop"],
      desc: "씨름을 좋아하는 도깨비의 우두머리.", ability: "방망이를 내려치고 발을 묶는다.", look: "뿔 하나와 가시 방망이." },
    { id: "magpiequeen", sprite: "magpiequeen", size: 2.2, name: "폭풍 까치여왕", color: "#3a4a7a", hp: 30000, atk: 220, range: 220, interval: 3.6, fore: 1.45, back: 1.1, speed: 16, bounty: 2000, attack: "far", band: [0, 220], boss: true, mez: [MZ.weaken(0.5, 0.35, 4)], immune: ["push", "stop"],
      desc: "폭풍을 몰고 다니는 까치의 여왕.", ability: "앞의 아군을 모두 쪼며 공격력을 깎는다.", look: "검푸른 큰 날개와 금관." },
    { id: "imugi", sprite: "imugi", size: 2.5, name: "천년 이무기", color: "#2f8a6a", hp: 42000, atk: 250, range: 150, interval: 3.8, fore: 1.5, back: 1.15, speed: 11, bounty: 2000, attack: "area", splash: 140, phases: [{ below: 0.5, atk: 320, interval: 3.0 }], boss: true, mez: [MZ.slow(0.5, 0.5, 4)], immune: ["push", "stop"],
      desc: "용이 되지 못해 화가 난 뱀.", ability: "체력이 절반이 되면 사나워진다.", look: "비늘 덮인 긴 몸." },
    { id: "blacktiger", sprite: "blacktiger", size: 2.3, name: "검은 산군", color: "#4a4a55", hp: 45000, atk: 300, range: 80, interval: 2.6, fore: 1.05, back: 0.8, speed: 28, bounty: 2000, attack: "area", splash: 90, phases: [{ below: 0.4, atk: 380, interval: 2.0 }], boss: true, mez: [MZ.push(0.35, 60)], immune: ["push", "stop"],
      desc: "산을 지배하는 검은 호랑이.", ability: "빠르고 강하며 다칠수록 난폭해진다.", look: "검은 털과 금빛 눈." },
    { id: "ferryman", sprite: "ferryman", size: 2.3, name: "저승 뱃사공", color: "#5a4a78", hp: 40000, atk: 260, range: 250, interval: 4.5, fore: 1.8, back: 1.35, speed: 9, bounty: 2000, attack: "far", band: [60, 250], boss: true, mez: [MZ.disable(0.5, 4)], immune: ["push", "stop"],
      desc: "강 건너로 데려가려는 뱃사공.", ability: "먼 거리를 휩쓸고 능력을 봉인한다.", look: "삿갓과 긴 노." },
    { id: "darkhaetae", sprite: "darkhaetae", size: 2.5, name: "타락한 해태", color: "#b8862b", hp: 55000, atk: 280, range: 100, interval: 3.8, fore: 1.5, back: 1.15, speed: 10, bounty: 2000, attack: "area", splash: 130, shield: { hp: 12000, absorb: 0.6 }, smash: { every: 4, mult: 1.6, radius: 170, push: 90, delay: 1.1 }, boss: true, mez: [], immune: ["push", "stop"],
      desc: "정의를 잊어버린 수호수.", ability: "갑주가 단단하고 땅을 내려친다.", look: "갈기와 뿔이 난 황금 짐승." },
    { id: "gumiho", sprite: "gumiho", size: 2.5, name: "천호 구미호", color: "#e8e0f0", hp: 60000, atk: 320, range: 200, interval: 3.4, fore: 1.35, back: 1, speed: 14, bounty: 2000, attack: "far", band: [0, 200], phases: [{ below: 0.6, atk: 380, interval: 3.0 }, { below: 0.25, atk: 460, interval: 2.5 }], boss: true, mez: [MZ.stop(0.2, 1.5), MZ.weaken(0.4, 0.35, 4)], immune: ["push", "stop"],
      desc: "천 년을 산 아홉 꼬리 여우.", ability: "홀려서 멈춰 세우며 점점 강해진다.", look: "하얀 털과 아홉 꼬리." },
    // ---- 3~5장 ----
    { id: "cinderdog", sprite: "cinderdog", size: 1, name: "잿불 사냥개", color: "#8d4a3a", hp: 420, atk: 55, range: 35, interval: 1.0, fore: 0.2, back: 0.2, speed: 70, bounty: 45, attack: "single", mez: [], immune: [],
      desc: "재 속에서 불씨를 물고 뛰쳐나오는 사냥개.", ability: "아주 빠르고 자주 문다.", look: "검붉은 몸, 등에 이글거리는 불씨." },
    { id: "ashknight", sprite: "ashknight", size: 1.15, name: "잿빛 기사", color: "#78747c", hp: 1600, atk: 95, range: 50, interval: 2.6, fore: 0.8, back: 0.65, speed: 20, bounty: 180, attack: "single", shield: { hp: 900, absorb: 0.55 }, mez: [], immune: [],
      desc: "무너진 왕국을 아직도 지키는 기사.", ability: "방패가 남아 있는 동안 피해의 55%를 막는다.", look: "재를 뒤집어쓴 갑옷과 검." },
    { id: "scarecrow", sprite: "scarecrow", size: 1, name: "불씨 허수아비", color: "#c08a3e", hp: 620, atk: 60, range: 140, interval: 2.4, fore: 0.95, back: 0.6, speed: 24, bounty: 100, attack: "area", splash: 55, mez: [MZ.weaken(0.45, 0.3, 4)], immune: ["weaken"],
      desc: "타다 남은 밭에 홀로 선 허수아비.", ability: "범위 공격으로 공격력을 깎는다. 약화에 면역.", look: "밀짚모자와 불붙은 호박 머리." },
    { id: "digger", sprite: "digger", size: 1, name: "해골 광부", color: "#b8b0a0", hp: 700, atk: 70, range: 45, interval: 2.0, fore: 0.6, back: 0.5, speed: 28, bounty: 110, attack: "single", burrow: { every: 11, time: 2.2, speed: 45, ready: 0.7 }, mez: [], immune: [],
      desc: "무너진 갱도에서 일하다 잊힌 광부.", ability: "땅속으로 들어가 전선을 지나온다.", look: "안전모를 쓴 해골과 곡괭이." },
    { id: "lantern", sprite: "lantern", size: 0.9, name: "도깨비 등불", color: "#4fc3f7", hp: 480, atk: 55, range: 170, interval: 2.6, fore: 0.8, back: 0.5, speed: 34, bounty: 100, attack: "single", mez: [MZ.stop(0.25, 1.4)], immune: ["stop"],
      desc: "길 잃은 이를 홀리는 푸른 불.", ability: "25% 확률로 아군을 멈춰 세운다. 정지에 면역.", look: "떠다니는 푸른 불꽃과 눈 두 개." },
    { id: "vulture", sprite: "vulture", size: 1, name: "송장 독수리", color: "#5d4a6e", hp: 560, atk: 85, range: 190, interval: 2.3, fore: 0.7, back: 0.45, speed: 45, bounty: 120, attack: "single", mez: [], immune: [],
      desc: "전쟁터 하늘을 맴도는 독수리.", ability: "앞줄 너머를 쪼아 댄다.", look: "벗겨진 머리, 검보랏빛 날개." },
    { id: "drummer", sprite: "drummer", size: 1.1, name: "폐허의 북잡이", color: "#a63d3d", hp: 1200, atk: 35, range: 60, interval: 3.0, fore: 0.9, back: 0.75, speed: 20, bounty: 160, attack: "single", march: { every: 9, radius: 170, speed: 1.2, rate: 1.2, duration: 5 }, mez: [], immune: [],
      desc: "죽은 병사를 북소리로 일으켜 세운다.", ability: "주변 적의 이동과 공격을 빠르게 한다.", look: "커다란 북을 멘 붉은 옷." },
    { id: "harpy", sprite: "harpy", size: 1, name: "하피", color: "#e58fb0", hp: 650, atk: 70, range: 120, interval: 1.8, fore: 0.55, back: 0.45, speed: 55, bounty: 110, attack: "single", mez: [MZ.push(0.3, 40)], immune: [],
      desc: "구름 사이를 빠르게 가르는 새 여인.", ability: "빠르게 날아와 30% 확률로 밀친다.", look: "분홍 깃털 날개와 갈고리 발." },
    { id: "cloudling", sprite: "cloudling", size: 1, name: "먹구름 정령", color: "#90a4ae", hp: 900, atk: 65, range: 190, interval: 2.8, fore: 1.1, back: 0.7, speed: 25, bounty: 130, attack: "area", splash: 60, mez: [MZ.slow(0.5, 0.45, 3)], immune: ["slow"],
      desc: "비를 머금은 작은 구름.", ability: "범위 공격으로 느리게 만든다. 느려짐에 면역.", look: "눈썹을 찌푸린 잿빛 구름." },
    { id: "gryphon", sprite: "gryphon", size: 1.35, name: "그리핀", color: "#d9a441", hp: 2600, atk: 150, range: 60, interval: 2.6, fore: 1.05, back: 0.65, speed: 38, bounty: 260, attack: "area", splash: 70, mez: [], immune: [],
      desc: "하늘섬의 문지기 맹수.", ability: "튼튼한 몸으로 범위를 할퀸다.", look: "독수리 머리와 사자 몸, 큰 날개." },
    { id: "priest", sprite: "priest", size: 1, name: "타락한 신관", color: "#6a5acd", hp: 850, atk: 50, range: 170, interval: 2.8, fore: 0.85, back: 0.55, speed: 23, bounty: 160, attack: "single", heal: { every: 6, radius: 170, count: 3, rate: 0.07 }, mez: [MZ.weaken(0.3, 0.25, 4)], immune: [],
      desc: "신전을 버리고 어둠을 섬기게 된 신관.", ability: "동료를 7%씩 치료하고 공격은 약화를 건다.", look: "보라색 법의와 금빛 지팡이." },
    { id: "spark", sprite: "spark", size: 0.9, name: "번개 도깨비", color: "#ffd54f", hp: 760, atk: 75, range: 130, interval: 1.9, fore: 0.55, back: 0.45, speed: 42, bounty: 130, attack: "single", mez: [MZ.disable(0.35, 3.5)], immune: ["disable"],
      desc: "벼락이 칠 때마다 튀어나오는 도깨비.", ability: "35% 확률로 아군의 능력을 봉인한다.", look: "노란 몸에 번개 모양 뿔." },
    { id: "ballista", sprite: "ballista", size: 1.25, name: "하늘 투석기", color: "#8d6e63", hp: 1100, atk: 100, range: 320, interval: 6.0, back: 0.5, speed: 14, bounty: 170, attack: "shell", band: [170, 320], splash: 75, shell: { delay: 1.2 }, mez: [], immune: [],
      desc: "구름 위에서 바위를 날리는 태엽 장치.", ability: "아군이 모인 곳에 바위를 떨어뜨린다.", look: "나무 바퀴와 긴 팔, 커다란 돌." },
    { id: "imp", sprite: "imp", size: 0.85, name: "용암 임프", color: "#f4511e", hp: 520, atk: 85, range: 40, interval: 1.0, fore: 0.2, back: 0.2, speed: 65, bounty: 70, attack: "single", mez: [], immune: [],
      desc: "용암 속에서 튀어 오르는 꼬마 악마.", ability: "빠르고 자주 할퀸다.", look: "주황 몸, 뿔 두 개와 꼬리." },
    { id: "magmaman", sprite: "magmaman", size: 1.6, name: "용암 골렘", color: "#bf360c", hp: 4200, atk: 170, range: 55, interval: 2.8, fore: 1, back: 0.85, speed: 17, bounty: 300, attack: "area", splash: 85, mez: [], immune: ["push"],
      desc: "식지 않은 용암이 뭉친 거인.", ability: "아주 단단하고 범위 공격을 한다. 밀치기에 면역.", look: "검은 바위 틈으로 흐르는 용암." },
    { id: "wraith", sprite: "wraith", size: 1.1, name: "서리 망령", color: "#81d4fa", hp: 950, atk: 90, range: 160, interval: 2.4, fore: 0.7, back: 0.5, speed: 40, bounty: 150, attack: "single", mez: [MZ.slow(0.6, 0.5, 3), MZ.stop(0.15, 1)], immune: ["slow"],
      desc: "얼어 죽은 병사의 원한.", ability: "느리게 만들고 가끔 얼려 버린다.", look: "반투명한 푸른 두건과 텅 빈 눈." },
    { id: "icearcher", sprite: "icearcher", size: 1, name: "얼음 궁수", color: "#4db6ac", hp: 1100, atk: 210, range: 350, interval: 5.5, back: 0.5, speed: 14, bounty: 190, attack: "snipe", band: [200, 350], snipe: { delay: 1.1 }, mez: [], immune: [],
      desc: "수정 화살로 뒤쪽을 노리는 궁수.", ability: "가장 뒤의 아군을 조준해 쏜다.", look: "청록 두건과 긴 얼음 활." },
    { id: "voidblob", sprite: "voidblob", size: 1.25, name: "공허 덩어리", color: "#7e57c2", hp: 1900, atk: 110, range: 50, interval: 2.6, fore: 1.05, back: 0.65, speed: 24, bounty: 200, attack: "area", splash: 60, split: { into: "voidmite", count: 2 }, mez: [], immune: [],
      desc: "공허에서 흘러나온 덩어리.", ability: "쓰러지면 공허 조각 2마리로 갈라진다.", look: "보랏빛 덩어리와 눈 세 개." },
    { id: "voidmite", sprite: "voidmite", size: 0.75, name: "공허 조각", color: "#b39ddb", hp: 600, atk: 55, range: 35, interval: 1.3, fore: 0.4, back: 0.35, speed: 55, bounty: 40, attack: "single", mez: [], immune: [],
      desc: "공허의 부스러기.", ability: "작고 빠르게 달려든다.", look: "연보라 결정 몸과 다리." },
    { id: "reaper", sprite: "reaper", size: 1.3, name: "심연의 사신", color: "#4a3f66", hp: 2300, atk: 230, range: 75, interval: 3.2, fore: 0.95, back: 0.8, speed: 30, bounty: 320, attack: "single", mez: [MZ.weaken(0.6, 0.4, 5)], immune: ["weaken"],
      desc: "낫을 끌고 다니는 사신.", ability: "한 방이 아주 아프고 공격력을 깎는다.", look: "검은 망토, 붉은 눈, 커다란 낫." },
    { id: "gatelord", sprite: "gatelord", size: 2, name: "성문의 재거인", color: "#8a817c", hp: 17000, atk: 200, range: 95, interval: 3.8, fore: 1.5, back: 1.15, speed: 12, bounty: 1133, attack: "area", splash: 110, smash: { every: 3, mult: 1.5, radius: 140, push: 70, delay: 1.1 }, boss: true, mez: [], immune: ["push", "stop"],
      desc: "무너진 성문을 혼자 막고 선 거인.", ability: "3번째마다 땅을 내려친다.", look: "재투성이 거구와 부서진 성문 조각." },
    { id: "wormking", sprite: "wormking", size: 2.1, name: "갱도의 지렁이 왕", color: "#c2857a", hp: 16000, atk: 180, range: 80, interval: 3.2, fore: 1.3, back: 0.95, speed: 15, bounty: 1066, attack: "area", splash: 90, burrow: { every: 13, time: 2.5, speed: 40, ready: 0.9 }, boss: true, mez: [MZ.slow(0.4, 0.4, 3)], immune: ["push", "stop"],
      desc: "광산 가장 깊은 곳의 주인.", ability: "땅속으로 파고들어 다가온다.", look: "분홍빛 마디 몸과 둥근 이빨 입." },
    { id: "elderwood", sprite: "elderwood", size: 2.3, name: "뒤틀린 고목", color: "#6d5b3f", hp: 20000, atk: 190, range: 150, interval: 4.0, fore: 1.6, back: 1.2, speed: 8, bounty: 1333, attack: "area", splash: 120, boss: true, mez: [MZ.disable(0.5, 4)], immune: ["push", "stop", "disable"],
      desc: "숲을 말려 버린 늙은 나무.", ability: "넓은 범위의 뿌리 공격, 능력을 봉인한다.", look: "얼굴이 새겨진 마른 거목." },
    { id: "whiteknight", sprite: "whiteknight", size: 1.9, name: "국경의 백기사", color: "#cfd8dc", hp: 19000, atk: 210, range: 80, interval: 3.4, fore: 1.35, back: 1, speed: 14, bounty: 1266, attack: "area", splash: 100, shield: { hp: 7000, absorb: 0.6 }, boss: true, mez: [MZ.push(0.5, 70)], immune: ["push", "stop"],
      desc: "얼어붙은 국경을 지키는 기사.", ability: "큰 방패로 버티며 아군을 밀친다.", look: "서리 갑옷, 대검과 방패." },
    { id: "ashlord", sprite: "ashlord", size: 2.2, name: "재의 군주", color: "#5f5563", hp: 24000, atk: 230, range: 120, interval: 3.6, fore: 1.45, back: 1.1, speed: 11, bounty: 1600, attack: "area", splash: 120, phases: [{ below: 0.6, atk: 280, interval: 3.0 }, { below: 0.25, smash: { every: 3, mult: 1.5, radius: 160, push: 80, delay: 1.1 } }], boss: true, mez: [MZ.weaken(0.5, 0.35, 4)], immune: ["push", "stop"],
      desc: "왕국을 재로 만든 장본인.", ability: "체력이 줄면 빨라지고 대지를 내려친다.", look: "불타는 왕관과 잿빛 망토." },
    { id: "skywhale", sprite: "skywhale", size: 2.4, name: "하늘 고래", color: "#5c8bc4", hp: 22000, atk: 200, range: 130, interval: 4.2, fore: 1.7, back: 1.25, speed: 10, bounty: 1466, attack: "area", splash: 140, boss: true, mez: [MZ.push(0.6, 90)], immune: ["push", "stop"],
      desc: "구름 바다를 헤엄치는 거대한 고래.", ability: "넓게 들이받아 아군을 날려 버린다.", look: "푸른 몸, 흰 배, 작은 날개." },
    { id: "highpriest", sprite: "highpriest", size: 1.9, name: "타락한 대신관", color: "#7b4fa0", hp: 20000, atk: 190, range: 200, interval: 3.8, fore: 1.5, back: 1.15, speed: 11, bounty: 1333, attack: "area", splash: 90, heal: { every: 7, radius: 220, count: 5, rate: 0.08 }, boss: true, mez: [MZ.weaken(0.6, 0.4, 5)], immune: ["push", "stop", "weaken"],
      desc: "신전의 모든 것을 타락시킨 대신관.", ability: "부하를 치료하며 약화를 뿌린다.", look: "높은 관과 검은 법의." },
    { id: "thunderbeast", sprite: "thunderbeast", size: 2, name: "뇌수", color: "#f2c230", hp: 23000, atk: 220, range: 100, interval: 2.9, fore: 1.15, back: 0.85, speed: 16, bounty: 1533, attack: "area", splash: 110, boss: true, mez: [MZ.stop(0.35, 1.5)], immune: ["push", "stop"],
      desc: "번개를 삼킨 짐승.", ability: "빠른 범위 공격으로 감전시킨다.", look: "노란 갈기와 번개 뿔." },
    { id: "starcolossus", sprite: "starcolossus", size: 2.3, name: "별의 거신", color: "#546e7a", hp: 26000, atk: 220, range: 330, interval: 5.5, back: 0.5, speed: 8, bounty: 1733, attack: "shell", band: [80, 330], splash: 110, shell: { delay: 1.3 }, boss: true, mez: [], immune: ["push", "stop"],
      desc: "분화구에서 깨어난 돌 거신.", ability: "멀리서 운석을 던진다.", look: "별빛이 새는 바위 몸." },
    { id: "skydragon", sprite: "skydragon", size: 2.4, name: "하늘용", color: "#3fae8c", hp: 30000, atk: 250, range: 160, interval: 3.6, fore: 1.45, back: 1.1, speed: 13, bounty: 2000, attack: "area", splash: 130, phases: [{ below: 0.5, atk: 320, interval: 3.0 }], boss: true, mez: [MZ.slow(0.5, 0.4, 4)], immune: ["push", "stop"],
      desc: "하늘섬 가장 높은 둥지의 용.", ability: "체력이 절반이 되면 사나워진다.", look: "비취색 비늘과 큰 날개." },
    { id: "lavaking", sprite: "lavaking", size: 2.3, name: "용암왕", color: "#e64a19", hp: 30000, atk: 270, range: 100, interval: 3.8, fore: 1.5, back: 1.15, speed: 11, bounty: 2000, attack: "area", splash: 130, smash: { every: 3, mult: 1.6, radius: 170, push: 90, delay: 1.1 }, boss: true, mez: [], immune: ["push", "stop"],
      desc: "녹아내리는 성의 왕.", ability: "3번째마다 용암을 터뜨린다.", look: "녹은 왕관과 용암 망치." },
    { id: "icequeen", sprite: "icequeen", size: 2, name: "얼음 여왕", color: "#90caf9", hp: 27000, atk: 230, range: 260, interval: 4.0, fore: 1.6, back: 1.2, speed: 10, bounty: 1800, attack: "far", band: [0, 260], boss: true, mez: [MZ.slow(0.8, 0.5, 4), MZ.stop(0.25, 1.5)], immune: ["push", "stop", "slow"],
      desc: "궁전을 영원히 얼린 여왕.", ability: "앞의 모든 아군을 얼려 느리게 한다.", look: "수정 관과 긴 얼음 드레스." },
    { id: "voideye", sprite: "voideye", size: 2.2, name: "공허의 눈", color: "#673ab7", hp: 30000, atk: 240, range: 240, interval: 4.2, fore: 1.7, back: 1.25, speed: 9, bounty: 2000, attack: "far", band: [0, 240], boss: true, mez: [MZ.disable(0.6, 4)], immune: ["push", "stop", "disable"],
      desc: "틈 너머에서 지켜보는 눈.", ability: "구간 안의 아군을 모두 공격하고 능력을 봉인한다.", look: "촉수에 둘러싸인 커다란 외눈." },
    { id: "leviathan", sprite: "leviathan", size: 2.4, name: "심연의 해룡", color: "#00838f", hp: 36000, atk: 260, range: 130, interval: 3.8, fore: 1.5, back: 1.15, speed: 11, bounty: 2400, attack: "area", splash: 150, smash: { every: 4, mult: 1.6, radius: 180, push: 100, delay: 1.2 }, boss: true, mez: [MZ.slow(0.5, 0.5, 4)], immune: ["push", "stop"],
      desc: "잊힌 바다를 삼킨 해룡.", ability: "꼬리를 내려쳐 전열을 무너뜨린다.", look: "청록 비늘의 긴 목과 지느러미." },
    { id: "voidemperor", sprite: "voidemperor", size: 2.6, name: "공허의 황제", color: "#311b92", hp: 48000, atk: 300, range: 150, interval: 3.8, fore: 1.5, back: 1.15, speed: 9, bounty: 3200, attack: "area", splash: 160, phases: [{ below: 0.7, atk: 370, interval: 3.3 }, { below: 0.4, smash: { every: 3, mult: 1.5, radius: 190, push: 90, delay: 1.1 } }, { below: 0.15, atk: 470, interval: 2.6 }], boss: true, mez: [MZ.disable(0.4, 4), MZ.weaken(0.5, 0.35, 4)], immune: ["push", "stop", "disable"],
      desc: "끝의 땅에서 기다리던 마지막 적.", ability: "세 번 변하며 점점 사나워진다.", look: "별이 박힌 검보라 망토와 관." },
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
    { id: "s6", bg: "img_meadow", mode: "main", name: "6. 성 밖 들판", difficulty: 2, baseHp: 6400, limit: 10, reward: { xpMin: 720, xp: 1060, playerXp: 311 }, first: { gems: 10, xp: 190, playerXp: 95 }, desc: "대왕은 도망쳤습니다. 들판에서 흔적을 쫓으세요. 빠른 들쥐 떼를 막을 앞줄이 필요합니다.", waves: [
      { enemy: "slime", at: 3, count: 24, every: 5, hpMult: 1.75, atkMult: 1.45 }, { enemy: "rat", at: 12, count: 14, every: 6, hpMult: 1.05, atkMult: 1 }, { enemy: "crow", at: 40, count: 5, every: 16 }] },
    { id: "s7", bg: "img_windmill", mode: "main", name: "7. 풍차 언덕", difficulty: 2, baseHp: 6800, limit: 10, reward: { xpMin: 770, xp: 1115, playerXp: 322 }, first: { gems: 10, xp: 204, playerXp: 102 }, desc: "멧돼지가 앞줄을 들이받습니다. 체력이 높은 캐릭터로 버티세요.", waves: [
      { enemy: "slime", at: 3, count: 24, every: 5, hpMult: 1.85, atkMult: 1.5 }, { enemy: "crow", at: 18, count: 7, every: 12, hpMult: 1.05, atkMult: 1.05 }, { enemy: "boar", at: 40, count: 4, every: 24 }] },
    { id: "s8", bg: "img_factory", mode: "main", name: "8. 공사장 입구", difficulty: 2, baseHp: 7200, limit: 10, reward: { xpMin:  819,  xp:  1170,  playerXp:  333 }, first: { gems:  10,  xp:  216,  playerXp:  108 }, desc: "쌍둥이 말랑이가 처치 후 분열하므로 범위 공격 캐릭터가 유리합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  24,  every:  5,  hpMult:  1.9,  atkMult:  1.55 }, { enemy:  "rat",  at:  14,  count:  10,  every:  7,  hpMult:  1.1,  atkMult:  1.05 }, { enemy:  "twin",  at:  42,  count:  4,  every:  22 }] },
    { id: "s9", bg: "img_marsh", mode: "main", name: "9. 진흙 배수로", difficulty: 2, baseHp: 7600, limit: 10, reward: { xpMin:  865,  xp:  1236,  playerXp:  344 }, first: { gems:  10,  xp:  230,  playerXp:  115 }, desc: "느려짐 면역인 독두꺼비를 상대하면서 메즈 종류를 다양하게 활용하도록 유도합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  22,  every:  5,  hpMult:  1.95,  atkMult:  1.58 }, { enemy:  "rat",  at:  12,  count:  12,  every:  7,  hpMult:  1.15,  atkMult:  1.12 }, { enemy:  "frog",  at:  35,  count:  5,  every:  18,  hpMult:  1.15,  atkMult:  1.12 }] },
    { id: "s10", bg: "img_desert", mode: "main", name: "10. 돌무더기 길", difficulty: 2, baseHp: 8000, limit: 10, reward: { xpMin:  909,  xp:  1298,  playerXp:  364 }, first: { gems:  10,  xp:  242,  playerXp:  121 }, desc: "밀치기 면역인 돌덩이를 처음 본격적으로 상대하는 스테이지입니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  25,  every:  5,  hpMult:  2.0,  atkMult:  1.6 }, { enemy:  "boar",  at:  25,  count:  6,  every:  16,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "golem",  at:  65,  count:  2,  every:  30,  hpMult:  1.1,  atkMult:  1.08 }] },
    { id: "s11", bg: "img_street", mode: "main", name: "11. 폐역", difficulty: 3, baseHp: 8400, limit: 10, reward: { xpMin:  984,  xp:  1400,  playerXp:  382 }, first: { gems:  10,  xp:  255,  playerXp:  127 }, waves: [
      { enemy:  "rat",  at:  3,  count:  18,  every:  6,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "crow",  at:  18,  count:  8,  every:  10,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "ghost",  at:  45,  count:  5,  every:  16,  hpMult:  1.15,  atkMult:  1.12 }] },
    { id: "s12", bg: "img_grave", mode: "main", name: "12. 묘지 샛길", difficulty: 3, baseHp: 8800, limit: 10, reward: { xpMin:  1047,  xp:  1496,  playerXp:  399 }, first: { gems:  10,  xp:  266,  playerXp:  133 }, desc: "땅굴두더지는 전방 탱커를 우회할 수 있습니다. 후방 캐릭터를 보호하는 전략이 필요합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  24,  every:  5,  hpMult:  2.05,  atkMult:  1.62 }, { enemy:  "ghost",  at:  25,  count:  7,  every:  14,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "mole",  at:  42,  count:  4,  every:  24 }] },
    { id: "s13", bg: "img_school", mode: "main", name: "13. 학교 뒤편", difficulty: 3, baseHp: 9300, limit: 10, reward: { xpMin:  1107,  xp:  1587,  playerXp:  415 }, first: { gems:  10,  xp:  277,  playerXp:  138 }, desc: "원거리 후방 공격과 정지 면역 적을 동시에 상대합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  20,  every:  5,  hpMult:  1.3,  atkMult:  1.25 }, { enemy:  "ghost",  at:  25,  count:  7,  every:  13,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "witch",  at:  55,  count:  4,  every:  22,  hpMult:  1.15,  atkMult:  1.15 }, { enemy:  "boar",  at:  38,  count:  5,  every:  18,  hpMult:  1.25,  atkMult:  1.2 }] },
    { id: "s14", bg: "img_factory", mode: "main", name: "14. 공사장 안쪽", difficulty: 3, baseHp: 9800, limit: 10, reward: { xpMin:  1171,  xp:  1673,  playerXp:  430 }, first: { gems:  10,  xp:  287,  playerXp:  143 }, desc: "불구 면역 적과 밀치기 면역 적을 함께 배치해 메즈 선택을 고민하게 합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  28,  every:  5,  hpMult:  2.1,  atkMult:  1.65 }, { enemy:  "boar",  at:  25,  count:  7,  every:  15,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "jammer",  at:  45,  count:  4,  every:  20,  hpMult:  1.15,  atkMult:  1.15 }, { enemy:  "golem",  at:  70,  count:  2,  every:  30,  hpMult:  1.2,  atkMult:  1.15 }] },
    { id: "s15", bg: "img_street", mode: "main", name: "15. 폐상가", difficulty: 3, baseHp: 10300, limit: 10, reward: { xpMin:  1232,  xp:  1754,  playerXp:  444 }, first: { gems:  10,  xp:  296,  playerXp:  148 }, desc: "약화 면역인 마녀와 느려짐 면역인 독두꺼비가 함께 등장합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  22,  every:  5,  hpMult:  1.35,  atkMult:  1.3 }, { enemy:  "crow",  at:  15,  count:  10,  every:  9,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "witch",  at:  40,  count:  5,  every:  18,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "frog",  at:  65,  count:  5,  every:  18,  hpMult:  1.25,  atkMult:  1.2 }] },
    { id: "s16", bg: "img_factory", mode: "main", name: "16. 공장 외곽", difficulty: 3, baseHp: 10900, limit: 9, reward: { gems:  1,  xpMin:  1281,  xp:  1830,  playerXp:  458 }, first: { gems:  12,  xp:  305,  playerXp:  152 }, desc: "응급요원이 후방에서 멧돼지와 돌덩이를 치료합니다. 앞쪽의 적만 공격하면 전투가 길어질 수 있습니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  26,  every:  4,  hpMult:  2.15,  atkMult:  1.7 }, { enemy:  "boar",  at:  20,  count:  6,  every:  14,  hpMult:  1.3,  atkMult:  1.25 }, { enemy:  "medic",  at:  55,  count:  2,  every:  30 }, { enemy:  "golem",  at:  70,  count:  2,  every:  30,  hpMult:  1.3,  atkMult:  1.25 }] },
    { id: "s17", bg: "img_neon", mode: "main", name: "17. 야간 도로", difficulty: 3, baseHp: 11500, limit: 9, reward: { gems:  1,  xpMin:  1327,  xp:  1901,  playerXp:  470 }, first: { gems:  12,  xp:  313,  playerXp:  157 }, desc: "응급요원을 보호하는 방해꾼과 정지 능력을 가진 유령이 함께 등장합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  22,  every:  5,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "ghost",  at:  18,  count:  8,  every:  12,  hpMult:  1.35,  atkMult:  1.3 }, { enemy:  "witch",  at:  38,  count:  6,  every:  17,  hpMult:  1.3,  atkMult:  1.25 }, { enemy:  "jammer",  at:  55,  count:  5,  every:  18,  hpMult:  1.3,  atkMult:  1.3 }, { enemy:  "medic",  at:  75,  count:  2,  every:  30,  hpMult:  1.1,  atkMult:  1.05 }] },
    { id: "s18", bg: "img_crystal", mode: "main", name: "18. 침수된 지하실", difficulty: 3, baseHp: 12100, limit: 9, reward: { gems:  1,  xpMin:  1376,  xp:  1966,  playerXp:  481 }, first: { gems:  12,  xp:  320,  playerXp:  160 }, desc: "느려짐 면역인 독두꺼비와 빠른 들쥐가 앞쪽에서 압박하는 동안 응급요원이 후방에서 치료합니다.", waves: [
      { enemy:  "frog",  at:  3,  count:  8,  every:  16,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "rat",  at:  12,  count:  18,  every:  5,  hpMult:  1.45,  atkMult:  1.4 }, { enemy:  "boar",  at:  30,  count:  6,  every:  14,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "medic",  at:  60,  count:  2,  every:  30,  hpMult:  1.15,  atkMult:  1.1 }, { enemy:  "golem",  at:  70,  count:  3,  every:  25,  hpMult:  1.4,  atkMult:  1.35 }] },
    { id: "s19", bg: "img_rain", mode: "main", name: "19. 고가도로 아래", difficulty: 4, baseHp: 12800, limit: 9, reward: { gems:  1,  xpMin:  1443,  xp:  2062,  playerXp:  491 }, first: { gems:  12,  xp:  327,  playerXp:  164 }, desc: "전방에는 멧돼지가 버티고, 후방에는 마녀가 공격합니다. 땅굴두더지까지 후방을 우회하므로 여러 역할의 캐릭터가 필요합니다.", waves: [
      { enemy:  "crow",  at:  3,  count:  12,  every:  9,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "witch",  at:  25,  count:  6,  every:  17,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "jammer",  at:  42,  count:  6,  every:  16,  hpMult:  1.4,  atkMult:  1.4 }, { enemy:  "boar",  at:  60,  count:  7,  every:  14,  hpMult:  1.45,  atkMult:  1.4 }, { enemy:  "mole",  at:  75,  count:  2,  every:  25,  hpMult:  1.1,  atkMult:  1.05 }, { enemy:  "medic",  at:  90,  count:  2,  every:  28,  hpMult:  1.2,  atkMult:  1.1 }] },
    { id: "s20", bg: "img_fort", mode: "main", name: "20. 왕의 전초기지", difficulty: 4, baseHp: 13500, limit: 9, reward: { gems:  1,  xpMin:  1505,  xp:  2151,  playerXp:  506 }, first: { gems:  12,  xp:  347,  playerXp:  173 }, desc: "포격병은 넓은 범위에 강력한 공격을 하기 때문에 공격 예고가 보이면 빠르게 접근하는 캐릭터가 유리합니다. 기존 5스테이지 보스인 대왕도 다시 등장합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  30,  every:  4,  hpMult:  2.25,  atkMult:  1.75 }, { enemy:  "ghost",  at:  18,  count:  7,  every:  12,  hpMult:  1.45,  atkMult:  1.4 }, { enemy:  "witch",  at:  35,  count:  5,  every:  17,  hpMult:  1.45,  atkMult:  1.4 }, { enemy:  "gunner",  at:  55,  count:  3,  every:  24 }, { enemy:  "boss",  at:  0,  count:  1,  every:  1,  hpMult:  1.05,  atkMult:  1.05,  baseBelow:  85 }] },
    { id: "s21", bg: "img_temple", mode: "main", name: "21. 봉인 구역", difficulty: 4, baseHp: 14300, limit: 9, reward: { gems:  1,  xpMin:  1563,  xp:  2233,  playerXp:  521 }, first: { gems:  15,  xp:  352,  playerXp:  176 }, desc: "여러 메즈 면역 적이 동시에 등장하므로 캐릭터 조합이 중요합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  24,  every:  5,  hpMult:  1.55,  atkMult:  1.45 }, { enemy:  "ghost",  at:  15,  count:  9,  every:  10,  hpMult:  1.5,  atkMult:  1.45 }, { enemy:  "jammer",  at:  35,  count:  7,  every:  15,  hpMult:  1.5,  atkMult:  1.45 }, { enemy:  "witch",  at:  50,  count:  6,  every:  16,  hpMult:  1.5,  atkMult:  1.45 }, { enemy:  "medic",  at:  75,  count:  2,  every:  25,  hpMult:  1.25,  atkMult:  1.15 }] },
    { id: "s22", bg: "img_marsh", mode: "main", name: "22. 독안개 늪", difficulty: 4, baseHp: 15100, limit: 9, reward: { gems:  1,  xpMin:  1635,  xp:  2341,  playerXp:  534 }, first: { gems:  15,  xp:  363,  playerXp:  185 }, desc: "전방의 독두꺼비와 돌덩이가 버티는 동안 땅굴두더지가 후방을 공격합니다. 응급요원을 먼저 제거할 필요성도 커집니다.", waves: [
      { enemy:  "frog",  at:  3,  count:  9,  every:  14,  hpMult:  1.55,  atkMult:  1.5 }, { enemy:  "boar",  at:  15,  count:  9,  every:  12,  hpMult:  1.55,  atkMult:  1.5 }, { enemy:  "crow",  at:  25,  count:  10,  every:  9,  hpMult:  1.5,  atkMult:  1.45 }, { enemy:  "golem",  at:  50,  count:  5,  every:  22,  hpMult:  1.55,  atkMult:  1.5 }, { enemy:  "mole",  at:  65,  count:  3,  every:  24,  hpMult:  1.15,  atkMult:  1.1 }, { enemy:  "medic",  at:  80,  count:  2,  every:  25,  hpMult:  1.3,  atkMult:  1.2 }] },
    { id: "s23", bg: "img_crystal", mode: "main", name: "23. 지하 실험실", difficulty: 4, baseHp: 16000, limit: 8, reward: { gems:  1,  xpMin:  1708,  xp:  2440,  playerXp:  546 }, first: { gems:  15,  xp:  372,  playerXp:  193 }, desc: "동시 출격 제한이 8마리로 감소합니다. 방해꾼의 불구와 마녀의 후방 공격 때문에 출격 타이밍이 중요합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  35,  every:  4,  hpMult:  2.4,  atkMult:  1.85 }, { enemy:  "rat",  at:  8,  count:  20,  every:  5,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "witch",  at:  30,  count:  7,  every:  15,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "jammer",  at:  45,  count:  7,  every:  14,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "medic",  at:  65,  count:  3,  every:  22,  hpMult:  1.3,  atkMult:  1.2 }] },
    { id: "s24", bg: "img_manor", mode: "main", name: "24. 왕의 회랑", difficulty: 4, baseHp: 17000, limit: 8, reward: { gems:  1,  xpMin:  1794,  xp:  2562,  playerXp:  562 }, first: { gems:  15,  xp:  388,  playerXp:  200 }, desc: "적의 전방 압박과 포격병의 범위 공격을 동시에 대응해야 합니다.", waves: [
      { enemy:  "crow",  at:  3,  count:  14,  every:  8,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "ghost",  at:  15,  count:  10,  every:  9,  hpMult:  1.65,  atkMult:  1.6 }, { enemy:  "frog",  at:  28,  count:  8,  every:  14,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "boar",  at:  35,  count:  8,  every:  12,  hpMult:  1.65,  atkMult:  1.6 }, { enemy:  "gunner",  at:  60,  count:  3,  every:  22,  hpMult:  1.15,  atkMult:  1.1 }, { enemy:  "golem",  at:  65,  count:  4,  every:  20,  hpMult:  1.65,  atkMult:  1.6 }] },
    { id: "s25", bg: "img_fort", mode: "main", name: "25. 성문 파괴자의 진군", difficulty: 4, baseHp: 18000, limit: 8, reward: { gems:  2,  xpMin:  1915,  xp:  2735,  playerXp:  577 }, first: { gems:  20,  xp:  425,  playerXp:  213 }, desc: "보스전 · 응급요원과 방해꾼이 일반 적을 지원하는 동안 성문 파괴자가 전방을 밀어붙입니다. 보스의 공성 강타를 버틸 방어력과 지속적인 공격력이 중요합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  35,  every:  4,  hpMult:  2.5,  atkMult:  1.9 }, { enemy:  "boar",  at:  18,  count:  10,  every:  11,  hpMult:  1.7,  atkMult:  1.65 }, { enemy:  "witch",  at:  30,  count:  7,  every:  15,  hpMult:  1.7,  atkMult:  1.65 }, { enemy:  "jammer",  at:  45,  count:  7,  every:  14,  hpMult:  1.7,  atkMult:  1.65 }, { enemy:  "medic",  at:  55,  count:  3,  every:  20,  hpMult:  1.4,  atkMult:  1.3 }, { enemy:  "golem",  at:  60,  count:  5,  every:  20,  hpMult:  1.75,  atkMult:  1.7 }, { enemy:  "ram",  at:  0,  count:  1,  every:  1,  baseBelow:  80 }] },
    { id: "s26", bg: "img_factory", mode: "main", name: "26. 철거 현장", difficulty: 4, baseHp: 18500, limit: 8, reward: { gems:  2,  xpMin:  1943,  xp:  2776,  playerXp:  579 }, first: { gems:  15,  xp:  295,  playerXp:  148 }, desc: "전방의 멧돼지를 상대하면서 응급요원이 적을 회복시키기 전에 제거하는 것이 중요합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  35,  every:  4,  hpMult:  2.55,  atkMult:  1.95 }, { enemy:  "boar",  at:  20,  count:  8,  every:  14,  hpMult:  1.75,  atkMult:  1.7 }, { enemy:  "crow",  at:  30,  count:  12,  every:  9,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "medic",  at:  70,  count:  2,  every:  25,  hpMult:  1.45,  atkMult:  1.3 }] },
    { id: "s27", bg: "img_fort", mode: "main", name: "27. 철갑 경비구역", difficulty: 4, baseHp: 19000, limit: 8, reward: { gems:  2,  xpMin:  1967,  xp:  2810,  playerXp:  579 }, first: { gems:  15,  xp:  298,  playerXp:  149 }, desc: "신규 적 방패병 최초 등장. 방패 내구도를 빠르게 소진시킬 수 있는 공격력 높은 캐릭터가 유용합니다. 투팍처럼 빠른 캐릭터로 전방을 압박하는 방법도 있습니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  35,  every:  4,  hpMult:  2.6,  atkMult:  1.95 }, { enemy:  "rat",  at:  10,  count:  18,  every:  6,  hpMult:  1.65,  atkMult:  1.55 }, { enemy:  "shieldbearer",  at:  35,  count:  4,  every:  24 }, { enemy:  "crow",  at:  45,  count:  10,  every:  9,  hpMult:  1.65,  atkMult:  1.55 }] },
    { id: "s28", bg: "img_factory", mode: "main", name: "28. 폐철 처리장", difficulty: 4, baseHp: 19600, limit: 8, reward: { gems:  2,  xpMin:  1986,  xp:  2837,  playerXp:  578 }, first: { gems:  15,  xp:  300,  playerXp:  150 }, desc: "분열하는 적과 방패병이 동시에 등장합니다. 단일 공격과 범위 공격의 조합이 중요합니다.", waves: [
      { enemy:  "twin",  at:  3,  count:  8,  every:  18,  hpMult:  1.1,  atkMult:  1.05 }, { enemy:  "slime",  at:  5,  count:  30,  every:  4,  hpMult:  2.65,  atkMult:  2.0 }, { enemy:  "shieldbearer",  at:  25,  count:  5,  every:  22,  hpMult:  1.05,  atkMult:  1.05 }, { enemy:  "boar",  at:  45,  count:  8,  every:  13,  hpMult:  1.75,  atkMult:  1.7 }, { enemy:  "golem",  at:  65,  count:  3,  every:  25,  hpMult:  1.65,  atkMult:  1.6 }] },
    { id: "s29", bg: "img_crystal", mode: "main", name: "29. 어두운 지하 통로", difficulty: 4, baseHp: 20200, limit: 8, reward: { gems:  2,  xpMin:  2000,  xp:  2857,  playerXp:  577 }, first: { gems:  15,  xp:  302,  playerXp:  151 }, desc: "땅굴두더지가 전방 방어선을 우회하는 사이 마녀가 후방 공격을 가하고, 응급요원이 적을 회복합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  20,  every:  5,  hpMult:  1.65,  atkMult:  1.6 }, { enemy:  "mole",  at:  18,  count:  5,  every:  22,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "shieldbearer",  at:  30,  count:  4,  every:  25,  hpMult:  1.1,  atkMult:  1.08 }, { enemy:  "witch",  at:  45,  count:  7,  every:  16,  hpMult:  1.7,  atkMult:  1.65 }, { enemy:  "medic",  at:  75,  count:  2,  every:  25,  hpMult:  1.55,  atkMult:  1.4 }] },
    { id: "s30", bg: "img_fort", mode: "main", name: "30. 성문 앞 전장", difficulty: 4, baseHp: 21000, limit: 8, reward: { gems:  3,  xpMin:  2046,  xp:  2922,  playerXp:  574 }, first: { gems:  15,  xp:  313,  playerXp:  157 }, desc: "보스전 · 성문 파괴자 재등장. 방패병과 멧돼지가 전방을 막고 포격병이 뒤에서 공격합니다. 성문 파괴자의 공성 강타까지 고려한 덱 구성이 필요합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  38,  every:  4,  hpMult:  2.7,  atkMult:  2.05 }, { enemy:  "boar",  at:  18,  count:  10,  every:  12,  hpMult:  1.85,  atkMult:  1.8 }, { enemy:  "shieldbearer",  at:  30,  count:  5,  every:  22,  hpMult:  1.15,  atkMult:  1.1 }, { enemy:  "gunner",  at:  50,  count:  3,  every:  22,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "medic",  at:  65,  count:  2,  every:  25,  hpMult:  1.65,  atkMult:  1.5 }, { enemy:  "ram",  at:  0,  count:  1,  every:  1,  hpMult:  1.15,  atkMult:  1.1,  baseBelow:  85 }] },
    { id: "s31", bg: "img_manor", mode: "main", name: "31. 버려진 병영", difficulty: 4, baseHp: 21800, limit: 8, reward: { gems:  3,  xpMin:  2049,  xp:  2927,  playerXp:  570 }, first: { gems:  15,  xp:  313,  playerXp:  156 }, desc: "탱커와 회복형 적의 조합에 익숙해지는 단계입니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  35,  every:  4,  hpMult:  2.75,  atkMult:  2.1 }, { enemy:  "boar",  at:  20,  count:  10,  every:  12,  hpMult:  1.9,  atkMult:  1.85 }, { enemy:  "ghost",  at:  32,  count:  10,  every:  10,  hpMult:  1.8,  atkMult:  1.75 }, { enemy:  "shieldbearer",  at:  50,  count:  5,  every:  22,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "medic",  at:  75,  count:  2,  every:  24,  hpMult:  1.7,  atkMult:  1.55 }] },
    { id: "s32", bg: "img_temple", mode: "main", name: "32. 깃발이 꽂힌 광장", difficulty: 4, baseHp: 22600, limit: 8, reward: { gems:  3,  xpMin:  2048,  xp:  2925,  playerXp:  566 }, first: { gems:  18,  xp:  317,  playerXp:  161 }, desc: "신규 적 깃발병 최초 등장. 진군 명령으로 강화된 멧돼지와 들쥐가 빠르게 접근합니다. 깃발병을 먼저 제거하면 전투가 훨씬 쉬워집니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  38,  every:  4,  hpMult:  2.8,  atkMult:  2.1 }, { enemy:  "rat",  at:  12,  count:  20,  every:  5,  hpMult:  1.75,  atkMult:  1.65 }, { enemy:  "flagger",  at:  40,  count:  2,  every:  30 }, { enemy:  "boar",  at:  30,  count:  9,  every:  12,  hpMult:  1.95,  atkMult:  1.85 }, { enemy:  "crow",  at:  50,  count:  12,  every:  9,  hpMult:  1.75,  atkMult:  1.7 }] },
    { id: "s33", bg: "img_sandstorm", mode: "main", name: "33. 부서진 방어선", difficulty: 4, baseHp: 23400, limit: 8, reward: { gems:  3,  xpMin:  2041,  xp:  2916,  playerXp:  560 }, first: { gems:  18,  xp:  320,  playerXp:  160 }, desc: "방패병과 깃발병이 전방을 강화하고 포격병이 후방에서 압박합니다. 단일 공격수와 범위 공격수의 조합이 중요합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  24,  every:  5,  hpMult:  1.8,  atkMult:  1.7 }, { enemy:  "shieldbearer",  at:  15,  count:  5,  every:  20,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "flagger",  at:  35,  count:  3,  every:  25,  hpMult:  1.1,  atkMult:  1.05 }, { enemy:  "gunner",  at:  55,  count:  4,  every:  21,  hpMult:  1.35,  atkMult:  1.3 }, { enemy:  "golem",  at:  70,  count:  4,  every:  22,  hpMult:  1.8,  atkMult:  1.75 }] },
    { id: "s34", bg: "img_street", mode: "main", name: "34. 왕의 보급로", difficulty: 4, baseHp: 24200, limit: 8, reward: { gems:  3,  xpMin:  2062,  xp:  2945,  playerXp:  553 }, first: { gems:  18,  xp:  317,  playerXp:  159 }, desc: "후방 우회, 회복, 진군 명령, 원거리 공격이 동시에 등장하는 복합 전투입니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  42,  every:  4,  hpMult:  2.9,  atkMult:  2.15 }, { enemy:  "boar",  at:  15,  count:  12,  every:  11,  hpMult:  2.0,  atkMult:  1.95 }, { enemy:  "mole",  at:  25,  count:  5,  every:  20,  hpMult:  1.35,  atkMult:  1.25 }, { enemy:  "flagger",  at:  40,  count:  3,  every:  25,  hpMult:  1.15,  atkMult:  1.1 }, { enemy:  "medic",  at:  60,  count:  3,  every:  20,  hpMult:  1.8,  atkMult:  1.65 }, { enemy:  "witch",  at:  75,  count:  7,  every:  15,  hpMult:  1.85,  atkMult:  1.8 }] },
    { id: "s35", bg: "img_fort", mode: "main", name: "35. 무너진 왕의 성문", difficulty: 5, baseHp: 25000, limit: 8, reward: { gems:  3,  xpMin:  2075,  xp:  2964,  playerXp:  545 }, first: { gems:  18,  xp:  327,  playerXp:  166 }, desc: "보스전 · 중간 보스 재전투. 30스테이지의 성문 파괴자보다 강화됐습니다. 지원 적들을 제거하지 않으면 보스전이 상당히 길어집니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  42,  every:  4,  hpMult:  2.95,  atkMult:  2.2 }, { enemy:  "shieldbearer",  at:  18,  count:  6,  every:  19,  hpMult:  1.35,  atkMult:  1.3 }, { enemy:  "flagger",  at:  30,  count:  3,  every:  23,  hpMult:  1.2,  atkMult:  1.15 }, { enemy:  "gunner",  at:  45,  count:  4,  every:  20,  hpMult:  1.45,  atkMult:  1.4 }, { enemy:  "medic",  at:  60,  count:  3,  every:  20,  hpMult:  1.9,  atkMult:  1.75 }, { enemy:  "ram",  at:  0,  count:  1,  every:  1,  hpMult:  1.3,  atkMult:  1.2,  baseBelow:  80 }] },
    { id: "s36", bg: "img_windmill", mode: "main", name: "36. 저격수의 언덕", difficulty: 5, baseHp: 26000, limit: 7, reward: { gems:  3,  xpMin:  2081,  xp:  2973,  playerXp:  544 }, first: { gems:  20,  xp:  335,  playerXp:  167 }, desc: "신규 적 저격수 최초 등장. 저격수가 후방 딜러를 집중 공격합니다. 강민철과 교수님 같은 후방 캐릭터를 보호할 수 있도록 방어형 캐릭터의 출격 타이밍을 조절해야 합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  40,  every:  4,  hpMult:  3.0,  atkMult:  2.2 }, { enemy:  "crow",  at:  12,  count:  14,  every:  8,  hpMult:  1.8,  atkMult:  1.75 }, { enemy:  "boar",  at:  20,  count:  10,  every:  12,  hpMult:  2.1,  atkMult:  2.0 }, { enemy:  "sniper",  at:  50,  count:  3,  every:  25 }, { enemy:  "flagger",  at:  65,  count:  2,  every:  30,  hpMult:  1.25,  atkMult:  1.2 }] },
    { id: "s37", bg: "img_volcano", mode: "main", name: "37. 붉은 포격 지대", difficulty: 5, baseHp: 27000, limit: 7, reward: { gems:  3,  xpMin:  2080,  xp:  2972,  playerXp:  542 }, first: { gems:  20,  xp:  341,  playerXp:  169 }, desc: "방패병이 전방을 막고 포격병과 저격수가 후방을 공격합니다. 응급요원이 이들을 회복하기 때문에 후방 침투와 범위 공격을 적절하게 활용해야 합니다.", waves: [
      { enemy:  "rat",  at:  3,  count:  25,  every:  5,  hpMult:  2.0,  atkMult:  1.9 }, { enemy:  "shieldbearer",  at:  15,  count:  6,  every:  18,  hpMult:  1.45,  atkMult:  1.4 }, { enemy:  "gunner",  at:  30,  count:  5,  every:  18,  hpMult:  1.6,  atkMult:  1.55 }, { enemy:  "sniper",  at:  55,  count:  4,  every:  22,  hpMult:  1.15,  atkMult:  1.1 }, { enemy:  "medic",  at:  70,  count:  3,  every:  20,  hpMult:  2.0,  atkMult:  1.85 }] },
    { id: "s38", bg: "img_crystal", mode: "main", name: "38. 왕의 지하 요새", difficulty: 5, baseHp: 28000, limit: 7, reward: { gems:  3,  xpMin:  2072,  xp:  2960,  playerXp:  538 }, first: { gems:  20,  xp:  346,  playerXp:  173 }, desc: "정지 면역인 유령, 약화 면역인 마녀, 강화 효과를 주는 깃발병, 후방 저격수가 모두 등장합니다. 특정 메즈에 의존하지 않는 균형 잡힌 덱이 필요합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  45,  every:  4,  hpMult:  3.1,  atkMult:  2.3 }, { enemy:  "ghost",  at:  15,  count:  12,  every:  9,  hpMult:  2.0,  atkMult:  1.9 }, { enemy:  "witch",  at:  30,  count:  10,  every:  13,  hpMult:  2.0,  atkMult:  1.95 }, { enemy:  "flagger",  at:  40,  count:  3,  every:  22,  hpMult:  1.35,  atkMult:  1.3 }, { enemy:  "sniper",  at:  55,  count:  5,  every:  20,  hpMult:  1.25,  atkMult:  1.2 }, { enemy:  "golem",  at:  70,  count:  6,  every:  18,  hpMult:  2.1,  atkMult:  2.0 }] },
    { id: "s39", bg: "img_manor", mode: "main", name: "39. 왕좌로 향하는 길", difficulty: 5, baseHp: 29000, limit: 7, reward: { gems:  3,  xpMin:  2056,  xp:  2938,  playerXp:  532 }, first: { gems:  25,  xp:  367,  playerXp:  184 }, desc: "보스전 · 성문 파괴자가 다시 등장합니다. 더욱 강한 지원 적들과 함께 등장하므로 1장 최종 보스전을 앞두고 마지막 실력을 시험하는 스테이지입니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  50,  every:  4,  hpMult:  3.15,  atkMult:  2.35 }, { enemy:  "boar",  at:  12,  count:  14,  every:  10,  hpMult:  2.2,  atkMult:  2.1 }, { enemy:  "shieldbearer",  at:  20,  count:  7,  every:  17,  hpMult:  1.5,  atkMult:  1.45 }, { enemy:  "medic",  at:  38,  count:  3,  every:  19,  hpMult:  2.1,  atkMult:  1.95 }, { enemy:  "sniper",  at:  50,  count:  5,  every:  18,  hpMult:  1.35,  atkMult:  1.3 }, { enemy:  "gunner",  at:  65,  count:  4,  every:  20,  hpMult:  1.75,  atkMult:  1.7 }, { enemy:  "ram",  at:  0,  count:  1,  every:  1,  hpMult:  1.45,  atkMult:  1.35,  baseBelow:  85 }] },
    { id: "s40", bg: "castle", mode: "main", name: "40. 왕의 최후", difficulty: 5, baseHp: 30000, limit: 7, final: true, reward: { gems:  4,  xpMin:  2082,  xp:  2975,  playerXp:  525 }, first: { gems:  30,  xp:  525,  playerXp:  210 }, desc: "보스전 · 1장 최종 보스전. 깃발병이 주변 적을 강화하고, 응급요원이 전방 적을 회복하며, 저격수가 후방 딜러를 노립니다. 이들을 상대하면서 각성한 대왕의 세 단계 전투를 버텨야 합니다.", waves: [
      { enemy:  "slime",  at:  3,  count:  50,  every:  4,  hpMult:  3.2,  atkMult:  2.4 }, { enemy:  "rat",  at:  10,  count:  25,  every:  5,  hpMult:  2.1,  atkMult:  2.0 }, { enemy:  "boar",  at:  18,  count:  12,  every:  11,  hpMult:  2.3,  atkMult:  2.2 }, { enemy:  "shieldbearer",  at:  30,  count:  6,  every:  18,  hpMult:  1.55,  atkMult:  1.5 }, { enemy:  "flagger",  at:  45,  count:  3,  every:  22,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "medic",  at:  55,  count:  3,  every:  19,  hpMult:  2.2,  atkMult:  2.0 }, { enemy:  "sniper",  at:  65,  count:  4,  every:  18,  hpMult:  1.4,  atkMult:  1.35 }, { enemy:  "kingx",  at:  0,  count:  1,  every:  1,  baseBelow:  75 }] },
    ...chapter2(), ...laterChapters(), ...adventStages(),
    ...matStages(),
  ],
};
if (typeof module !== "undefined") module.exports = GAME_DATA;
