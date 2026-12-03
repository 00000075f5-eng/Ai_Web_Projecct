// 살 옷 추천 — 두 가지 방식
// 1) 옷 하나 고르기 : 고른 옷에 어울리는 색상·아이템 + 내 옷장에서 같이 입을 옷
// 2) 옷장 전체 분석 : 계절·스타일·TPO 기준(buyRules)으로 살 옷 3개를 고르고,
//                    AI는 고른 옷의 추천 이유와 함께 입을 내 옷만 설명
import { useState } from 'react'
import {
  StyleSheet, View, Text, ScrollView,
  TouchableOpacity, ActivityIndicator,
} from 'react-native'
import ClothCard from '../components/ClothCard'
import { chat, parseJson } from '../api/llmapi_openai'
import { seasonRules, styleRules, tpoRules, recommendBuy, buyText } from '../api/buyRules'
import { COLORS } from '../theme'

// 옷 정보를 AI에 보낼 한 줄 글로 바꾸기
const toLine = (c) =>
  `id:${c.id} / ${c.name} / ${c.category} / ${c.color} / ${c.material || ''} / ${c.season}`

// 오늘 날짜로 지금 계절 정하기 (처음 선택값)
const nowSeason = () => {
  const month = new Date().getMonth() + 1
  if (month >= 3 && month <= 5) return '봄'
  if (month >= 6 && month <= 8) return '여름'
  if (month >= 9 && month <= 11) return '가을'
  return '겨울'
}

// 기준 버튼 한 줄 — 예: 계절 [봄][여름][가을][겨울]
function Choice({ label, options, value, onChange }) {
  return (
    <View style={styles.choiceBlock}>
      <Text style={styles.choiceLabel}>{label}</Text>
      <View style={styles.colorRow}>
        {options.map(option => (
          <TouchableOpacity
            key={option}
            style={[styles.colorChip, value === option && styles.chipActive]}
            onPress={() => onChange(option)}
          >
            <Text style={[styles.colorText, value === option && styles.chipTextActive]}>
              {option}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  )
}

export default function ShoppingScreen({ clothes }) {
  const [mode, setMode] = useState('one')        // 'one' 옷 하나 | 'all' 옷장 전체
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // 옷 하나 고르기 결과
  const [selectedId, setSelectedId] = useState(null)
  const [advice, setAdvice] = useState(null)     // { comment, colors, items, matchIds }

  // 옷장 전체 분석 — 우리가 정한 기준 (buyRules.js)
  const [season, setSeason] = useState(nowSeason())
  const [style, setStyle] = useState('캐주얼')
  const [tpo, setTpo] = useState('학교')
  const [items, setItems] = useState([])         // 추천받은 살 옷 목록
  const [summary, setSummary] = useState('')     // 옷장 분석 한 줄

  // 종류별 개수 — 예: { 상의: 2, 하의: 1 }
  const countByCategory = {}
  clothes.forEach(c => {
    countByCategory[c.category] = (countByCategory[c.category] || 0) + 1
  })
  const countText = Object.keys(countByCategory)
    .map(key => `${key} ${countByCategory[key]}벌`)
    .join(' · ')

  // id 목록 → 실제 옷 객체 목록
  const findClothes = (ids) =>
    ids.map(id => clothes.find(c => c.id == id)).filter(c => c)

  const changeMode = (next) => {
    setMode(next)
    setMessage('')
  }

  // ---------- 1) 옷 하나 고르기 ----------
  const pickCloth = (cloth) => {
    if (loading) return
    setSelectedId(cloth.id)
    setAdvice(null)
    setMessage('')

    const others = clothes.filter(c => c.id != cloth.id).map(toLine).join('\n')

    const prompt = `너는 코디 도우미야. 내가 고른 옷은 이거야.
${toLine(cloth)}

내 옷장에 있는 다른 옷 목록이야.
${others || '(없음)'}

고른 옷에 어울리는 코디를 알려줘.
- items에는 고른 옷과 같은 종류는 빼고, 하의·아우터·신발·가방 등에서 새로 사면 좋을 아이템 2~3개를 넣어.
- matchIds에는 위 목록 안에서만 고른 옷과 같이 입기 좋은 옷의 id를 넣어. 없으면 빈 배열.
아래 JSON 형식으로만 답해. 다른 말은 쓰지 마.
{
  "comment": "이 옷의 특징과 코디 방향 두 문장",
  "colors": ["어울리는 색상 3개"],
  "items": [
    { "category": "아우터", "name": "추천 아이템 (예: 네이비 가디건)", "reason": "어울리는 이유 한 문장" }
  ],
  "matchIds": ["같이 입기 좋은 내 옷 id"]
}`

    setLoading(true)
    chat(prompt, (text) => {
      setLoading(false)
      const data = parseJson(text)
      if (data === null || typeof data.comment !== 'string') {
        setMessage('추천 실패: ' + text)
        return
      }
      setAdvice({
        comment: data.comment,
        colors: Array.isArray(data.colors) ? data.colors : [],
        items: Array.isArray(data.items) ? data.items : [],
        matchIds: (data.matchIds || []).map(String),
      })
    })
  }

  // ---------- 2) 옷장 전체 분석 ----------
  // 1단계: 우리 기준(buyRules)으로 살 옷 3개 고르기 → AI 없이 점수로 결정
  // 2단계: 고른 3개만 AI에 보내서 추천 이유 + 함께 입을 내 옷 id 받기
  const recommend = () => {
    const picks = recommendBuy(season, style, tpo, clothes)
    setMessage('')
    setSummary('')
    if (picks.length === 0) {
      setItems([])
      setMessage('기준에 맞는 옷이 없어요. 다른 기준을 골라 보세요.')
      return
    }
    // AI 답을 기다리는 동안에도 기준 점수 결과는 먼저 보여 줌
    setItems(picks.map(p => ({ ...p, reason: '', matchIds: [] })))

    const list = clothes.map(toLine).join('\n')
    const pickList = picks.map(p => `id:${p.id} / ${buyText(p)}`).join('\n')

    const prompt = `너는 옷장 정리 도우미야. 아래는 내 옷장에 있는 옷 목록이야.
${list || '(없음)'}

고른 기준: 계절 ${season}(${seasonRules[season].tip}), 스타일 ${style}(${styleRules[style].desc}), 상황 ${tpo}(${tpoRules[tpo].desc})

아래는 우리 기준 점수로 이미 골라 둔 살 옷 ${picks.length}개야. 옷을 바꾸거나 새로 추가하지 마.
${pickList}

각 옷마다 왜 사면 좋은지 기준과 내 옷장을 근거로 설명하고,
내 옷장 목록 안에서만 함께 입기 좋은 옷의 id를 골라줘. 없으면 빈 배열.
아래 JSON 형식으로만 답해. 다른 말은 쓰지 마.
{
  "summary": "고른 기준으로 본 내 옷장의 특징 한 문장",
  "items": [
    { "id": "위 살 옷의 id", "reason": "추천 이유 한두 문장", "matchIds": ["함께 입기 좋은 내 옷 id"] }
  ]
}`

    setLoading(true)
    chat(prompt, (text) => {
      setLoading(false)
      const data = parseJson(text)
      if (data === null || !Array.isArray(data.items)) {
        // AI가 실패해도 기준 점수 결과는 그대로 보여 줌
        setMessage('AI 설명을 불러오지 못했어요. 기준 점수 결과만 보여 드려요.')
        return
      }
      setSummary(data.summary || '')
      // AI 답을 id로 찾아서 우리가 고른 옷에 붙이기 (AI가 다른 옷을 말해도 무시)
      setItems(picks.map(p => {
        const ai = data.items.find(a => a.id == p.id) || {}
        return {
          ...p,
          reason: ai.reason || '',
          matchIds: (ai.matchIds || []).map(String),
        }
      }))
    })
  }

  const selected = clothes.find(c => c.id == selectedId)

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>살 옷 추천</Text>
      <Text style={styles.sub}>
        내 옷장 {clothes.length}벌{countText !== '' ? ` (${countText})` : ''}
      </Text>

      {/* 방식 고르기 */}
      <View style={styles.segment}>
        <TouchableOpacity
          style={[styles.segmentButton, mode === 'one' && styles.segmentActive]}
          onPress={() => changeMode('one')}
        >
          <Text style={[styles.segmentText, mode === 'one' && styles.segmentTextActive]}>
            옷 하나 골라서
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentButton, mode === 'all' && styles.segmentActive]}
          onPress={() => changeMode('all')}
        >
          <Text style={[styles.segmentText, mode === 'all' && styles.segmentTextActive]}>
            옷장 전체 분석
          </Text>
        </TouchableOpacity>
      </View>

      {/* ---------- 1) 옷 하나 고르기 ---------- */}
      {mode === 'one' && (
        <>
          <Text style={styles.guide}>코디가 궁금한 옷을 눌러 보세요</Text>
          {clothes.length === 0 && (
            <Text style={styles.message}>옷장에 옷을 먼저 등록해 주세요.</Text>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {clothes.map(c => (
              <ClothCard
                key={c.id}
                item={c}
                small
                selected={c.id == selectedId}
                onPress={() => pickCloth(c)}
              />
            ))}
          </ScrollView>

          {loading && <ActivityIndicator size="large" color={COLORS.main} style={styles.loading} />}
          {message !== '' && <Text style={styles.message}>{message}</Text>}

          {advice && selected && (
            <>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryTitle}>💬 {selected.name}</Text>
                <Text style={styles.text}>{advice.comment}</Text>
              </View>

              {advice.colors.length > 0 && (
                <View style={styles.box}>
                  <Text style={styles.boxTitle}>🎨 어울리는 색상</Text>
                  <View style={styles.colorRow}>
                    {advice.colors.map((color, index) => (
                      <View key={index} style={styles.colorChip}>
                        <Text style={styles.colorText}>{color}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {advice.items.length > 0 && (
                <View style={styles.box}>
                  <Text style={styles.boxTitle}>🛍️ 이런 옷이 어울려요</Text>
                  {advice.items.map((item, index) => (
                    <View key={index} style={styles.adviceItem}>
                      <Text style={styles.name}>
                        <Text style={styles.category}>{item.category}  </Text>
                        {item.name}
                      </Text>
                      <Text style={styles.reason}>{item.reason}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.box}>
                <Text style={styles.boxTitle}>👕 내 옷장에서 같이 입기 좋은 옷</Text>
                {findClothes(advice.matchIds).length === 0 ? (
                  <Text style={styles.reason}>
                    옷장에 잘 맞는 옷이 아직 없어요. 위 아이템을 참고해 보세요.
                  </Text>
                ) : (
                  <ScrollView horizontal>
                    {findClothes(advice.matchIds).map(c => (
                      <ClothCard key={c.id} item={c} small />
                    ))}
                  </ScrollView>
                )}
              </View>
            </>
          )}
        </>
      )}

      {/* ---------- 2) 옷장 전체 분석 ---------- */}
      {mode === 'all' && (
        <>
          <Text style={styles.guide}>기준을 고르면 내 옷장에 없는 옷을 추천해요</Text>
          <Choice label="계절" options={Object.keys(seasonRules)} value={season} onChange={setSeason} />
          <Choice label="스타일" options={Object.keys(styleRules)} value={style} onChange={setStyle} />
          <Choice label="상황 (TPO)" options={Object.keys(tpoRules)} value={tpo} onChange={setTpo} />
          <Text style={styles.info}>
            {season} {seasonRules[season].temp} · {seasonRules[season].tip}
          </Text>

          <TouchableOpacity style={styles.mainButton} onPress={recommend} disabled={loading}>
            <Text style={styles.white}>살 옷 추천</Text>
          </TouchableOpacity>

          {loading && <ActivityIndicator size="large" color={COLORS.main} style={styles.loading} />}
          {message !== '' && <Text style={styles.message}>{message}</Text>}

          {summary !== '' && (
            <View style={styles.summaryBox}>
              <Text style={styles.summaryTitle}>내 옷장 분석</Text>
              <Text style={styles.text}>{summary}</Text>
            </View>
          )}

          {items.map((item, index) => (
            <View key={index} style={styles.box}>
              <Text style={styles.number}>추천 {index + 1}</Text>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.info}>{item.category} · {item.color} · 기준 점수 {item.score}점</Text>
              <View style={[styles.colorRow, styles.reasonRow]}>
                {item.reasons.map((r, i) => (
                  <View key={i} style={styles.colorChip}>
                    <Text style={styles.reasonChip}>{r}</Text>
                  </View>
                ))}
              </View>
              {item.reason !== '' && <Text style={styles.text}>{item.reason}</Text>}

              {findClothes(item.matchIds).length > 0 && (
                <>
                  <Text style={styles.matchTitle}>내 옷장에서 같이 입기 좋은 옷</Text>
                  <ScrollView horizontal>
                    {findClothes(item.matchIds).map(c => (
                      <ClothCard key={c.id} item={c} small />
                    ))}
                  </ScrollView>
                </>
              )}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    marginTop: 14,
    backgroundColor: COLORS.line,
    borderRadius: 10,
    padding: 3,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: COLORS.card,
  },
  segmentText: {
    fontSize: 14,
    color: COLORS.sub,
  },
  segmentTextActive: {
    color: COLORS.text,
    fontWeight: 'bold',
  },
  guide: {
    marginTop: 16,
    marginBottom: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  boxTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  colorChip: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginRight: 6,
    marginBottom: 6,
  },
  colorText: {
    fontSize: 14,
    color: COLORS.text,
  },
  chipActive: {
    backgroundColor: COLORS.text,
    borderColor: COLORS.text,
  },
  chipTextActive: {
    color: '#fff',
    fontWeight: 'bold',
  },
  choiceBlock: {
    marginBottom: 6,
  },
  choiceLabel: {
    fontSize: 13,
    color: COLORS.sub,
    marginBottom: 6,
  },
  reasonRow: {
    marginTop: 8,
  },
  reasonChip: {
    fontSize: 12,
    color: COLORS.sub,
  },
  adviceItem: {
    marginBottom: 10,
  },
  category: {
    fontSize: 13,
    color: COLORS.main,
  },
  reason: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.sub,
  },
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 60,
  },
  back: {
    fontSize: 15,
    color: COLORS.main,
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  sub: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.sub,
  },
  input: {
    marginTop: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
  },
  mainButton: {
    marginTop: 10,
    backgroundColor: COLORS.text,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  white: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  loading: {
    marginVertical: 12,
  },
  message: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.main,
  },
  summaryBox: {
    marginTop: 16,
    backgroundColor: COLORS.line,
    borderRadius: 12,
    padding: 12,
  },
  summaryTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  box: {
    marginTop: 14,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
  },
  number: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.main,
  },
  name: {
    marginTop: 2,
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  info: {
    marginTop: 2,
    fontSize: 13,
    color: COLORS.sub,
  },
  text: {
    marginTop: 6,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.text,
  },
  matchTitle: {
    marginTop: 12,
    marginBottom: 6,
    fontSize: 13,
    color: COLORS.sub,
  },
})
