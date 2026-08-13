# M08. 여러 컬렉션 변경·백업과 종합 정리

> 선행 조건: M07 완료. `programs` 7건, `participants` 20건, `reservations` 22건.
> 실습 파일: `M08_실습.mongodb.js`

M05에서 배운 `bulkWrite()`를 다시 연결해 봅니다. `bulkWrite()`는 **한 컬렉션 안에서만** 동작합니다. 오늘은 **여러 컬렉션에 걸친 변경**을 안전하게 처리하는 방법과, **컬렉션을 파일로 내보내고 다시 불러오는 방법**을 배웁니다.

## 오늘 완성할 결과

- 여러 컬렉션에 걸친 변경이 왜 위험한지 설명한다.
- 상태 필드로 진행 상황을 기록해서, 트랜잭션 없이도 안전하게 처리하는 패턴을 실습한다.
- `mongoexport`로 컬렉션을 파일로 내보낸다.
- 컬렉션을 삭제한 뒤 `mongoimport`로 복원한다.

---
## 1. 시작 전 확인 

> **이 장의 목적**: M06까지 저장한 세 컬렉션의 건수를 확인하고 오늘 작업을 시작한다.

```javascript
use('culture_program_service');
db.getCollection('programs').countDocuments({});       // 7
db.getCollection('participants').countDocuments({});    // 20
db.getCollection('reservations').countDocuments({});     // 22
```

---
## 2. 여러 컬렉션에 걸친 변경, 왜 위험한가

> **이 장의 목적**: 하나의 업무 요청이 두 컬렉션을 동시에 바꿔야 할 때 생기는 위험을 이해한다.

**참가자가 신청을 취소**하면 두 가지 일이 함께 일어나야 합니다.

1. `reservations`에서 해당 예약의 `status`를 `취소`로 바꾼다.
2. `programs`에서 그 일정의 `capacity`(정원)를 1 늘려 자리를 돌려준다.

이 두 가지는 **서로 다른 컬렉션**의 문서입니다. **`bulkWrite()`는 한 컬렉션 안에서만** 여러 작업을 묶을 수 있으므로, 오늘 같은 상황에는 쓸 수 없습니다. 만약 1번은 성공하고 2번 실행 직전에 프로그램이 멈춘다면, 예약은 취소됐는데 정원은 늘어나지 않은 **어긋난 상태**가 남습니다.


---
## 3. 트랜잭션 없이 안전하게 처리하기: 상태 필드로 진행 기록하기

> **이 장의 목적**: 진행 상태를 문서에 직접 남겨서, 중간에 멈춰도 무엇이 처리됐고 안 됐는지 확인할 수 있게 만드는 패턴을 실습한다.

핵심 아이디어는 간단합니다. **한 번에 끝내지 않고, 중간 상태를 기록하면서 순서대로 진행**합니다.

### 3-0. 중간 상태를 검증 규칙에 추가하기 

현재 `reservations`의 `status`는 `신청` 또는 `취소`만 허용하도록 검증되어 있습니다. 따라서 `취소처리중`을 사용하려면, 먼저 이 업무 상태도 허용값에 추가해야 합니다. 이 단계를 생략하면 다음 3-2의 수정에서 검증 오류가 발생합니다.

```javascript
db.runCommand({
  collMod: 'reservations',
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['reservationId', 'participantId', 'programId', 'scheduleId', 'status'],
      properties: {
        status: {
          enum: ['신청', '취소처리중', '취소'],
          description: "'status'는 '신청', '취소처리중', '취소'만 허용합니다."
        }
      }
    }
  }
});
```

`취소처리중`은 임시 테스트용 값이 아니라, 여러 단계로 이루어진 취소 처리의 진행 상태입니다. 실습이 끝난 뒤에도 허용값으로 유지합니다.

### 3-1. 연습용 예약 만들기 

`P-013`이 `PG-002`의 `S-003`에 신청했다가 취소하는 상황을 연습합니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-903',
  participantId: 'P-013',
  programId: 'PG-002',
  scheduleId: 'S-003',
  appliedAt: '2026-08-21 10:00',
  status: '신청'
});
```

### 3-2. 1단계: 중간 상태로 표시하기 

바로 `취소`로 바꾸지 않고, 먼저 `취소처리중`이라는 중간 상태를 남깁니다.

```javascript
db.getCollection('reservations').updateOne(
  { reservationId: 'R-903' },
  { $set: { status: '취소처리중' } }
);
```

> `취소처리중`은 “취소 작업을 시작했지만 아직 끝나지 않았다”는 표시입니다. 중간에 멈춰도 나중에 이 상태의 예약만 찾아 확인할 수 있습니다. 처음부터 `취소`로 바꾸면, 정원 변경까지 끝난 정상 취소와 처리 중간에 멈춘 예약을 구분하기 어렵습니다.

### 3-3. 2단계: 정원 되돌리기: `$inc`

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-002', 'schedules.scheduleId': 'S-003' },
  { $inc: { 'schedules.$.capacity': 1 } }
);
```

| 부분 | 뜻 |
|---|---|
| `$inc` | 숫자 필드의 값을 지정한 만큼 더하거나(양수) 뺍니다(음수). |
| `'schedules.$.capacity'` | 조건(`'schedules.scheduleId': 'S-003'`)에 맞는 배열 원소를 찾아 그 안의 `capacity`를 바꿉니다. |

> `schedules.$`는 M05에서 배운 `arrayFilters`와 비슷한 목적(조건에 맞는 배열 원소 지정)이지만, 조건에 맞는 원소가 **하나뿐**이라고 확신할 때 쓰는 더 짧은 표기법입니다. 여러 이름의 필터를 구분해야 하는 `arrayFilters`와 달리, `$`는 바로 앞 조건에서 이미 찾은 원소 하나를 가리킵니다.

결과를 확인합니다.

```javascript
db.getCollection('programs').find(
  { programId: 'PG-002' },
  { _id: 0, schedules: { $elemMatch: { scheduleId: 'S-003' } } }
);
```

`S-003`의 `capacity`가 `20`에서 `21`로 늘어났어야 합니다.

### 3-4. 3단계: 최종 상태로 확정하기 

정원 반영이 끝났으니, 이제 예약을 최종 `취소` 상태로 바꿉니다.

```javascript
db.getCollection('reservations').updateOne(
  { reservationId: 'R-903' },
  { $set: { status: '취소' } }
);
```

### 3-5. 실습 데이터 정리하기 

오늘 바꾼 값을 원래대로 되돌립니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-002', 'schedules.scheduleId': 'S-003' },
  { $inc: { 'schedules.$.capacity': -1 } }
);
db.getCollection('reservations').deleteOne({ reservationId: 'R-903' });
db.getCollection('reservations').countDocuments({}); // 22로 복귀
```

---
## 4. 컬렉션 내보내기(백업하기) : `mongoexport`

> **이 장의 목적**: 컬렉션 하나를 파일로 내보내는 `mongoexport`의 기본 사용법을 익힌다.

>`mongoexport` 명령은 현재 PowerShell이 열려 있는 폴더에 백업 파일을 만듭니다. 

**PowerShell(터미널)**을 엽니다. VS Code Playground가 아닙니다.

```powershell
mongoexport --db=culture_program_service --collection=programs --out=programs_backup.json
```

| 옵션 | 뜻 |
|---|---|
| `--db` | 내보낼 데이터베이스 이름 |
| `--collection` | 내보낼 컬렉션 이름 |
| `--out` | 저장할 파일 이름 |

실행 후 `programs_backup.json` 파일이 생겼는지 확인합니다. 파일을 열어보면 문서 한 건이 한 줄씩 JSON 형태로 저장되어 있습니다.

#### 확인합니다.

1. `mongoexport`로 내보낸 파일은 프로그램 7건을 담고 있어야 합니다. 파일을 열어 몇 줄인지 확인해 봅니다.

---
## 5. 컬렉션 삭제 후 복원하기: `mongoimport`

> **이 장의 목적**: 컬렉션을 실수로 잃어버린 상황을 가정하고, 미리 만든 백업 파일로 정확히 복원한다.

### 5-1. 참가자 컬렉션 내보내기(백업하기) 

```powershell
mongoexport --db=culture_program_service --collection=participants --out=participants_backup.json
```

### 5-2. 컬렉션을 통째로 지우기

**VS Code Playground**로 돌아옵니다. 사고가 났다고 가정합니다.

```javascript
db.getCollection('participants').drop();
db.getCollection('participants').countDocuments({}); // 0
```

`participants` 컬렉션 자체가 없어졌습니다.

### 5-3. 백업 파일로 복원하기 

다시 **PowerShell**로 이동합니다.

```powershell
mongoimport --db=culture_program_service --collection=participants --file=participants_backup.json
```

**VS Code Playground**로 돌아와 확인합니다.

```javascript
db.getCollection('participants').countDocuments({}); // 20
db.getCollection('participants').find({ participantId: 'P-001' });
```

20건이 그대로 복원되고, `_id`값까지 원래와 똑같아야 합니다. `mongoexport`가 `_id`를 포함해서 내보냈고, `mongoimport`가 그 `_id`를 그대로 사용해서 저장했기 때문입니다.

> **주의**: 이 방법은 문서 내용만 복원합니다. 만약 `participants`에 인덱스가 걸려 있었다면(오늘 실습 데이터에는 없지만), **`drop()`으로 컬렉션을 지우면 인덱스도 함께 사라지고**, `mongoimport`로 문서를 복원해도 인덱스는 자동으로 돌아오지 않습니다. M04에서 만든 것처럼 인덱스는 필요하면 `createIndex()`로 다시 만들어야 합니다.

#### 확인합니다.

1. 오늘 사용한 `mongoexport`/`mongoimport`와, RDB 수업 내내 매 시간 시작 전에 했던 "DB 파일 복사해서 백업"은 목적이 같습니다. 방법이 다른 이유는 무엇입니까?

---
## 6. 더 큰 단위의 백업: `mongodump`/`mongorestore` [반복·응용]

`mongoexport`/`mongoimport`는 컬렉션 하나를 사람이 읽을 수 있는 JSON으로 다룹니다. `mongodump`/`mongorestore`는 **데이터베이스 전체**를 MongoDB 전용 형식(BSON)으로 통째로 백업합니다.

```powershell
mongodump --db=culture_program_service --out=./backup_folder
```

`backup_folder` 안에 `culture_program_service` 폴더가 생기고, 그 안에 컬렉션별 파일이 저장됩니다. 되돌릴 때는 다음과 같습니다.

```powershell
mongorestore --db=culture_program_service ./backup_folder/culture_program_service
```

| 구분  | `mongoexport`/`mongoimport` | `mongodump`/`mongorestore` |
| --- | --------------------------- | -------------------------- |
| 대상  | 컬렉션 하나씩                     | 데이터베이스 전체(또는 지정 범위) 한 번에   |
| 형식  | JSON/CSV (사람이 읽을 수 있음)      | BSON (MongoDB 전용 형식)       |
| 인덱스 | 복원 안 됨 (문서만)                | **인덱스 정보도 함께 복원됨**         |
| 활용  | 다른 시스템과 데이터 교환, 일부만 백업      | 전체 백업·이전, 정확한 복원           |

오늘은 개념만 확인하고 직접 실행하지 않아도 됩니다.

---
## 7. 마무리 확인

> **이 장의 목적**: 오늘 실습 후 세 컬렉션이 원래 건수로 돌아왔는지, 백업 파일이 만들어졌는지 최종 점검한다.

```javascript
db.getCollection('programs').countDocuments({});       // 7
db.getCollection('participants').countDocuments({});    // 20
db.getCollection('reservations').countDocuments({});     // 22
```

- [ ] `programs`, `participants`, `reservations`가 각각 7건, 20건, 22건입니다.
- [ ] `R-903`은 삭제되었고, `PG-002`의 `S-003` 정원은 원래대로(`20`)입니다.
- [ ] `reservations.status` 검증 규칙이 `신청`, `취소처리중`, `취소`를 허용합니다.
- [ ] `programs_backup.json`, `participants_backup.json` 파일이 만들어졌습니다.
- [ ] `participants` 컬렉션을 지웠다가 복원해봤습니다.

---
## 8. 과정 종합 비교: RDB와 MongoDB 

> **이 장의 목적**: 그 동안 배운 개념을 RDB와 MongoDB의 대응 관계로 정리한다.

| 할 일               | RDB                          | MongoDB                                       | 배운 자료    |
| ----------------- | ---------------------------- | --------------------------------------------- | -------- |
| 데이터 구조 설계         | 여러 테이블로 분리                   | 포함/참조 판단 후 컬렉션 설계                             | M02      |
| 조건 조회             | `WHERE`, `AND`, `OR`, `LIKE` | `find()` + `$gte`/`$in`/`$or`/`$regex`        | M03, M07 |
| 배열 값 조작           | 별도 테이블의 행 추가·삭제              | `$push`, `$pull`, `$addToSet`, `arrayFilters` | M03, M05 |
| 필수 필드·자료형 검사      | `NOT NULL`, `CHECK`          | `$jsonSchema`                                 | M04      |
| 조회 속도 개선          | 인덱스                          | `createIndex()`, `explain()`                  | M04      |
| 그룹별 집계            | `GROUP BY`, `COUNT`, `AVG`   | `$group`, `$unwind`, `$bucket`                | M06      |
| 다른 데이터 연결         | `JOIN`                       | `$lookup`                                     | M03, M06 |
| 검색어 기반 찾기         | 이 과정에서는 다루지 않음               | 텍스트 인덱스 + `$text`                             | M07      |

---
## 9. 낯선 상황에 적용해보기

> **이 장의 목적**: 새로운 서비스에 포함/참조 판단 기준을 적용하고 근거를 설명한다.

**시나리오**: 동네 책방이 도서 대출 서비스를 시작합니다.

- 책에는 제목, 저자, 분야, 소장 위치 정보가 있습니다.
- 회원에는 이름, 연락처, 가입일 정보가 있습니다.
- 대출 기록에는 누가 어떤 책을 언제 빌리고 반납했는지 저장합니다.
- 책 한 권은 여러 번 대출될 수 있고, 회원 한 명은 여러 권을 빌릴 수 있습니다.

15분 동안 짝과 함께 아래를 정합니다.

1. `books`, `members`, `loans` 중 무엇을 별도 컬렉션으로 둘지 정합니다.
2. 각 결정에 대해 항상 함께 읽는가 / 독립적으로 필요한가 / 계속 늘어나는가 / 자주 수정되는가 중 어떤 기준이 결정적이었는지 설명합니다.
3. `books` 컬렉션 문서 하나를 JSON으로 적어 봅니다. 실행하지 않아도 됩니다.

---
## 10. 최종 마무리 확인

```javascript
db.getCollection('programs').countDocuments({});
db.getCollection('participants').countDocuments({});
db.getCollection('reservations').countDocuments({});
db.getCollection('programs').getIndexes();
db.getCollection('reservations').getIndexes();
db.getCollectionInfos({ name: 'programs' });
```

- [ ] 세 컬렉션이 각각 7건, 20건, 22건입니다.
- [ ] `R-903`은 삭제되었고 `S-003`의 정원은 원래 값입니다.
- [ ] 백업 파일을 만들고 `participants` 컬렉션을 복원했습니다.
- [ ] M07에서 만든 `description` 텍스트 인덱스가 남아 있습니다.
- [ ] `reservations` 인덱스와 `programs` 검증 규칙이 남아 있습니다.


---

## MongoDB Database Tools 설치하기

오늘 사용할 `mongoexport`, `mongoimport`, `mongodump`, `mongorestore`는 MongoDB Community Server와 별도로 설치하는 명령줄 도구입니다.

이 도구는 **M08에서만 사용**합니다. Playground에서 실행하는 MongoDB 명령이 아니라, PowerShell에서 실행합니다.

### 1. 설치 파일 내려받기

1. [MongoDB Database Tools 다운로드 페이지](https://www.mongodb.com/try/download/database-tools)를 엽니다.
2. 페이지를 아래로 내려 **`MongoDB Database Tools`** 영역을 찾습니다.  
   `MongoDB Community Server`나 `MongoDB Shell`을 내려받는 것이 아닙니다.
3. `Version`은 최신 `Stable` 버전을 선택합니다.
4. `Platform`에서 아래 항목을 선택합니다.

```text
Windows x64 (10+)
````

5. `Package`에서 아래 항목을 선택합니다.

```
msi
```

6. 선택 후 나타나는 **Download** 버튼을 누릅니다.

내려받을 파일 이름은 다음과 비슷합니다.

```
mongodb-database-tools-windows-x86_64-100.xx.x.msi
```

파일 이름에 아래 단어가 모두 들어 있는지 확인합니다.

```
mongodb-database-tools
windows
```

### 2. 설치하기

1. 내려받은 `mongodb-database-tools-...msi` 파일을 더블 클릭합니다.
2. 설치 화면에서 `Next`를 누릅니다.
3. 설치 위치는 바꾸지 않고 기본값으로 둡니다.
4. `Install`을 누른 뒤 설치가 끝날 때까지 기다립니다.
5. `Finish`를 눌러 설치를 마칩니다.

### 3. PATH에 도구 폴더 추가하기

PATH에 등록하면 어느 폴더에서든 `mongoexport`처럼 명령 이름만 입력해 실행할 수 있습니다.

1. Windows 검색창에 `환경 변수`를 입력합니다.
2. **시스템 환경 변수 편집**을 엽니다.
3. 아래쪽의 **환경 변수** 버튼을 누릅니다.
4. 위쪽 **사용자 변수** 영역에서 `Path`를 선택하고 **편집**을 누릅니다.
5. **새로 만들기**를 누릅니다.
6. Database Tools의 `bin` 폴더 경로를 입력합니다.

설치 위치를 바꾸지 않았다면, 보통 아래와 비슷한 경로입니다.

```
C:\Program Files\MongoDB\Tools\100\bin
```

단, 설치한 버전에 따라 `100` 뒤의 폴더 이름은 다를 수 있습니다. 파일 탐색기에서 다음 위치를 열어 `mongoexport.exe`가 들어 있는 `bin` 폴더를 찾고, **그 `bin` 폴더 경로**를 복사해 등록합니다.

```
C:\Program Files\MongoDB\Tools
```

7. `확인`을 눌러 모든 창을 닫습니다.

### 4. 설치 확인하기

이미 열어 둔 PowerShell이나 VS Code 터미널은 닫습니다. 새 PowerShell 창을 연 뒤 아래 명령을 실행합니다.

```
mongoexport --version
```

버전 번호가 표시되면 설치와 PATH 설정이 완료된 것입니다.

```
mongoexport version: 100.xx.x
```

아래와 같은 메시지가 나오면 PATH 등록이 되지 않았거나, 등록 후 새 터미널을 열지 않은 것입니다.

```
mongoexport : 'mongoexport' 용어가 cmdlet, 함수, 스크립트 파일 또는
실행할 수 있는 프로그램 이름으로 인식되지 않습니다.
```

이 경우에는 다음 순서로 확인합니다.

1. PowerShell 창을 모두 닫고 새로 열었는지 확인합니다.
2. PATH에 `bin` 폴더 자체를 등록했는지 확인합니다.
3. 등록한 폴더 안에 `mongoexport.exe` 파일이 있는지 확인합니다.

### 5. 오늘 백업 파일을 저장할 위치

**중요!!!** `mongoexport` 명령은 현재 PowerShell이 열려 있는 폴더에 백업 파일을 만듭니다. **중요!!!**

따라서 실습 폴더에서 빈 곳을 마우스 오른쪽 버튼으로 클릭한 뒤, **터미널에서 열기** 또는 **PowerShell에서 열기**를 선택합니다. 이후 `mongoexport`를 실행하면 `programs_backup.json`, `participants_backup.json` 파일이 이 실습 폴더에 저장됩니다.

`mongoexport`와 `mongoimport`는 PowerShell에서 실행합니다.  
`db.getCollection(...)`처럼 `db.`로 시작하는 명령은 VS Code Playground에서 실행합니다.