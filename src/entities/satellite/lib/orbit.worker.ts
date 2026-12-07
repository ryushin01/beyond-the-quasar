// 궤도 계산 전용 웹 워커입니다. 웹 워커는 화면을 그리는 메인 스레드와 따로 도는 스레드라,
// 여기서 오래 계산해도 스크롤·애니메이션·입력이 멈추지 않습니다.
// 받는 메시지: { id, job }, 돌려주는 메시지: { id, result }. id는 "어느 요청의 답인지" 맞춰 보는 번호입니다.
import { runOrbitJob, type OrbitJob } from './jobs'

self.addEventListener('message', (event: MessageEvent<{ id: number; job: OrbitJob }>) => {
  const { id, job } = event.data
  self.postMessage({ id, result: runOrbitJob(job) })
})
