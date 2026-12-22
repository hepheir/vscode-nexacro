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

Dataset/Column의 ID 및 BindItem datasetid/columnid에서 정의 이동·호버·참조를 지원하고 속성 값 입력 중 문서 선언을 제안합니다. 하나의 Form과 유일한 이름만 해석하며 미완성 XML에는 제한됩니다. 이름 변경은 Script와 동적 표현식이 없는 문서에서 충돌 없는 이름만 허용합니다. 전역 또는 스크립트 문자열 참조를 추측하여 변경하지 않습니다.

## 참조·이름 변경·Refactor 사용 (작업 브랜치 최신)

심볼 위에서 VS Code의 **Find All References** 또는 **Peek References**를 사용합니다. 둘 다 확장의 ReferenceProvider 결과를 사용합니다. Dataset·Column·이벤트 핸들러와 지원 컴포넌트(Button/Edit/Static/Grid/Combo/CheckBox/Div/Tab/Tabpage)의 같은 문서 정적 참조를 대상으로 합니다. 컴포넌트는 BindItem의 compid와 지원 Script의 `this.component`를 연결합니다. 단순 경로만 지원하며 `Div.form.child`, 외부 Form url, 동적 인덱스·별칭은 해석하지 않습니다.

**Rename Symbol(F2)**은 XML 문법이 유효하고 선언이 유일하며 충돌·미분석 참조·Script·동적 표현식이 없는 문서에만 편집을 반환합니다. 안전성을 확인할 수 없으면 거부합니다. 다른 파일의 같은 ID를 문자열 검색으로 변경하지 않습니다.

지원하는 일반 XML Script 본문 안에서 **Refactor...**를 열면 **Script XML 본문을 CDATA로 변환**을 선택할 수 있습니다. 디코딩된 스크립트 문자열을 그대로 CDATA에 넣는 실제 WorkspaceEdit입니다. 이미 CDATA이거나 미완성·미지원 본문, XML 오류, CR 또는 `]]>`가 있는 본문에는 액션을 제공하지 않습니다. 이 액션은 함수 추출이나 JS 이름 변경이 아닙니다.

구현 근거: [Nexacro 17 컴포넌트·이벤트·중첩 경로 가이드](https://docs.tobesoft.com/development_tools_guide_nexacro_17_en_kr/291573eaa68db4ad), [VS Code 언어 Provider 공식 문서](https://code.visualstudio.com/api/language-extensions/programmatic-language-features). 파일 간 참조는 외부 Form 로딩과 프로젝트 서비스 경로 해석이 없어 이번 구현에서 제외했습니다. 실제 Nexacro 런타임 검증은 별도입니다.

## Output 로그

**View → Output**을 열고 채널 목록에서 **Nexacro Syntax**를 선택합니다. 활성화 및 포맷 성공은 Info, 처리 실패는 Error, 반복 린트 결과는 Debug 수준입니다. **Developer: Set Log Level...** 명령에서 이 채널의 로그 수준을 선택할 수 있습니다. Debug를 켜면 린트 결과 개수를 확인할 수 있습니다. 소스 본문·경로·민감한 설정값·원본 예외 메시지는 기록하지 않습니다.

공식 API: [LogOutputChannel](https://code.visualstudio.com/api/references/vscode-api#LogOutputChannel). `window.createOutputChannel("Nexacro Syntax", {log:true})`로 만들고 ExtensionContext.subscriptions에 등록해 해제합니다. 로깅은 활성화 시 자동으로 시작합니다.
