// 표의 한 칸을 CSV 규칙에 맞는 글자로 바꿉니다.
const cell = (value: string | number): string => {
  // [보안] 표 프로그램(엑셀 등)은 =, +, -, @, 탭, CR로 시작하는 칸을 "수식"으로 실행할 수 있습니다(CSV 수식 주입).
  // 그런 글자로 시작하는 "문자열"에는 앞에 작은따옴표를 붙여 그냥 글자로 보이게 합니다. 숫자는 그대로 둡니다.
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value)
  // 쉼표·큰따옴표·줄바꿈이 든 칸은 큰따옴표로 감싸고, 안에 있던 큰따옴표는 두 번("") 적습니다(CSV 표준 규칙).
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// 2차원 배열(줄 → 칸)을 CSV 글자로 바꿉니다.
export function toCsv(rows: (string | number)[][]): string {
  // \uFEFF(BOM): 엑셀이 파일을 UTF-8로 읽게 해 한글이 깨지지 않습니다.
  // 칸은 쉼표로, 줄은 CRLF(\r\n)로 잇고 마지막 줄 끝에도 CRLF를 붙입니다.
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`
}
