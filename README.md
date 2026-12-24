# nexacro-syntax

Nexacro 17의 `.xfdl` 파일을 위한 CLI와 VS Code 확장입니다. XFDL의 XML 구조와 `<Script>`의 CDATA에 들어 있는 Nexacro 스크립트를 다룹니다.

## 기능 요구사항

| 기능 | 제공 환경 | 요구사항 |
|---|---|---|
| 린터 · 필수 | CLI, VS Code | XML 문법과 XFDL 구조를 검사합니다. 같은 범위의 중복 ID와 파일에서 확인 가능한 `BindItem`의 Dataset·컬럼 참조 오류를 표시합니다. |
| 코드 포맷터 · 필수 | CLI, VS Code | XML과 내장 스크립트를 정리합니다. CDATA 경계, 문자열 값과 스크립트 동작을 보존합니다. |
| 구문 강조 · 필수 | VS Code | XML 태그·속성·주석과 CDATA 안의 스크립트 구문을 구분해 강조합니다. |
| IntelliSense · 후속 | VS Code | 커서 위치에 맞는 태그·속성과 파일에 선언된 컴포넌트·Dataset·컬럼을 제안합니다. |

## 사용 방식

- CLI는 파일과 디렉터리를 검사하고, 진단 위치와 메시지를 출력합니다. 오류가 있으면 비정상 종료 코드를 반환합니다. 포맷팅은 변경 필요 여부 확인과 파일에 직접 반영하는 방식을 제공합니다.
- VS Code 확장은 편집 중 진단을 표시하고 문제 패널에서 해당 위치로 이동할 수 있게 합니다. 문서 서식 지정과 저장 시 포맷팅을 지원합니다.
- 린터와 포맷터는 CLI와 VS Code에서 처리 로직과 설정을 공유합니다. 동일한 입력과 설정에서 진단 위치·메시지와 포맷팅 결과가 같아야 하며, 포맷팅을 반복해도 결과가 같아야 합니다.

## 연동 예제

Java 8, Spring Framework 5, Tomcat 9를 사용합니다. 서버는 Spring Boot 없이 구성합니다. 예제는 XFDL의 `Form.transaction()`에서 Spring 서버를 거쳐 MyBatis Mapper XML과 DB로 이어지는 흐름을 보여줍니다. CLI와 VS Code 확장은 예제 서버를 실행하지 않아도 사용할 수 있어야 합니다.

## 미정 사항

CLI 설치 방식과 VS Code Marketplace 배포 여부는 미정입니다.

## 완료 기준

대표 XFDL 예제로 XML과 스크립트 구문 강조, 중복 ID 및 잘못된 바인딩의 진단 위치, 포맷팅 후 동작 보존을 확인합니다.

## 참고 문서

- [Nexacro 17 파일 구조](https://docs.tobesoft.com/advanced_development_guide_nexacro_17_en_kr/6a355565095151fa)
- [Nexacro 17 transaction 가이드](https://docs.tobesoft.com/developer_guide_nexacro_17_ko.pdf#page=169)

## 설치

[GitHub Releases](https://github.com/hepheir/vscode-nexacro/releases)에서
`nexacro-syntax.vsix`를 다운로드하세요. VS Code Extensions 화면의 `...` 메뉴에서
`Install from VSIX...`를 선택하거나 다음 명령을 실행합니다.

```sh
code --install-extension nexacro-syntax.vsix
```

소스에서는 Node.js 26 환경에서 `npm ci` 후 `npm run package:vsix`를 실행하세요.
산출물은 `artifacts/nexacro-syntax.vsix`입니다. 릴리즈 빌드는 semantic-release가
계산한 버전을 VSIX manifest에 반영하며, 패키징 실패 시 발행하지 않습니다.

## develop 소스를 한 명령으로 설치 (macOS)

사전 요건은 Bash, curl, Git, **Node.js 26과 npm**, **VS Code 1.91 이상 및 PATH의 `code` CLI**입니다. macOS에서는 VS Code 명령 팔레트의 **Shell Command: Install 'code' command in PATH**를 먼저 실행합니다. GitHub와 npm registry에 접근할 수 있어야 합니다.

체크아웃 없이 다음 한 줄을 실행합니다. 다운로드 실패도 실패 코드로 반환하도록 pipefail을 사용합니다.

```sh
bash -o pipefail -c 'curl -fsSL https://raw.githubusercontent.com/hepheir/vscode-nexacro/develop/scripts/install-develop.sh | bash'
```

이 명령은 임시 디렉터리에 **develop만 clone**하고 정확한 커밋 SHA를 출력합니다. 잠금 파일 기반 `npm ci` → 기존 `npm run package:vsix` → `code --install-extension ... --force` 순서로 실행하며, 성공·실패 시 임시 clone을 삭제합니다. 빌드 실패 시 설치하지 않고, 설치 실패도 비정상 종료 코드로 전달합니다. 현재 디렉터리와 사용자 체크아웃은 수정하지 않습니다. 동일 확장 ID를 덮어쓰므로 개발판 설치를 원할 때 사용하세요. develop manifest의 버전(현재 0.1.0)은 공개 릴리즈 버전과 다를 수 있으며 이 명령은 태그·릴리즈를 발행하지 않습니다. 설치 후 **Developer: Reload Window**를 실행합니다.

격리 설치는 같은 진입점에 VS Code 경로 옵션을 전달합니다. `VSCODE_CLI`로 다른 CLI 실행 파일도 지정할 수 있습니다.

```sh
bash -o pipefail -c 'curl -fsSL https://raw.githubusercontent.com/hepheir/vscode-nexacro/develop/scripts/install-develop.sh | bash -s -- --extensions-dir /tmp/nexacro-dev-extensions --user-data-dir /tmp/nexacro-dev-profile'
```

macOS에서 실제 설치를 검증했습니다. Linux Bash도 지원 대상으로 처리하지만 실제 Linux VS Code 설치는 별도 검증이며, Windows 기본 PowerShell/cmd는 이 스크립트의 지원 범위가 아닙니다. 기본 사용자 확장을 유지하려면 위 격리 옵션을 사용하세요.

## 로컬 빌드와 설치

Node.js 26과 npm, VS Code의 `code` 명령을 사용합니다.

```sh
npm ci
npm test
npm run package
npm run pack:cli
code --install-extension ./artifacts/nexacro-syntax.vsix --force
npm install --prefix /tmp/nexacro-cli ./artifacts/nexacro-syntax-1.0.0.tgz
/tmp/nexacro-cli/node_modules/.bin/nexacro-syntax lint fixtures
```

`format --check 경로`는 변경이 필요하면 1, `format --write 경로`는 파일에 적용합니다. 파일과 디렉터리를 지원합니다. 설정은 가장 가까운 `nexacro-syntax.json`의 `{"indent":2}`입니다. 패키징 명령이 확장의 잠금 파일 의존성도 설치합니다. 외부 게시 없이 로컬 파일을 생성합니다.

Dataset/Column의 ID 및 BindItem datasetid/columnid에서 정의 이동·호버·참조를 지원하고 속성 값 입력 중 문서 선언을 제안합니다. Form별로 유일한 선언을 해석하며 미완성 XML에는 제한됩니다. 이름 변경은 XML 정적 ID 및 아래에 설명한 지원 Script binding에서 충돌 없는 이름만 허용합니다. 전역 또는 스크립트 문자열 참조를 추측하여 변경하지 않습니다.

## 참조·이름 변경·Refactor 사용

심볼 위에서 VS Code의 **Find All References** 또는 **Peek References**를 사용합니다. 둘 다 같은 LSP references 분석 결과를 사용합니다. Dataset·Column·이벤트 핸들러와 지원 컴포넌트(Button/Edit/Static/Grid/Combo/CheckBox/Div/Tab/Tabpage)의 같은 문서 정적 참조를 대상으로 합니다. 컴포넌트는 BindItem의 compid와 지원 Script의 `this.component`를 연결합니다. 정적 `Div.form.child` 탐색을 지원하며 외부 Form url과 동적 인덱스·별칭은 해석하지 않습니다.

**Rename Symbol(F2)**은 XML 문법이 유효하고 선언이 유일하며 충돌·미분석 참조·동적 표현식이 없는 지원 범위에만 편집을 반환합니다. Script의 지역 함수·변수와 직접 this 멤버 및 include 연결은 아래의 안전 조건을 따릅니다. 안전성을 확인할 수 없으면 거부합니다. 다른 파일의 같은 ID를 문자열 검색으로 변경하지 않습니다.

지원하는 일반 XML Script 본문 안에서 **Refactor...**를 열면 **Script XML 본문을 CDATA로 변환**을 선택할 수 있습니다. 디코딩된 스크립트 문자열을 그대로 CDATA에 넣는 실제 WorkspaceEdit입니다. 이미 CDATA이거나 미완성·미지원 본문, XML 오류, CR 또는 `]]>`가 있는 본문에는 액션을 제공하지 않습니다. 이 액션은 함수 추출이나 JS 이름 변경이 아닙니다.

구현 근거: [Nexacro 17 컴포넌트·이벤트·중첩 경로 가이드](https://docs.tobesoft.com/development_tools_guide_nexacro_17_en_kr/291573eaa68db4ad), [VS Code 언어 Provider 공식 문서](https://code.visualstudio.com/api/language-extensions/programmatic-language-features). 파일 간 참조는 아래의 로컬 include 및 서비스 경로만 지원하며 외부 Form 로딩은 제외합니다. 실제 Nexacro 런타임 검증은 별도입니다.

## Output 로그

**View → Output**을 열고 채널 목록에서 **Nexacro Syntax**를 선택합니다. 서버 시작·정상 요청·포맷 성공은 Info, 처리 실패는 Error, 반복 자동완성 흐름은 Debug 수준입니다. **Developer: Set Log Level...** 명령에서 이 채널의 로그 수준을 선택할 수 있습니다. 상세 LSP trace는 아래의 opt-in 설정으로 별도 확인합니다. 소스 본문·경로·민감한 설정값·원본 예외 메시지는 기록하지 않습니다.

공식 API: [LogOutputChannel](https://code.visualstudio.com/api/references/vscode-api#LogOutputChannel). `window.createOutputChannel("Nexacro Syntax", {log:true})`로 만들고 ExtensionContext.subscriptions에 등록해 해제합니다. 로깅은 활성화 시 자동으로 시작합니다.

## Grid·include·XJS 지원

Grid `binddataset`와 Grid 내부 `Cell text="bind:Column"`을 같은 Form의 Dataset/Column 선언으로 연결합니다. XML 속성 문자 참조는 탐색할 때 디코딩하고 원문 위치는 유지합니다. 인코딩된 속성의 이름 변경은 거부합니다.

지원 Script의 `include "Base::common.xjs";`는 코드 실행 없이 정적 분석합니다. 워크스페이스 루트에 유일한 `.xprj`가 있고 그 TypeDefinition의 로컬 Service prefix/url이 확인된 경우 prefix를 해석합니다. 상대 XJS include도 허용하며 워크스페이스 밖·원격 URL·누락·중복·순환·중복 선언은 보수적으로 거부합니다. `this.Div00.form.Button00`의 정적 내부 컴포넌트 경로도 탐색합니다. 외부 Form url과 Dataset 별칭·동적 접근 및 프로젝트 전체 역방향 참조 검색은 아직 지원하지 않습니다.

`.xjs`는 전용 `nexacro-xjs` 언어로 인식하며 일반 JavaScript 파일 모드는 바꾸지 않습니다. XJS를 직접 열면 정의·참조와 안전한 Script 포맷을 제공합니다. 정적 `this["member"]`에서 Refactor를 실행하면 점 표기로 변환하는 실제 편집을 제공합니다. 주석이나 동적 인덱스가 있는 접근은 변환하지 않습니다. include가 있는 XJS 본문 포맷은 보호하며 이름 변경은 아래 정적 분석의 안전 조건을 따릅니다.

XML은 줄 첫 칸에서도 구조 깊이에 맞춰 여는/닫는 태그를 들여씁니다. 같은 줄의 태그를 임의로 여러 줄로 나누지는 않습니다. 혼합 텍스트 자체와 그 내부 공백은 보존하면서 외부 구조와 지원 Script를 독립적으로 정리합니다. Output의 Format 결과는 changed/unchanged/protected를 구분하고, 미지원 본문·include 보호·텍스트 보호는 별도 경고로 안내합니다. XML 파싱 오류는 무변경 성공이 아니라 실패로 처리합니다.

참고: [공식 Grid 바인딩 예제](https://docs.tobesoft.com/getting_started_nexacro_17_en_kr/929f7755841ec998), [include와 XJS 범위](https://docs.tobesoft.com/advanced_development_guide_nexacro_17_en_kr/d036db0989d6184a), [Services 정의](https://docs.tobesoft.com/development_tools_guide_nexacro_17_en_kr/1e9866b4fb06878d). Nexacro의 타입 표기 이벤트 매개변수는 탐색 AST에서 허용하지만 런타임 실행 호환을 검증했다는 뜻은 아닙니다.

### 순차 포맷 및 Nexacro 전용 구문 강조

Format Document는 XML을 먼저 정렬한 다음 변경된 위치에서 Script를 재분석해 포맷하고 최종 결과를 한 번에 적용합니다. 지원하지 않는 Script 본문은 그대로 두며 안전한 XML 정렬은 적용합니다. 두 번째 실행에서 변경이 없으면 0건입니다. `xml:space="preserve"`와 데이터/혼합 텍스트의 공백은 보호합니다.

구문 강조는 XJS와 지원 Script에서 `include "Base::common.xjs"`, `function(obj:nexacro.Button)`을 인식하고 Grid Cell `text="bind:Column0"`를 구분합니다. 실제 색상은 테마에 따라 다릅니다. 주요 scope는 `keyword.control.import.nexacro`, `string.quoted.include-path.nexacro`, `entity.name.namespace.nexacro`, `entity.name.type.nexacro`, `keyword.control.binding.nexacro`, `variable.other.column.nexacro`입니다. 일반 JS 구문은 VS Code 기본 grammar를 재사용합니다.


## 언어 서버(LSP)

VS Code 확장이 공식 `vscode-languageclient`로 번들 `dist/server.cjs`를 IPC로 시작합니다. 진단·문서 포맷·정의·참조·이름 변경·호버·코드 액션·자동완성은 로컬 `vscode-languageserver`에서 처리합니다. CLI와 TextMate는 그대로이며 별도 서버 설치나 네트워크 서비스가 필요 없습니다. VS Code 1.91 이상이 필요합니다. 이 문서는 develop의 동작을 설명합니다. 기존 공개 v1.3.0과는 기능 범위가 다르며 새 릴리즈 발행 여부는 별도입니다.

```sh
npm ci
npm test
npm run package:vsix
code --install-extension artifacts/nexacro-syntax.vsix --force
```

설치 후 **Developer: Reload Window**를 실행합니다. `.xfdl`은 XFDL, `.xjs`는 Nexacro XJS 언어 모드를 확인합니다. F12/기본 정의 이동, Find All References, Go to References, F2 및 Refactor 메뉴를 사용합니다. 기존 정적 분석의 지원 범위와 이름 변경 안전 거부는 유지됩니다. 파일 간 include는 워크스페이스에서 지원하는 로컬 경로만 해석합니다.

macOS **Option+Shift+F**는 VS Code 기본 Format Document입니다. 다른 포맷터가 선택되어 있으면 XFDL의 **Format Document With... → Configure Default Formatter... → Nexacro Syntax**를 선택합니다. 저장 포맷은 사용자가 `[xfdl]` 또는 `[nexacro-xjs]`의 `editor.formatOnSave`를 켤 때 동작하며 설치가 설정이나 키 바인딩을 바꾸지 않습니다. XML 및 Script는 같은 공통 코어의 최종 결과로 적용됩니다.

Output의 **Nexacro Syntax**에는 시작·준비·종료·정상 요청·오류와 포맷 changed/unchanged/protected가 기록됩니다. 소스·URI·설정값·원본 예외는 자체 요청 로그에 넣지 않습니다. 자동완성 흐름은 Debug 수준입니다. 명령 팔레트의 **Nexacro: Stop Language Server / Restart Language Server**로 수명 주기를 확인할 수 있습니다. 상세 프로토콜 추적은 `nexacro.trace.server`를 `messages` 또는 `verbose`로 명시적으로 설정할 때만 **Nexacro Syntax LSP Trace**에 표시됩니다(기본 `off`). 상세 추적에는 문서 데이터가 포함될 수 있으므로 공유 전 확인하십시오.

공식 근거: [VS Code Language Server 가이드](https://code.visualstudio.com/api/language-extensions/language-server-extension-guide), [Microsoft LSP Node 라이브러리](https://github.com/microsoft/vscode-languageserver-node). 동적 접근·Dataset 별칭·워크스페이스 밖 역참조 및 Nexacro 런타임 실행은 보장하지 않습니다. Script 이름 변경은 아래 정적 범위에 한정합니다. 워크스페이스 폴더 추가/제거 후에는 서버를 재시작하십시오.

### Script 이름 변경과 파일 간 참조

지원 Script의 지역 함수·변수는 Babel lexical binding으로 선언과 사용을 구분합니다. 선언 또는 호출 위치의 **F2**, **Find All References**를 사용할 수 있으며, 가려진 동명 변수·주석·평범한 문자열을 함께 바꾸지 않습니다. 정적 `this.member` 선언/사용과 실제 include로 연결된 XFDL/XJS를 같은 심볼로 연결합니다. 파일은 실행하지 않으며 열린 문서의 미저장 내용을 우선합니다. rename은 분석 중 문서 변경을 확인하고, 지원 클라이언트에 열린 문서 버전을 포함한 편집을 반환합니다.

파일 간 검색은 현재 워크스페이스 안의 명시적인 include 연결만 대상으로 합니다. 동일 이름의 별개 파일·Form을 문자열로 합치지 않습니다. 최대 500개 XFDL/XJS 파일, include 깊이 16/단위 64를 넘거나 누락·중복·순환·중복 선언·미해석 Script가 있으면 이름 변경을 보수적으로 거부합니다. 동적 this 접근·this 별칭·lookup·중첩 ordinary 함수의 this·객체 shorthand·이름 포획 위험·분석 오류도 거부합니다. 직접 this 멤버 밖의 복잡한 경로, 외부 Form 로딩과 런타임에 생성되는 멤버까지 안전하다고 보장하지 않습니다. Refactor 메뉴의 기존 표현 변환과 F2 심볼 이름 변경은 서로 다른 기능입니다.

지원 Script의 시작 태그와 첫 CDATA 사이가 공백뿐이면 `<Script type="xscript5.1"><![CDATA[`로 붙이고 본문은 다음 줄에서 시작합니다. 속성·CDATA 본문 의미·CRLF를 보존하며 중간 주석·다른 노드와 `xml:space="preserve"`는 건드리지 않습니다. include/미지원 구문 때문에 Script 포맷을 보호하더라도 안전한 XML/CDATA 배치는 적용합니다. 두 번째 포맷은 무변경입니다. 실제 Nexacro Studio 실행 비교는 접근 가능한 Studio 환경이 없어 미완료이며 런타임 호환 검증으로 주장하지 않습니다.


### 설치 VSIX 호스트 회귀 검사

VS Code CLI(`code`)가 있는 환경에서 `npm run test:host`로 VSIX를 빌드·격리 설치하고 47건의 확장 호스트 검사를 실행합니다. 새 임시 프로필과 자체 fixture를 사용하며 해당 프로필의 업데이트/원격측정만 끕니다. 기존 사용자 신뢰 설정은 바꾸지 않습니다. 생성 결과는 `artifacts/test-host/`에 남습니다. 다른 버전의 CLI는 `VSCODE_CLI=/경로/code npm run test:host`로 지정합니다. 이 자동 검사는 수동 UI나 Nexacro Studio 실행 검증과 구분합니다.
