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

// CSV 글자를 2차원 배열(줄 → 칸)로 되읽습니다. toCsv가 만든 파일과 표 프로그램이 저장한 파일(LF 줄바꿈)을 모두 읽습니다.
// 모든 칸은 글자로 돌려줍니다(숫자로 바꾸는 일은 쓰는 쪽이 검사하며 합니다).
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  // 큰따옴표로 감싼 칸 안인지. 그 안에서는 쉼표·줄바꿈도 칸의 내용입니다.
  let quoted = false
  // toCsv가 수식 주입을 막으려고 붙인 작은따옴표('=1+1)는 떼어 원래 글자로 되돌립니다.
  const endCell = (): void => {
    row.push(/^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value)
    value = ''
  }
  const endRow = (): void => {
    endCell()
    // 칸이 하나뿐이고 비어 있는 줄(파일 끝의 빈 줄 등)은 버립니다.
    if (row.length > 1 || row[0] !== '') rows.push(row)
    row = []
  }
  // 맨 앞의 BOM(엑셀용 표시)은 내용이 아니므로 건너뜁니다.
  const body = text.startsWith('\uFEFF') ? text.slice(1) : text
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index]
    if (quoted) {
      // 따옴표 안의 ""는 큰따옴표 한 글자이고, 홑 "는 감싼 칸의 끝입니다.
      if (char === '"' && body[index + 1] === '"') {
        value += '"'
        index += 1
      } else if (char === '"') quoted = false
      else value += char
    } else if (char === '"') quoted = true
    else if (char === ',') endCell()
    else if (char === '\n') endRow()
    // CRLF의 CR은 버립니다(바로 뒤의 LF에서 줄을 끝냄).
    else if (char !== '\r') value += char
  }
  // 마지막 줄이 줄바꿈 없이 끝난 파일도 그 줄을 잃지 않게 합니다.
  if (value !== '' || row.length > 0) endRow()
  return rows
}
