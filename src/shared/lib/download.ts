// 글자를 파일로 내려받게 합니다. 서버 없이 브라우저 안에서 파일을 만들어 냅니다.
export function downloadText(filename: string, content: string, type: string): void {
  // Blob: 메모리 안의 파일 조각입니다. createObjectURL로 그 조각을 가리키는 임시 주소(blob:…)를 얻습니다.
  const url = URL.createObjectURL(new Blob([content], { type }))
  // 보이지 않는 <a> 링크를 하나 만듭니다.
  const link = document.createElement('a')
  // 링크의 목적지를 임시 주소로 정합니다.
  link.href = url
  // download 속성이 있으면 이동하지 않고 이 이름으로 저장합니다.
  link.download = filename
  // 화면에는 보이지 않게 합니다.
  link.style.display = 'none'
  // 문서에 붙여야 일부 브라우저에서 클릭이 동작합니다.
  document.body.append(link)
  // 사람이 누른 것처럼 클릭해 내려받기를 시작합니다.
  link.click()
  // 쓰고 난 링크는 바로 치웁니다.
  link.remove()
  // 임시 주소는 메모리를 잡고 있으므로 풀어 줍니다. 내려받기가 시작될 시간을 주려고 1초 뒤에 풉니다.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
