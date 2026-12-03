# Hitachi Storage Desk

Hitachi AllConf / LunInfo CSV를 브라우저 메모리에서 분석하는 도구입니다. 파일을 외부 서버로 업로드하거나 분석 결과를 자동 저장하지 않습니다.

## 실행

- 웹: 저장소 루트에서 `python -m http.server 8000 --directory web` 실행 후 `http://localhost:8000` 접속.
- Windows 포터블: 아래 빌드로 생성한 ZIP 전체를 풀고 `Start.bat` 실행. 사용자 PC에 Python 설치나 인터넷은 필요하지 않습니다. 콘솔 창을 닫으면 종료됩니다.
- 지원: 최신 Edge/Chrome, Windows 10/11 x64. Windows 실기기 실행은 미검증입니다.

## 분석 흐름

1. AllConf를 열어 디스크 → RAID → Pool → LDEV 구성을 확인합니다.
2. LunInfo를 추가할 때 같은 장비·시점에서 수집했는지 확인한 뒤 체크합니다. LunInfo에 Serial과 수집 시각이 없어 자동 식별할 수 없습니다.
3. LunInfo만 열면 LUN 경로·Host Group·LDEV 식별자만 분석하며 용량을 추정하지 않습니다.
4. 실제 Pool 용량은 Pool 화면의 CSV 양식을 저장하고 관리 도구에서 수집한 byte 값을 입력해 추가합니다.
5. HTML 보고서를 저장하면 앱 없이도 필터·단위 전환이 가능합니다. 보고서에는 장비/호스트 정보가 포함될 수 있습니다.

Pool용 LDEV 합계는 구성 용량이며 실제 사용 가능 총량과 다를 수 있습니다. 가상 할당량을 실제 사용량으로 취급하거나 구성 용량에서 빼서 잔여량을 계산하지 않습니다. LUN 다중 경로도 볼륨 용량에 중복 합산하지 않습니다.

## 추가 자료

| 미확인 항목 | 필요한 자료 |
|---|---|
| 실제 Pool 총량·사용량·잔여량 | Pool 현황: Serial, Pool ID, 총량/사용/잔여 byte, 시간대 포함 수집 시각 |
| 서버 실명·연결 | Host Group/WWN 목록 + 서버명/HBA WWPN 매핑 |
| 서버 내부 파일시스템 사용량 | OS 용량 보고서 + LDEV/WWID 매핑 |
| 실제 슬롯 배치·빈 슬롯 | 정확한 모델·섀시 슬롯 인벤토리 |
| 정상 상태·성능 | 같은 시점의 알람/상태 보고서, Performance Monitor 출력 |

앱은 AllConf, LunInfo, 지정된 Pool CSV 형식만 읽습니다. 나머지 자료의 자동 연결은 포맷 확인 후 추가해야 합니다.

## 포터블 빌드

빌드 머신은 Python 3.10 이상이 필요합니다. 온라인 빌드는 Python 공식 Windows x64 런타임을 내려받아 SHA-256을 검증합니다. pip 패키지는 필요하지 않습니다.

```sh
python tools/build_portable.py
# 공식 런타임 ZIP을 미리 준비한 경우 (오프라인 빌드)
python tools/build_portable.py --runtime-zip /path/to/python-3.13.9-embed-amd64.zip
```

결과: `web/Hitachi_Storage_Desk_Windows_x64_Portable.zip`. 빌드 후 웹 화면의 포터블 다운로드 버튼을 사용할 수 있습니다. 생성된 런타임과 ZIP은 Git에 커밋하지 않습니다. 런타임 출처·라이선스는 THIRD_PARTY.md를 참조하세요.

## 검증

```sh
node --check web/analyzer.js
node tests/analyzer.test.cjs
python -m py_compile desktop/app.py tools/build_portable.py
```

저장소의 테스트는 가상 데이터만 사용합니다. 사용자 제공 CSV, 고객 장비 식별자, Sites 배포 식별자와 인증 정보는 포함하지 않습니다. 이 PR의 테스트 범위는 파서와 생성 패키지 검사이며 Windows 실기기/브라우저 상호작용 검증은 포함하지 않습니다.
