# Codespaces에서 7개 도구 함께 실행하기

저장소의 최신 `main`에 통합 실행기가 반영된 후 사용하세요. GitHub 파일 보기 화면의 HTML 링크는 소스 코드이며, 아래 명령으로 실제 서버를 실행해야 앱 화면을 볼 수 있습니다.

## 처음 실행

1. 저장소의 **Code → Codespaces → Create codespace on main**을 선택합니다.
2. 기존 Codespace라면 작업 중인 변경을 먼저 보관하고 `git pull --ff-only origin main`으로 갱신합니다.
3. 새 `.devcontainer/devcontainer.json`을 적용하려면 명령 팔레트에서 **Codespaces: Rebuild Container**를 실행합니다. 이 구성은 Node.js 22와 Python 3.12를 준비하고 3000~3007 포트 전달을 설정합니다. 이미 Node.js 22 이상과 Python 3.10 이상이 있다면 실행 스크립트부터 사용할 수 있습니다.
4. 저장소 루트의 터미널에서 실행합니다.

```bash
bash scripts/codespaces-sites.sh start --open
```

스크립트가 각 앱의 디렉터리를 작업 위치로 사용합니다. 정적 앱 6개는 Python HTTP 서버로, 자격증 앱은 해당 디렉터리의 `npm run dev`로 실행합니다. 서버만 켜며 파일 자동 수정·Git Pull·커밋·배포는 수행하지 않습니다. 자격증 앱의 개발 빌드 결과만 Git에서 제외한 폴더에 생성합니다.

## 화면 열기

- **Ports** 탭에서 **3000 / 실행 목록**의 **Open in Browser**를 선택합니다.
- 실행 목록의 **7개 화면을 새 탭으로 열기** 버튼을 누릅니다.
- 브라우저가 여러 탭을 차단하면 해당 페이지의 팝업을 허용하거나 각 도구 카드를 클릭합니다.
- 개별 앱도 Ports 탭에서 직접 열 수 있습니다.
- `--open`의 자동 열기는 Codespaces 클라이언트의 브라우저 helper 지원에 따라 달라집니다. 자동으로 열리지 않아도 터미널에 표시되는 링크나 Ports 탭을 사용하면 됩니다.
- 새 컨테이너 설정에서는 3000 포트만 자동 열기를 시도하고, 나머지는 조용히 포트 전달합니다. 팝업 없이 강제로 브라우저 탭 7개를 여는 동작은 보장하지 않습니다.

| 포트 | 도구 | 실행 디렉터리 |
| --- | --- | --- |
| 3000 | 통합 실행 목록 | 실행기에서 제공 |
| 3001 | EMC Storage Insight | `dist` |
| 3002 | Hitachi Storage Desk | `web` |
| 3003 | IB PortMap | `ib-portmap` |
| 3004 | 자격증 만료 관리 | `credly-expiry-desk` |
| 3005 | NMON Analysis Desk | `nmon-analysis-desk/dist` |
| 3006 | SAN Atlas | `san-atlas/dist` |
| 3007 | 급여 데스크 | `payroll-desk/dist` |

Codespaces 주소는 `https://<Codespace 이름>-<포트>.<포트 전달 도메인>` 형태입니다. 스크립트는 Codespaces 환경변수로 주소를 표시합니다. Codespaces에서는 개인 PC의 `localhost` 대신 표시된 주소나 Ports 탭을 사용하세요. 앱 포트가 아직 전달되지 않았다면 Ports 탭에서 추가하세요.

포트 공개 범위는 **Private**로 유지하세요. 실행기는 포트 공개 범위를 Public으로 바꾸지 않습니다. 단, 이미 Public으로 설정한 포트가 있다면 자동으로 Private으로 돌리지 않으므로 Ports 탭에서 확인해야 합니다.

## 상태 확인과 종료

실행 명령은 전경에서 계속 실행됩니다. 상태 확인이나 종료 명령은 새 터미널에서 사용하세요.

```bash
# 각 앱이 HTTP 200으로 응답하는지 확인
bash scripts/codespaces-sites.sh status

# 실행 터미널에서 Ctrl+C 또는 다른 터미널에서 아래 명령
bash scripts/codespaces-sites.sh stop
```

- 브라우저 탭을 닫는 것만으로 서버가 종료되지는 않습니다.
- `Ctrl+C` 또는 `stop`은 이 실행기가 시작한 서버만 종료합니다. 다른 프로세스를 포트 번호로 찾아 강제 종료하지 않습니다.
- Codespace 중지·재시작·유휴 종료 후에는 다시 실행 명령을 사용하세요. 컨테이너가 시작될 때 앱을 자동으로 실행하도록 설정하지 않았습니다.
- 사용하지 않을 때는 서버를 종료하고 Codespace도 중지하세요.
- 다른 터미널에서 `start`를 다시 실행하면 기존 실행 상태를 표시하며 서버를 중복 생성하지 않습니다.
- 실행기 관리 밖의 서버가 같은 포트를 쓰면 시작 전에 중단하고 충돌 포트를 알려줍니다.
- 앱 서버 하나가 시작에 실패하거나 실행 중 종료되면 나머지 서버도 정리하고 오류를 표시합니다.

## 포트 충돌·오류 처리

```bash
# 4000은 실행 목록, 4001~4007은 앱 포트로 사용
bash scripts/codespaces-sites.sh start --base-port 4000 --open
```

포트를 변경했다면 Ports 탭에서 4000~4007도 전달하세요. Codespaces 구성에 기본 등록된 포트는 3000~3007입니다.

로그는 `.local/seven-sites/`에 도구별로 저장됩니다. 예:

```bash
tail -n 80 .local/seven-sites/credly.log
```

이 폴더의 PID·로그·상태 파일은 Git에 포함하지 않습니다. 시작 실패 시 오류에 표시된 로그를 먼저 확인하세요. Node 버전 오류는 `node --version`으로 확인하고 컨테이너를 다시 빌드하면 됩니다. 로그는 다음 실행 시 덮어쓰므로 분석이 필요하면 먼저 별도로 보관하세요.

## 기능 테스트 범위

서버가 켜지고 페이지가 열리는 것과 앱의 모든 기능이 정상이라는 것은 다릅니다.

- 파일 분석 도구: 예제 파일 열기 → 결과 확인 → 검색·필터 → 내보내기 확인.
- 자격증 도구: 공개 Credly 프로필 조회 → 배지 개수·만료일·필터 확인. 실제 조회에는 인터넷과 접근 가능한 공개 프로필이 필요합니다.
- 급여 도구: 입력값 변경 → 계산 근거 확인 → 직원별 저장 → 백업·복원 확인.

웹 페이지 탭을 열어도 파일을 업로드하거나 Credly를 조회하기 전까지 업무 데이터가 자동으로 수집되지는 않습니다.

## 실행기 자체 검증

Linux에서 Node.js 22 이상, npm, Python 3.10 이상이 필요하며 추가 pip/npm 패키지를 설치하지 않습니다. 기존 통합 실행기를 종료한 뒤 실행하세요.

```bash
bash -n scripts/codespaces-sites.sh
python3 tests/codespaces_sites_test.py
```

테스트는 실제 7개 서버의 HTTP 응답, 실행 목록, 급여 ZIP 경로, 자격증 서버의 잘못된 요청 처리, 중복 실행 방지, 종료 후 포트 정리, 포트 충돌 시 기존 서버 보존 및 앱 시작 실패 시 정리를 확인합니다. 외부 Credly 서비스에는 요청하지 않습니다.

테스트 환경은 Linux입니다. 실제 GitHub Codespaces 컨테이너 빌드, 포트 전달, 사용자 브라우저의 자동 탭 열기까지 검증한 것은 아닙니다.
