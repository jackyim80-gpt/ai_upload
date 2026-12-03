# AI Upload

파일 분석 도구를 검토하고 관리하는 저장소입니다. 각 도구의 실행 경로와 상세 안내는 아래에서 확인할 수 있습니다.

## Codespaces에서 7개 화면 실행

```bash
bash scripts/codespaces-sites.sh start --open
```

Ports 탭에서 **3000 / 실행 목록**을 열고 각 도구를 선택하세요. 여러 탭 자동 열기가 차단되면 개별 카드를 클릭합니다. 상태 확인은 `bash scripts/codespaces-sites.sh status`, 전체 종료는 실행 터미널에서 **Ctrl+C** 또는 `bash scripts/codespaces-sites.sh stop`입니다.

[처음 실행·포트 설정·오류 처리 안내](docs/CODESPACES_KO.md)

## 도구 목록

| 도구 | 실행 파일 | 안내 |
| --- | --- | --- |
| IB PortMap | [웹 화면](ib-portmap/index.html) | [사용 안내](ib-portmap/README.md), [오프라인 HTML](ib-portmap/downloads/IB-PortMap-Portable.html) |
| Hitachi Storage Desk | [웹 화면](web/index.html) | [실행·분석·포터블 빌드](#hitachi-storage-desk) |
| Storage Insight (EMC VNX·CX4·Unity) | [웹 화면](dist/index.html) | [실행·계산 기준](#storage-insight), [Windows 고객 안내](windows/README_KO.txt) |
| SAN Atlas | [웹 화면](san-atlas/dist/index.html) | [오프라인 HTML](san-atlas/dist/SAN-Atlas-offline.html) |
| NMON Analysis Desk | [웹 화면](nmon-analysis-desk/dist/index.html) | [앱 파일](nmon-analysis-desk/dist/) |
| Credly Expiry Desk | [앱 파일](credly-expiry-desk/) | [웹 화면 소스](credly-expiry-desk/app/index.html) |
| 급여 데스크 | [웹 화면](payroll-desk/dist/index.html) | [사용 안내](payroll-desk/README.md), [오프라인 패키지](payroll-desk/dist/downloads/payroll-package.zip) |

## Hitachi Storage Desk

Hitachi AllConf / LunInfo CSV를 브라우저 메모리에서 분석하는 도구입니다. 파일을 외부 서버로 업로드하거나 분석 결과를 자동 저장하지 않습니다.

### 실행

- 웹: 저장소 루트에서 `python -m http.server 8000 --directory web` 실행 후 `http://localhost:8000` 접속.
- Windows 포터블: 아래 빌드로 생성한 ZIP 전체를 풀고 `Start.bat` 실행. 사용자 PC에 Python 설치나 인터넷은 필요하지 않습니다. 콘솔 창을 닫으면 종료됩니다.
- 지원: 최신 Edge/Chrome, Windows 10/11 x64. Windows 실기기 실행은 미검증입니다.

### 분석 흐름

1. AllConf를 열어 디스크 → RAID → Pool → LDEV 구성을 확인합니다.
2. LunInfo를 추가할 때 같은 장비·시점에서 수집했는지 확인한 뒤 체크합니다. LunInfo에 Serial과 수집 시각이 없어 자동 식별할 수 없습니다.
3. LunInfo만 열면 LUN 경로·Host Group·LDEV 식별자만 분석하며 용량을 추정하지 않습니다.
4. 실제 Pool 용량은 Pool 화면의 CSV 양식을 저장하고 관리 도구에서 수집한 byte 값을 입력해 추가합니다.
5. HTML 보고서를 저장하면 앱 없이도 필터·단위 전환이 가능합니다. 보고서에는 장비/호스트 정보가 포함될 수 있습니다.

Pool용 LDEV 합계는 구성 용량이며 실제 사용 가능 총량과 다를 수 있습니다. 가상 할당량을 실제 사용량으로 취급하거나 구성 용량에서 빼서 잔여량을 계산하지 않습니다. LUN 다중 경로도 볼륨 용량에 중복 합산하지 않습니다.

### 추가 자료

| 미확인 항목 | 필요한 자료 |
|---|---|
| 실제 Pool 총량·사용량·잔여량 | Pool 현황: Serial, Pool ID, 총량/사용/잔여 byte, 시간대 포함 수집 시각 |
| 서버 실명·연결 | Host Group/WWN 목록 + 서버명/HBA WWPN 매핑 |
| 서버 내부 파일시스템 사용량 | OS 용량 보고서 + LDEV/WWID 매핑 |
| 실제 슬롯 배치·빈 슬롯 | 정확한 모델·섀시 슬롯 인벤토리 |
| 정상 상태·성능 | 같은 시점의 알람/상태 보고서, Performance Monitor 출력 |

앱은 AllConf, LunInfo, 지정된 Pool CSV 형식만 읽습니다. 나머지 자료의 자동 연결은 포맷 확인 후 추가해야 합니다.

### 포터블 빌드

빌드 머신은 Python 3.10 이상이 필요합니다. 온라인 빌드는 Python 공식 Windows x64 런타임을 내려받아 SHA-256을 검증합니다. pip 패키지는 필요하지 않습니다.

```sh
python tools/build_portable.py
# 공식 런타임 ZIP을 미리 준비한 경우 (오프라인 빌드)
python tools/build_portable.py --runtime-zip /path/to/python-3.13.9-embed-amd64.zip
```

결과: `web/Hitachi_Storage_Desk_Windows_x64_Portable.zip`. 빌드 후 웹 화면의 포터블 다운로드 버튼을 사용할 수 있습니다. 생성된 런타임과 ZIP은 Git에 커밋하지 않습니다. 런타임 출처·라이선스는 THIRD_PARTY.md를 참조하세요.

### 검증

```sh
node --check web/analyzer.js
node tests/analyzer.test.cjs
python -m py_compile desktop/app.py tools/build_portable.py
```

저장소의 테스트는 가상 데이터만 사용합니다. 사용자 제공 CSV, 고객 장비 식별자, Sites 배포 식별자와 인증 정보는 포함하지 않습니다. 이 PR의 테스트 범위는 파서와 생성 패키지 검사이며 Windows 실기기/브라우저 상호작용 검증은 포함하지 않습니다.

---

## Storage Insight

EMC VNX · CX4 · Unity TRiiAGE TXT 보고서를 브라우저에서 분석하는 오프라인 지원 도구입니다.

### 사용

- 웹: `dist/index.html`을 Edge/Chrome으로 열고 TXT 파일을 선택합니다.
- Windows 10/11 x64: `dist/storage_insight_windows.zip` 전체를 압축 해제하고 `StorageInsight/START_WINDOWS.cmd`를 실행합니다. Python 런타임이 포함되어 설치나 인터넷 연결이 필요하지 않습니다.
- 실행 창은 사용 중 열어 두고 종료 시 Ctrl+C를 누릅니다. 자동으로 브라우저가 열리지 않으면 실행 창의 localhost 주소를 입력합니다.
- 고객 안내문: [windows/README_KO.txt](windows/README_KO.txt).

### 기능과 계산

- 디스크 슬롯 상세, RAID Group 및 Pool, LUN 검색, 원본 근거 행, CSV 내보내기.
- VNX/CX4의 SPA/SPB 논리 장치 표와 Unity Pool/LUN/Private LUN 표 지원.
- RG 잔여 추정 = 최소 디스크 표기 용량 × RAID 데이터 디스크 수 − 고유 FLU 할당량(Private 포함).
- 시스템·예비·정보 부족 RG는 추정 합계에서 제외합니다. 예약 공간·메타데이터·표기 단위 차이로 실제 장비 Free Space와 다를 수 있습니다.
- Pool 물리 잔여 = Capacity − Consumed. 논리 미할당 = Capacity − 고유 LUN 크기 합계. Thin 구성에서는 다르며 음수는 초과 구독 확인 대상입니다.
- 보고서 기준 시점의 구성입니다. 서버 파일시스템 실제 사용량은 제공하지 않습니다.

### 개발·검증

정적 웹 앱에는 설치나 빌드 단계가 없습니다. `node --test tests/parser.test.cjs`로 샘플 및 계산 검증을 실행합니다. Python 서버 소스는 `windows/app.py`입니다. 이미 설치된 Python으로 실행할 때는 `dist`의 웹 파일을 `windows/web`에 복사한 뒤 `python windows/app.py`를 실행합니다.

Windows 배포 ZIP은 Python 3.13.9 공식 embeddable x64 런타임을 포함합니다. 런타임 라이선스와 출처·해시는 ZIP의 README 및 runtime/LICENSE.txt, RUNTIME_SHA256.txt를 참고하세요. 고객 원본 보고서, 인증정보, Sites 배포 설정은 포함하지 않았습니다. 샘플은 식별정보를 제거한 구성 예시입니다.

파싱과 화면 생성 및 로컬 HTTP 응답은 Linux에서 검증했습니다. Windows 런타임 실제 실행 및 브라우저 UI 동작 검증은 미완료입니다.
