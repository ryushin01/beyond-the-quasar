// glTF 모델 교체 테스트입니다(Vitest, jsdom). 폴더에 넣은 파일을 이름 규칙으로 찾는지, 크기를 맞추는지,
// 모델이 없거나 망가졌을 때 null을 돌려 기본 표현으로 돌아가게 하는지 확인합니다.
// 실제 폴더 대신 파일 이름 → 주소 목록을 넘기고, 주소는 data: URL로 만들어 네트워크 없이 읽습니다.

import { Box3, Vector3 } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { findModelUrl, loadModel } from './models'

// jsdom에서는 Node의 fetch가 돌려주는 ArrayBuffer가 다른 realm이라 GLTFLoader의 instanceof 검사를 통과하지 못합니다.
// 받은 바이트를 이 realm의 ArrayBuffer로 옮겨 담아 돌려줍니다(브라우저에서는 생기지 않는 문제).
const realFetch = globalThis.fetch
const RealRequest = globalThis.Request
beforeEach(() => {
  // Node의 Request는 상대 경로를 거부하므로, 브라우저처럼 페이지 주소 기준으로 풉니다.
  vi.stubGlobal(
    'Request',
    class extends RealRequest {
      constructor(input: string, init?: RequestInit) {
        super(new URL(input, 'http://localhost/'), init)
      }
    },
  )
  vi.stubGlobal('fetch', async (input: Request) => {
    // 운영·미리보기 서버처럼, 없는 경로에도 화면 HTML을 200으로 돌려줍니다(SPA 대체).
    const response = input.url.startsWith('data:')
      ? await realFetch(input)
      : new Response(`<!doctype html><html>${'x'.repeat(4096)}</html>`, { status: 200 })
    const bytes = new Uint8Array(await response.arrayBuffer())
    const buffer = new ArrayBuffer(bytes.byteLength)
    new Uint8Array(buffer).set(bytes)
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      arrayBuffer: async () => buffer,
    }
  })
})
afterEach(() => vi.unstubAllGlobals())

// 한 변이 4인 삼각형 하나짜리 glTF(정점 3개). bin은 정점 좌표(float32 9개)입니다.
function triangleGltf(binUri: string) {
  return {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [10, 0, 0], max: [14, 4, 0] }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    buffers: [{ uri: binUri, byteLength: 36 }],
  }
}

function base64(bytes: Uint8Array) {
  return Buffer.from(bytes).toString('base64')
}

const BIN = base64(new Uint8Array(new Float32Array([10, 0, 0, 14, 0, 0, 10, 4, 0]).buffer))

function dataUrl(type: string, body: string) {
  return `data:${type};base64,${body}`
}

describe('findModelUrl', () => {
  it('이름이 같은 .glb를 .gltf보다 먼저 고른다', () => {
    const files = { 'earth.gltf': '/a/earth.gltf', 'earth.glb': '/a/earth.glb', 'satellite.gltf': '/a/satellite.gltf' }
    expect(findModelUrl(files, 'earth')).toBe('earth.glb')
    expect(findModelUrl(files, 'satellite')).toBe('satellite.gltf')
  })

  it('파일이 없으면 null', () => {
    expect(findModelUrl({}, 'earth')).toBeNull()
    expect(findModelUrl({ 'earth.bin': '/a/earth.bin' }, 'earth')).toBeNull()
  })
})

describe('loadModel', () => {
  it('모델이 없으면 아무것도 받지 않고 null(기본 표현 유지)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    await expect(loadModel('earth', 1, {})).resolves.toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it('옆에 둔 .bin까지 읽어, 가운데를 원점에 두고 경계 구 반지름을 맞춘다', async () => {
    const gltf = dataUrl('model/gltf+json', Buffer.from(JSON.stringify(triangleGltf('earth.bin'))).toString('base64'))
    const files = { 'earth.gltf': gltf, 'earth.bin': dataUrl('application/octet-stream', BIN) }

    const model = await loadModel('earth', 1, files)
    expect(model).not.toBeNull()

    const box = new Box3().setFromObject(model!)
    const center = box.getCenter(new Vector3())
    expect(center.length()).toBeCloseTo(0, 5)
    // 경계 상자의 대각선 절반이 반지름 1
    expect(box.getSize(new Vector3()).length() / 2).toBeCloseTo(1, 5)
  })

  it('망가진 파일이면 null(기본 표현으로 대신함)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const files = { 'earth.glb': dataUrl('model/gltf-binary', base64(new TextEncoder().encode('not a model'))) }
    await expect(loadModel('earth', 1, files)).resolves.toBeNull()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('.bin이 빠진 .gltf도 null', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const gltf = dataUrl('model/gltf+json', Buffer.from(JSON.stringify(triangleGltf('missing.bin'))).toString('base64'))
    await expect(loadModel('earth', 1, { 'earth.gltf': gltf })).resolves.toBeNull()
    warn.mockRestore()
  })
})
