# Agent Switcher (`agent-switcher`)

[English](README.md) | 한국어

![에이전트 검색 및 선택 화면 예시](../../images/agent-switcher.svg)

현재 머신에 있는 에이전트를 검색해 해당 에이전트로 이동하는 mod입니다. Herdr 앱 0.1.16의 mod API를 기준으로 작성했습니다.

## 설치 및 실행

```sh
npm run install-mod -- agent-switcher
herdr-app check ~/.config/herdr-app/mods/agent-switcher
herdr-app do mod.open --name agent-switcher
```

## 사용법

- 검색어를 입력해 에이전트를 찾습니다.
- `↑`/`↓` 키와 `Enter` 키를 누르거나 항목을 클릭해 이동합니다.
- `Esc` 키로 창을 닫습니다.
- 단축키를 등록하려면 기존 설정과 키 충돌을 확인한 뒤 `~/.config/herdr-app/keys.json`의 `global` 항목에 원하는 키와 `"mod.open:agent-switcher"`를 추가하세요.

> **참고:** 사이드바의 `priority` 정렬에서 같은 상태인 에이전트끼리의 순서는 앱이 공개하는 변경 순서(`seq`)로 근사합니다. 사이드바 내부의 상태 변경 시각은 다른 mod에 공개되지 않으므로 실제 사이드바 순서와 다를 수 있습니다.
