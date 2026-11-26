# Herdr Mods Labs

이 저장소는 Herdr 앱용 mod 모음입니다. 각 mod는 `mods/<이름>/` 디렉터리에 독립적으로 위치합니다. Node.js 외에 추가 패키지는 필요하지 않습니다.

## 설치 및 제거

mod를 설치하거나 제거하고 테스트를 실행하려면 다음 명령을 실행하세요.

```sh
# mod 설치
npm run install-mod -- agent-switcher

# mod 제거
npm run uninstall-mod -- agent-switcher

# 테스트 실행
npm test
```

- 설치 명령은 Herdr 앱 홈 디렉터리의 `mods/` 아래에 이 저장소를 가리키는 심볼릭 링크를 생성합니다.
- 같은 이름의 파일이나 다른 mod가 이미 있으면 덮어쓰지 않습니다.
- 제거 명령은 이 저장소를 가리키는 심볼릭 링크만 삭제합니다.
- 기본 앱 홈 디렉터리는 `~/.config/herdr-app`입니다.
- 앱 홈 디렉터리를 변경하려면 `HERDR_APP_HOME` 환경 변수를 설정하세요.
- 저장소 위치를 옮기면 심볼릭 링크를 다시 설치하세요.
- 새 mod를 추가하려면 `mods/<이름>/` 아래에 `mod.json`과 `main.js`를 만드세요. 그다음 설치 명령에 새 mod 이름을 지정해 실행하세요.

## Agent Switcher (`agent-switcher`)

이 mod는 현재 머신에 있는 에이전트를 검색해 해당 에이전트로 이동합니다. Herdr 앱 0.1.16의 mod API를 기준으로 작성했습니다.

mod를 검사하고 열려면 다음 명령을 실행하세요.

```sh
herdr-app check ~/.config/herdr-app/mods/agent-switcher
herdr-app do mod.open --name agent-switcher
```

- 에이전트를 찾으려면 검색어를 입력하세요.
- 에이전트로 이동하려면 `↑`/`↓` 키와 `Enter` 키를 누르거나 항목을 클릭하세요.
- 창을 닫으려면 `Esc` 키를 누르세요.
- 단축키를 등록하려면 `~/.config/herdr-app/keys.json`의 `global` 항목에 원하는 키와 `"mod.open:agent-switcher"`를 추가하세요.
- 단축키를 추가할 때는 기존 설정을 유지하고 키 충돌이 없는지 먼저 확인하세요.

> **참고:** 사이드바의 `priority` 정렬에서 같은 상태인 에이전트끼리의 순서는 앱이 공개하는 변경 순서(`seq`)로 근사합니다. 사이드바 내부의 상태 변경 시각은 다른 mod에 공개되지 않습니다. 따라서 실제 사이드바 순서와 다를 수 있습니다.

## Pane CWD (`pane-cwd`)

이 mod는 기본 `pane` 헤더를 확장한 것입니다. 헤더의 경로를 클릭하면 전체 경로를 클립보드에 복사합니다. 복사 후 1초 동안 경로 자리에 `"Copied ✓"`를 표시합니다. 기본 `main` 레이아웃을 복제한 `layouts/main-cwd.json`이 이 mod를 헤더로 사용합니다.

mod와 레이아웃을 적용하려면 다음 명령을 실행하세요.

```sh
npm run install-mod -- pane-cwd
ln -s "$PWD/layouts/main-cwd.json" ~/.config/herdr-app/layouts/main-cwd.json
herdr-app do layout.switch --name main-cwd
```

기본 레이아웃으로 되돌리려면 `herdr-app do layout.switch --name main`을 실행하세요.
