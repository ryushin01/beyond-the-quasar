// 화면 전체를 덮는 삼각형 하나에 프래그먼트 셰이더(픽셀마다 색을 계산하는 GPU 프로그램)를 그릴 준비를 합니다.
// - 성공하면 유니폼(셰이더에 넘기는 값) 이름 → 위치 표를 돌려줍니다.
// - 셰이더 컴파일·연결에 실패하면 null을 돌려주고, 부른 쪽이 정적인 그림으로 대신합니다.
// - 버텍스 셰이더는 `attribute vec2 position`을 받아야 합니다.
// <Name extends string>: 유니폼 이름을 글자 타입으로 받아, 돌려주는 표의 키를 자동 완성되게 합니다.
export function createFullscreenShader<Name extends string>(
  gl: WebGLRenderingContext,
  vertexSource: string,
  fragmentSource: string,
  uniformNames: readonly Name[],
): Record<Name, WebGLUniformLocation | null> | null {
  // 셰이더 소스 글자를 GPU가 실행할 수 있게 컴파일하는 작은 함수입니다.
  const compile = (type: number, source: string) => {
    // 빈 셰이더 객체를 만듭니다.
    const shader = gl.createShader(type)
    // WebGL 문맥을 잃었으면 만들지 못합니다.
    if (!shader) return null
    // 소스 글자를 넣고
    gl.shaderSource(shader, source)
    // 컴파일합니다.
    gl.compileShader(shader)
    // 컴파일에 성공했으면 셰이더를, 실패했으면 null을 돌려줍니다.
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null
  }
  // 꼭짓점 위치를 정하는 셰이더
  const vertex = compile(gl.VERTEX_SHADER, vertexSource)
  // 픽셀 색을 정하는 셰이더
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  // 두 셰이더를 묶을 "프로그램"
  const program = gl.createProgram()
  // 셋 중 하나라도 못 만들었으면 포기합니다.
  if (!vertex || !fragment || !program) return null
  // 프로그램에 두 셰이더를 붙이고
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  // 연결(link)합니다.
  gl.linkProgram(program)
  // 연결에 실패했으면 포기합니다.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  // 이제부터 이 프로그램으로 그리겠다고 알립니다.
  gl.useProgram(program)
  // 꼭짓점 좌표를 담을 버퍼를 만들어 고릅니다.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  // (-1,-1) (3,-1) (-1,3): 화면보다 큰 삼각형 하나입니다. 사각형(삼각형 둘)보다 꼭짓점이 적고 대각선 이음매가 없습니다.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  // 셰이더의 position 입력이 몇 번 자리인지 찾습니다.
  const position = gl.getAttribLocation(program, 'position')
  // 그 자리를 켜고
  gl.enableVertexAttribArray(position)
  // "숫자 2개(x, y)씩 읽어라"라고 알려 줍니다.
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  // 유니폼 이름마다 위치를 찾아 { 이름: 위치 } 표로 만듭니다.
  // Object.fromEntries는 키 타입을 string으로 넓히므로, 우리가 넘긴 이름 그대로라는 것을 as로 알려 줍니다.
  return Object.fromEntries(uniformNames.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    Name,
    WebGLUniformLocation | null
  >
}
