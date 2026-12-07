// 주소로 받을 수 있는 관측 시각의 범위입니다. 천문 계산 라이브러리가 정확한 1900~2100년 안에서만 받습니다.
const MIN_TIME = Date.UTC(1900, 0, 1)
const MAX_TIME = Date.UTC(2100, 0, 1)
// 허용하는 형식: 2026-12-07T05:26Z, 초와 밀리초는 있어도 되고 없어도 됩니다. 끝은 반드시 Z(UTC)
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/

// 주소의 ?at= 값을 검사해 시각으로 바꿉니다. 형식이 다르거나 범위를 벗어나면 null입니다.
// [보안] 주소 값은 누구나 바꿀 수 있는 외부 입력이라, 정해 둔 형식과 범위만 받습니다.
export function parsePinnedTime(value: unknown): Date | null {
  // 같은 이름이 여러 번 오면(배열) 첫 번째만 씁니다.
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string' || !ISO_PATTERN.test(raw)) return null
  const time = Date.parse(raw)
  if (Number.isNaN(time) || time < MIN_TIME || time >= MAX_TIME) return null
  const date = new Date(time)
  // 2월 30일처럼 없는 날짜는 자바스크립트가 다음 달로 넘겨 버립니다. 적힌 값과 해석한 값이 같은지 확인해 걸러 냅니다.
  return date.toISOString().slice(0, 16) === raw.slice(0, 16) ? date : null
}
