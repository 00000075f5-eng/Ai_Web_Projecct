// 옷 추가 — 사진 선택 → AI 분석 → 확인·수정 → 저장 (Create)
// 세탁·보관 방법 우선순위 : 1) 케어 라벨 사진  2) 소재 데이터(data/fabricCare.json)
// AI는 옷 종류·색 분석과 라벨 글자 읽기만 하고, 세탁 방법을 직접 지어내지 않음
import { useState } from 'react'
import {
  StyleSheet, View, Text, TextInput, Image, ScrollView,
  TouchableOpacity, ActivityIndicator,
} from 'react-native'
import { describeImage, parseJson } from '../api/llmapi_openai'
import { pickFromGallery, takeFromCamera, makeThumbnail } from '../api/imageUtil'
import { buildCare } from '../api/careAdvisor'
import { COLORS } from '../theme'

// 입력 칸 목록 [키, 화면에 보일 이름]
const FIELDS = [
  ['name', '이름'],
  ['category', '종류'],
  ['color', '색상'],
  ['material', '소재'],
  ['season', '계절'],
  ['laundry', '세탁 방법'],
  ['storage', '보관 방법'],
]

const EMPTY_FORM = {
  name: '', category: '', color: '', material: '',
  season: '', laundry: '', storage: '', careSource: '',
}

// AI에게 보낼 질문 — JSON으로만 답하게 해서 바로 form에 넣을 수 있게 함
const PROMPT = `이 사진 속 옷을 분석해서 아래 JSON 형식으로만 답해. 다른 말은 쓰지 마.
{
  "name": "옷을 부를 짧은 이름 (예: 베이지 울 니트)",
  "category": "상의, 하의, 아우터, 원피스, 신발, 가방, 액세서리 중 하나",
  "color": "주요 색상",
  "material": "추정 소재 이름만 (예: 면, 울, 폴리에스터, 데님)",
  "season": "봄, 여름, 가을, 겨울, 사계절 중 어울리는 것"
}
옷이 아닌 사진이면 name에 "옷 아님"이라고 써.`

// 케어 라벨 읽기 — 라벨에 적힌 것만 옮겨 적게 하고, 없는 항목은 null (추측 금지)
const LABEL_PROMPT = `이 사진은 옷 안쪽의 케어 라벨(세탁 라벨)이야.
라벨에 실제로 적힌 글자나 세탁 기호로 표시된 내용만 읽어서 아래 JSON 형식으로만 답해. 다른 말은 쓰지 마.
라벨에 없는 항목은 절대 추측하지 말고 null로 써.
{
  "isLabel": "케어 라벨 사진이면 true, 아니면 false",
  "material": "소재와 혼용률 그대로 (예: 면 60%, 폴리에스터 40%)",
  "wash": "물세탁 표시 (예: 30℃ 손세탁, 물세탁 불가)",
  "bleach": "표백 표시 (예: 염소 표백 불가)",
  "dry": "건조 표시 (예: 뉘어서 그늘 건조, 건조기 사용 불가)",
  "iron": "다림질 표시 (예: 140~160℃, 천을 덧대고)",
  "dryclean": "드라이클리닝 표시 (예: 드라이클리닝 가능, 석유계)",
  "etc": "그 밖의 주의 문구"
}`

export default function AddScreen({ onAdd, onBack }) {
  const [image, setImage] = useState(null)     // 화면 표시용 (asset.uri)
  const [base64, setBase64] = useState(null)   // AI 전송용 (data URI)
  const [thumb, setThumb] = useState(null)     // db.json 저장용 작은 사진
  const [labelImage, setLabelImage] = useState(null)   // 라벨 사진 표시용 (저장 안 함)
  const [labelBase64, setLabelBase64] = useState(null) // 라벨 사진 AI 전송용
  const [labelData, setLabelData] = useState(null)     // 라벨에서 읽은 내용
  const [form, setForm] = useState(EMPTY_FORM)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // 사진 고른 뒤 공통 처리 — 13주차: 표시는 uri, 전송은 base64 (상태 분리)
  const handleResult = async (res) => {
    if (!res.canceled) {
      const asset = res.assets[0]
      setImage(asset.uri)
      setBase64(`data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`)
      setMessage('')
      try {
        setThumb(await makeThumbnail(asset.uri))
      } catch (err) {
        setThumb(null)
        setMessage('사진 줄이기 실패: ' + err.message)
      }
    }
  }

  // 갤러리에서 고르기
  const pickImage = async () => {
    handleResult(await pickFromGallery())
  }

  // 카메라로 찍기 (권한 요청 후 사용)
  const takePhoto = async () => {
    const res = await takeFromCamera()
    if (res === null) {
      setMessage('카메라 권한이 필요해요.')
      return
    }
    handleResult(res)
  }

  // 라벨 사진 고른 뒤 처리 (카메라 권한이 없으면 res가 null)
  const handleLabel = (res) => {
    if (res === null) {
      setMessage('카메라 권한이 필요해요.')
      return
    }
    if (res.canceled) return
    const asset = res.assets[0]
    setLabelImage(asset.uri)
    setLabelBase64(`data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`)
    setLabelData(null)
  }

  // 분석 결과 합치기 — 소재는 라벨 > 사진 추정, 세탁·보관은 buildCare(라벨 > 소재 데이터)
  const finish = (data, label, notice) => {
    setLoading(false)
    setLabelData(label)
    const material = label && label.material ? label.material : (data.material || '')
    const care = buildCare(label, material)
    setForm({ ...EMPTY_FORM, ...data, material, ...care })
    if (care.careSource === '') {
      setMessage(notice + '등록되지 않은 소재라 세탁·보관 방법을 못 채웠어요. 라벨을 보고 직접 입력해 주세요.')
    } else {
      setMessage(notice + `세탁·보관 출처: ${care.careSource}. 틀린 부분은 고쳐서 저장하세요.`)
    }
  }

  // AI 분석 — 옷 사진 분석 → (라벨 사진이 있으면) 라벨 읽기 → 합치기
  const analyze = () => {
    if (!base64) {
      setMessage('먼저 사진을 골라 주세요.')
      return
    }
    setLoading(true)
    setMessage('')
    describeImage(base64, PROMPT, (text) => {
      const data = parseJson(text)
      if (data === null) {
        setLoading(false)
        setMessage('분석 실패: ' + text)
        return
      }
      if (!labelBase64) {
        finish(data, null, '라벨 사진이 없어서 소재 데이터로 채웠어요. ')
        return
      }
      describeImage(labelBase64, LABEL_PROMPT, (labelText) => {
        const label = parseJson(labelText)
        if (label === null || label.isLabel === false || label.isLabel === 'false') {
          finish(data, null, '라벨을 읽지 못해서 소재 데이터로 채웠어요. ')
          return
        }
        finish(data, label, '')
      })
    })
  }

  // 소재 칸을 직접 고친 뒤 세탁·보관 다시 채우기 (라벨에서 읽은 항목은 그대로 우선)
  const refillCare = () => {
    if (form.material.trim() === '') {
      setMessage('소재 칸을 먼저 입력해 주세요. (예: 면 60%, 폴리에스터 40%)')
      return
    }
    const care = buildCare(labelData, form.material)
    if (care.careSource === '') {
      setMessage(`"${form.material}"은(는) 등록되지 않은 소재예요. 직접 입력해 주세요.`)
      return
    }
    setForm({ ...form, ...care })
    setMessage(`세탁·보관 방법을 다시 채웠어요. 출처: ${care.careSource}`)
  }

  // 입력 칸 하나 바꾸기 — 객체 복사 후 해당 키만 변경
  const changeField = (key, text) => {
    setForm({ ...form, [key]: text })
  }

  const save = async () => {
    if (form.name.trim() === '') {
      setMessage('이름을 입력해 주세요.')
      return
    }
    const ok = await onAdd({
      ...form,
      imageUri: thumb || '',   // 원본 대신 작은 사진 저장
      needWash: false,
      createdAt: new Date().toISOString().slice(0, 10),
    })
    if (ok) onBack()
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>옷 추가</Text>

      {image ? (
        <Image source={{ uri: image }} style={styles.preview} />
      ) : (
        <View style={[styles.preview, styles.noImage]}>
          <Text style={styles.sub}>사진을 골라 주세요</Text>
        </View>
      )}

      <View style={styles.row}>
        <TouchableOpacity style={styles.smallButton} onPress={pickImage}>
          <Text style={styles.smallButtonText}>갤러리</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.smallButton, styles.lastButton]} onPress={takePhoto}>
          <Text style={styles.smallButtonText}>카메라</Text>
        </TouchableOpacity>
      </View>

      {/* 케어 라벨 사진 (선택) — 있으면 세탁 방법은 라벨 내용이 1순위 */}
      <Text style={styles.label}>케어 라벨 사진 (선택 · 있으면 라벨 내용을 먼저 사용해요)</Text>
      <View style={styles.row}>
        {labelImage && <Image source={{ uri: labelImage }} style={styles.labelThumb} />}
        <TouchableOpacity
          style={styles.smallButton}
          onPress={async () => handleLabel(await pickFromGallery())}
        >
          <Text style={styles.smallButtonText}>라벨 갤러리</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.smallButton, styles.lastButton]}
          onPress={async () => handleLabel(await takeFromCamera())}
        >
          <Text style={styles.smallButtonText}>라벨 카메라</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.aiButton}
        onPress={analyze}
        disabled={loading}
      >
        <Text style={[styles.smallButtonText, styles.white]}>AI 분석</Text>
      </TouchableOpacity>

      {loading && <ActivityIndicator size="large" color={COLORS.main} style={styles.loading} />}
      {message !== '' && <Text style={styles.message}>{message}</Text>}

      {FIELDS.map(([key, label]) => (
        <View key={key} style={styles.field}>
          <Text style={styles.label}>{label}</Text>
          <TextInput
            style={[styles.input, (key === 'laundry' || key === 'storage') && styles.multi]}
            value={form[key]}
            onChangeText={text => changeField(key, text)}
            multiline={key === 'laundry' || key === 'storage'}
            placeholder={label}
            placeholderTextColor={COLORS.sub}
          />
        </View>
      ))}

      {form.careSource !== '' && (
        <Text style={styles.sourceText}>세탁·보관 출처: {form.careSource}</Text>
      )}
      <TouchableOpacity style={styles.refillButton} onPress={refillCare}>
        <Text style={styles.smallButtonText}>소재 기준으로 세탁·보관 다시 채우기</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.saveButton} onPress={save}>
        <Text style={[styles.smallButtonText, styles.white]}>옷장에 저장</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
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
    marginBottom: 12,
  },
  preview: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
  },
  noImage: {
    backgroundColor: COLORS.line,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sub: {
    color: COLORS.sub,
  },
  row: {
    flexDirection: 'row',
    marginVertical: 12,
  },
  smallButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginRight: 8,
  },
  aiButton: {
    backgroundColor: COLORS.main,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  lastButton: {
    marginRight: 0,
  },
  labelThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    marginRight: 8,
  },
  sourceText: {
    fontSize: 13,
    color: COLORS.sub,
    marginBottom: 8,
  },
  refillButton: {
    borderWidth: 1,
    borderColor: COLORS.main,
    backgroundColor: COLORS.card,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  smallButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  white: {
    color: '#fff',
  },
  loading: {
    marginVertical: 8,
  },
  message: {
    fontSize: 14,
    color: COLORS.main,
    marginBottom: 8,
  },
  field: {
    marginBottom: 10,
  },
  label: {
    fontSize: 13,
    color: COLORS.sub,
    marginBottom: 4,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    color: COLORS.text,
  },
  multi: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: COLORS.text,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
})
