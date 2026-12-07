# Tmux Prefix (`tmux-prefix`)

[English](README.md) | 한국어

space, tab, pane 제어와 보조 명령을 실행하는 `Ctrl+Q` prefix 팝업 mod입니다. [`herdrdev/herdr-layout-examples`의 `tmux-prefix`](https://github.com/herdrdev/herdr-layout-examples/tree/main/tmux-prefix)를 바탕으로 `Ctrl+Q` prefix, 한글 IME 물리 키 판별, 함수 바인딩을 추가했습니다.

## 설치 및 확인

```sh
npm run install-mod -- tmux-prefix
herdr-app check ~/.config/herdr-app/mods/tmux-prefix
```

## 단축키 설정

`Ctrl+Q`로 팝업을 열고 닫으려면 `~/.config/herdr-app/keys.json`에 아래 항목을 추가하세요.

```json
{
	"global": {
		"ctrl-q": "mod.open:tmux-prefix"
	},
	"terminal": {
		"ctrl-q": "mod.open:tmux-prefix"
	},
	"mod:tmux-prefix": {
		"ctrl-q": "tmux-prefix.close"
	}
}
```

`Ctrl+Q` 입력 뒤 사용할 수 있는 바인딩은 19개입니다.

| 키 | 동작 | 실행 명령 또는 동작 | 반복 |
| --- | --- | --- | --- |
| `n` | 새 space 만들기 | `space.new` | 아니오 |
| `t` | 새 tab 만들기 | `tab.new` | 아니오 |
| `v` | 오른쪽 분할 | `pane.split` (`direction: "right"`) | 아니오 |
| `-` | 아래 분할 | `pane.split` (`direction: "down"`) | 아니오 |
| `x` | pane 닫기 | `pane.close` | 아니오 |
| `h` | 왼쪽 pane 포커스 | `pane.go` (`direction: "left"`) | 예 |
| `j` | 아래 pane 포커스 | `pane.go` (`direction: "down"`) | 예 |
| `k` | 위 pane 포커스 | `pane.go` (`direction: "up"`) | 예 |
| `l` | 오른쪽 pane 포커스 | `pane.go` (`direction: "right"`) | 예 |
| `left` | 이전 pane 포커스 | `panes()` 순서 기준 이전 pane으로 `pane.focus` 실행 | 예 |
| `right` | 다음 pane 포커스 | `panes()` 순서 기준 다음 pane으로 `pane.focus` 실행 | 예 |
| `up` | 이전 사이드바 항목 | `space-tree`가 보이면 `space-tree.prev`, 아니면 `space.prev` | 예 |
| `down` | 다음 사이드바 항목 | `space-tree`가 보이면 `space-tree.next`, 아니면 `space.next` | 예 |
| `z` | pane 확대/축소 | `pane.zoom` | 아니오 |
| `b` | 사이드바 토글 | `layout.toggle` (`id: "sidebar"`) | 아니오 |
| `o` | Zed로 열기 | 포커스된 경로에서 `zed` 실행 | 아니오 |
| `p` | 터미널 ID 복사 | `pbcopy`로 `focused().terminal` 복사 | 아니오 |
| `r` | 에이전트 재시작 | `mod.open` (`name: "agent-restart"`) | 아니오 |
| `u` | 에이전트 전환 | `mod.open` (`name: "agent-switcher"`) | 아니오 |

## 참고

- `Esc` 또는 `Ctrl+Q`를 누르면 명령을 실행하지 않고 팝업을 닫습니다.
- 반복 가능 바인딩을 실행하면 팝업이 500 ms 동안 열려 있어 연속으로 키를 누를 수 있습니다.
- 한글 입력 상태에서 `e.key_char`가 ASCII가 아니면 물리 키인 `e.key`로 바인딩을 찾습니다.
- 일부 바인딩은 로컬 도구와 다른 mod에 의존합니다. `o`는 `zed`, `p`는 macOS `pbcopy`, `r`은 `agent-restart`, `u`는 `agent-switcher`가 필요합니다.
- 원본 `tmux-prefix` 출처는 [`herdrdev/herdr-layout-examples`](https://github.com/herdrdev/herdr-layout-examples/tree/main/tmux-prefix)입니다.
