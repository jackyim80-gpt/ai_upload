# IB PortMap

InfiniBand `iblinkinfo` 수집 파일에서 스위치 포트와 연결 장비를 확인하는 한국어 도구입니다. 브라우저에서 파일을 분석하며 서버, 설치 프로그램, CDN, 인터넷 연결이 필요하지 않습니다.

## 실행

- **오프라인 단독 실행:** `downloads/IB-PortMap-Portable.html`을 최신 Chrome, Edge, Firefox에서 엽니다. HTML 파일 하나만 다른 PC로 복사해도 됩니다.
- **전체 패키지:** `downloads/IB-PortMap-Portable.zip`을 압축 해제하고 HTML을 엽니다.
- **웹 화면:** `index.html`을 열거나 이 디렉터리를 정적 웹 서버에 배치합니다. 오프라인 도구와 CSV 자료를 받는 메뉴가 포함됩니다.

기본 데이터는 **익명화된 예제**입니다. 실제 장비명, 실제 GUID, MAC, IP는 포함하지 않습니다. 실제 수집 파일은 화면의 **파일 열기**로 불러오세요. TXT와 JSON 백업을 지원합니다.

## 기능

- 여러 스위치와 CA 블록을 파싱하고 상대 LID·포트를 교차 확인합니다.
- 최대 포트 번호에 따라 16개 단위 그룹을 만듭니다. 16/32/48/64/65/128 등으로 자동 확장·축소하며, 화면 너비에 맞춰 열 수를 바꿉니다.
- 원문에서 빠진 번호는 **미수집**으로 표시합니다. `Down`과 구분하며 수집된 포트를 숨기는 축소 설정은 차단합니다.
- 번호순/홀짝 쌍 배치, 검색과 상태 필터, 연결 장비·GUID·LID·링크 폭·원문 속도 확인을 지원합니다.
- 자산 CSV로 MAC·IP·IPoIB 주소를 연결합니다. `port_guid`를 우선 사용하고, GUID가 없는 행은 `hostname` + `interface`를 정확히 매칭합니다.
- 포트 메모와 자산 정보를 JSON 또는 새 포터블 HTML로 저장하고 복구합니다.
- 전체 스위치의 포트 CSV, 연결 HCA CSV, 자산 입력 양식을 내보냅니다.

## MAC·IP 연결

`iblinkinfo`의 GUID는 MAC이 아닙니다. 파일에 없는 주소를 추정하지 않습니다. `downloads/inventory-template.csv` 또는 화면에서 생성한 양식에 다음 필드를 입력하고 **자산 CSV 연결**을 누르세요.

| 필드 | 설명 |
| --- | --- |
| `port_guid` | 64비트 Port GUID. 값이 있으면 GUID로만 매칭 |
| `hostname`, `interface` | GUID가 없는 행의 매칭 키 |
| `mac` | Ethernet MAC, 6바이트 |
| `ip` | 자산 IP 입력값. 형식 검증 없이 표시 |
| `ipoib_address` | IPoIB 링크 주소, 20바이트 |
| `owner`, `note` | 관리자와 자산 메모 |

CSV의 중복 매칭 키, 잘못된 GUID, MAC/IPoIB 길이를 검사합니다. 연결 장비 탭에서 매칭된 행 수와 미매칭 행 수를 확인할 수 있습니다.

## 저장과 해석

편집 내용은 브라우저 세션에 유지됩니다. 브라우저를 닫거나 데이터를 교체하기 전에 **포터블 저장** 또는 **백업 JSON 저장**을 사용하세요. 별도 저장소나 API로 파일을 전송하지 않습니다.

포트 배열은 논리 배치입니다. 실제 장비 패널과 같다고 단정하지 않습니다. 예제의 65번 포트도 보존하며 용도를 추정하지 않습니다. `Down/Polling`은 고장 판정이 아니고, 링크 폭과 속도는 원문 그대로 표시합니다. 이 도구는 파일 스냅샷을 분석하며 실시간 장비 조회를 수행하지 않습니다.

## 개발·검증

앱 실행에는 개발 도구가 필요하지 않습니다. 검증에만 Node.js를 사용합니다.

```sh
node --test ib-portmap/tests/core.test.cjs
```

Playwright를 별도 개발 환경에 설치한 경우 UI 회귀 검증도 실행할 수 있습니다. 브라우저는 기본적으로 Playwright Chromium을 사용하며 `IB_PORTMAP_BROWSER`에 실행 파일 경로를 지정할 수도 있습니다.

```sh
cd ib-portmap
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

오프라인 ZIP은 Python 3 표준 라이브러리만 사용해 다시 만들 수 있습니다.

```sh
python3 ib-portmap/scripts/package.py
```

사용자 수집 파일, 실제 주소가 포함된 CSV, 개인 백업과 메모를 공개 저장소에 커밋하지 마세요.
