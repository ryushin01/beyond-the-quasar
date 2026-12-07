// 궤도 스냅샷을 저장해도 되는지 확인하는 "안전장치"입니다.
// 받기에 실패했거나 이상한 결과로 멀쩡한 기존 스냅샷을 덮어쓰지 않게 합니다.

// 평소 150기 안팎을 받으므로, 100기보다 적으면 무언가 잘못된 것으로 봅니다.
const MIN_SATELLITES = 100

// 스냅샷을 저장하면 안 되는 이유를 돌려줍니다. 문제가 없으면 null입니다.
export function findSnapshotProblem(satellites, failures) {
  // 요청이 하나라도 실패했으면 저장하지 않습니다(이유는 앞의 3건만 보여 줌).
  if (failures.length > 0) return `요청 실패 ${failures.length}건: ${failures.slice(0, 3).join(', ')}`
  // 위성 수가 너무 적으면 저장하지 않습니다.
  if (satellites.length < MIN_SATELLITES) return `위성이 너무 적습니다: ${satellites.length}기`
  // 군사 위성이 하나도 없으면 저장하지 않습니다(앱의 핵심 분류가 통째로 빠진 것).
  if (!satellites.some((item) => item.category === 'military')) return '군사 위성이 없습니다'
  return null
}
