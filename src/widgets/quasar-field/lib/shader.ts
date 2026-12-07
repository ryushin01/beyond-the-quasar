// 홈 첫 화면 배경(퀘이사)을 그리는 GLSL 셰이더입니다. 셰이더는 GPU에서 "픽셀마다" 실행되는 작은 프로그램입니다.
// 설명은 되도록 이 TypeScript 주석에 적습니다. 백틱 문자열 안의 주석은 번들에 그대로 실려 용량을 늘리기 때문입니다.
// (/* glsl */ 표시는 에디터가 문자열을 GLSL로 색칠하게 하는 표지일 뿐, 동작에는 영향이 없습니다.)

// 버텍스 셰이더: 꼭짓점의 화면 위치를 정합니다. 화면을 덮는 삼각형의 좌표를 그대로 넘기기만 합니다.
export const VERTEX_SHADER = /* glsl */ `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`

// 프래그먼트 셰이더: 픽셀 하나의 색을 계산합니다.
// 그리는 것: 기울어진 강착원반(블랙홀로 빨려 드는 가스 원반) + 위아래로 뻗는 제트 + 밝은 중심핵.
// 마우스 주변은 격자 칸 단위로 끊겨(모자이크) 보이고, 마우스가 빠르게 지날수록 그 범위가 넓어집니다.
//
// 밖에서 넣어 주는 값(uniform)
// - uResolution: 캔버스 크기(px)        - uPointer: 마우스 위치(0~1)
// - uPointerPower: 마우스 움직임의 세기   - uTime: 흐른 시간(초)      - uProgress: 스크롤 진행률(0~1)
//
// 함수
// - hash: 좌표를 넣으면 0~1의 "무작위처럼 보이는" 값을 돌려줍니다(같은 좌표는 늘 같은 값).
// - noise: 격자점의 hash 값을 부드럽게 이어 붙인 잡음
// - fbm: 잡음을 크기를 바꿔 가며 네 겹 쌓아 구름 같은 무늬를 만듭니다(fractal Brownian motion).
// - rotate: 2차원 좌표를 각도만큼 돌립니다.
// - quasar: 한 점의 밝기를 계산합니다(원반 + 제트 + 중심핵).
// - main: 모자이크·확대·휘어짐을 적용한 좌표로 quasar를 부르고, 색을 입혀 내보냅니다.
export const FRAGMENT_SHADER = /* glsl */ `
precision highp float;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uPointerPower;
uniform float uTime;
uniform float uProgress;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { value += amp * noise(p); p *= 2.05; amp *= 0.5; }
  return value;
}

vec2 rotate(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

float quasar(vec2 p, float time) {
  p = rotate(p, -0.42);
  // y를 늘려 원반이 납작하게 기울어 보이게 한다
  vec2 d = vec2(p.x, p.y * 3.4);
  float r = length(d);
  // 각도를 직접 쓰면 이음매가 생기므로 좌표를 돌려 소용돌이를 만든다
  vec2 q = rotate(d, time * 0.35 + 1.9 / (r + 0.22));
  float swirl = fbm(q * vec2(3.2, 9.0) + vec2(0.0, r * 6.0 - time * 0.4));
  float disc = smoothstep(0.95, 0.12, r) * smoothstep(0.06, 0.2, r) * (0.28 + swirl * 1.05);
  // 위아래로 뻗는 제트
  float jetWidth = 0.012 + abs(p.y) * 0.05;
  float jet = exp(-pow(p.x / jetWidth, 2.0)) * smoothstep(1.5, 0.03, abs(p.y));
  jet *= 0.5 + 0.7 * fbm(vec2(p.y * 7.0 - sign(p.y) * time * 1.6, p.x * 22.0));
  float core = 0.018 / (length(p) + 0.018);
  return disc + jet * 0.95 + core * 0.9;
}

void main() {
  vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 pointer = uPointer;

  // 마우스 주변을 격자 칸으로 끊는다(모자이크)
  float cells = 22.0;
  vec2 grid = vec2(cells * aspect.x, cells);
  vec2 cell = (floor(uv * grid) + 0.5) / grid;
  float dist = length((cell - pointer) * aspect);
  float radius = 0.05 + 0.26 * uPointerPower;
  float mosaic = smoothstep(radius, radius * 0.55, dist) * smoothstep(0.01, 0.08, uPointerPower);
  vec2 sampleUv = mix(uv, cell, mosaic);

  // 스크롤할수록 가운데로 오며 커진다
  vec2 p = (sampleUv - 0.5) * aspect * 2.0;
  p.x -= aspect.x * 0.34 * (1.0 - uProgress);
  p /= 1.0 + uProgress * 2.6;
  // 마우스 쪽으로 공간이 살짝 휩니다
  vec2 toPointer = (pointer - 0.5) * aspect * 2.0 - p;
  p += toPointer * 0.05 * exp(-dot(toPointer, toPointer) * 2.5);

  float value = quasar(p, uTime);

  // 배경 격자선
  vec2 lines = abs(fract(uv * grid) - 0.5);
  float gridLine = smoothstep(0.485, 0.5, max(lines.x, lines.y));

  // 사이트 강조색(#1a3fe0)과 같은 색조
  vec3 blue = vec3(0.116, 0.281, 1.0);
  vec3 color = vec3(0.0);
  color += blue * smoothstep(0.0, 0.9, value) * 0.95;
  color += vec3(1.0) * pow(max(value - 0.35, 0.0), 1.6);
  color += vec3(1.0) * gridLine * 0.055;
  color += blue * gridLine * mosaic * 0.5;
  color += vec3(0.8) * mosaic * hash(cell + floor(uTime * 6.0)) * 0.05 * uPointerPower;

  gl_FragColor = vec4(color, 1.0);
}
`
