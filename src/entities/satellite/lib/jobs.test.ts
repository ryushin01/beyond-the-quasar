// jobs 단위 테스트입니다(Vitest). 화면 없이 계산·상태 로직만 확인합니다.
// 웹 워커와 메인 스레드가 함께 쓰는 "일감" 함수들이 기존 계산과 같은 답을 내는지 확인합니다.

import { describe, expect, it } from 'vitest'

import { AEHF_FIXTURE, FIXTURES, ISS_FIXTURE } from '../model/fixtures'
import { nearestJob, passesJob, runOrbitJob, scheduleJob, skyTracksJob, toSite, toTle } from './jobs'
import { predictPasses, toSatrec } from './orbit'

const DAEJEON = { latitude: 36.35, longitude: 127.38, elevationM: 70 }
const FROM = Date.parse('2026-11-05T12:00:00Z')

describe('toTle·toSite', () => {
  it('계산에 필요한 값만 담은 새 객체를 만든다', () => {
    expect(toTle(ISS_FIXTURE)).toEqual({ noradId: ISS_FIXTURE.noradId, line1: ISS_FIXTURE.line1, line2: ISS_FIXTURE.line2 })
    // 관측지 객체에는 이름 같은 다른 값도 있습니다.
    const site = { id: 'daejeon', ...DAEJEON }
    expect(toSite(site)).toEqual(DAEJEON)
  })

  it('워커로 보낼 수 있는 값이다(structuredClone 가능)', () => {
    expect(() => structuredClone({ tle: toTle(ISS_FIXTURE), site: toSite(DAEJEON) })).not.toThrow()
  })
})

describe('passesJob', () => {
  it('predictPasses와 같은 통과를 돌려준다', () => {
    const passes = passesJob({ kind: 'passes', tle: toTle(ISS_FIXTURE), site: DAEJEON, fromMs: FROM })
    const expected = predictPasses(toSatrec(ISS_FIXTURE.line1, ISS_FIXTURE.line2), DAEJEON, new Date(FROM))
    expect(passes).toEqual(expected)
    expect(passes.length).toBeGreaterThan(0)
  })
})

describe('scheduleJob', () => {
  it('위성마다 한 줄씩, 번호로 어느 위성인지 알 수 있게 돌려준다', () => {
    const rows = scheduleJob({ kind: 'schedule', tles: [ISS_FIXTURE, AEHF_FIXTURE].map(toTle), site: DAEJEON, fromMs: FROM, hours: 24 })
    expect(rows.map((row) => row.satellite.noradId).sort()).toEqual([ISS_FIXTURE.noradId, AEHF_FIXTURE.noradId].sort())
    expect(rows.find((row) => row.satellite.noradId === ISS_FIXTURE.noradId)!.passes.length).toBeGreaterThan(0)
  })
})

describe('nearestJob', () => {
  const others = FIXTURES.filter((item) => item.noradId !== ISS_FIXTURE.noradId).map(toTle)

  it('가까운 순서로 limit기까지 돌려준다', () => {
    const rows = nearestJob({ kind: 'nearest', tle: toTle(ISS_FIXTURE), others, atMs: FROM, limit: 2 })
    expect(rows.length).toBeLessThanOrEqual(2)
    expect(rows.length).toBeGreaterThan(0)
    const distances = rows.map((row) => row.km)
    expect(distances).toEqual([...distances].sort((a, b) => a - b))
  })

  it('거리를 계산할 수 없는 위성은 뺀다', () => {
    const broken = { noradId: 1, line1: 'x', line2: 'y' }
    const rows = nearestJob({ kind: 'nearest', tle: toTle(ISS_FIXTURE), others: [broken], atMs: FROM, limit: 8 })
    expect(rows).toEqual([])
  })
})

describe('skyTracksJob', () => {
  it('그 무렵 하늘을 지나가는 위성만 번호와 길로 돌려준다', () => {
    // ISS가 대전 하늘을 지나는 때를 골라 그 한가운데로 묻습니다.
    const pass = predictPasses(toSatrec(ISS_FIXTURE.line1, ISS_FIXTURE.line2), DAEJEON, new Date(FROM))[0]!
    const atMs = (pass.aos.getTime() + pass.los.getTime()) / 2
    const broken = { noradId: 1, line1: 'x', line2: 'y' }
    const rows = skyTracksJob({ kind: 'skyTracks', tles: [toTle(ISS_FIXTURE), broken], site: DAEJEON, atMs })
    expect(rows.map((row) => row.noradId)).toEqual([ISS_FIXTURE.noradId])
    expect(rows[0]!.runs[0]!.length).toBeGreaterThan(1)
    expect(runOrbitJob({ kind: 'skyTracks', tles: [toTle(ISS_FIXTURE)], site: DAEJEON, atMs })).toEqual(rows)
  })
})

describe('runOrbitJob', () => {
  it('일감의 종류에 맞는 계산을 돌린다', () => {
    const passes = { kind: 'passes', tle: toTle(ISS_FIXTURE), site: DAEJEON, fromMs: FROM } as const
    const schedule = { kind: 'schedule', tles: [toTle(ISS_FIXTURE)], site: DAEJEON, fromMs: FROM, hours: 24 } as const
    const nearest = { kind: 'nearest', tle: toTle(ISS_FIXTURE), others: [toTle(AEHF_FIXTURE)], atMs: FROM, limit: 8 } as const
    expect(runOrbitJob(passes)).toEqual(passesJob(passes))
    expect(runOrbitJob({ ...schedule, tles: [...schedule.tles] })).toEqual(scheduleJob({ ...schedule, tles: [...schedule.tles] }))
    expect(runOrbitJob({ ...nearest, others: [...nearest.others] })).toEqual(nearestJob({ ...nearest, others: [...nearest.others] }))
  })
})
