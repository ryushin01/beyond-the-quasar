// 오프라인 저장(서비스 워커) 등록입니다. 서비스 워커(public/sw.js)가 앱 화면을 저장해 두어, 한 번 방문한 뒤에는 인터넷이 끊겨도 모든 화면이 뜹니다.
// 프로덕션 빌드에서만 켭니다(개발 서버에서는 저장해 둔 옛 파일이 고친 코드를 가리면 안 되므로).

// enabled: 켤지 여부(기본은 프로덕션 빌드일 때). 테스트에서 바꿔 볼 수 있게 인수로 받습니다.
export function registerOfflineCache(enabled: boolean = import.meta.env.PROD): void {
  // 서비스 워커를 지원하지 않는 브라우저(또는 사생활 보호 모드)에서는 아무 일도 하지 않습니다. 앱은 그대로 동작합니다.
  if (!enabled || !('serviceWorker' in navigator)) return
  const register = (): void => {
    // 등록 실패(저장 공간 없음 등)는 기능이 하나 빠질 뿐이라 조용히 넘어갑니다.
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }
  // [성능] 첫 화면을 다 받은 뒤에 등록합니다(미리 받기가 첫 화면의 요청과 다투지 않게).
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
