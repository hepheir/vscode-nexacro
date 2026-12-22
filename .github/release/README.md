# main GitHub Release

main push에서 Conventional Commits를 분석합니다. feat는 minor, fix/perf는 patch,
`!` 또는 BREAKING CHANGE는 major이며 docs/ci/chore만 있으면 발행하지 않습니다.
태그가 없는 첫 유효 변경은 v1.0.0입니다. 이후 기존 v태그를 기준으로 계산하며
같은 커밋 재실행은 발행하지 않습니다. concurrency가 동시 실행을 직렬화합니다.
태그 생성 후 API 발행이 실패하면 자동 재실행으로 복구되지 않을 수 있으므로
Actions 로그와 태그를 확인하고 누락 Release를 수동 복구해야 합니다.

인증은 GITHUB_TOKEN과 github-actions[bot]만 사용합니다. contents:write 이외
권한과 npm 게시, 이슈/PR 댓글, 버전 파일 커밋은 사용하지 않습니다.
저장소 규칙이 봇의 태그 생성을 막으면 관리자가 해당 규칙을 조정해야 합니다.

2026-12-22 확인: origin은 hepheir/vscode-nexacro, main=e933c4f,
develop=c6f1825이며 원격 태그와 Release는 없습니다. main에는 파일이 없으며
빌드/CLI 코드는 develop에만 있습니다. 임의 병합이나 VSIX 패키징 추가 없이
GitHub 기본 소스 아카이브만 제공합니다. 향후 패키징이 main에 들어오면
검증 후 github 플러그인의 assets에 연결할 수 있습니다.

설치에는 이 브랜치의 .github 파일만 main에 반영하면 됩니다. ci 커밋으로
반영하면 즉시 Release는 생기지 않으며 이후 feat/fix 등에서 최초 발행합니다.
feature 커밋으로 반영하면 그 push에서 v1.0.0이 발행될 수 있습니다.
최초 구현에서는 원격 push/발행을 수행하지 않았습니다. 다른 작업 트리는 수정하지 않았습니다.

검증: `npm ci --prefix .github/release` 후 `node .github/release/verify.mjs`.
임시 로컬 저장소 dry run으로 최초 1.0.0, 재실행 무발행, patch 1.0.1,
minor 1.1.0, breaking 2.0.0, docs 무발행을 확인했습니다.
git diff --check를 확인했습니다. 실제 Actions 인증과
서버 규칙은 실행하지 않았습니다. npm audit는 17건(중간 13, 고위험 4)을 보고하므로
도구 업데이트 시 재검토해야 합니다. Node 26.15.1과 최신 릴리즈 도구를 고정하여 25건에서 17건으로 줄였습니다. 고위험은 미사용 기본 npm 게시 플러그인이 가져오는 npm/init-package-json/promzard/tar 경로입니다. 무리한 하위 의존성 major override는 적용하지 않았습니다.

근거:
- https://semantic-release.org/usage/configuration/
- https://github.com/semantic-release/commit-analyzer#release-rules
- https://github.com/semantic-release/github#configuration
- https://docs.github.com/en/actions/tutorials/authenticate-with-github_token
- https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions
