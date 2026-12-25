# 시퀀스 다이어그램

Beyond the Quasar는 서버 없이 동작합니다. 공개 자료의 스냅샷을 정적 파일로 배포하고, 위치와 통과 시각은 브라우저에서 계산합니다. 실행 중 밖으로 나가는 요청은 우주 기상(NOAA)뿐입니다.

## 1. 스냅샷 갱신 (매주)

궤도가 기준이고, 소행성·우주 기상·커밋 기록은 실패해도 궤도 갱신을 막지 않습니다(이슈로만 알림). `GITHUB_TOKEN`으로 한 커밋은 push 이벤트를 만들지 않아, 커밋했을 때 배포 워크플로를 직접 부릅니다.

```mermaid
sequenceDiagram
    participant 스케줄 as GitHub Actions<br/>(refresh-tle.yml, 매주 월 03:17 UTC)
    participant 스크립트 as scripts/fetch-*.mjs
    participant 원본 as CelesTrak · NASA/JPL · NOAA · GitHub
    participant 저장소 as GitHub main
    participant 배포 as deploy.yml<br/>(Cloudflare Pages)

    스케줄->>스크립트: bun run data:tle
    스크립트->>원본: TLE·SATCAT 요청(묶음마다 0.5초 쉼)
    원본-->>스크립트: TLE 텍스트, SATCAT JSON
    스크립트->>스크립트: 안전장치(요청 실패 0건, 100기 이상, 군사 위성 있음)
    alt 안전장치 통과
        스크립트->>스크립트: public/data/tle-snapshot.json 작성
    else 이상 있음
        스크립트-->>스케줄: 실패(기존 스냅샷 유지)
        스케줄->>저장소: "궤도 스냅샷 갱신 실패" 이슈 열기 또는 댓글
    end
    스케줄->>스케줄: bun run test:snapshot (스냅샷 검사)
    스케줄->>스크립트: bun run data:neo, data:space-weather, data:commits (실패해도 계속)
    opt 셋 중 실패한 것이 있음
        스케줄->>저장소: "보조 스냅샷 갱신 실패" 이슈 열기 또는 댓글
    end
    alt 바뀐 내용 없음
        스케줄-->>스케줄: 종료
    else 바뀜
        스케줄->>저장소: "궤도·소행성·우주 기상 스냅샷 갱신" 커밋을 data/snapshots 브랜치에 push
        스케줄->>배포: 배포 워크플로 직접 호출
        배포->>배포: bun run build:site → wrangler pages deploy
    end
```

## 2. 관제 화면의 실시간 위치

```mermaid
sequenceDiagram
    actor 사용자
    participant 화면 as 관제 화면<br/>(pages/control)
    participant 카탈로그 as useSatelliteCatalog<br/>(TanStack Query)
    participant 정적 as /data/tle-snapshot.json
    participant 시계 as 임무 시계<br/>(entities/clock)
    participant 궤도 as stateAt<br/>(satellite.js SGP4)
    participant 지도 as 지상 궤적 지도

    사용자->>화면: /control 열기
    화면->>카탈로그: 위성 목록
    카탈로그->>정적: fetch (index.html이 미리 받기 시작, 한 번 받아 캐시)
    정적-->>카탈로그: 위성 약 150기
    카탈로그->>카탈로그: 줄마다 검사(번호·이름·TLE·분류·임무), 깨진 줄은 버림
    카탈로그-->>화면: 위성, 궤도 분류, 기준 시각
    loop 250ms마다
        시계->>시계: now = 실제 시각 + 배속·정지 오프셋
        시계-->>지도: now
        지도->>궤도: stateAt(satrec, now) — 같은 시각이면 계산해 둔 값을 다시 씀
        궤도-->>지도: 위도, 경도, 고도
        지도-->>사용자: 위치·가시 범위·낮밤 경계 갱신(화면에 보일 때만 그림)
    end
    사용자->>화면: 배속 변경 또는 정지
    화면->>시계: rate / paused
```

## 3. 시뮬레이션 명령 전송

실제 위성에 보내지 않습니다. 지상국과 위성 사이 거리로 왕복 시간을 계산해 응답을 흉내 냅니다.

```mermaid
sequenceDiagram
    actor 사용자
    participant 폼 as 명령 폼<br/>(features/send-command)
    participant 변이 as useSendCommand<br/>(useMutation)
    participant 모의 as simulateUplink
    participant 기록 as 명령 기록<br/>(Pinia + localStorage, 최근 30건)

    사용자->>폼: 명령 선택(ping, downlink 등) 후 전송
    폼->>변이: mutate(요청: 위성, 명령, 거리)
    변이->>모의: simulateUplink(요청)
    alt 위성이 지평선 아래(거리 없음)
        모의->>모의: 300ms 대기
        모의-->>변이: state=queued, 지연 없음
    else 보임
        모의->>모의: 왕복 거리 / 광속 + 처리 700ms 대기
        모의-->>변이: state=ack, latencyMs
    end
    변이->>기록: add(결과)
    기록-->>폼: 목록 갱신
```

## 4. 우주 기상: 실시간과 스냅샷 대체

실행 중 밖으로 나가는 요청은 이것뿐입니다. 닿지 못해도 패널은 비지 않습니다.

```mermaid
sequenceDiagram
    actor 사용자
    participant 패널 as 우주 위협 패널<br/>(widgets/space-hazards)
    participant 질의 as useSpaceWeather<br/>(TanStack Query)
    participant 노아 as NOAA SWPC
    participant 스냅샷 as /data/space-weather-snapshot.json

    사용자->>패널: 관측 화면에서 패널까지 스크롤
    패널->>질의: 패널이 화면에 들어온 뒤에만 요청
    질의->>노아: noaa-scales.json, noaa-planetary-k-index.json (8초 제한)
    alt 응답이 오고 형식이 맞음
        노아-->>질의: 등급, Kp
        질의-->>패널: 실시간 값
    else 오프라인·차단·시간 초과·형식 오류
        질의->>스냅샷: fetch
        스냅샷-->>질의: 저장소의 스냅샷
        질의-->>패널: 스냅샷 값 + "오프라인 데이터로 표시 중"(role="status")
    end
    loop 보고 있는 동안 15분마다 (10분 안에는 다시 받지 않음)
        질의->>노아: 다시 요청
    end
```

## 5. WebGL 무대의 한살이 (이벤트·지구 화면)

`shared/motion`의 `useShaderStage`가 문맥 준비부터 정리까지 맡고, 화면은 셰이더 글과 uniform 값 쓰기만 넘깁니다.

```mermaid
sequenceDiagram
    participant 무대 as EventStage · EarthStage
    participant 도우미 as useShaderStage
    participant 루프 as useVisibleFrameLoop
    participant 지엘 as WebGL 문맥

    무대->>도우미: canvas, 셰이더, uniform 이름, write(gl, uniforms, now)
    도우미->>지엘: 문맥·프로그램 준비(createFullscreenShader)
    alt WebGL 없음 또는 (지구 화면) 소프트웨어 렌더러
        도우미-->>무대: unsupported = true → 정적 대체 화면
    else 준비됨
        도우미-->>무대: ready = true
        loop 화면에 보이고 탭이 열려 있고 모션이 켜져 있는 동안
            루프->>도우미: 프레임
            도우미->>무대: write(gl, uniforms, now)
            도우미->>지엘: 그리기(느리면 해상도를 낮춤)
        end
    end
    지엘-->>도우미: webglcontextlost → 그리기 멈춤
    지엘-->>도우미: webglcontextrestored → 셰이더 다시 준비, 이어 그림
    무대->>도우미: 언마운트 → 루프 멈춤, 문맥 돌려줌
```

## 6. 배포 직후 열어 둔 탭

새 배포로 이전 빌드의 화면 조각이 사라졌을 때, 빈 화면 대신 가려던 주소로 한 번 새로 고칩니다.

```mermaid
sequenceDiagram
    actor 사용자
    participant 라우터 as Vue Router
    participant 감시 as chunk-reload.ts
    participant 서버 as Cloudflare Pages(새 빌드)
    participant 기록 as sessionStorage

    사용자->>라우터: 아직 받지 않은 화면으로 이동
    라우터->>서버: 이전 빌드의 화면 조각 요청
    서버-->>라우터: 404(파일이 사라짐)
    라우터->>감시: onError(조각 로드 실패) 또는 vite:preloadError
    감시->>감시: 같은 출처의 주소인지 확인(열린 리다이렉트 방지)
    감시->>기록: 최근 새로 고침 시각 읽기
    alt 10초 안에 새로 고침했거나 10분 동안 두 번을 다 씀
        감시-->>사용자: 더 새로 고치지 않음(콘솔 경고)
    else 처음
        감시->>기록: 시각 남기기
        감시->>서버: 가려던 주소로 새로 고침 → 새 빌드
    end
```

## 7. 커밋 은하수: 스냅샷에서 3D 은하까지

```mermaid
sequenceDiagram
    actor 사용자
    participant 스크립트 as scripts/fetch-commits.mjs<br/>(bun run data:commits, 주간 워크플로)
    participant 깃허브 as GitHub REST API
    participant 정적 as /data/commits-snapshot.json
    participant 화면 as 커밋 은하수 화면<br/>(pages/galaxy)
    participant 계산 as entities/commit<br/>(parseSystems · layoutSystem)
    participant 장면 as scene.ts<br/>(three.js, 늦게 불러옴)

    스크립트->>깃허브: 공개 저장소 목록, 저장소마다 최근 커밋 300개(부모 관계 포함)
    깃허브-->>스크립트: 커밋 목록
    스크립트->>스크립트: 첫 부모 사슬 = 본선, 병합의 둘째 부모 사슬 = 가지
    스크립트->>정적: 요청 실패가 없을 때만 저장
    사용자->>화면: /galaxy 열기
    화면->>정적: fetch (실행 중 GitHub 요청 없음)
    정적-->>화면: 저장소 25개의 커밋·가지
    화면->>계산: 줄마다 검사, 은하·행성계 안의 자리 계산
    계산-->>화면: 저장소 자리, 커밋 자리, 본선·가지 선
    화면->>장면: import() 뒤 setBodies(자리·색 묶음)
    장면-->>사용자: 은하 전체(자동 회전)
    사용자->>화면: 별 또는 목록에서 저장소 선택
    화면->>장면: focus(번호) → 그 행성계로 다가감
    화면-->>사용자: 커밋·가지·종류별 수, 최근 커밋
```
