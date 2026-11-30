# Pane CWD (`pane-cwd`)

[English](README.md) | 한국어

![경로 클릭 전과 복사 완료 상태 예시](../../images/pane-cwd.svg)

기본 `pane` 헤더를 확장해 헤더의 경로를 클릭하면 전체 경로를 클립보드에 복사하고, 1초 동안 경로 자리에 `"Copied ✓"`를 표시하는 mod입니다. 기본 `main` 레이아웃을 복제한 [`layouts/main-custom.json`](../../layouts/main-custom.json)이 이 mod를 헤더로 사용합니다.

## 적용 및 되돌리기

```sh
npm run install-mod -- pane-cwd
ln -s "$PWD/layouts/main-custom.json" ~/.config/herdr-app/layouts/main-custom.json
herdr-app do layout.switch --name main-custom
```

기본 레이아웃으로 되돌리려면 `herdr-app do layout.switch --name main`을 실행하세요.
