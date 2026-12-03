# Storage Insight

EMC VNX · CX4 · Unity TRiiAGE TXT 보고서를 브라우저에서 분석하는 오프라인 지원 도구입니다.

## 사용

- 웹: `dist/index.html`을 Edge/Chrome으로 열고 TXT 파일을 선택합니다.
- Windows 10/11 x64: `dist/storage_insight_windows.zip` 전체를 압축 해제하고 `StorageInsight/START_WINDOWS.cmd`를 실행합니다. Python 런타임이 포함되어 설치나 인터넷 연결이 필요하지 않습니다.
- 실행 창은 사용 중 열어 두고 종료 시 Ctrl+C를 누릅니다. 자동으로 브라우저가 열리지 않으면 실행 창의 localhost 주소를 입력합니다.
- 고객 안내문: [windows/README_KO.txt](windows/README_KO.txt).

## 기능과 계산

- 디스크 슬롯 상세, RAID Group 및 Pool, LUN 검색, 원본 근거 행, CSV 내보내기.
- VNX/CX4의 SPA/SPB 논리 장치 표와 Unity Pool/LUN/Private LUN 표 지원.
- RG 잔여 추정 = 최소 디스크 표기 용량 × RAID 데이터 디스크 수 − 고유 FLU 할당량(Private 포함).
- 시스템·예비·정보 부족 RG는 추정 합계에서 제외합니다. 예약 공간·메타데이터·표기 단위 차이로 실제 장비 Free Space와 다를 수 있습니다.
- Pool 물리 잔여 = Capacity − Consumed. 논리 미할당 = Capacity − 고유 LUN 크기 합계. Thin 구성에서는 다르며 음수는 초과 구독 확인 대상입니다.
- 보고서 기준 시점의 구성입니다. 서버 파일시스템 실제 사용량은 제공하지 않습니다.

## 개발·검증

정적 웹 앱에는 설치나 빌드 단계가 없습니다. `node --test tests/parser.test.cjs`로 샘플 및 계산 검증을 실행합니다. Python 서버 소스는 `windows/app.py`입니다. 이미 설치된 Python으로 실행할 때는 `dist`의 웹 파일을 `windows/web`에 복사한 뒤 `python windows/app.py`를 실행합니다.

Windows 배포 ZIP은 Python 3.13.9 공식 embeddable x64 런타임을 포함합니다. 런타임 라이선스와 출처·해시는 ZIP의 README 및 runtime/LICENSE.txt, RUNTIME_SHA256.txt를 참고하세요. 고객 원본 보고서, 인증정보, Sites 배포 설정은 포함하지 않았습니다. 샘플은 식별정보를 제거한 구성 예시입니다.

파싱과 화면 생성 및 로컬 HTTP 응답은 Linux에서 검증했습니다. Windows 런타임 실제 실행 및 브라우저 UI 동작 검증은 미완료입니다.
