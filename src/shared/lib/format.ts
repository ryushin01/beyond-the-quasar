// 위도를 "37.566° N"처럼 소수 셋째 자리와 반구 기호로 적습니다.
export function formatLatitude(deg: number): string {
  // 부호는 떼고(절댓값) 0 이상이면 북(N), 음수면 남(S)을 붙입니다.
  return `${Math.abs(deg).toFixed(3)}° ${deg >= 0 ? 'N' : 'S'}`
}

// 경도를 "126.978° E"처럼 적습니다. 0 이상이면 동(E), 음수면 서(W)입니다.
export function formatLongitude(deg: number): string {
  return `${Math.abs(deg).toFixed(3)}° ${deg >= 0 ? 'E' : 'W'}`
}

// 위도·경도를 도(°)·분(′)·초(″)로 적습니다. 예) 37°33′57″N
// positive/negative에는 'N'·'S' 또는 'E'·'W'를 넘깁니다.
export function formatDms(deg: number, positive: string, negative: string): string {
  // 부호를 뗀 값으로 계산합니다.
  const absolute = Math.abs(deg)
  // 정수 부분이 "도"입니다.
  const d = Math.floor(absolute)
  // 남은 소수 부분에 60을 곱하면 "분"이 됩니다.
  const minutes = (absolute - d) * 60
  // 분의 정수 부분
  const m = Math.floor(minutes)
  // 분에서 남은 소수 부분에 다시 60을 곱하면 "초"입니다.
  const s = Math.floor((minutes - m) * 60)
  // padStart: 자릿수를 0으로 채웁니다. 경도(E/W)는 180까지라 3자리, 위도는 2자리입니다.
  return `${String(d).padStart(positive === 'E' ? 3 : 2, '0')}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″${deg >= 0 ? positive : negative}`
}

// 시각을 UTC로 적습니다. withDate가 참이면 "2026-12-07 05:26:00Z", 아니면 "05:26:00Z"입니다.
export function formatUtc(date: Date, withDate = false): string {
  // toISOString은 "2026-12-07T05:26:00.000Z" 모양입니다. 여기서 필요한 부분만 잘라 씁니다.
  const iso = date.toISOString()
  // slice(0, 10)은 날짜, slice(11, 19)는 시:분:초입니다.
  return withDate ? `${iso.slice(0, 10)} ${iso.slice(11, 19)}Z` : `${iso.slice(11, 19)}Z`
}

// 초를 "분:초"(예: 07:05)로 적습니다.
export function formatDuration(seconds: number): string {
  // 음수는 0으로 올리고 반올림해 정수 초로 만듭니다.
  const total = Math.max(0, Math.round(seconds))
  // 60으로 나눈 몫이 분
  const m = Math.floor(total / 60)
  // 나머지가 초
  const s = total % 60
  // 두 자리로 맞춰 이어 붙입니다.
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// 숫자를 천 단위 쉼표와 정해진 소수 자릿수로 적습니다. 값이 없으면 줄표(—)를 보여 줍니다.
export function formatNumber(value: number | null | undefined, digits = 0): string {
  // null·undefined·NaN은 "값 없음"으로 봅니다.
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  // 최소·최대 소수 자릿수를 같게 주면 항상 같은 길이로 나옵니다(표에서 숫자가 흔들리지 않음).
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}
