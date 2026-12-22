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
