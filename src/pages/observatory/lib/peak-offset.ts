// 번역 함수의 모양(useI18n의 t와 같음). 이 파일이 vue-i18n에 직접 기대지 않도록 타입만 적어 둡니다.
type Translate = (key: string, values?: Record<string, unknown>) => string

// 식의 절정에서 몇 시간 몇 분 전·후인지를 글로 바꿉니다. 예) −75분 → "절정 1:15 전"
export function describePeakOffset(minutes: number, translate: Translate): string {
  if (minutes === 0) return translate('observatory.eclipse.atPeak')
  const absolute = Math.abs(minutes)
  // "시:분" 모양으로(분은 두 자리)
  const span = `${Math.floor(absolute / 60)}:${String(absolute % 60).padStart(2, '0')}`
  return translate(minutes < 0 ? 'observatory.eclipse.beforePeak' : 'observatory.eclipse.afterPeak', { span })
}
