Storage Insight Windows Portable 2.1

실행 환경: Windows 10/11 x64, Edge/Chrome 등 최신 브라우저.
1. ZIP 전체를 USB 또는 로컬 폴더에 압축 해제합니다.
2. START_WINDOWS.cmd를 더블 클릭합니다. Python 설치나 pip 설치는 필요 없습니다.
3. 브라우저가 자동으로 열립니다. 안 열리면 콘솔의 127.0.0.1 주소를 복사합니다.
4. TXT 파일을 선택하거나 끌어 놓습니다. 네트워크 연결 없이 분석됩니다.
5. 종료할 때 콘솔에서 Ctrl+C를 누릅니다. 브라우저를 닫아도 콘솔은 남습니다.

Python이 이미 설치되어 있으면 START_INSTALLED_PYTHON.cmd로도 실행할 수 있습니다.
Python을 실행할 수 없는 PC에서는 web/index.html을 브라우저로 직접 열어도 분석 가능합니다.
관리자 권한 및 외부 통신 불필요. localhost에만 바인딩합니다.
외부 폰트·CDN·API·패키지 의존성이 없고 보고서를 디스크/서버에 저장하지 않습니다.

계산 방식:
- Pool 물리 잔여 = Capacity - Consumed (보고서 값 기반)
- Pool 논리 미할당 = Capacity - 고유 LUN Size 합계 (Thin이면 물리 여유와 다름)
- RG 잔여 추정 = 최소 디스크 표기 용량 × RAID 데이터 디스크 수 - 고유 FLU 용량 합계
  Private LUN 포함, 시스템/예비/정보 부족 RG 제외.
  RAID5/3 N-1, RAID6 N-2, RAID1/10 N/2, RAID0 N.
  예약 공간·메타데이터·표기 단위 차이 미반영. 장비 실제 Free Space와 차이 가능.
- 파일시스템 실제 사용량은 이 보고서로 확인할 수 없습니다.
- TB는 표시값 환산 목적으로 1000 GB로 계산합니다. 원본 근거 행을 확인하세요.
- 음수는 0으로 숨기지 않습니다. 초과 구독 또는 단위/구성 불일치 확인 대상입니다.
- Removed 슬롯은 용량 미기재 시 해당 RG 추정 합계에서 제외합니다.

포함 런타임: 공식 CPython 3.13.9 Windows embeddable x64
출처: https://www.python.org/ftp/python/3.13.9/python-3.13.9-embed-amd64.zip
라이선스: runtime/LICENSE.txt 참조.
Windows 실제 실행 검증은 빌드 환경(Linux) 제약으로 수행하지 못했습니다.
파싱·화면 생성 및 로컬 HTTP 응답은 Linux에서 검증했습니다.
