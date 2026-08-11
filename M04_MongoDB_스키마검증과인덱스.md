# M04. MongoDB 스키마 검증과 인덱스

> 선행 조건: M03 완료. `programs` 7건, `participants` 20건, `reservations` 22건.
> 실습 파일: `M04_실습.mongodb.js` (학생용), `M04_실습_강사용.mongodb.js` (강사용)

M01에서 MongoDB는 문서마다 필드 구성이 달라도 된다는 것을 확인했습니다. 오늘은 그 반대쪽을 봅니다. **자유로운 만큼, 이상한 데이터도 그대로 저장될 수 있다는 문제**와 그걸 막는 방법(`$jsonSchema`), 그리고 **조회 속도와 관련된 인덱스**를 다룹니다.

## 오늘 완성할 결과

- 검증 규칙이 없을 때 이상한 데이터가 그대로 저장되는 문제를 확인한다.
- `$jsonSchema`로 필수 필드·자료형·허용값(`enum`) 검증 규칙을 건다.
- `createIndex()`로 단일 필드·배열(멀티키)·조건부(partial) 인덱스를 만든다.
- `explain()`의 두 가지 모드로 조회 방식을 확인한다.
- 참가자·일정 조합이 중복되지 않도록 **고유 인덱스**를 건다.

---
## 1. 시작 전 확인

> **이 장의 목적**: M03까지 저장한 세 컬렉션의 건수를 확인하고 오늘 작업을 시작한다.

```javascript
use('culture_program_service');
db.getCollection('programs').countDocuments({});      // 7
db.getCollection('participants').countDocuments({});  // 20
db.getCollection('reservations').countDocuments({});   // 22
```

---
## 2. 자유로운 만큼 생기는 문제

> **이 장의 목적**: 검증 규칙이 없으면 어떤 이상한 데이터도 그대로 저장된다는 것을 직접 확인하고, 그래서 검증이 왜 필요한지 이해한다.

M01에서 `PG-001`은 있고 `PG-002`는 없는 필드(`instructor`)가 있어도 둘 다 정상이라고 배웠습니다. 이번엔 "정상적인 차이"가 아니라 "실수"인 경우를 봅니다.

```javascript
db.getCollection('programs').insertOne({
  programId: 'PG-900',
  programName: '검증 실습용 프로그램',
  fee: '오천원',
  isOnline: '아니오'
});
```

`category`가 아예 없고, `fee`는 숫자가 아니라 문자열이고, `isOnline`도 불리언이 아니라 문자열입니다. 실행해 봅니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-900' });
```

**오류 없이 그대로 저장됩니다.** RDB였다면 `NOT NULL`이나 `CHECK` 제약조건으로 막혔을 상황인데, MongoDB는 지금까지 아무 규칙도 걸지 않아서 다 통과됩니다.

```javascript
db.getCollection('programs').deleteOne({ programId: 'PG-900' });
```

확인합니다.

1. `fee: '오천원'`처럼 숫자여야 할 값이 문자열로 잘못 들어가면, 나중에 어떤 문제가 생길 수 있습니까? 

---
## 3. `$jsonSchema`로 검증 규칙 걸기

> **이 장의 목적**: 이미 있는 컬렉션에 필수 필드·자료형·허용값 검증 규칙을 걸고, 규칙을 어긴 저장이 실제로 막히는지 확인한다.

### 3-1. 검증 규칙 걸기

```javascript
db.runCommand({
  collMod: 'programs',
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['programId', 'programName', 'category', 'fee', 'isOnline'],
      properties: {
        programId: { bsonType: 'string' },
        programName: { bsonType: 'string' },
        category: { bsonType: 'string' },
        fee: { bsonType: 'number', minimum: 0 },
        isOnline: { bsonType: 'bool' }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
```

이 명령은 `programs` 컬렉션의 문서 저장 규칙을 추가하거나 변경합니다.

| 코드                                        | 의미                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `db.runCommand({...})`                    | MongoDB 서버에 관리 명령을 실행합니다.                                                |
| `collMod: 'programs'`                     | 이미 존재하는 `programs` 컬렉션의 설정을 수정합니다. `collMod`는 collection modify의 줄임말입니다. |
| `validator`                               | 문서가 저장·수정될 때 검사할 규칙입니다.                                                  |
| `$jsonSchema`                             | JSON Schema 형식으로 검증 규칙을 작성한다는 뜻입니다.                                      |
| `bsonType: 'object'`                      | 컬렉션에 저장되는 최상위 값은 하나의 문서, 즉 객체여야 한다는 뜻입니다.                                |
| `required: [...]`                         | 배열에 적은 필드는 반드시 문서 안에 있어야 합니다.                                            |
| `properties`                              | 각 필드별 자료형과 값 조건을 정의합니다.                                                  |
| `fee: { bsonType: 'number', minimum: 0 }` | `fee`는 숫자형이어야 하고 0 이상이어야 합니다.                                            |
| `validationLevel: 'strict'`               | 새 문서 저장뿐 아니라 기존 문서를 수정할 때도 검증합니다.                                        |
| `validationAction: 'error'`               | 규칙을 어기면 경고만 남기지 않고 저장·수정을 실패시킵니다.                                        |
### `bsonType`이란?

MongoDB 문서는 JSON처럼 보이지만, 실제 저장 형식은 **BSON(Binary JSON)** 입니다. BSON은 문자열·불리언·배열·객체뿐 아니라 `int`, `long`, `double`, `decimal`, 날짜 등 더 세분화된 자료형을 구분합니다.

`bsonType`은 “이 필드에 어떤 BSON 자료형을 허용할 것인가”를 지정하는 규칙입니다.

```
programId: { bsonType: 'string' }  // 문자열만 허용
isOnline: { bsonType: 'bool' }     // true 또는 false만 허용
fee: { bsonType: 'number' }        // 숫자 BSON 형식 전체 허용
```

여기서 `"number"`는 `int`, `long`, `double`, `decimal`을 모두 포함하는 숫자형 별칭입니다. 따라서 숫자를 어떤 BSON 숫자형으로 저장했는지에 따라 정상 값이 거부되는 일을 줄일 수 있습니다.

> `bsonType`은 값의 내용이 아니라 **저장된 자료형**을 검사합니다.  
> 따라서 `fee: '5000'`은 숫자처럼 보이지만 문자열이므로 `"number"` 규칙을 통과하지 못합니다.

> `required`는 필드가 **존재하는지**만 검사합니다.  
> 예를 들어 `category: ''`는 필드는 있으므로 현재 규칙을 통과합니다. 빈 문자열까지 막으려면 별도로 `minLength` 같은 규칙을 추가해야 합니다. 오늘은 자료형과 필수 필드 검증까지만 다룹니다.

>`collMod`는 **이미 있는 컬렉션의 설정을 수정하는 명령**입니다. 지금 `programs`에 이미 저장된 7건은 규칙을 추가하는 순간 자동으로 다시 검사하거나 삭제하지 않습니다. 따라서 규칙을 만족하지 않는 기존 문서가 있더라도 그대로 남아 있을 수 있습니다. 다만 현재처럼 `validationLevel: 'strict'`를 설정하면, 이후 새 문서를 저장할 때뿐 아니라 기존 문서를 수정할 때도 새 규칙을 검사합니다. 컬렉션을 처음 만드는 시점이라면 다음처럼 `db.createCollection()`으로 컬렉션을 만들면서 검증 규칙을 함께 지정할 수도 있습니다. 

```javascript 
db.createCollection('컬렉션이름', { validator: { // 검증 규칙 } });
```

> `fee`의 자료형을 `'int'` 하나가 아니라 `['int', 'double']` **두 개**로 허용한 이유가 있습니다. VS Code Playground나 `mongosh`에서 `fee: 5000`처럼 숫자를 그냥 입력하면, MongoDB는 기본적으로 이걸 `double`로 저장합니다. `NumberInt(5000)`처럼 따로 지정하지 않는 한 `int`가 되는 경우는 드뭅니다. `'int'`만 허용했다면, 지금까지 입력해온 요금 값들이 전부 검증에 걸렸을 것입니다.

### 3-2. 규칙 위반 확인하기

2장에서 실행했던 것과 같은 코드를 다시 실행해 봅니다.

```javascript
db.getCollection('programs').insertOne({
  programId: 'PG-900',
  programName: '검증 실습용 프로그램',
  fee: '오천원',
  isOnline: '아니오'
});
```

이번에는 `Document failed validation` 오류가 나야 합니다. `category`가 없고 `fee`, `isOnline`의 자료형이 규칙과 다르기 때문입니다.

### 3-3. 규칙을 지키는 저장

```javascript
db.getCollection('programs').insertOne({
  programId: 'PG-900',
  programName: '검증 실습용 프로그램',
  category: '테스트',
  fee: 5000,
  isOnline: false
});
```

이번에는 규칙을 모두 지켰으므로 정상 저장됩니다. 확인 후 정리합니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-900' });
db.getCollection('programs').deleteOne({ programId: 'PG-900' });
```

### 3-4. 기존 문서로 수정 시도해보기

`PG-001`의 `fee`를 문자열로 바꿔봅니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-001' },
  { $set: { fee: '만오천원' } }
);
```

`validationLevel: 'strict'`이므로 이 수정도 막혀야 합니다. 오류를 확인하고, `PG-001`의 `fee`가 그대로 `15000`인지 조회로 확인합니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-001' }, { _id: 0, fee: 1 });
```

### 3-5. 특정 값만 허용하기: `enum` [필수]

RDB에서 `registrations` 테이블을 만들 때, `CHECK (registration_status IN ('신청', '취소'))`로 상태값을 제한했습니다. `reservations` 컬렉션에는 아직 이런 제한이 없습니다.

지금까지는 규칙이 없어서, 예를 들어 `status: '취소함'`처럼 오타가 나도 그대로 저장됩니다. `enum`으로 허용할 값을 정합니다.

```javascript
db.runCommand({
  collMod: 'reservations',
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['reservationId', 'participantId', 'programId', 'scheduleId', 'status'],
      properties: {
        status: {
          enum: ['신청', '취소'],
          description: "'status'는 '신청' 또는 '취소'만 허용합니다."
        }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
```

| 항목 | 뜻 |
|---|---|
| `enum` | 나열한 값 중 하나만 허용합니다. RDB의 `CHECK (... IN (...))`과 같은 역할입니다. |
| `description` | 이 규칙이 무엇을 위한 것인지 사람이 읽을 설명입니다. 검증 실패 오류 메시지에도 함께 표시되어, 왜 막혔는지 더 쉽게 알 수 있습니다. |

`status: '취소함'`으로 저장을 시도해 확인합니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-902',
  participantId: 'P-001',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-21 09:00',
  status: '취소함'
});
```

`Document failed validation` 오류가 나야 합니다.

> **주의**: `additionalProperties: false`라는 옵션을 쓰면, `properties`에 나열하지 않은 필드가 있는 문서를 아예 거부할 수도 있습니다. 다만 지금 `programs`의 검증 규칙에는 `organizer`, `tags`, `schedules` 같은 필드가 `properties`에 안 적혀 있습니다. 이 상태에서 `additionalProperties: false`를 켜면 **이미 저장된 정상 문서들까지 검증에 걸려버립니다.** 스키마에 있는 필드를 빠짐없이 다 적어둔 뒤에만 안전하게 쓸 수 있는 옵션이라, 오늘은 실행하지 않고 이런 옵션이 있다는 것만 알아 둡니다.

#### 확인합니다.

1. `enum`과 M03에서 배운 `$in`은 어떤 점이 다릅니까? 

---
## 4. 조회 방식 들여다보기: `explain()` [필수]

> **이 장의 목적**: 인덱스를 만들기 전, `explain()`의 두 가지 모드로 지금 조회가 어떤 방식으로 이뤄지는지 먼저 확인한다.

### 4-1. 실행까지 해보는 모드: `executionStats`

`P-004`가 신청한 예약을 찾습니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' });
```

이 조회가 내부적으로 어떻게 처리됐는지 `explain()`으로 봅니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' }).explain('executionStats');
```

결과에서 아래 두 값을 확인합니다.

| 필드 | 뜻 |
|---|---|
| `executionStats.totalDocsExamined` | 조회를 위해 실제로 훑어본 문서 수 |
| `executionStats.executionStages.stage` | 조회 방식. `COLLSCAN`(전체 훑기) 또는 `IXSCAN`(인덱스 이용) |

지금은 `totalDocsExamined: 22`, `stage: 'COLLSCAN'`이어야 합니다. 원하는 결과는 1건뿐인데, 22건을 전부 훑어본 뒤 그중 1건을 골라낸 것입니다.

> 지금 데이터는 22건뿐이라 체감되는 속도 차이는 없습니다. 하지만 문서가 수만~수십만 건이 되면, 매번 전체를 훑는 것과 인덱스로 바로 찾아가는 것의 차이가 실제 속도 차이로 나타납니다. 오늘은 그 원리를 `totalDocsExamined` 숫자로 확인합니다.

확인합니다.

1. `totalDocsExamined`와 `nReturned`(반환된 문서 수)가 다르다는 것은 무엇을 뜻합니까?
2. `find({ participantId: 'P-004' })`는 정확히 `'P-004'`와 일치하는 값만 찾습니다. 만약 데이터가 실수로 `'p-004'`(소문자)로 저장되어 있었다면, 이 조회로 찾아졌을까요?

### 4-2. 실행 없이 계획만 보는 기본 모드

`explain()`을 인자 없이 실행하면, **실제로 조회를 실행하지 않고** MongoDB가 어떤 방식을 쓸 계획인지만 보여줍니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' }).explain();
```

결과에 `executionStats`가 없고, `queryPlanner` 정보(어떤 방식을 쓸 계획인지)만 있습니다. 실제로 몇 건을 훑었는지(`totalDocsExamined`)는 이 모드로 알 수 없습니다.

> 문서가 아주 많아서 조회 자체에 시간이 오래 걸리는 상황이라면, 일단 "계획만" 빠르게 확인하고 싶을 때 이 기본 모드가 유용합니다. 오늘 우리 데이터는 작아서 두 모드의 실행 속도 차이는 못 느끼지만, 모드 자체가 다르다는 것은 알아 둡니다.

확인합니다.

1. 데이터가 매우 많아서 조회 자체가 오래 걸릴 것 같은 상황이라면, 두 모드 중 어느 것을 먼저 써보는 게 안전할까요? 그 이유는 무엇입니까?

---
## 5. 인덱스 만들기: `createIndex()` [필수]

> **이 장의 목적**: 단일 필드 인덱스와, 배열 필드에 거는 멀티키 인덱스를 만들고 차이를 확인한다.

### 5-1. 단일 필드 인덱스

```javascript
db.getCollection('reservations').createIndex({ participantId: 1 });
```

`{ participantId: 1 }`은 `participantId` 값을 오름차순으로 정리한 인덱스를 만들라는 뜻입니다. (`-1`이면 내림차순이지만, 단일 필드 인덱스는 방향과 무관하게 똑같이 활용됩니다.)

이제 4장과 같은 조회를 다시 `explain()`으로 확인합니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' }).explain('executionStats');
```

이번에는 `totalDocsExamined: 1`, `stage: 'IXSCAN'`이어야 합니다. 22건을 다 훑지 않고, 인덱스로 `P-004`의 위치를 바로 찾아간 것입니다.

확인합니다.

1. 인덱스를 걸었다고 해서 `reservations`의 문서 수가 22건에서 줄어드는 건 아닙니다. 그런데도 조회가 훨씬 적은 문서만 훑고 끝났습니다. 책의 "찾아보기(색인)"에 비유해서, 인덱스가 왜 이런 효과를 내는지 설명해 봅니다.
2. 인덱스를 걸었다고 해서 `nReturned`(결과로 반환되는 문서 수)도 달라집니까?

### 5-2. 배열 필드에 인덱스 걸기: 멀티키 인덱스 [필수]

`programs`의 `tags`는 배열입니다. 배열 필드에 인덱스를 걸면 어떻게 될까요?

```javascript
db.getCollection('programs').createIndex({ tags: 1 });
```

```javascript
db.getCollection('programs').getIndexes();
```

결과에서 방금 만든 인덱스를 확인합니다. 배열 필드에 인덱스를 걸면 MongoDB가 **자동으로 멀티키 인덱스**로 만듭니다. 따로 "이건 배열이니 멀티키로 만들어줘"라고 지정할 필요가 없습니다.

> 멀티키 인덱스는 배열 안의 원소 하나하나를 각각 인덱스 항목으로 저장합니다. 예를 들어 `PG-001`의 `tags`가 `['공예', '초급', '주말']`이면, `'공예'`, `'초급'`, `'주말'` 각각에 대해 `PG-001`을 가리키는 항목이 만들어집니다. 그래서 `find({ tags: '주말' })`처럼 배열 안의 값 하나로 찾는 조회도 인덱스를 활용할 수 있습니다.

`find({ tags: '주말' })`(M03 3-1에서 실습)를 다시 `explain()`으로 확인합니다.

```javascript
db.getCollection('programs').find({ tags: '주말' }).explain('executionStats');
```

`stage: 'IXSCAN'`인지 확인합니다.

확인합니다.

1. `tags` 배열에 값이 3개 들어 있는 프로그램 하나는, 멀티키 인덱스 안에 몇 개의 항목으로 나타날까요?

---
## 6. 중복을 막는 인덱스: 고유 인덱스 [필수]

> **이 장의 목적**: RDB의 `UNIQUE (participant_id, schedule_id)`와 같은 역할을 MongoDB의 고유 인덱스로 만든다.

RDB의 `registrations` 테이블에는 `UNIQUE (participant_id, schedule_id)`가 있었습니다. 같은 참가자가 같은 일정에 두 번 신청하는 것을 막는 규칙이었습니다. `reservations` 컬렉션에는 지금까지 이런 규칙이 없습니다.

### 6-1. 규칙 없이 중복 저장되는지 확인 [필수]

`R-001`은 이미 `P-004`가 `S-001`에 신청한 기록입니다. 같은 조합으로 하나 더 저장해 봅니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-900',
  participantId: 'P-004',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-20 10:00',
  status: '신청'
});
```

지금까지는 규칙이 없어서 **그대로 저장됩니다.**

```javascript
db.getCollection('reservations').deleteOne({ reservationId: 'R-900' });
```

### 6-2. 고유 인덱스 만들기 [필수]

```javascript
db.getCollection('reservations').createIndex(
  { participantId: 1, scheduleId: 1 },
  { unique: true }
);
```

두 필드를 묶은 인덱스에 `unique: true`를 주면, 이 두 값의 **조합**이 중복되지 않게 막습니다. RDB의 `UNIQUE (participant_id, schedule_id)`와 정확히 같은 역할입니다.

### 6-3. 다시 중복 저장 시도 [필수]

6-1과 같은 코드를 다시 실행합니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-900',
  participantId: 'P-004',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-20 10:00',
  status: '신청'
});
```

이번에는 `E11000 duplicate key error` 오류가 나야 합니다. `participantId`와 `scheduleId` 조합이 `R-001`과 같기 때문입니다.

확인합니다.

1. `reservationId`는 `R-001`과 `R-900`으로 서로 다른데도 왜 저장이 막혔습니까?
2. RDB의 `UNIQUE (participant_id, schedule_id)`를 만들 때도, 이미 저장된 데이터 중에 그 조합이 중복된 게 있었다면 어떻게 됐을지 예상해 봅니다. (오늘 6-2를 실행할 때 오류가 나지 않았다는 것은 무엇을 뜻합니까?)

### 6-4. 조건에 맞는 문서만 인덱싱하기: Partial index [필수]

지금까지 만든 인덱스는 컬렉션의 **모든 문서**를 대상으로 합니다. 그런데 운영자가 자주 조회하는 건 대부분 `status: '신청'`인 예약이고, `'취소'`된 예약은 자주 안 찾는다고 해봅니다. 취소된 건까지 포함해서 인덱싱하면 인덱스 크기만 불필요하게 커집니다.

```javascript
db.getCollection('reservations').createIndex(
  { participantId: 1 },
  { partialFilterExpression: { status: '신청' }, name: 'idx_participant_active' }
);
```

| 항목 | 뜻 |
|---|---|
| `partialFilterExpression` | 이 조건을 만족하는 문서만 인덱스에 포함합니다. |

`P-019`는 `취소` 1건(`R-003`)과 `신청` 1건(`R-011`)이 있습니다. 조건에 `status: '신청'`을 포함해서 조회하면 이 partial index를 활용합니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-019', status: '신청' }).explain('executionStats');
```

`stage: 'IXSCAN'`이고 `idx_participant_active` 인덱스를 쓰는지 확인합니다.

> **주의**: partial index는 **조회 조건에 `partialFilterExpression`과 같은 조건(오늘은 `status: '신청'`)이 포함되어 있을 때만** 사용됩니다. `status` 조건 없이 `find({ participantId: 'P-019' })`만 조회하면, 취소된 예약도 결과에 있어야 하므로 이 인덱스를 쓸 수 없고 전체를 훑습니다.

> 예전에는 "필드가 존재하는 문서만 인덱싱"하는 sparse index를 이런 용도로 많이 썼습니다. 지금은 더 다양한 조건을 쓸 수 있는 **partial index가 sparse index보다 권장되는 방식**입니다.

> 시간이 지나면 자동으로 문서를 지워버리는 TTL(Time-To-Live) 인덱스도 있습니다. 세션 기록이나 로그처럼 "일정 시간 지나면 필요 없어지는 데이터"에 씁니다. 우리 프로그램·예약 데이터는 시간이 지나도 지워지면 안 되는 기록이라 오늘은 다루지 않습니다.

확인합니다.

1. 만약 이 partial index에 `unique: true`까지 함께 걸었다면, 같은 참가자가 같은 일정에 `'취소'` 상태로 여러 번 기록을 남기는 것도 막을 수 있을까요? (힌트: partial index의 조건에 포함되지 않는 문서에는 그 인덱스의 규칙이 적용되지 않습니다)

---
## 7. 오늘 정리 [필수]

> **이 장의 목적**: 스키마 검증과 인덱스가 각각 무엇을 위한 것인지, RDB의 어떤 개념과 대응하는지 정리한다.

| 목적 | RDB | MongoDB(오늘 배운 것) |
|---|---|---|
| 필수 필드·자료형 검사 | `NOT NULL`, 열의 자료형, `CHECK` | `$jsonSchema` (`required`, `bsonType`) |
| 특정 값만 허용 | `CHECK (col IN (...))` | `$jsonSchema`의 `enum` |
| 두 값 조합의 중복 방지 | `UNIQUE (col1, col2)` | 고유 인덱스 `createIndex({...}, {unique:true})` |
| 조회 속도 개선 | 인덱스(RDB에도 있지만 이 과정에서는 다루지 않음) | `createIndex()` |
| 배열 필드 인덱싱 | (RDB에는 배열 열이 없어 해당 개념 자체가 없음) | 멀티키 인덱스(자동 적용) |
| 조건에 맞는 문서만 인덱싱 | (RDB에도 조건부 인덱스가 있으나 이 과정에서는 다루지 않음) | Partial index |
| 조회 방식 확인 | (RDB에도 `EXPLAIN QUERY PLAN`이 있음, 이 과정에서는 다루지 않음) | `explain()` (기본 모드 / `'executionStats'`) |

확인합니다.

1. RDB는 테이블을 만들 때부터 `CHECK`, `UNIQUE`를 함께 정의했습니다. MongoDB는 오늘처럼 컬렉션을 만든 뒤에 나중에 규칙을 추가했습니다. 이 차이가 실무에서 어떤 상황에 유리하거나 불리할 수 있을지 생각해 봅니다.
2. 스키마 검증(3장)과 고유 인덱스(6장)는 둘 다 "이상한 데이터를 막는다"는 점에서 비슷해 보입니다. 각각 정확히 무엇을 막습니까?

---
## 8. 마무리 확인 [필수]

> **이 장의 목적**: 오늘 건 검증 규칙과 인덱스가 정상 동작하는지, 컬렉션 건수가 원래대로인지 최종 점검한다.

```javascript
db.getCollection('programs').countDocuments({});       // 7
db.getCollection('reservations').countDocuments({});    // 22
db.getCollection('programs').getIndexes();
db.getCollection('reservations').getIndexes();
```

- [ ] `programs`는 7건, `PG-900`은 남아있지 않습니다.
- [ ] `reservations`는 22건, `R-900`, `R-902`는 남아있지 않습니다.
- [ ] `programs`에 `$jsonSchema` 검증 규칙이 걸려 있고, 규칙을 어긴 저장·수정이 막힙니다.
- [ ] `reservations`에도 `status`를 `enum`으로 제한하는 검증 규칙이 걸려 있습니다.
- [ ] `programs`에 `tags` 멀티키 인덱스가 있습니다.
- [ ] `reservations`에 `participantId` 단일 인덱스, `participantId+scheduleId` 고유 인덱스, `idx_participant_active` partial index가 있습니다(`getIndexes()`로 확인).

오늘 작업한 Playground 파일을 저장합니다. 다음 자료(M05)에서는 배열 안의 특정 원소만 조건부로 수정하는 `arrayFilters`, 배열에 값을 추가·삭제하는 `$push`/`$pull`, 여러 쓰기 작업을 한 번에 묶는 `bulkWrite`를 다룹니다.
