# nexacro-syntax 구조 설계

현재 develop의 README.md를 기준으로 한 설계 제안입니다. 구현과 의존성 설치는 아직 하지 않았습니다. TypeScript로 공유 Module과 두 Adapter를 구성하며, 초기에는 LSP 서버·플러그인 시스템·별도 프로세스를 만들지 않습니다.

## 디렉터리와 의존 방향

```text
packages/
  core/src/
    index.ts           # 외부 Interface와 결과 타입
    document.ts        # 원문, XML 토큰 범위, CDATA, 위치 매핑
    lint.ts            # XML/XFDL 검사와 문서 내부 참조 검사
    format.ts          # XML 및 내장 스크립트의 안전한 편집
    config.ts          # 공통 기본값, 설정 읽기와 검증
  cli/src/main.ts      # 파일 탐색, 출력, 종료 코드, 파일 쓰기
  vscode/
    src/extension.ts   # 진단과 문서 포맷 Adapter
    syntaxes/xfdl.tmLanguage.json
    language-configuration.json
    package.json       # 언어, grammar, embeddedLanguages 등록
fixtures/
  valid/               # 실제 Nexacro 17 대표 XFDL
  invalid/             # XML 오류, 중복 ID, BindItem 오류
  formatting/          # 입력과 기대 출력, 보존 조건
tests/                 # core Interface 및 Adapter 일치 검증
examples/transaction/
  client/              # XFDL과 실행 설명
  server/              # Maven WAR, Spring MVC, MyBatis, DB 초기화
README.md
ARCHITECTURE.md
```

패키지 관리 workspace 하나로 core를 두 Adapter가 직접 참조합니다. core는 VS Code, CLI, 예제 서버에 의존하지 않습니다.

```mermaid
flowchart TD
  CLI[CLI Adapter] --> CORE[core Module Interface]
  VSC[VS Code Adapter] --> CORE
  CFG[동일한 설정 resolver] --> CORE
  CORE --> DOC[원문 및 XML 범위 모델]
  DOC --> LINT[구조 및 참조 검사]
  DOC --> FMT[XML 및 CDATA 편집]
  LINT --> DIAG[원문 범위 진단]
  FMT --> EDIT[원문 기준 TextEdit]
  DIAG --> CLI
  DIAG --> VSC
  EDIT --> CLI
  EDIT --> VSC
  GRAM[TextMate XML 및 JavaScript grammar] --> UI[VS Code 구문 강조]
```

## 공유 Module의 Interface

core의 외부 seam은 `lint(document, config)`와 `format(document, config)`입니다. document는 URI와 원문 텍스트를 포함하고 config는 검증된 유효 설정입니다. lint는 코드·심각도·메시지·원문 범위 목록을, format은 서로 겹치지 않는 원문 기준 편집과 처리 불가 사유를 반환합니다. 파일 쓰기와 UI 표시는 Adapter가 수행합니다. 위치 계산과 Nexacro 규칙의 복잡성을 core 내부 Implementation에 모아 두 호출자가 같은 동작을 사용합니다.

범위는 JavaScript 문자열의 UTF-16 offset, 끝 제외로 통일합니다. 줄 시작 테이블로 VS Code의 0 기반 line/character 및 CLI의 1 기반 표시 위치로 변환합니다. CRLF, 한글, 보조 평면 문자 앞뒤를 fixture로 고정합니다. CDATA 본문은 원문의 연속 구간으로 보관하고 스크립트 상대 offset에 본문 시작 offset을 더합니다. 가상 들여쓰기나 wrapper가 필요하면 그 구간 매핑을 명시하며, 변환된 문자열의 위치를 원문 위치로 직접 사용하지 않습니다.

## XML, CDATA와 포맷 보존

XML을 객체로 바꿔 전체 재직렬화하지 않습니다. 원문과 토큰 범위에 태그·속성·주석·CDATA 및 필요한 부모 관계만 붙입니다. 검증 파서와 원문 범위 추출은 분리하되 XML 문법 자체를 정규식으로 재구현하지 않습니다. 범위를 제공하는 기존 XML parser/CST 도구를 우선 검증하고, 부족한 부분만 원문 delimiter 범위 추적으로 보완합니다.

포맷은 요소 사이에서 안전하다고 확인한 공백과 Script CDATA 본문에만 편집을 만듭니다. 속성 순서·따옴표·entity 표기·텍스트 노드·주석·CDATA 시작/끝 표기는 원문을 유지합니다. mixed content, 의미를 판단할 수 없는 공백과 미지원 구문은 그대로 둡니다. XML 오류이면 파일 포맷을 중단하고 쓰지 않습니다. 내장 스크립트 파싱 실패도 전체 포맷 실패로 반환하여 부분 저장을 피합니다.

JavaScript 포맷은 Prettier를 우선 사용하되 Nexacro 17 실제 구문 fixture로 호환성을 먼저 확인합니다. 문자열의 원문 표기까지 보존해야 하므로 문자열·정규식·템플릿 literal 내부는 변경하지 않는 편집으로 제한하고, 후보 출력의 토큰 값 및 주석 연결과 파싱 결과를 검증합니다. 이 조건을 만족하지 못하는 구간은 포맷하지 않고 사유를 반환합니다. 새 `]]>`가 생기면 거부합니다. 일반 JavaScript formatter만으로 Nexacro 실행 동작 보존이 증명된다고 보지 않으며, 대표 예제의 Nexacro 실행 확인을 완료 조건으로 둡니다. 두 번째 포맷 결과가 첫 번째와 같아야 합니다.

## 린터와 설정 일치

XML 문법 검사 후 XFDL 루트, Form 및 지원하는 선언 구조를 검사합니다. 중복 ID는 선언을 소유한 Form/컨테이너/Dataset 등 규칙별 범위에서 검사하며 문자열 전체 검색으로 판정하지 않습니다. BindItem의 Dataset과 컬럼은 해당 문서의 선언 및 소유 범위로 해석합니다. 외부 Dataset, 동적 생성, 표현식 참조는 확인 불가로 분류하고 확정 오류로 보고하지 않습니다. 태그·속성별 필수 조건과 scope 규칙은 Nexacro 17 문서 및 실제 fixture에 근거해 추가합니다.

공통 resolver가 파일 디렉터리에서 상위 workspace/project까지 가장 가까운 `nexacro-syntax.json` 하나를 찾고 기본값과 합칩니다. 초기 옵션은 들여쓰기와 검사 심각도 정도로 제한하고 알 수 없는 키·잘못된 값은 설정 오류로 처리합니다. CLI와 VS Code 모두 같은 resolver를 사용하며 VS Code 전용 규칙 설정은 만들지 않습니다. 저장 시 포맷 같은 실행 여부만 편집기 설정으로 둡니다. 개행 형식은 원문에서 보존합니다. 설정 파일 변경 시 열린 문서를 재검사합니다.

CLI는 파일/디렉터리를 탐색하고 `lint`, `format --check`, `format --write`를 제공합니다. 정상 0, 진단 오류 또는 포맷 필요 1, 설정·입출력·처리 실패 2로 구분합니다. 쓰기 전 결과가 성공인지 확인하고 원문 변경 여부를 재확인합니다. VS Code는 DiagnosticCollection과 DocumentFormattingEditProvider를 사용하고 기본 저장 시 포맷 기능에 연결합니다. 편집 중 검사는 debounce하고 문서 version이 달라진 결과를 버립니다.

## VS Code 구문 강조와 후속 IntelliSense

TextMate grammar에서 XML 패턴을 활용하고 Script CDATA 구간만 `source.js`에 연결합니다. `embeddedLanguages`로 해당 scope를 JavaScript에 매핑합니다. XML/JavaScript grammar 재사용 가능 여부와 배포 라이선스는 구현 전에 확인합니다. CDATA 종료, 주석, 문자열을 포함한 grammar fixture를 둡니다. 초기에는 semantic tokens와 자체 하이라이터를 만들지 않습니다.

IntelliSense는 후속 작업입니다. CompletionItemProvider가 core 문서 모델의 선언과 커서 문맥을 사용해 태그·속성·컴포넌트·Dataset·컬럼을 제안하도록 확장합니다. JavaScript 기본 완성이나 embeddedLanguages 등록만으로 Nexacro 의미 분석이 제공된다고 가정하지 않습니다. 초기 린터를 위해 필요한 선언 모델을 재사용하되 전역 인덱스나 LSP는 실제 필요가 생길 때 검토합니다.

## 라이브러리 선택 근거와 확인 과제

- [VS Code 언어 기능](https://code.visualstudio.com/api/language-extensions/programmatic-language-features): 진단·포맷·완성 Provider를 직접 연결할 수 있어 초기 LSP 비용을 피합니다.
- [TextMate 구문 강조](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide), [내장 언어](https://code.visualstudio.com/api/language-extensions/embedded-languages): 편집기의 grammar와 언어 매핑을 우선 활용합니다. 구문 강조 문서는 이번 웹 조회에서 접근 실패했으므로 구현 시 재확인합니다.
- [Prettier 플러그인 문서](https://prettier.io/docs/plugins), [공식 XML 플러그인](https://github.com/prettier/plugin-xml): 기존 포맷 도구를 먼저 평가합니다. XML 전체 재출력은 원문 표기 보존 요구와 충돌할 수 있으므로 기본 경로로 채택하지 않고 fixture 평가 대상으로 둡니다. JavaScript 부분 포맷도 위 보존 검사를 통과해야 채택합니다.
- [saxes 공식 저장소](https://github.com/lddubeau/saxes): XML 스트리밍 검증 후보지만 조회 시 archived 상태이므로 기본 의존성으로 확정하지 않습니다. 위치와 CDATA 원문 범위를 제공하는 유지보수 중 도구를 비교한 후 결정합니다. 현재 설계는 특정 parser의 위치 정확성을 검증한 결과가 아닙니다.
- [Nexacro 17 파일 구조](https://docs.tobesoft.com/advanced_development_guide_nexacro_17_en_kr/6a355565095151fa), [transaction 가이드](https://docs.tobesoft.com/developer_guide_nexacro_17_ko.pdf#page=169): README가 제시한 규칙 확인 출처입니다. 이번 설계에서는 전체 스키마와 전송 프로토콜을 검증하지 않았으므로 이를 구현 확정사항으로 취급하지 않습니다.

## 검증 fixture와 완료 조건

core의 동일 Interface로 정상/비정상 XFDL, 범위별 중복 ID, 정상 및 누락 Dataset/컬럼, 동적·외부 참조를 검사합니다. 포맷 fixture는 CRLF/LF, BOM, entity, 속성 따옴표, mixed content, 여러 Script, 빈 CDATA, 주석, 문자열과 정규식, 비 ASCII 위치를 포함합니다. 원문 보존 구간 동일성, 편집 범위 유효성, 문자열 값 및 스크립트 구조 보존, 멱등성을 검증합니다.

두 Adapter에 같은 입력/설정을 넣어 진단 코드·메시지·원문 범위와 최종 텍스트가 일치하는지 확인합니다. CLI 종료 코드와 쓰기 실패 처리, VS Code 진단 위치·문서 버전·저장 시 포맷, TextMate scope를 확인합니다. 대표 XFDL은 Nexacro 17 실행 환경에서 포맷 전후 이벤트 및 transaction 결과를 비교합니다. 자동 테스트와 실제 편집기/런타임 확인 결과는 별도로 기록합니다.

## 연동 예제의 독립성

```mermaid
sequenceDiagram
  participant X as 예제 XFDL
  participant S as Spring MVC (Tomcat 9)
  participant M as MyBatis Mapper XML
  participant D as 예제 DB
  X->>S: Form.transaction 요청
  S->>M: Dataset에서 검증한 입력 전달
  M->>D: 매개변수 SQL
  D-->>M: 결과
  M-->>S: 조회 결과
  S-->>X: Nexacro Dataset/오류 응답
```

예제는 Java 8, Spring Framework 5, Tomcat 9용 WAR와 명시적 Spring 설정을 사용하며 Spring Boot를 도입하지 않습니다. [Spring 5.3 문서](https://docs.spring.io/spring-framework/docs/5.3.x/reference/html/web.html), [Tomcat 9 문서](https://tomcat.apache.org/tomcat-9.0-doc/), [MyBatis 문서](https://mybatis.org/mybatis-3/sqlmap-xml.html)를 구현 기준으로 확인합니다. 정확한 패치 버전과 Nexacro 요청/응답 변환 라이브러리 및 사용 권한은 예제 구현 전에 확인할 항목입니다. 검증되지 않은 JSON 응답을 Nexacro Dataset 응답으로 대체하지 않습니다.

클라이언트 Dataset, 요청 endpoint, Mapper, 테이블 초기화 및 성공/실패 흐름을 예제 README에 대응시킵니다. 도구 테스트는 서버나 DB를 기동하지 않습니다. core는 Java 코드나 Mapper SQL을 분석하지 않고 XFDL 내부에서 확인 가능한 정보만 검사합니다. 예제 서버의 빌드와 실행 검증은 별도 절차이며 CLI 설치 방식과 Marketplace 배포는 README대로 미정입니다.

## 현재 구현을 설명하는 다이어그램

다음 그림은 사용 흐름과 책임을 요약합니다. 로컬 develop에는 공유 린터·포맷터, CLI와 VS Code 진단·포맷 Provider 및 CI 검증 기반이 반영되어 있습니다. 구문 강조 설정과 패키징, 탐색·자동완성·정적 XML 이름 변경의 확장은 `feat/language-tools` 작업 워크트리에 있으며 아직 develop에 병합하지 않았습니다. 따라서 그림의 모든 기능이 develop에서 제공된다는 의미는 아닙니다. 앞선 설계 및 후속 연동 예제 계획은 그대로 유지합니다.

### 유스케이스

```mermaid
flowchart LR
  Developer[개발자] --> CliLint[CLI 검사]
  Developer --> CliFormat[CLI 포맷 확인 및 쓰기]
  CI[CI] --> CliLint
  CI --> CliFormat
  Developer --> EditorLint[VS Code 검사]
  Developer --> EditorFormat[VS Code 문서 포맷]
  Developer --> Highlight[VS Code XML 및 CDATA 구문 강조]
  Developer --> Navigation[VS Code 자동완성 및 정의·호버·참조 탐색]
  Developer --> Rename[VS Code 정적 XML 이름 변경]
  CliLint --> Diagnostics[원문 위치 진단]
  EditorLint --> Diagnostics
  CliFormat --> Edits[보존 조건을 통과한 편집]
  EditorFormat --> Edits
  Rename --> Safety[유일한 선언·충돌·미분석 참조 확인]
  Safety --> SafeEdit[안전한 XML 편집 또는 거부]
```

CI 행위자는 CLI가 제공하는 검사·포맷 확인을 자동화할 수 있는 사용자를 뜻합니다. 현재 develop의 workflow는 타입 검사와 단위 테스트를 실행하며 별도의 CLI lint/format 단계가 직접 등록되어 있는 것은 아닙니다.

### 개념 클래스와 의존 관계

아래 이름은 책임을 설명하기 위한 **개념 이름**입니다. 같은 이름의 TypeScript 클래스가 실제로 선언되어 있다는 뜻은 아닙니다. `XfdlCore`는 core의 함수 Interface, `LanguageModel`은 작업 브랜치의 언어 모델 함수, `TextMateGrammar`는 VS Code 확장의 설정 파일에 대응합니다.

```mermaid
classDiagram
  class CliAdapter
  class VsCodeAdapter
  class XfdlCore
  class XfdlAnalysis
  class ScriptAnalysis
  class LanguageModel
  class TextMateGrammar
  CliAdapter --> XfdlCore : 검사 및 포맷
  VsCodeAdapter --> XfdlCore : 진단 및 편집 요청
  XfdlCore --> XfdlAnalysis : XML 구조와 원문 범위
  XfdlCore --> ScriptAnalysis : 안전한 Script 포맷 검증
  VsCodeAdapter --> LanguageModel : 완성 및 탐색과 이름 변경
  LanguageModel --> XfdlAnalysis : 선언 및 정적 XML 참조
  LanguageModel --> ScriptAnalysis : 정적 AST 참조
  VsCodeAdapter ..> TextMateGrammar : 확장 manifest에 설정 등록
```

TextMate 설정은 런타임 Provider가 호출하는 분석기가 아니라 VS Code가 읽는 별도 구문 강조 기여 설정입니다. Script 이름 변경은 현재 거부하며, 동적 참조를 추측하여 수정하지 않습니다.

### 입력부터 결과까지의 시퀀스

```mermaid
sequenceDiagram
  actor User as 개발자 또는 CI
  participant Adapter as CLI 또는 VS Code Adapter
  participant Core as XfdlCore
  participant XML as XfdlAnalysis
  participant Script as ScriptAnalysis
  participant Model as LanguageModel
  User->>Adapter: XFDL 원문 및 작업 입력
  alt 검사
    Adapter->>Core: 원문과 공통 설정으로 lint
    Core->>XML: 문법·구조·정적 바인딩 검사
    XML-->>Core: 원문 범위 진단
    Core-->>Adapter: 코드·메시지·UTF-16 범위
    Adapter-->>User: CLI 위치·종료 코드 또는 Problems 진단
  else 포맷
    Adapter->>Core: 원문과 공통 설정으로 format
    Core->>XML: XML 유효성 및 보존할 원문 구간 확인
    XML-->>Core: 구조 및 원문 범위
    Core->>Script: 지원 구문의 포맷 후보와 AST 보존 확인
    Script-->>Core: 안전한 후보 또는 원문 보존
    Core-->>Adapter: 원문 기준 편집 또는 처리 실패
    Adapter-->>User: 확인 결과·파일 쓰기 또는 TextEdit
  else 정의 이동 - 작업 브랜치의 VS Code 기능
    Adapter->>Model: 원문과 커서 offset
    Model->>XML: 범위별 선언과 정적 XML 참조 추출
    XML-->>Model: 선언 및 참조의 원문 위치
    Model->>Script: 지원되는 정적 Script 참조 추출
    Script-->>Model: AST에서 원문으로 매핑한 위치
    Model-->>Adapter: 유일한 선언 범위 또는 결과 없음
    Adapter-->>User: 현재 문서 URI의 Location 또는 결과 없음
  end
```

시퀀스의 참여자는 개념적 책임이며 실제 함수 호출 스택과 일대일 대응하지 않습니다. CLI는 정의 이동을 제공하지 않습니다. UTF-16 offset을 CLI의 표시 위치 또는 VS Code의 Range/Location으로 바꾸는 책임은 Adapter에 있습니다.

## 작업 브랜치의 Script 본문 분석 갱신

`feat/language-tools`의 공통 `scripts()` 추출기는 Form 바로 아래 Script 요소를 먼저 식별하고 `type="xscript5.1"`만 분석합니다. 기존 작업본과 fixture 호환을 위해 type 생략도 허용하지만 이것을 Nexacro 런타임의 기본 type 보장으로 해석하지 않습니다. 다른 type과 Script 밖 CDATA는 스크립트 분석에서 제외합니다. CDATA는 언어 식별자가 아니라 본문을 XML로 표현하는 방식입니다.

추출 결과는 디코딩한 코드, 원문 본문 범위, 디코딩 offset에서 원문 UTF-16 offset으로의 매핑 및 표현별 재인코더입니다. CDATA 본문은 그대로 읽고 일반 XML 텍스트는 XML 기본 엔티티와 숫자 문자 참조를 디코딩합니다. 탐색과 자동완성의 AST 및 포맷은 같은 추출기를 사용합니다. 정의·참조 위치는 엔티티의 길이에 영향을 받지 않고 원문 위치로 매핑합니다. 현재 진단은 XML/XFDL 검사이며 JavaScript 파싱 실패를 Nexacro 구문 오류라고 단정해 진단하지 않습니다.

포맷은 AST 보존 조건을 통과하는 경우에만 본문을 대체합니다. 일반 XML 텍스트는 &, <, >를 재인코딩하여 CDATA로 바꾸지 않고, CDATA는 경계를 유지합니다. 엔티티의 원래 철자(예: 숫자 참조)는 정규화될 수 있으나 디코딩한 스크립트 의미를 보존합니다. 혼합 CDATA/텍스트·자식 마크업·알 수 없는 엔티티·지원하지 않는 type 또는 파싱 불가 구문은 본문을 유지합니다. TextMate는 지원 Script의 CDATA에만 JavaScript grammar를 연결하며 일반 XML Script 본문의 엔티티 디코딩 기반 화면 강조는 아직 제공하지 않습니다.

이 내용은 작업 브랜치 구현 설명이며 develop 병합이나 실제 Nexacro 17 런타임 호환성 검증을 뜻하지 않습니다.

### P0 위치 계약과 편집 중 영역 판정

작업 브랜치의 공통 Script 모델은 `offset(decodedOffset)` 및 `decodedOffset(rawOffset)` 양방향 UTF-16 매핑과 `contains`를 제공합니다. 엔티티 내부와 surrogate pair 중간은 정확한 코드 경계가 아니므로 역매핑은 undefined, 정방향 요청은 RangeError로 거부합니다. 지원 본문은 끝 제외 범위이며 닫는 태그와 CDATA 구분자는 포함하지 않습니다. EOF에서 닫히지 않은 지원 Script는 편집 중 모델로 읽을 수 있고 EOF 커서 자동완성을 허용하되 포맷은 하지 않습니다.

자동완성은 `scriptAt`으로 지원 영역을 판정하고 디코딩 코드에서 this 문맥을 해석합니다. XML 속성 완성은 현재 시작 태그 안으로 제한하고 주석·Script 밖 CDATA에서는 제안하지 않습니다. 탐색과 포맷도 동일 scripts 모델을 사용합니다. CRLF는 원문 UTF-16 길이를 보존하며 XML 본문의 엔티티 표현 정규화 정책은 앞 절과 같습니다. 새로운 캐시·가상 문서·TS 서비스는 이번 P0에서 도입하지 않았습니다.

### 통합 상태

위 작업 브랜치 설명은 개발 중 상태를 기록한 것입니다. 이번 통합에서는 Script 공통 추출·위치 매핑과 정적 언어 Provider 및 코드 액션을 develop/main 배포 대상으로 포함합니다. 기존 semantic-release 및 VSIX 버전 주입·첨부 흐름을 그대로 사용합니다.
