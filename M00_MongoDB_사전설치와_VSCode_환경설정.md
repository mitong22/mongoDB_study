# MongoDB 사전 설치와 VS Code 환경 설정

## 1. 이 안내서의 목표

이 안내서를 마치면 내 PC에서 MongoDB 서버를 실행하고, VS Code에서 다음 주소로 연결할 수 있습니다.

```text
mongodb://localhost:27017
```

마지막에는 `culture_program_service` 데이터베이스에 연결 확인용 `connection_check` 컬렉션만 만들고, 문서 한 건을 저장한 뒤 다시 조회합니다.

> 사전 설치 단계에서는 `connection_check` 외의 컬렉션이나 실습 데이터를 만들지 않습니다. 실제 실습 데이터 입력과 컬렉션 설계는 다음 수업에서 새로 진행합니다.

## 2. 설치 구성과 역할

| 구성 요소                     | 설치 대상   | 역할                                    |
| ------------------------- | ------- | ------------------------------------- |
| MongoDB Community Server  | 개인 PC   | **실제 데이터베이스 서버**입니다. 데이터를 저장하고 처리합니다. |
| MongoDB Shell (`mongosh`) | 개인 PC   | 서버가 정상 동작하는지 명령으로 확인하는 도구입니다.         |
| VS Code                   | 개인 PC   | 실습 파일을 작성하고 MongoDB에 연결하는 편집기입니다.     |
| MongoDB for VS Code 확장    | VS Code | 컬렉션과 문서를 확인하고 Playground에서 명령을 실행합니다. |

`VS Code 확장`만 설치하면 MongoDB 서버가 생기는 것은 아닙니다. 서버와 VS Code 확장을 모두 설치합니다.

## 3. 설치 전 확인

### 3-1. 운영체제와 권한

이 안내서는 **Windows 10 또는 Windows 11, 64비트**를 기준으로 작성했습니다.

- 설치 중 관리자 권한 확인 창이 나오면 **예**를 선택합니다.
- 회사·기관 PC에서 프로그램 설치가 제한되면, 담당자에게 MongoDB Community Server와 `mongosh` 설치 권한을 요청합니다.
- 이미 MongoDB를 설치한 적이 있다면 새로 설치하지 말고, 먼저 [8. 문제 해결](#8-문제-해결)의 연결 확인을 시도합니다.

### 3-2. 준비물

- 인터넷 연결
- VS Code가 없다면 [VS Code 다운로드 페이지](https://code.visualstudio.com/Download)에서 먼저 설치합니다.
- 설치 파일은 가능하면 수업 전날까지 받아 둡니다.

## 4. MongoDB Community Server 설치

### 4-1. 설치 파일 받기

1. [MongoDB Community Server 다운로드 페이지](https://www.mongodb.com/try/download/community)에 접속합니다.
2. 다음 항목을 선택합니다.
   - **Version**: 현재 Stable 또는 Recommended 버전
   - **Platform**: Windows x64
   - **Package**: `msi`
3. **Download**를 눌러 설치 파일을 받습니다.
4. 다운로드한 `.msi` 파일을 실행합니다.

> 화면의 버전 번호는 수시로 바뀔 수 있습니다. 이 과정에서는 특정 버전 번호보다, Windows x64용 **Community Server MSI**를 선택하는 것이 중요합니다.

### 4-2. 설치 마법사 설정

설치 화면은 버전에 따라 문구가 조금 다를 수 있습니다. 다음 기준으로 선택합니다.

1. **Next**를 선택합니다.
2. 사용권 동의 화면에서 동의 항목을 선택하고 **Next**를 누릅니다.
3. 설치 유형에서 **Complete**를 선택합니다.
4. **Service Configuration** 화면에서 아래처럼 설정합니다.
   - `Install MongoD as a Service` : **선택 유지**
   - Service Name: 기본값 `MongoDB` 유지
   - `Run service as Network Service user` : 기본값 유지
   - Data Directory와 Log Directory: 처음에는 기본 경로 유지
5. Compass 설치 제안이 보이면 **선택하지 않아도 됩니다.** 이번 실습의 기본 도구는 VS Code입니다.
6. **Install**을 눌러 설치를 마칩니다.

### 4-3. 왜 서비스로 설치하나요?

MongoDB 서버 프로그램의 이름은 `mongod`입니다. Windows 서비스로 설치하면 Windows를 다시 시작한 뒤에도 서버를 쉽게 실행·중지할 수 있습니다. 수업에서는 `mongod.exe`를 직접 실행하지 않습니다.

## 5. MongoDB Shell (`mongosh`) 설치

`mongosh`는 MongoDB 서버에 접속해 상태를 확인하는 별도 프로그램입니다. Community Server 설치에 함께 들어 있지 않을 수 있으므로 별도로 설치합니다.

1. [mongosh 다운로드 페이지](https://www.mongodb.com/try/download/shell)에 접속합니다.
2. **Platform**에서 Windows x64, **Package**에서 MSI를 선택합니다.
3. 다운로드한 설치 파일을 실행하고, 기본 설정으로 설치를 완료합니다.
4. 설치가 끝난 뒤 **새 PowerShell 창**을 엽니다. 이미 열려 있던 창은 닫고 새로 엽니다.
5. 아래 명령을 실행합니다.

```powershell
mongosh --version
```

버전 번호가 표시되면 설치가 완료된 것입니다.

> `mongosh`는 수업 중 주 도구가 아닙니다. 서버 연결에 문제가 생겼을 때 원인을 빠르게 구분하기 위한 확인 도구입니다.

## 6. VS Code와 MongoDB 확장 설치

### 6-1. VS Code 설치

VS Code가 없다면 [VS Code 다운로드 페이지](https://code.visualstudio.com/Download)에서 Windows 설치 파일을 받아 기본 설정으로 설치합니다.

### 6-2. MongoDB 확장 설치

1. VS Code를 실행합니다.
2. 왼쪽의 **Extensions** 아이콘을 누르거나 `Ctrl + Shift + X`를 누릅니다.
3. 검색창에 `MongoDB for VS Code`를 입력합니다.
4. 게시자가 **MongoDB**인 확장을 찾아 **Install**을 누릅니다.
5. 설치가 끝나면 왼쪽 활동 표시줄에 MongoDB 아이콘이 나타나는지 확인합니다.

> 이름이 비슷한 비공식 확장은 설치하지 않습니다. 게시자가 `MongoDB`인 공식 확장을 사용합니다.

## 7. 로컬 서버 연결과 연결 확인

### 7-1. MongoDB 서비스가 실행 중인지 확인

1. Windows 검색에서 `서비스`를 검색해 **서비스 앱**을 엽니다.
2. 목록에서 `MongoDB`를 찾습니다.
3. 상태가 **실행 중**인지 확인합니다.
4. 실행 중이 아니라면 `MongoDB`를 마우스 오른쪽 버튼으로 누르고 **시작**을 선택합니다.

### 7-2. `mongosh`로 1차 연결 확인

PowerShell을 열고 아래를 실행합니다.

```powershell
mongosh "mongodb://localhost:27017"
```

접속되면 프롬프트가 다음처럼 바뀝니다.

```text
test>
```

이어서 아래 명령을 한 줄씩 실행합니다.

```javascript
use culture_program_service
```

`use culture_program_service`는 DB 생성 명령이 아닙니다.
다음 단계에서 `connection_check` 컬렉션에 문서를 저장할 때 DB와 컬렉션이 실제로 생성됩니다.

```javascript
db.connection_check.insertOne({
  message: "MongoDB 연결 성공",
  checkedAt: new Date()
})
```

```javascript
db.connection_check.find()
```

`MongoDB 연결 성공` 문구가 포함된 문서가 보이면 서버 연결은 정상입니다.

이 문서는 설치·연결 확인만을 위한 데이터입니다. 이후 수업에서 사용할 프로그램, 일정, 참가자, 신청 데이터는 이 단계에서 입력하지 않습니다.

종료할 때는 다음을 입력합니다.

```javascript
exit
```

### 7-3. VS Code에서 연결하기

1. VS Code 왼쪽의 MongoDB 아이콘을 누릅니다.
2. **Add Connection** 또는 **Connect**를 선택합니다.
3. 연결 문자열 입력창에 아래 주소를 붙여 넣습니다.

```text
mongodb://localhost:27017
```

4. 연결이 완료되면 탐색기에 `localhost:27017` 또는 연결 이름이 표시됩니다.
5. 그 아래에서 `culture_program_service` 데이터베이스와 `connection_check` 컬렉션이 보이는지 확인합니다.

### 7-4. VS Code Playground에서 실행하기

1. `Ctrl + Shift + P`를 누릅니다.
2. `MongoDB: Create MongoDB Playground`를 검색해 선택합니다.
3. 새로 열린 파일을 `M00_connection_check.mongodb.js` 이름으로 저장합니다.
4. 아래 코드를 붙여 넣습니다.

> 새 Playground 파일에 기본 예제 코드가 자동으로 들어 있으면 파일 전체를 삭제합니다. 아래 코드 전체를 붙여 넣고 실행합니다. 기존 코드 마지막에 추가하지 않습니다.

```javascript
use('culture_program_service');

db.connection_check.find({});
```

5. 파일 상단 우측의 **Play** 버튼 또는 **Run All**을 눌러 실행합니다.
6. `MongoDB 연결 성공` 문구가 포함된 문서가 보이는지 확인합니다.

> `.mongodb.js`는 JavaScript 문법을 사용해 MongoDB 명령을 실행하는 Playground 파일입니다. 일반 `.js` 파일과 구분하려고 확장자까지 그대로 사용합니다.

## 8. 문제 해결

| 증상                                      | 먼저 확인할 것            | 해결 순서                                                                                                    |
| --------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------- |
| `mongosh`를 찾을 수 없다는 메시지가 나옵니다.          | `mongosh` 설치 여부     | 설치를 다시 확인합니다. 설치 후에는 PowerShell을 모두 닫고 새 창에서 다시 실행합니다. 그래도 안 되면 설치 프로그램의 PATH 추가 여부를 확인합니다.              |
| `ECONNREFUSED 127.0.0.1:27017` 오류가 납니다. | MongoDB 서비스 상태      | 서비스 앱에서 `MongoDB`가 실행 중인지 확인하고 시작합니다. 시작이 실패하면 PC를 한 번 재시작한 뒤 다시 확인합니다.                                  |
| VS Code에서 연결은 했지만 DB가 보이지 않습니다.         | 연결 문자열              | `mongodb://localhost:27017`인지 확인하고, 연결을 새로 고칩니다. 먼저 `mongosh` 연결이 되는지도 확인합니다.                            |
| `MongoDB` 서비스 항목 자체가 없습니다.              | Community Server 설치 | Community Server MSI 설치가 완료되지 않았거나 서비스 설치를 선택하지 않은 경우입니다. 설치 파일을 다시 실행해 Service Configuration 설정을 확인합니다. |
| Playground 실행 버튼이 보이지 않습니다.             | 파일 확장자와 확장 설치       | 파일을 `.mongodb.js`로 저장했는지, `MongoDB for VS Code` 확장이 설치·활성화되었는지 확인합니다.                                    |
| 권한 또는 보안 프로그램 오류가 납니다.                  | 기관 PC 정책            | 임의로 보안 설정을 바꾸지 말고, 오류 화면을 캡처해 강사 또는 기관 담당자에게 전달합니다.                                                      |

## 9. 수업 전 최종 확인표

수업 시작 전 아래 다섯 항목이 모두 완료되어야 합니다.

- [ ] MongoDB Community Server를 설치했습니다.
- [ ] 서비스 앱에서 `MongoDB` 상태가 **실행 중**입니다.
- [ ] PowerShell에서 `mongosh --version`이 실행됩니다.
- [ ] `mongosh "mongodb://localhost:27017"`으로 연결할 수 있습니다.
- [ ] VS Code MongoDB 확장에서 `mongodb://localhost:27017`에 연결했고, `culture_program_service.connection_check`를 확인했습니다.

## 10. 수업용 폴더 만들기

수업 전에 문서와 Playground 파일을 한 곳에 보관합니다.

1. 문서 폴더에 `mongodb_practice` 폴더를 만듭니다. 예: `문서\\mongodb_practice`
2. VS Code에서 **File → Open Folder**를 선택해 이 폴더를 엽니다.
3. 이후 수업에서 제공하는 `.mongodb.js` 파일과 JSON 파일을 이 폴더에 저장합니다.

> 수업을 시작하기 전에는 `culture_program_service` 데이터베이스의 `connection_check` 컬렉션만 만들어 둡니다. 실제 실습 데이터와 컬렉션 설계는 5일차 MongoDB 수업에서 새로 진행합니다.

## 참고 자료

- [MongoDB Community Server 설치 공식 문서](https://www.mongodb.com/docs/manual/administration/install-community/?operating-system=windows&windows-installation-method=wizard)
- [mongosh 설치 공식 문서](https://www.mongodb.com/docs/mongodb-shell/install/)
- [MongoDB for VS Code 연결 공식 문서](https://www.mongodb.com/docs/mongodb-vscode/connect/)
- [MongoDB Playground 공식 문서](https://www.mongodb.com/docs/mongodb-vscode/playgrounds/)
