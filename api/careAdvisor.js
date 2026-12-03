// 세탁·보관 방법 정하기 — 우선순위 1: 케어 라벨 / 2: 소재 데이터(data/fabricCare.json)
// AI가 세탁 방법을 지어내지 않게, 라벨에 적힌 것과 미리 정해 둔 소재 데이터만 사용
import fabricData from '../data/fabricCare.json'

// 뒤로 갈수록 조심해야 하는 값 (혼방일 때 가장 엄격한 값을 고르기 위해)
const WASH_ORDER = ['machine', 'hand', 'dryclean', 'professional']
const IRON_ORDER = ['high', 'medium', 'low', 'none']

const WASH_LABEL = {
  machine: '세탁기 세탁', hand: '손세탁',
  dryclean: '드라이클리닝 권장', professional: '전문 세탁',
}
const IRON_LABEL = { high: '고온', medium: '중온', low: '저온', none: '다림질 금지' }

// 공백 없애고 소문자로
const normalize = (text) => String(text).replace(/\s/g, '').toLowerCase()

// 단어 하나 → 소재 데이터 하나 (없으면 null)
const findFabric = (word) => {
  const w = normalize(word)
  if (w === '') return null
  const fabrics = fabricData.fabrics

  // 1) 별칭과 똑같음
  const exact = fabrics.find(f => f.aliases.some(a => normalize(a) === w))
  if (exact) return exact

  // 2) 두 글자 이상 별칭이 들어 있음 (구스다운점퍼 → 다운)
  const partial = fabrics.find(f =>
    f.aliases.some(a => normalize(a).length >= 2 && w.includes(normalize(a))))
  if (partial) return partial

  // 3) 한 글자 별칭은 끝에 붙은 경우만 (메리노울 → 울, 순면 → 면 / 모달이 '모'로 잡히지 않게)
  const last = fabrics.find(f =>
    f.aliases.some(a => normalize(a).length === 1 && w.endsWith(normalize(a))))
  return last || null
}

// "면 60%, 폴리에스터 40%" → [{ name: '면', percent: 60 }, { name: '폴리에스터', percent: 40 }]
const parseComposition = (text) => {
  const result = []
  const regex = /([가-힣a-zA-Z]+)\s*(\d+(?:\.\d+)?)?\s*%?/g
  let m
  while ((m = regex.exec(String(text || ''))) !== null) {
    result.push({ name: m[1], percent: m[2] ? Number(m[2]) : 0 })
  }
  return result
}

// 소재 문자열 → 소재 데이터 기준 추천 (하나도 못 찾으면 null)
// 혼방: 가장 섬세한 소재 기준, 세탁 방식·다림질은 가장 엄격한 값, 건조기는 모두 가능할 때만
const getCareGuide = (materialText) => {
  const matched = []
  parseComposition(materialText).forEach(p => {
    const fabric = findFabric(p.name)
    if (fabric && !matched.some(x => x.fabric.id === fabric.id)) {
      matched.push({ fabric, percent: p.percent })
    }
  })
  if (matched.length === 0) return null

  const sorted = [...matched].sort((a, b) =>
    b.fabric.delicacy - a.fabric.delicacy || b.percent - a.percent)
  const primary = sorted[0].fabric
  const all = matched.map(x => x.fabric)

  let washMethod = 'machine'
  let ironLevel = 'high'
  all.forEach(f => {
    if (WASH_ORDER.indexOf(f.wash.method) > WASH_ORDER.indexOf(washMethod)) washMethod = f.wash.method
    if (IRON_ORDER.indexOf(f.iron.level) > IRON_ORDER.indexOf(ironLevel)) ironLevel = f.iron.level
  })
  const maxTemp = Math.min(...all.map(f => f.wash.maxTemp))
  const tumble = all.every(f => f.dry.tumble)

  return {
    primary: primary.name,
    wash: `${WASH_LABEL[washMethod]}${maxTemp > 0 ? ` (${maxTemp}℃ 이하, ${primary.wash.detergent})` : ''}. ${primary.wash.text}`,
    dry: `${tumble ? '건조기 저온 가능' : '건조기 사용 금지'}. ${primary.dry.text}`,
    iron: `${IRON_LABEL[ironLevel]}. ${primary.iron.text}`,
    storage: primary.storage.text,
    tips: [...new Set(all.flatMap(f => f.storage.tips))],
    cautions: [...new Set(all.flatMap(f => f.cautions))],
  }
}

// 최종 세탁·보관 문장 만들기
// label : 라벨 사진 분석 결과 (없으면 null) / material : 소재 문자열
// 반환 : { laundry, storage, careSource } → form에 그대로 넣어 저장
const buildCare = (label, material) => {
  const guide = getCareGuide(material)
  const has = (v) => v !== null && v !== undefined && String(v).trim() !== ''
  const laundry = []
  let fromLabel = false
  let fromData = false

  // 항목마다: 라벨에 있으면 라벨, 없으면 소재 데이터
  const pick = (title, labelValue, dataValue) => {
    if (label && has(labelValue)) {
      laundry.push(`${title}: ${labelValue} (라벨)`)
      fromLabel = true
    } else if (dataValue) {
      laundry.push(`${title}: ${dataValue}`)
      fromData = true
    }
  }

  pick('세탁', label?.wash, guide?.wash)
  if (label && has(label.dryclean)) {
    laundry.push(`드라이클리닝: ${label.dryclean} (라벨)`)
    fromLabel = true
  }
  if (label && has(label.bleach)) {
    laundry.push(`표백: ${label.bleach} (라벨)`)
    fromLabel = true
  }
  pick('건조', label?.dry, guide?.dry)
  pick('다림질', label?.iron, guide?.iron)

  const cautions = []
  if (label && has(label.etc)) {
    cautions.push(`${label.etc} (라벨)`)
    fromLabel = true
  }
  if (guide) cautions.push(...guide.cautions)
  if (cautions.length > 0) laundry.push('주의: ' + cautions.join(' '))

  // 보관 방법은 라벨에 거의 없어서 소재 데이터 사용
  let storage = ''
  if (guide) {
    storage = [guide.storage, ...guide.tips].join(' ')
    fromData = true
  }

  let careSource = ''
  if (fromLabel && fromData) careSource = `라벨 + 소재 데이터(${guide.primary} 기준)`
  else if (fromLabel) careSource = '라벨'
  else if (fromData) careSource = `소재 데이터(${guide.primary} 기준)`

  return { laundry: laundry.join('\n'), storage, careSource }
}

export { findFabric, parseComposition, getCareGuide, buildCare }
