// json-server(db.json)에 보내는 요청 모음 — 11주차 [비동기] axios + async/await
import axios from 'axios'
import Constants from 'expo-constants'

// 웹 브라우저로 실행 : localhost
// 휴대폰 Expo Go로 실행 : Expo가 알려주는 PC의 IP 주소를 자동으로 사용
//   (localhost는 휴대폰 자기 자신이라 PC 서버에 연결되지 않음)
// 자동으로 안 잡히면 직접 적기 (예: 'http://192.168.0.10:3000')
//   → PC에서 cmd 열고 ipconfig 입력 → IPv4 주소 확인
const expoHost = Constants.expoConfig?.hostUri?.split(':')[0]
export const SERVER = `http://${expoHost || 'localhost'}:3000`

// ---------- 옷 (clothes) ----------
// Read : 전체 목록
const getClothes = async () => {
  const response = await axios.get(`${SERVER}/clothes`)
  return response.data
}

// Create : 새 옷 추가 → 서버가 id를 붙여서 돌려줌
const addCloth = async (cloth) => {
  const response = await axios.post(`${SERVER}/clothes`, cloth)
  return response.data
}

// Update : 바뀐 항목만 보내기 (예: { needWash: true })
// 11주차 axios({ method, url }) 형식 사용, method만 'patch'(일부 수정)로 지정
const updateCloth = async (id, changes) => {
  const response = await axios({ method: 'patch', url: `${SERVER}/clothes/${id}`, data: changes })
  return response.data
}

// Delete
const deleteCloth = async (id) => {
  await axios.delete(`${SERVER}/clothes/${id}`)
}

export { getClothes, addCloth, updateCloth, deleteCloth }
