// "저장된 값이 기대한 모양인지" 확인하는 함수의 타입입니다.
// `value is T`는 타입 가드: 참을 돌려주면 그 뒤로 TypeScript가 value를 T로 믿습니다.
export type StorageGuard<T> = (value: unknown) => value is T

// localStorage에서 값을 읽습니다.
// - 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서도 앱이 죽지 않게 예외를 삼킵니다.
// - 값이 없거나, JSON이 아니거나, 검사(isValid)를 통과하지 못하면 fallback(기본값)을 돌려줍니다.
//   → 누군가 저장소를 손으로 고쳤거나 예전 버전의 형식이 남아 있어도 안전합니다.
export function readStorage<T>(key: string, fallback: T, isValid?: StorageGuard<T>): T {
  try {
    // 저장된 글자를 꺼냅니다. 없으면 null입니다.
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    // 글자를 값으로 되돌립니다. 무엇이 들었는지 아직 모르므로 unknown으로 받습니다.
    const value: unknown = JSON.parse(raw)
    // 검사 함수가 없으면 그대로 믿고, 있으면 통과할 때만 씁니다.
    return !isValid || isValid(value) ? (value as T) : fallback
  } catch {
    // 읽기나 해석에 실패하면 기본값
    return fallback
  }
}

// 목록(배열) 값을 읽습니다. 배열이 아니면 빈 목록, 배열이면 모양이 맞는 항목만 남깁니다.
// 항목 하나가 깨졌다고 전체를 버리지 않으려는 것입니다.
export function readStorageList<T>(key: string, isItem: StorageGuard<T>): T[] {
  const value = readStorage<unknown>(key, [])
  return Array.isArray(value) ? value.filter(isItem) : []
}

// localStorage에 값을 JSON 글자로 저장합니다.
export function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 저장소가 막혀 있거나 가득 차면 조용히 넘어갑니다(저장은 못 해도 화면은 그대로 동작).
  }
}

// 아래는 자주 쓰는 검사 함수들입니다. readStorage의 세 번째 인자로 넘깁니다.
// 참/거짓 값인지
export const isBoolean: StorageGuard<boolean> = (value): value is boolean => typeof value === 'boolean'
// 정수인지
export const isInteger: StorageGuard<number> = (value): value is number => Number.isInteger(value)
// 글자인지
export const isString: StorageGuard<string> = (value): value is string => typeof value === 'string'
// 유한한 숫자인지(NaN·Infinity 제외)
export const isFiniteNumber: StorageGuard<number> = (value): value is number => typeof value === 'number' && Number.isFinite(value)

// 허용 목록 중 하나인 글자인지 검사하는 함수를 "만들어 주는" 함수입니다(고차 함수).
// 사용 예) isOneOf(['ko', 'en'])
export const isOneOf =
  <T extends string>(list: readonly T[]): StorageGuard<T> =>
  (value): value is T =>
    typeof value === 'string' && (list as readonly string[]).includes(value)

// 날짜로 읽을 수 있는 ISO 글자인지
export const isDateString: StorageGuard<string> = (value): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value))

// 객체이고, 필드마다 정해 준 검사를 모두 통과하는지 확인하는 함수를 만들어 줍니다.
// 사용 예) isRecordOf({ id: isString, count: isInteger })
export function isRecordOf<T>(fields: { [K in keyof T]: StorageGuard<T[K]> }): StorageGuard<T> {
  return (value): value is T =>
    // 객체여야 하고(typeof null도 'object'라서 null은 따로 뺌)
    typeof value === 'object' &&
    value !== null &&
    // 모든 필드가 자기 검사를 통과해야 합니다.
    Object.entries(fields).every(([key, guard]) => (guard as StorageGuard<unknown>)((value as Record<string, unknown>)[key]))
}

// 어떤 검사에 "null도 허용"을 덧붙입니다. 사용 예) orNull(isString)
export const orNull =
  <T>(guard: StorageGuard<T>): StorageGuard<T | null> =>
  (value): value is T | null =>
    value === null || guard(value)
