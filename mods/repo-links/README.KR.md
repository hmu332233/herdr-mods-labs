# Repo Links (`repo-links`)

[English](README.md) | 한국어

![GitHub 저장소와 Jira 이슈 링크 패널 예시](../../images/repo-links.svg)

포커스된 pane의 폴더에 대한 링크를 보여 주는 사이드바 mod입니다.

- **GitHub**: `origin` 원격 저장소 주소입니다. SSH, HTTPS, SSH 호스트 별칭(`git@github-work:...`)을 모두 인식합니다.
- **Jira**: 브랜치 이름에 `EDU-숫자`가 들어 있으면(대소문자 무관) `https://goorm-io.atlassian.net/browse/EDU-숫자` 링크를 보여 줍니다.

항목을 클릭하면 브라우저에서 열립니다. git 정보는 패널을 열 때와 새로고침 버튼을 누를 때만 읽고, 백그라운드에서는 읽지 않습니다.

[`tab-bar`](../tab-bar/README.KR.md)의 **Links** 버튼으로 엽니다. 적용 방법은 [레이아웃](../../README.KR.md#레이아웃-main-custom)을 참고하세요.
