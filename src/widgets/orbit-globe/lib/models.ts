// 지구본에 쓸 glTF 모델을 읽습니다. `src/widgets/orbit-globe/models/`에 이름 규칙대로 파일을 넣으면 목록 등록 없이 바로 쓰입니다.
// 모델이 없거나 읽지 못하면 null을 돌려주고, 장면은 지금의 기본 표현(경위선 지구, 구·마름모 표시)을 그대로 씁니다.
// 사용법·크기·방향 규칙은 docs/3D_MODELS.md에 있습니다.
import { Box3, LoadingManager, Mesh, Vector3, type Material, type Object3D, type Texture } from 'three'

// 교체할 수 있는 모델 이름(파일 이름에서 확장자를 뺀 것)
export type ModelName = 'earth' | 'satellite' | 'satellite-military'

// 파일 이름 → 내려받을 주소. 빌드가 폴더를 훑어 만들고, 테스트는 직접 넘깁니다.
export type ModelFiles = Record<string, string>

// 모델 폴더를 빌드 때 훑습니다(eager: 주소 글자만 번들에 들어가고 파일 내용은 따로 내려받음).
// ?no-inline: 작은 파일도 data: 주소로 넣지 않습니다(운영 CSP의 connect-src가 data:를 막음).
// .gltf가 옆에 두고 가리키는 .bin·이미지도 함께 훑어야 해시 붙은 주소로 찾아 줄 수 있습니다.
const found = import.meta.glob<string>('../models/*.{glb,gltf,bin,png,jpg,jpeg,webp}', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
})
// '../models/earth.glb' → 'earth.glb'
export const MODEL_FILES: ModelFiles = Object.fromEntries(
  Object.entries(found).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]),
)

// 로더 안에서만 쓰는 가상 경로. .gltf 안의 상대 경로('earth.bin')가 이 뒤에 붙어 요청되므로 앞머리를 떼어 파일 이름을 얻습니다.
const VIRTUAL_BASE = 'btq-models/'

// 이름에 맞는 파일을 고릅니다. 한 파일로 완결되는 .glb를 먼저 봅니다.
export function findModelUrl(files: ModelFiles, name: ModelName): string | null {
  for (const file of [`${name}.glb`, `${name}.gltf`]) if (files[file]) return file
  return null
}

// 모델의 가운데를 원점에 두고, 경계 상자를 감싸는 구의 반지름이 radius가 되게 크기를 맞춥니다.
// 모델마다 단위(미터·센티미터)와 원점이 제각각이라, 기본 표현과 같은 자리·크기에 오게 하려는 것입니다.
function fitToRadius(model: Object3D, radius: number): Object3D {
  const box = new Box3().setFromObject(model)
  const size = box.getSize(new Vector3()).length() / 2
  // 점 하나뿐이거나 비어 있으면 크기를 정할 수 없어 실패로 봅니다.
  if (!Number.isFinite(size) || size === 0) throw new Error('empty model: cannot measure its size')
  const scale = radius / size
  model.scale.multiplyScalar(scale)
  // 크기를 줄인 뒤의 가운데만큼 거꾸로 옮겨 원점에 맞춥니다.
  model.position.sub(box.getCenter(new Vector3()).multiplyScalar(scale))
  return model
}

// 모델을 읽어 크기를 맞춰 돌려줍니다. 없거나 망가졌으면 null(부른 쪽이 기본 표현을 유지).
export async function loadModel(name: ModelName, radius: number, files: ModelFiles = MODEL_FILES): Promise<Object3D | null> {
  const file = findModelUrl(files, name)
  // 파일이 없으면 GLTFLoader조차 내려받지 않습니다.
  if (!file) return null
  try {
    const manager = new LoadingManager()
    // .gltf가 가리키는데 폴더에 없는 파일들
    const missing: string[] = []
    // 가상 경로를 빌드가 만든 실제 주소로 바꿉니다.
    manager.setURLModifier((url) => {
      if (!url.startsWith(VIRTUAL_BASE)) return url
      const name = url.slice(VIRTUAL_BASE.length)
      const resolved = files[name]
      if (resolved) return resolved
      // 없는 파일도 서버는 화면 HTML을 200으로 돌려주므로(SPA 대체) 요청 실패에 기댈 수 없습니다. 적어 두고 끝난 뒤 실패로 칩니다.
      missing.push(name)
      return url
    })
    // GLTFLoader는 모델이 있을 때만 늦게 불러옵니다(three.js 장면 조각과 따로).
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
    const gltf = await new GLTFLoader(manager).loadAsync(VIRTUAL_BASE + file)
    if (missing.length > 0) {
      disposeModel(gltf.scene)
      throw new Error(`missing files next to ${file}: ${missing.join(', ')}`)
    }
    // 바깥 묶음(gltf.scene)의 크기·위치만 바꾸고 모델 안의 변환은 그대로 둡니다.
    return fitToRadius(gltf.scene, radius)
  } catch (error) {
    // 메시지는 영어로 둡니다(한글을 쓰면 화면 글자 파일에 넣어야 해 글꼴이 커짐).
    console.warn(`[orbit-globe] failed to load ${file}, using the default look.`, error)
    return null
  }
}

// 모델이 쓰던 GPU 자원(도형·재질·텍스처)을 돌려줍니다. three.js는 자동으로 지우지 않습니다.
export function disposeModel(model: Object3D): void {
  model.traverse((node) => {
    if (!(node instanceof Mesh)) return
    node.geometry.dispose()
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material]
    for (const material of materials) {
      // 재질의 값 가운데 텍스처(map, normalMap 등)를 찾아 함께 지웁니다.
      for (const value of Object.values(material)) if (isTexture(value)) value.dispose()
      material.dispose()
    }
  })
}

function isTexture(value: unknown): value is Texture {
  return typeof value === 'object' && value !== null && 'isTexture' in value && value.isTexture === true
}
