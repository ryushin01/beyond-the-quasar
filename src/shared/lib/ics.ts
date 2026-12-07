// 달력 일정 하나의 모양입니다. 이 값들로 .ics(달력 앱이 읽는 파일)를 만듭니다.
export interface CalendarEvent {
  // 일정마다 달라야 하는 고유 이름(달력 앱이 중복을 가려내는 데 씀)
  uid: string
  // 시작 시각
  start: Date
  // 끝 시각
  end: Date
  // 제목
  title: string
  // 설명(선택)
  description?: string
  // 장소(선택)
  location?: string
}

// 날짜를 iCalendar 형식(UTC)으로 바꿉니다. 예) 20261116T052600Z
export const icsDate = (date: Date): string =>
  date
    // "2026-11-16T05:26:00.000Z"
    .toISOString()
    // 줄표(-)와 쌍점(:)을 지웁니다.
    .replace(/[-:]/g, '')
    // 밀리초(.000)를 지웁니다.
    .replace(/\.\d{3}/, '')

// 글 값 안의 특수 문자를 RFC 5545(달력 파일 표준) 방식으로 이스케이프합니다.
// 역슬래시를 가장 먼저 바꿔야, 뒤에서 붙인 역슬래시가 다시 바뀌지 않습니다.
export const icsText = (text: string): string =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

// 한 줄이 75바이트(UTF-8 기준)를 넘으면 접습니다. 이어지는 줄은 공백 한 칸으로 시작합니다(표준 규칙).
export function foldLine(line: string): string {
  // 글자를 UTF-8 바이트로 바꿔 길이를 재는 도구입니다. 한글은 한 글자가 3바이트입니다.
  const encoder = new TextEncoder()
  // 접힌 조각들을 모읍니다.
  const parts: string[] = []
  // 지금 만들고 있는 조각
  let current = ''
  // 지금 조각의 바이트 수
  let bytes = 0
  // for...of는 글자 단위로 돕니다(이모지 같은 긴 글자도 반으로 자르지 않음).
  for (const char of line) {
    // 이 글자가 차지하는 바이트 수
    const size = encoder.encode(char).length
    // 첫 줄은 75바이트, 둘째 줄부터는 앞의 공백 1바이트를 빼고 74바이트까지입니다.
    const limit = parts.length === 0 ? 75 : 74
    // 이 글자를 넣으면 한도를 넘는다면, 지금 조각을 마치고 새 조각을 시작합니다.
    if (bytes + size > limit) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    // 글자를 조각에 더하고 바이트 수를 올립니다.
    current += char
    bytes += size
  }
  // 마지막 조각을 넣습니다.
  parts.push(current)
  // 조각 사이를 "CRLF + 공백"으로 이어 줍니다.
  return parts.join('\r\n ')
}

// 일정 목록을 .ics 문서 글자로 만듭니다.
// productId는 만든 프로그램 이름, now는 만든 시각입니다(테스트에서 고정하려고 인자로 받음).
export function toIcs(events: CalendarEvent[], { productId, now = new Date() }: { productId: string; now?: Date }): string {
  // 달력 파일의 머리말
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:${productId}`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  // 일정마다 VEVENT 묶음을 더합니다.
  for (const event of events) {
    lines.push('BEGIN:VEVENT', `UID:${event.uid}`, `DTSTAMP:${icsDate(now)}`, `DTSTART:${icsDate(event.start)}`)
    // 표준상 끝은 시작보다 늦어야 합니다. 길이가 0인 일정은 DTEND 없이 "순간 일정"으로 둡니다.
    if (event.end.getTime() > event.start.getTime()) lines.push(`DTEND:${icsDate(event.end)}`)
    // 제목
    lines.push(`SUMMARY:${icsText(event.title)}`)
    // 설명과 장소는 있을 때만 적습니다.
    if (event.description) lines.push(`DESCRIPTION:${icsText(event.description)}`)
    if (event.location) lines.push(`LOCATION:${icsText(event.location)}`)
    lines.push('END:VEVENT')
  }
  // 달력 파일의 맺음말
  lines.push('END:VCALENDAR')
  // 줄마다 75바이트 접기를 하고 CRLF로 이어 붙입니다. 마지막에도 CRLF가 필요합니다.
  return `${lines.map(foldLine).join('\r\n')}\r\n`
}
