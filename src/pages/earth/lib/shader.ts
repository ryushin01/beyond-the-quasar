// 「우주에서 지구를 보다」 화면의 배경 장면을 그리는 GLSL 셰이더입니다.
// 화면 전체를 덮는 삼각형 하나 위에서, 픽셀마다 계산만으로 여섯 장면을 그립니다. 사진이나 3D 모델 파일은 쓰지 않습니다.
// 재료는 두 가지입니다: 잡음(fbm, 구름·바위 같은 불규칙한 무늬)과 거리 함수(어떤 모양에서 얼마나 떨어졌는지로 빛을 그림).
// 설명은 이 TypeScript 주석에 적습니다. 백틱 문자열 안의 주석은 번들에 그대로 실리고, 글꼴 서브셋 검사에도 잡히기 때문입니다.
//
// 장면 번호는 lib/chapters.ts의 CHAPTERS 순서와 같습니다.
//   0 궤도(sceneOrbit): 어두운 산 사이 수면 위에 떠 있는 푸른 지구. 수평선 아래는 위 그림을 뒤집어 물결로 흔든 반사입니다.
//   1 관측(sceneObserve): 협곡을 가로지르는 빛나는 강줄기
//   2 연결(sceneNetwork): 휘어 흐르는 궤도 빛줄기 두 묶음
//   3 정밀(scenePrecision): 지면 위에 떠 있는 위성 상자(box)와 흐르는 빛길(sceneLines)
//   4 목적(scenePurpose): 소실점에서 갈라져 나오는 세 갈래 빛
//   5 유산(sceneLegacy): 언덕 사이 평원에 켜진 도시 불빛과 연결망
//
// 밖에서 넣어 주는 값(uniform)
//   uResolution 캔버스 크기 · uTime 흐른 시간(초) · uFrom/uTo 바뀌기 전·후 장면 번호 · uProgress 전환 진행률(0~1)
//
// 공통 함수
//   hash 좌표 → 0~1의 무작위처럼 보이는 값 · noise 부드러운 잡음 · fbm 잡음을 네 겹 쌓은 무늬
//   stars 칸마다 하나씩 반짝이는 별 · skyColor 지평선에서 위로 갈수록 어두워지는 밤하늘
//
// main의 흐름
//   1) 픽셀 좌표를 화면 가운데가 (0, 0)인 좌표로 바꿉니다(세로로 긴 화면은 조금 물러나 봄).
//   2) 전환 중이 아니면(uProgress ≥ 1) 새 장면만 그립니다.
//   3) 전환 중이면 화면을 작은 칸으로 나눠, 칸마다 다른 시각에 새 장면으로 넘깁니다(블록 글리치).
//      새 장면은 조금 당겨진 데서 천천히 물러나며 자리를 잡습니다.
//   4) 마지막에 필름 같은 잔 잡음과 가장자리 어둡게(비네트)를 더합니다.

// 버텍스 셰이더: 화면을 덮는 삼각형의 좌표를 그대로 넘기기만 합니다.
export const VERTEX_SHADER = /* glsl */ `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`

// 프래그먼트 셰이더: 픽셀 하나의 색을 계산합니다(위 설명 참고).
export const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uFrom;
uniform float uTo;
uniform float uProgress;

const vec3 NIGHT = vec3(0.008, 0.039, 0.094);
const vec3 BLUE = vec3(0.05, 0.38, 1.0);
const vec3 CYAN = vec3(0.32, 0.74, 1.0);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) { value += amp * noise(p); p = p * 2.03 + 17.0; amp *= 0.5; }
  return value;
}

float stars(vec2 p, float density) {
  vec2 cell = floor(p * density);
  vec2 local = fract(p * density) - 0.5;
  float h = hash(cell);
  vec2 offset = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
  float d = length(local - offset * 0.7);
  return step(0.86, h) * smoothstep(0.08, 0.0, d) * (0.4 + 0.6 * sin(uTime * (1.0 + h * 3.0) + h * 40.0) * 0.5 + 0.3);
}

vec3 skyColor(vec2 p, float horizon) {
  float lift = clamp((p.y - horizon) / 0.7, 0.0, 1.0);
  vec3 color = mix(vec3(0.02, 0.09, 0.3), NIGHT, smoothstep(0.0, 1.0, lift));
  color += stars(p + 3.0, 34.0) * 0.5;
  return color;
}

/* ---------- 0 궤도 ---------- */

float ridgeLeft(float x) {
  float rise = smoothstep(-0.16, -0.75, x);
  return -0.07 + rise * 0.24 + max(0.0, -x - 0.75) * 0.1 + (fbm(vec2(x * 2.2, 1.0)) - 0.5) * 0.07 * rise;
}

float ridgeRight(float x) {
  float rise = smoothstep(0.2, 0.8, x);
  return -0.07 + rise * 0.28 + max(0.0, x - 0.8) * 0.12 + (fbm(vec2(x * 2.0, 4.0)) - 0.5) * 0.07 * rise;
}

vec3 earth(vec2 p, vec2 center, float radius, inout float cover) {
  vec2 q = p - center;
  float d = length(q);
  vec3 color = vec3(0.0);
  if (d < radius) {
    vec3 n = vec3(q / radius, sqrt(max(0.0, 1.0 - dot(q, q) / (radius * radius))));
    float lon = atan(n.x, n.z) + uTime * 0.05;
    float lat = asin(clamp(n.y, -1.0, 1.0));
    float land = smoothstep(0.5, 0.56, fbm(vec2(lon * 1.7, lat * 2.4) + 2.0));
    float cloud = smoothstep(0.55, 0.8, fbm(vec2(lon * 3.0 - uTime * 0.03, lat * 5.0) + 9.0));
    float light = 0.45 + 0.55 * max(0.0, dot(n, normalize(vec3(-0.35, 0.3, 0.9))));
    color = mix(vec3(0.02, 0.28, 1.0), vec3(0.16, 0.56, 1.0), land) * light;
    color = mix(color, vec3(0.6, 0.82, 1.0), cloud * 0.35);
    color += pow(1.0 - n.z, 3.0) * vec3(0.35, 0.75, 1.0);
    cover = smoothstep(radius, radius - 0.003, d);
  }
  float rim = max(0.0, d - radius);
  color += BLUE * (exp(-rim * 38.0) * 0.9 + exp(-rim * 7.0) * 0.22) * (1.0 - cover * 0.6);
  return color;
}

vec3 orbitAbove(vec2 p, float horizon) {
  vec3 color = skyColor(p, horizon);
  float cover = 0.0;
  vec3 planet = earth(p, vec2(0.0, 0.075), 0.118, cover);
  color = mix(color + planet * (1.0 - cover), planet, cover);
  float left = ridgeLeft(p.x);
  float right = ridgeRight(p.x);
  float top = max(left, right);
  if (p.y < top) {
    float inner = left > right ? smoothstep(-0.8, -0.2, p.x) : smoothstep(0.85, 0.28, p.x);
    float low = smoothstep(0.16, -0.07, p.y);
    float drift = fbm(p * vec2(5.0, 16.0) + 3.0);
    float snow = smoothstep(0.25, 0.75, inner * inner * 0.9 + low * 0.45 + (drift - 0.5) * 0.6 - 0.35);
    vec3 rock = vec3(0.016, 0.03, 0.085) + fbm(p * 14.0) * 0.025;
    float grain = 0.75 + 0.5 * hash(floor(p * 900.0));
    color = mix(rock, (BLUE * 0.85 + CYAN * 0.35 * drift) * grain, snow);
  }
  return color;
}

vec3 sceneOrbit(vec2 p) {
  float horizon = -0.06;
  if (p.y > horizon) return orbitAbove(p, horizon);
  float depth = horizon - p.y;
  float z = 1.0 / (depth + 0.02);
  float wave = noise(vec2(p.x * 6.0 * (0.4 + depth), z * 1.8 + uTime * 0.35));
  float ripple = (wave - 0.5) * 0.05 * (0.4 + depth * 2.0);
  vec2 mirror = vec2(p.x + ripple, horizon + depth * 1.4);
  float band = smoothstep(0.32, 0.7, noise(vec2(p.x * 2.5, z * 3.0 - uTime * 0.2)));
  vec3 color = orbitAbove(mirror, horizon) * (0.12 + 0.45 * band) * (0.85 - depth * 0.6);
  color += vec3(0.006, 0.02, 0.06);
  float sparkle = stars(vec2(p.x * 1.0, p.y * 3.0) + vec2(uTime * 0.01, 0.0), 40.0 + depth * 30.0);
  color += sparkle * BLUE * 1.6 * smoothstep(0.0, 0.05, depth);
  return color;
}

/* ---------- 1 관측 ---------- */

vec3 sceneObserve(vec2 p) {
  vec2 q = mat2(0.7, 0.71, -0.71, 0.7) * (p - vec2(-0.05, -0.05));
  float center = 0.07 * sin(q.y * 8.0 + 0.6) + 0.03 * sin(q.y * 19.0);
  float reach = smoothstep(0.5, 0.36, q.y);
  float d = abs(q.x - center) + (1.0 - reach) * 0.4;
  float rock = fbm(q * vec2(6.0, 3.0) + 2.0);
  float walls = fbm(vec2(q.x * 3.0 + rock, q.y * 2.0));
  vec3 color = NIGHT * 0.5 + vec3(0.005, 0.02, 0.09) * walls;
  color += BLUE * exp(-d * 7.0) * (0.25 + walls * 0.9) * smoothstep(0.25, 0.6, rock + 0.2);
  float foam = step(0.6, hash(floor(q * 260.0))) * exp(-d * 70.0);
  color += CYAN * (0.005 / (d + 0.006)) * 0.55;
  color += vec3(0.7, 0.88, 1.0) * smoothstep(0.01, 0.0, d) * 0.7;
  color += CYAN * foam * 0.8;
  color += stars(p + 1.0, 30.0) * 0.35;
  return color;
}

/* ---------- 2 연결 ---------- */

vec3 sceneNetwork(vec2 p) {
  vec3 color = NIGHT * 0.8 + vec3(0.0, 0.02, 0.07) * (1.0 - p.y);
  for (int i = 0; i < 9; i++) {
    float k = float(i);
    float a = -0.42 + k * 0.006 + 0.22 * sin(p.y * 2.4 + 1.2 + k * 0.03) + 0.4 * (p.y + 0.5) * (p.y + 0.5);
    float b = 0.06 + k * 0.007 + 0.2 * sin(p.y * 2.0 + 0.4 + k * 0.05) + 0.65 * (p.y + 0.5) * (p.y + 0.5);
    float w = 0.0015 + 0.002 * hash(vec2(k, 1.0));
    float flow = 0.6 + 0.4 * sin(p.y * 30.0 - uTime * 2.0 + k);
    float da = abs(p.x - a);
    float db = abs(p.x - b);
    color += CYAN * (w / (da + w)) * 0.32 * flow + BLUE * exp(-da * 45.0) * 0.05;
    color += CYAN * (w / (db + w)) * 0.36 * flow + BLUE * exp(-db * 45.0) * 0.05;
  }
  color += stars(p, 26.0) * 0.3;
  return color;
}

/* ---------- 3 정밀 ---------- */

vec3 box(vec2 p, vec2 center, vec2 size, float glow, inout float hit) {
  vec2 q = p - center;
  float side = size.x * 0.35;
  vec3 color = vec3(0.0);
  if (abs(q.x) < size.x && abs(q.y) < size.y) {
    hit = 1.0;
    float grain = fbm(q * 80.0) * 0.25;
    color = mix(vec3(0.12, 0.5, 1.0), vec3(0.45, 0.82, 1.0), (q.y / size.y) * 0.5 + 0.5) + grain * 0.2;
  } else if (q.x > size.x && q.x < size.x + side && q.y < size.y + (q.x - size.x) * 0.3 && q.y > -size.y + (q.x - size.x) * 0.3) {
    hit = 1.0;
    color = vec3(0.1, 0.4, 0.95);
  }
  float d = length(max(abs(q) - size, 0.0));
  color += BLUE * exp(-d * 30.0) * glow * (1.0 - hit * 0.7);
  return color;
}

vec3 sceneLines(vec2 p, float horizon, float count, float spread) {
  vec3 color = vec3(0.0);
  float z = 0.3 / max(horizon - p.y, 0.001);
  float fade = smoothstep(0.0, 0.08, horizon - p.y);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    if (k >= count) break;
    float x = (k - (count - 1.0) * 0.5) * spread + 0.6 * sin(z * 0.35 + k * 1.7);
    float d = abs(p.x * z - x) / z;
    color += CYAN * (0.0025 / (d + 0.0025)) * 0.35 * fade;
    color += BLUE * exp(-d * 60.0) * 0.4 * fade;
  }
  return color;
}

vec3 scenePrecision(vec2 p) {
  float horizon = 0.02 + (fbm(vec2(p.x * 2.0, 2.0)) - 0.5) * 0.05;
  vec3 color = skyColor(p, horizon) * 0.7;
  if (p.y < horizon) {
    color = vec3(0.01, 0.05, 0.16) * (0.6 + fbm(p * vec2(4.0, 12.0)));
    color += BLUE * exp(-(horizon - p.y) * 12.0) * 0.25;
    color += sceneLines(p, horizon, 4.0, 1.2);
  }
  float hit = 0.0;
  float bob = sin(uTime * 0.8) * 0.006;
  vec3 a = box(p, vec2(-0.42, 0.14 + bob), vec2(0.1, 0.09), 0.6, hit);
  if (hit > 0.0) return a;
  vec3 b = box(p, vec2(0.0, 0.03 - bob), vec2(0.035, 0.03), 0.5, hit);
  if (hit > 0.0) return b;
  vec3 c = box(p, vec2(0.36, 0.08 + bob), vec2(0.075, 0.07), 0.6, hit);
  if (hit > 0.0) return c;
  return color + a + b + c;
}

/* ---------- 4 목적 ---------- */

vec3 scenePurpose(vec2 p) {
  float horizon = 0.3;
  vec3 color = NIGHT * 0.6;
  float cliff = 0.32 + (fbm(vec2(p.x * 2.5, 7.0)) - 0.5) * 0.12 - p.x * p.x * 0.15;
  if (p.y > cliff) {
    color = vec3(0.02, 0.05, 0.13) * (0.7 + fbm(p * 8.0) * 0.6);
    return color;
  }
  float depth = horizon - p.y;
  float z = 0.35 / max(depth, 0.001);
  color += vec3(0.0, 0.02, 0.08) * fbm(vec2(p.x * z * 0.4, z * 0.3));
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float base = (k - 1.0) * 1.9 + (k == 1.0 ? -0.6 : 0.0);
    float x = base + 0.5 * sin(z * 0.5 + k * 2.1);
    float d = abs(p.x * z - x) / z;
    float flow = 0.7 + 0.3 * sin(z * 3.0 - uTime * 2.5 + k);
    color += CYAN * (0.003 / (d + 0.003)) * 0.55 * flow;
    color += BLUE * exp(-d * 30.0) * 0.5;
  }
  color *= smoothstep(-0.02, 0.06, depth);
  color += stars(p, 30.0) * 0.25;
  return color;
}

/* ---------- 5 유산 ---------- */

vec3 sceneLegacy(vec2 p) {
  float hills = 0.14 + (fbm(vec2(p.x * 1.6, 3.0)) - 0.5) * 0.12;
  vec3 color = mix(vec3(0.04, 0.16, 0.42), NIGHT, smoothstep(hills, 0.55, p.y));
  color += stars(p + 5.0, 38.0) * 0.5;
  if (p.y < hills) {
    color = vec3(0.02, 0.06, 0.18);
    float plain = hills - 0.04;
    if (p.y < plain) {
      float depth = plain - p.y;
      float z = 0.25 / max(depth, 0.001);
      vec2 world = vec2(p.x * z, z);
      color = vec3(0.01, 0.05, 0.16) * (0.8 + fbm(world * 0.3));
      vec2 cell = floor(world * 2.2);
      vec2 local = fract(world * 2.2) - 0.5;
      float h = hash(cell);
      vec2 spot = local - (vec2(hash(cell + 2.0), hash(cell + 5.0)) - 0.5) * 0.6;
      float lit = step(0.42, h) * (smoothstep(0.1, 0.02, length(spot)) * 1.3 + exp(-length(spot) * 9.0) * 0.35);
      color += CYAN * lit * (0.85 + 0.25 * sin(uTime * 2.0 + h * 30.0)) * smoothstep(0.0, 0.05, depth);
      float road = abs(fract(fbm(world * 0.5) * 6.0) - 0.5);
      color += BLUE * smoothstep(0.03, 0.0, road) * 0.25 * smoothstep(0.0, 0.08, depth);
      color *= smoothstep(-0.01, 0.04, depth) * 0.9 + 0.1;
    }
  }
  float leftHill = -0.5 + 0.42 * smoothstep(0.05, -0.9, p.x) + (fbm(vec2(p.x * 2.0, 8.0)) - 0.5) * 0.08;
  float rightHill = -0.5 + 0.5 * smoothstep(-0.05, 0.85, p.x) + (fbm(vec2(p.x * 2.0, 11.0)) - 0.5) * 0.08;
  float hill = max(leftHill, rightHill);
  if (p.y < hill) {
    float edge = hill - p.y;
    color = mix(BLUE * 0.9 + CYAN * 0.4 * fbm(p * 30.0), vec3(0.02, 0.1, 0.35), smoothstep(0.0, 0.2, edge));
  }
  color += CYAN * (0.002 / (abs(p.y - hill) + 0.002)) * 0.5;
  return color;
}

vec3 scene(float index, vec2 p) {
  if (index < 0.5) return sceneOrbit(p);
  if (index < 1.5) return sceneObserve(p);
  if (index < 2.5) return sceneNetwork(p);
  if (index < 3.5) return scenePrecision(p);
  if (index < 4.5) return scenePurpose(p);
  return sceneLegacy(p);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  // 좁은 화면에서는 장면이 잘리지 않게 조금 물러나 봅니다.
  float aspect = uResolution.x / uResolution.y;
  p *= aspect < 1.0 ? mix(1.0, 1.5, smoothstep(1.0, 0.5, aspect)) : 1.0;
  p.y += aspect < 1.0 ? 0.08 : 0.0;
  float settle = 1.0 - pow(1.0 - clamp(uProgress, 0.0, 1.0), 3.0);
  vec2 drift = vec2(sin(uTime * 0.07) * 0.01, cos(uTime * 0.05) * 0.006);
  vec3 color;
  if (uProgress >= 1.0) {
    color = scene(uTo, p + drift);
  } else {
    float block = 0.045;
    vec2 cell = floor(p / block);
    float threshold = hash(cell) * 0.7 + 0.15;
    float local = clamp((uProgress - threshold) * 6.0, 0.0, 1.0);
    vec2 shift = vec2((hash(cell + floor(uTime * 12.0)) - 0.5) * block * 0.8, 0.0) * (1.0 - abs(local * 2.0 - 1.0));
    if (uProgress > threshold) {
      color = scene(uTo, (p + shift) * (0.86 + 0.14 * settle) + drift);
    } else {
      color = scene(uFrom, p + shift + drift);
    }
    color *= 1.0 - 0.55 * sin(uProgress * 3.14159);
    color += CYAN * 0.08 * step(0.92, hash(cell + floor(uTime * 20.0))) * sin(uProgress * 3.14159);
  }
  color += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.018;
  float vignette = smoothstep(1.25, 0.35, length(p * vec2(0.8, 1.0)));
  gl_FragColor = vec4(color * vignette, 1.0);
}
`
