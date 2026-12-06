# Herdr Mods Labs

[English](README.md) | 한국어

이 저장소는 Herdr 앱용 mod 모음입니다.  
각 mod는 `mods/<이름>/` 디렉터리에 독립적으로 위치합니다.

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

## 레이아웃: `main-custom`

[`layouts/main-custom.json`](layouts/main-custom.json)은 기본 `main` 레이아웃을 복제한 레이아웃입니다. `pane-cwd`를 pane 헤더로, `tab-bar`를 탭 바로, `repo-links`를 사이드바로 사용합니다.

```sh
npm run install-mod -- pane-cwd
npm run install-mod -- tab-bar
npm run install-mod -- repo-links
ln -s "$PWD/layouts/main-custom.json" ~/.config/herdr-app/layouts/main-custom.json
herdr-app do layout.switch --name main-custom
```

- 기본 레이아웃으로 되돌리려면 `herdr-app do layout.switch --name main`을 실행하세요.
- 심볼릭 링크로 연결된 파일은 저장해도 Herdr가 다시 읽지 않을 수 있습니다. 다른 레이아웃으로 바꿨다가 돌아오면 변경 내용이 적용됩니다.

## Mods

### [Agent Switcher (`agent-switcher`)](mods/agent-switcher/README.KR.md)

현재 머신의 에이전트를 검색해 바로 이동하는 다이얼로그 mod

![에이전트 검색 및 선택 화면 예시](images/agent-switcher.svg)

### [Pane CWD (`pane-cwd`)](mods/pane-cwd/README.KR.md)

`pane` 헤더에 pane이 속한 space 이름을 보여주고, 경로를 클릭하면 전체 경로를 클립보드에 복사하는 mod

![경로 클릭 전과 복사 완료 상태 예시](images/pane-cwd.svg)

### [Tab Bar (`tab-bar`)](mods/tab-bar/README.KR.md)

기본 탭 바에서 `+` 버튼을 없애고 **Links** 버튼을 추가한 mod

![탭과 Files, Changes, Links 버튼 예시](images/tab-bar.svg)

### [Repo Links (`repo-links`)](mods/repo-links/README.KR.md)

포커스된 pane의 GitHub 저장소와, `EDU-숫자` 브랜치일 때 Jira 이슈 링크를 보여 주는 사이드바 mod

![GitHub 저장소와 Jira 이슈 링크 패널 예시](images/repo-links.svg)

### [Tmux Prefix (`tmux-prefix`)](mods/tmux-prefix/README.KR.md)

space, tab, pane 제어와 보조 명령을 실행하는 `Ctrl+Q` prefix 팝업 mod
