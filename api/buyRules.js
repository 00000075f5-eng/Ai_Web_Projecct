// buyRules.js — 살 옷 추천 기준 데이터 (AI 없이 우리 규칙으로 추천)
// 📘 강의: 02 객체/배열, 06 arrow 함수·map·filter, 05 props로 화면에 전달
// db.json의 category(상의/하의/아우터/신발), season(봄/여름/가을/겨울/사계절) 값과 똑같이 맞춤

// ─────────────────────────────────────────
// 1. 계절 기준
// ─────────────────────────────────────────
const seasonRules = {
  봄:   { temp: "12~22℃", materials: ["면", "린넨", "데님", "니트(얇은)"], colors: ["베이지", "연청", "파스텔", "흰색"], tip: "일교차가 커서 겹쳐 입기 좋은 옷 위주" },
  여름: { temp: "23℃ 이상", materials: ["린넨", "면", "기능성 폴리에스터"], colors: ["흰색", "하늘색", "연회색", "베이지"], tip: "통풍·땀 흡수가 잘 되는 얇은 소재" },
  가을: { temp: "10~20℃", materials: ["면", "울", "코듀로이", "스웨이드"], colors: ["브라운", "카키", "버건디", "네이비"], tip: "가디건·자켓처럼 걸치는 옷이 핵심" },
  겨울: { temp: "9℃ 이하", materials: ["울", "캐시미어", "패딩(다운)", "플리스"], colors: ["검정", "차콜", "네이비", "아이보리"], tip: "보온 아우터 1벌 + 니트 레이어드" },
}

// ─────────────────────────────────────────
// 2. 스타일 기준
// ─────────────────────────────────────────
const styleRules = {
  캐주얼:   { desc: "편하고 무난한 데일리룩", colors: ["흰색", "연청", "회색", "네이비"], fit: "레귤러~세미오버" },
  미니멀:   { desc: "무늬 없이 단정한 무채색 위주", colors: ["검정", "흰색", "회색", "베이지"], fit: "레귤러, 로고 없음" },
  스트릿:   { desc: "오버핏, 그래픽·로고 포인트", colors: ["검정", "회색", "원색 포인트"], fit: "오버핏, 와이드" },
  댄디:     { desc: "깔끔한 셔츠·슬랙스 중심의 단정한 룩", colors: ["네이비", "베이지", "흰색", "브라운"], fit: "슬림~레귤러" },
  스포티:   { desc: "운동복을 일상에 활용", colors: ["검정", "회색", "형광 포인트"], fit: "기능성, 신축성" },
}

// ─────────────────────────────────────────
// 3. TPO(시간·장소·상황) 기준
// ─────────────────────────────────────────
const tpoRules = {
  학교:   { desc: "오래 앉아 있어도 편한 옷", avoid: ["정장", "구두"] },
  출근:   { desc: "단정하고 과하지 않게", avoid: ["트레이닝복", "슬리퍼", "찢어진 청바지"] },
  데이트: { desc: "깔끔함 + 포인트 1개", avoid: ["트레이닝복", "늘어난 티셔츠"] },
  운동:   { desc: "땀 흡수·신축성 우선", avoid: ["청바지", "니트", "구두"] },
  면접:   { desc: "정장 또는 세미 정장, 무채색", avoid: ["로고 티셔츠", "운동화", "화려한 색"] },
  여행:   { desc: "많이 걸어도 편하고 구김이 적은 옷", avoid: ["구두", "린넨(구김)"] },
  하객:   { desc: "단정한 세미 정장, 흰색 단독 착용 피하기", avoid: ["흰색 원피스·흰색 정장", "트레이닝복"] },
}

// ─────────────────────────────────────────
// 4. 추천 후보 아이템 (구매 후보 목록)
//    season / style / tpo 배열에 포함되면 점수를 받음
// ─────────────────────────────────────────
const buyItems = [
  // 상의
  { id: 1,  name: "옥스포드 셔츠",       category: "상의", color: "하늘색", season: ["봄", "가을"],         style: ["댄디", "캐주얼", "미니멀"], tpo: ["학교", "출근", "데이트", "면접"] },
  { id: 2,  name: "무지 반팔티",         category: "상의", color: "흰색",   season: ["여름", "봄"],         style: ["캐주얼", "미니멀", "스트릿"], tpo: ["학교", "여행", "데이트"] },
  { id: 3,  name: "린넨 셔츠",           category: "상의", color: "베이지", season: ["여름"],               style: ["댄디", "미니멀"],           tpo: ["출근", "데이트", "여행"] },
  { id: 4,  name: "맨투맨",              category: "상의", color: "회색",   season: ["봄", "가을"],         style: ["캐주얼", "스트릿"],         tpo: ["학교", "여행"] },
  { id: 5,  name: "오버핏 그래픽 후드티", category: "상의", color: "검정",   season: ["가을", "봄"],         style: ["스트릿"],                   tpo: ["학교", "여행"] },
  { id: 6,  name: "라운드 울 니트",      category: "상의", color: "아이보리", season: ["겨울", "가을"],      style: ["미니멀", "댄디", "캐주얼"], tpo: ["학교", "출근", "데이트"] },
  { id: 7,  name: "터틀넥 니트",         category: "상의", color: "검정",   season: ["겨울"],               style: ["미니멀", "댄디"],           tpo: ["출근", "데이트", "하객"] },
  { id: 8,  name: "기능성 반팔티",       category: "상의", color: "검정",   season: ["여름", "봄", "가을"], style: ["스포티"],                   tpo: ["운동", "여행"] },
  { id: 9,  name: "카라 니트(폴로)",     category: "상의", color: "네이비", season: ["봄", "여름"],         style: ["댄디", "미니멀"],           tpo: ["출근", "데이트", "하객"] },
  { id: 10, name: "흰색 드레스 셔츠",    category: "상의", color: "흰색",   season: ["사계절"],             style: ["댄디", "미니멀"],           tpo: ["면접", "하객", "출근"] },

  // 하의
  { id: 11, name: "연청 일자 데님",      category: "하의", color: "연청",   season: ["봄", "여름", "가을"], style: ["캐주얼", "미니멀"],         tpo: ["학교", "데이트", "여행"] },
  { id: 12, name: "검정 슬랙스",         category: "하의", color: "검정",   season: ["사계절"],             style: ["댄디", "미니멀"],           tpo: ["출근", "면접", "하객", "데이트"] },
  { id: 13, name: "베이지 치노 팬츠",    category: "하의", color: "베이지", season: ["봄", "가을"],         style: ["댄디", "캐주얼"],           tpo: ["학교", "출근", "데이트"] },
  { id: 14, name: "와이드 카고 팬츠",    category: "하의", color: "카키",   season: ["봄", "가을"],         style: ["스트릿"],                   tpo: ["학교", "여행"] },
  { id: 15, name: "린넨 반바지",         category: "하의", color: "베이지", season: ["여름"],               style: ["캐주얼", "미니멀"],         tpo: ["여행", "데이트"] },
  { id: 16, name: "트레이닝 조거 팬츠",  category: "하의", color: "회색",   season: ["봄", "가을", "겨울"], style: ["스포티", "스트릿"],         tpo: ["운동", "학교"] },
  { id: 17, name: "기모 슬랙스",         category: "하의", color: "차콜",   season: ["겨울"],               style: ["댄디", "미니멀"],           tpo: ["출근", "학교", "데이트"] },
  { id: 18, name: "코듀로이 팬츠",       category: "하의", color: "브라운", season: ["가을", "겨울"],       style: ["캐주얼", "댄디"],           tpo: ["학교", "데이트"] },

  // 아우터
  { id: 19, name: "라이트 블루종",       category: "아우터", color: "네이비", season: ["봄", "가을"],       style: ["캐주얼", "댄디"],           tpo: ["학교", "출근", "여행"] },
  { id: 20, name: "트렌치 코트",         category: "아우터", color: "베이지", season: ["봄", "가을"],       style: ["댄디", "미니멀"],           tpo: ["출근", "데이트", "하객"] },
  { id: 21, name: "데님 자켓",           category: "아우터", color: "연청",   season: ["봄", "가을"],       style: ["캐주얼", "스트릿"],         tpo: ["학교", "데이트", "여행"] },
  { id: 22, name: "가디건",              category: "아우터", color: "회색",   season: ["봄", "가을"],       style: ["미니멀", "댄디", "캐주얼"], tpo: ["학교", "출근", "데이트"] },
  { id: 23, name: "롱 패딩",             category: "아우터", color: "검정",   season: ["겨울"],             style: ["캐주얼", "스포티", "스트릿"], tpo: ["학교", "여행"] },
  { id: 24, name: "울 싱글 코트",        category: "아우터", color: "차콜",   season: ["겨울"],             style: ["댄디", "미니멀"],           tpo: ["출근", "데이트", "하객", "면접"] },
  { id: 25, name: "숏 패딩",             category: "아우터", color: "아이보리", season: ["겨울"],           style: ["캐주얼", "스트릿"],         tpo: ["학교", "데이트", "여행"] },
  { id: 26, name: "바람막이",            category: "아우터", color: "검정",   season: ["봄", "가을"],       style: ["스포티", "스트릿"],         tpo: ["운동", "여행"] },
  { id: 27, name: "네이비 정장 자켓",    category: "아우터", color: "네이비", season: ["사계절"],           style: ["댄디"],                     tpo: ["면접", "하객", "출근"] },

  // 신발
  { id: 28, name: "흰색 스니커즈",       category: "신발", color: "흰색",   season: ["사계절"],             style: ["캐주얼", "미니멀", "스트릿"], tpo: ["학교", "데이트", "여행"] },
  { id: 29, name: "러닝화",              category: "신발", color: "회색",   season: ["사계절"],             style: ["스포티"],                   tpo: ["운동", "여행"] },
  { id: 30, name: "더비 구두",           category: "신발", color: "검정",   season: ["사계절"],             style: ["댄디", "미니멀"],           tpo: ["면접", "하객", "출근"] },
  { id: 31, name: "로퍼",                category: "신발", color: "브라운", season: ["봄", "가을"],         style: ["댄디", "미니멀"],           tpo: ["출근", "데이트", "하객"] },
  { id: 32, name: "샌들",                category: "신발", color: "검정",   season: ["여름"],               style: ["캐주얼", "스트릿"],         tpo: ["여행"] },
  { id: 33, name: "첼시 부츠",           category: "신발", color: "검정",   season: ["가을", "겨울"],       style: ["미니멀", "댄디", "스트릿"], tpo: ["데이트", "출근"] },
]

// ─────────────────────────────────────────
// 5. 점수 기준 (숫자만 바꾸면 추천 성향이 바뀜)
// ─────────────────────────────────────────
const scoreRules = {
  season: 3,        // 계절이 맞으면 (사계절 아이템도 인정)
  tpo: 3,           // 상황이 맞으면
  style: 2,         // 스타일이 맞으면
  emptyCategory: 2, // 내 옷장에 해당 계절의 그 카테고리가 하나도 없으면 (꼭 필요한 옷)
  owned: -5,        // 이미 같은 카테고리·같은 색을 갖고 있으면 (중복 구매 방지)
}

// ─────────────────────────────────────────
// 같은 색 이름 맞추기
// db.json에는 AI가 "블랙", "화이트", "그레이"처럼 저장하기도 해서
// buyItems의 "검정", "흰색", "회색"과 같은 색으로 보도록 바꿔서 비교
// ─────────────────────────────────────────
const colorAlias = { 블랙: "검정", 화이트: "흰색", 그레이: "회색" }
const sameColor = (a, b) => (colorAlias[a] || a) == (colorAlias[b] || b)

// ─────────────────────────────────────────
// 6. 추천 함수
//    season, style, tpo : 버튼으로 고른 값 (useState)
//    clothes            : json-server에서 불러온 내 옷장 배열
// ─────────────────────────────────────────
const recommendBuy = (season, style, tpo, clothes, count = 3) => {
  // 이번 계절에 입을 수 있는 내 옷 (사계절 포함)
  // db.json의 season은 "봄·가을", "가을·겨울"처럼 여러 계절이 함께 있을 수 있어서 includes로 확인
  const myClothes = clothes.filter(c => (c.season || "").includes(season) || c.season == "사계절")

  const scored = buyItems.map(item => {
    let score = 0
    let reasons = []

    if (item.season.includes(season) || item.season.includes("사계절")) {
      score += scoreRules.season
      reasons.push(`${season}에 입기 좋음`)
    }
    if (item.tpo.includes(tpo)) {
      score += scoreRules.tpo
      reasons.push(`${tpo}에 어울림`)
    }
    if (item.style.includes(style)) {
      score += scoreRules.style
      reasons.push(`${style} 스타일`)
    }

    const sameCategory = myClothes.filter(c => c.category == item.category)
    if (sameCategory.length == 0) {
      score += scoreRules.emptyCategory
      reasons.push(`옷장에 ${season}용 ${item.category} 없음`)
    }
    const owned = sameCategory.filter(c => sameColor(c.color, item.color))
    if (owned.length > 0) {
      score += scoreRules.owned
      reasons.push(`비슷한 옷 보유: ${owned[0].name}`)
    }

    return { ...item, score, reasons }
  })

  // 계절이 안 맞는 옷 제외 + 최소 점수(계절+스타일 이상) → 점수 높은 순 → 위에서 count개
  return scored
    .filter(item => item.season.includes(season) || item.season.includes("사계절"))
    .filter(item => item.score >= scoreRules.season + scoreRules.style)
    .sort((a, b) => b.score - a.score)
    // 같은 카테고리는 1개씩만 (상의·하의·아우터·신발이 고르게 나오도록)
    .filter((item, i, arr) => arr.findIndex(x => x.category == item.category) == i)
    .slice(0, count)
}

// 결과를 화면/AI 프롬프트에 넣기 좋은 문장으로
const buyText = (item) => `${item.name}(${item.color}, ${item.category}) - ${item.reasons.join(", ")}`

export { seasonRules, styleRules, tpoRules, buyItems, scoreRules, recommendBuy, buyText }
