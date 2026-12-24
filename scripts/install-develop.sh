#!/usr/bin/env bash
# Build a fresh develop checkout; never modify the caller's repository.
set -euo pipefail

usage() {
  printf '%s\n' 'Usage: bash install-develop.sh [--extensions-dir PATH] [--user-data-dir PATH]'
  printf '%s\n' 'Requires Bash, Git, Node.js 26/npm and the VS Code code CLI (1.91+).'
}
fail() { printf 'nexacro-syntax: %s\n' "$*" >&2; exit 2; }
code_args=()
while (($#)); do
  case "$1" in
    --extensions-dir|--user-data-dir)
      (($# >= 2)) && [[ -n "$2" && "$2" != --* ]] || fail "$1 requires a path"
      code_args+=("$1" "$2"); shift 2 ;;
    --help|-h) usage; exit 0 ;;
    *) usage >&2; fail "Unknown option: $1" ;;
  esac
done
case "$(uname -s)" in Darwin|Linux) ;; *) fail 'Use macOS or Linux Bash; native Windows is not supported.' ;; esac
code_cli="${VSCODE_CLI:-code}"
for dependency in git node npm "$code_cli"; do
  command -v "$dependency" >/dev/null 2>&1 || fail "Required command not found: $dependency"
done
[[ "$(node -p 'process.versions.node.split(".")[0]')" == 26 ]] || fail 'Use Node.js 26 (with npm).'
invoke_code() { "$code_cli" ${code_args[@]+"${code_args[@]}"} "$@"; }
code_version="$(invoke_code --version)"
code_version="${code_version%%$'\n'*}"
if [[ "$code_version" =~ ^([0-9]+)\.([0-9]+)\. ]]; then
  ((BASH_REMATCH[1] > 1 || (BASH_REMATCH[1] == 1 && BASH_REMATCH[2] >= 91))) || fail 'VS Code 1.91+ is required.'
else
  fail 'Could not read the VS Code CLI version.'
fi
run_step() {
  local step="$1"; shift
  if "$@"; then return 0; else
    local status=$?
    printf 'nexacro-syntax: %s failed (exit %s).\n' "$step" "$status" >&2
    return "$status"
  fi
}
checkout_dir="$(mktemp -d "${TMPDIR:-/tmp}/nexacro-syntax-install.XXXXXX")"
trap 'rm -rf -- "$checkout_dir"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
run_step 'develop clone' git clone --depth 1 --single-branch --branch develop https://github.com/hepheir/vscode-nexacro.git "$checkout_dir/repo"
commit="$(git -C "$checkout_dir/repo" rev-parse HEAD)"
printf 'nexacro-syntax: develop commit %s\n' "$commit"
(
  cd "$checkout_dir/repo"
  run_step 'locked dependency installation' npm ci
  run_step 'VSIX build' npm run package:vsix
)
vsix="$checkout_dir/repo/artifacts/nexacro-syntax.vsix"
[[ -f "$vsix" ]] || fail 'Build did not produce artifacts/nexacro-syntax.vsix.'
run_step 'VS Code installation' invoke_code --install-extension "$vsix" --force
printf 'nexacro-syntax: installed develop %s (VS Code %s). Reload your editor window to activate it.\n' "$commit" "$code_version"
