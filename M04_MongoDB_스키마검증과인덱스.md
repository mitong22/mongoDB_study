# M04. MongoDB 스키마 검증과 인덱스

> 선행 조건: M03 완료. `programs` 7건, `participants` 20건, `reservations` 22건.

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

M01에서 `PG-007`은 있고 `PG-001`은 없는 필드(`instructor`)가 있어도 둘 다 정상이라고 배웠습니다. 이번엔 "정상적인 차이"가 아니라 "실수"인 경우를 봅니다.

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

이 명령은 `programs` **컬렉션의 문서 저장 규칙을 추가하거나 변경**합니다.

| 코드                                        | 의미                                                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `db.runCommand({...})`                    | MongoDB 서버에 관리 명령을 실행합니다.                                                                                                                        |
| `collMod: 'programs'`                     | 이미 존재하는 `programs` 컬렉션의 설정을 수정합니다. `collMod`는 collection modify의 줄임말입니다.                                                                         |
| `validator`                               | 문서가 저장·수정될 때 검사할 규칙입니다.                                                                                                                          |
| `$jsonSchema`                             | JSON Schema 형식으로 검증 규칙을 작성한다는 뜻입니다.                                                                                                              |
| `bsonType: 'object'`                      | 컬렉션에 저장되는 최상위 값은 하나의 문서, 즉 객체여야 한다는 뜻입니다.                                                                                                        |
| `required: [...]`                         | 배열에 적은 필드는 반드시 문서 안에 있어야 합니다.                                                                                                                    |
| `properties`                              | 각 필드별 자료형과 값 조건을 정의합니다.                                                                                                                          |
| `fee: { bsonType: 'number', minimum: 0 }` | `fee`는 숫자형이어야 하고 0 이상이어야 합니다.                                                                                                                    |
| `validationLevel: 'strict'`               | `'strict'`(기본값) - 모든 새로운 문서 삽입(insert)과 기존 문서 업데이트(update)에 검증 규칙을 무조건 적용합니다.<br>`'moderate'` - 새 문서 삽입과 이미 규칙을 만족하는(valid) 기존 문서의 업데이트에는 규칙을 적용 |
| `validationAction: 'error'`               | 규칙을 어기면 저장·수정을 실패<br>`'warn'`- 로그만 남기고 허용                                                                                                        |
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

### 3-5. 특정 값만 허용하기: `enum`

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

| 항목            | 뜻                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `enum`        | 나열한 값 중 하나만 허용합니다. RDB의 `CHECK (... IN (...))`과 같은 역할입니다.                                                                   |
| `description` | 이 규칙이 무엇을 위한 것인지 사람이 읽을 설명입니다. 검증 동작에는 영향을 주지 않습니다. MongoDB의 상세 오류 정보에는 포함될 수 있지만, VS Code 등 실행 도구의 오류 화면에는 표시되지 않을 수 있습니다. |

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

#### 확인합니다.

1. `enum`과 M03에서 배운 `$in`은 어떤 점이 다릅니까? 

## 3-6. 문서 형식 검증의 범위: 다른 컬렉션의 존재 여부는 확인하지 못합니다 

`$jsonSchema`는 한 문서 안에 필수 필드가 있는지, 자료형이 맞는지, 허용값인지 검사합니다. **하지만 다른 컬렉션에 연결 대상이 실제로 존재하는지는 확인하지 못합니다.**

예를 들어 아래 문서는 필수 필드와 `status` 값이 모두 맞습니다. 하지만 **`participantId: 'P-999'`와 `scheduleId: 'S-999'`는 실제로 존재하지 않는 값**입니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-903',
  participantId: 'P-999',
  programId: 'PG-001',
  scheduleId: 'S-999',
  appliedAt: '2026-08-21 10:00',
  status: '신청'
});
```

이번에는 **오류 없이 저장**됩니다. `reservations` 문서 자체의 형식은 규칙을 지켰기 때문입니다.

```javascript
db.getCollection('reservations').find(
  { reservationId: 'R-903' },
  { _id: 0, reservationId: 1, participantId: 1, scheduleId: 1, status: 1 }
);
```

확인한 뒤 실습 문서를 삭제합니다.

```javascript
db.getCollection('reservations').deleteOne({ reservationId: 'R-903' });
```

`$jsonSchema`는 문서 내부 규칙을 검사하지만, `participants`나 일정 정보에 실제로 존재하는지까지 자동으로 확인하지는 않습니다. **이런 연결 규칙은 애플리케이션에서 확인하거나, 데이터 입력 절차를 별도로 설계**해야 합니다.

#### 확인합니다.

1. `R-903`이 검증을 통과한 이유는 무엇입니까?
2. 이처럼 존재하지 않는 참가자나 일 일정을 참조하는 예약이 쌓이면, 나중에 어떤 조회 결과가 부정확해질 수 있습니까?

---
## 4. 조회 방식 들여다보기: `explain()` 

> **이 장의 목적**: 인덱스를 만들기 전, `explain()`의 두 가지 모드로 지금 조회가 어떤 방식으로 이뤄지는지 먼저 확인합니다. 

같은 조회 결과가 나오더라도, MongoDB가 그 결과를 **찾는 방식은 다를 수 있습니다.**

- **`COLLSCAN`**: 컬렉션의 문서를 **처음부터 끝까지** 확인합니다. 
- **`IXSCAN`**: **인덱스를 이용**해 조건에 맞는 문서를 찾습니다. 

문서 수가 적을 때는 두 방식의 차이가 거의 느껴지지 않습니다. 하지만 데이터가 많아지면, 자주 사용하는 조건을 매번 전체 문서에서 찾는 것은 부담이 될 수 있습니다. 

`explain()`은 조회 결과 자체가 아니라, MongoDB가 **그 결과를 어떤 방식으로 찾았는지 확인**하는 명령입니다. 인덱스를 만든 뒤에는 같은 조회를 다시 확인하여, 만든 인덱스가 실제로 사용되는지도 점검할 수 있습니다.

### 4-1. 실행까지 해보는 모드: `executionStats`

`P-004`가 신청한 예약을 찾습니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' });
```

이 조회가 내부적으로 어떻게 처리됐는지 `explain()`으로 봅니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' }).explain('executionStats');
```

결과에서 아래 값을 확인합니다.

| 필드                                     | 뜻                                                       |
| -------------------------------------- | ------------------------------------------------------- |
| `executionStats.totalDocsExamined`     | 조회를 위해 실제로 확인한 문서 수입니다.                                 |
| `executionStats.nReturned`             | 조건에 맞아 최종적으로 반환한 문서 수입니다.                               |
| `executionStats.executionStages.stage` | 조회 방식입니다. `COLLSCAN`은 전체 문서 확인, `IXSCAN`은 인덱스 이용을 뜻합니다. |

지금은 `totalDocsExamined: 22`, `stage: 'COLLSCAN'`이어야 합니다. 원하는 결과는 1건뿐인데, 22건을 전부 훑어본 뒤 그중 1건을 골라낸 것입니다.

> 지금 데이터는 22건뿐이라 체감되는 속도 차이는 없습니다. 하지만 문서가 수만~수십만 건이 되면, 매번 전체를 훑는 것과 인덱스로 바로 찾아가는 것의 차이가 실제 속도 차이로 나타납니다. 오늘은 그 원리를 `totalDocsExamined` 숫자로 확인합니다.

확인합니다.

1. `totalDocsExamined`와 `nReturned`(반환된 문서 수)가 다르다는 것은 무엇을 뜻합니까?

### 4-2. 실행 없이 계획만 보는 기본 모드

`explain()`을 인자 없이 실행하면, **실제로 조회를 실행하지 않고** MongoDB가 어떤 방식을 쓸 계획인지만 보여줍니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' }).explain();
```

결과에 `executionStats`가 없고, `queryPlanner` 정보(어떤 방식을 쓸 계획인지)만 있습니다. 실제로 몇 건을 훑었는지(`totalDocsExamined`)는 이 모드로 알 수 없습니다.

> 문서가 아주 많아서 조회 자체에 시간이 오래 걸리는 상황이라면, 일단 "계획만" 빠르게 확인하고 싶을 때 이 기본 모드가 유용합니다. 오늘 우리 데이터는 작아서 두 모드의 실행 속도 차이는 못 느끼지만, 모드 자체가 다르다는 것은 알아 둡니다.

---
## 5. 인덱스 만들기: `createIndex()`

> **이 장의 목적**: 자주 사용하는 조회 조건에 인덱스를 만들고, MongoDB가 전체 문서를 확인하던 조회를 더 효율적으로 처리할 수 있게 합니다.

4장에서 `P-004`의 예약을 찾을 때 MongoDB는 `reservations` 컬렉션의 문서를 처음부터 확인했습니다. 이 방식은 `COLLSCAN`이라고 합니다.

지금은 문서 수가 적어도, 예약 데이터가 계속 쌓인다면 특정 참가자의 예약 내역이나 특정 일정의 신청 현황을 찾을 때마다 많은 문서를 확인해야 합니다.

인덱스는 책의 **찾아보기**와 비슷합니다. 책 전체를 처음부터 읽지 않고도 원하는 주제의 페이지를 빠르게 찾을 수 있듯이, MongoDB도 인덱스를 이용하면 조회 조건에 맞는 문서를 먼저 찾을 수 있습니다.

다만 **모든 필드에 인덱스를 만들 필요는 없습니다.** 인덱스도 데이터를 추가·수정할 때 함께 관리해야 하므로, 보통은 다음과 같은 필드에 우선 만듭니다.

- **자주 조회 조건으로 사용하는 필드**
- **다른 컬렉션과 연결할 때 자주 사용하는 필드**
- **중복되면 안 되는 값을 확인해야 하는 필드**

이제 `participantId`에 인덱스를 만들고, 4장에서 확인한 같은 조회가 `COLLSCAN`에서 `IXSCAN`으로 바뀌는지 확인합니다.

### 5-1. 단일 필드 인덱스

```javascript
db.getCollection('reservations').createIndex({ participantId: 1 });
```

`{ participantId: 1 }`은 `participantId` 필드에 인덱스를 만듭니다. `1`은 값을 오름차순으로 정리한다는 뜻입니다.

이제 4장과 같은 조회를 다시 `explain()`으로 확인합니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-004' }).explain('executionStats');
```

이번에는 `totalDocsExamined`가 1로 줄어드는지 확인합니다. `IXSCAN` 단계를 확인합니다.

## 5-1-1. 조회 조건을 보고 인덱스 우선순위 정하기 [반복·응용]

이제 인덱스를 무조건 많이 만드는 대신, 어떤 조회에 먼저 필요한지 판단해 봅니다.

운영 화면에서 아래 두 조회를 자주 사용한다고 가정합니다.

```javascript
// A. 특정 참가자의 모든 예약 조회
db.getCollection('reservations').find({ participantId: 'P-004' });

// B. 신청 상태인 특정 참가자의 예약 조회
db.getCollection('reservations').find({
  participantId: 'P-019',
  status: '신청'
});
```

현재는 `participantId` 단일 인덱스만 있습니다. 다음 두 조회의 실행 결과에서 아래 값을 기록합니다.

- 실제 선택된 인덱스 이름: `participantId_1`
- `nReturned`: 최종적으로 반환된 문서 수
- `totalDocsExamined`: 조건을 확인하기 위해 실제로 확인한 문서 수

| 조회                           | 실제 선택 인덱스 | `nReturned` | `totalDocsExamined` |
| ---------------------------- | --------- | ----------: | ------------------: |
| `P-004`의 예약 조회               |           |             |                     |
| `P-019`이면서 상태가 `'신청'`인 예약 조회 |           |             |                     |

두 번째 조회에서는 `participantId` 인덱스를 이용해 `P-019`의 예약 문서를 먼저 찾습니다. 그러나 `status`에는 아직 인덱스가 없으므로, 찾은 문서들의 상태를 추가로 확인해야 합니다.

```javascript
db.getCollection('reservations')
  .find({ participantId: 'P-004' })
  .explain('executionStats');

db.getCollection('reservations')
  .find({ participantId: 'P-019', status: '신청' })
  .explain('executionStats');
```

> 인덱스는 많이 만들수록 항상 좋은 것이 아닙니다. 인덱스도 저장 공간을 사용하고, 문서를 추가·수정·삭제할 때 함께 갱신해야 합니다. 따라서 자주 실행하고, 많은 문서를 줄일 수 있는 조회부터 우선순위를 정합니다.

#### 확인합니다.

1. A와 B 중 현재 인덱스로 더 직접적으로 지원되는 조회는 어느 것입니까?

### 5-2. 배열 필드 검색을 위한 인덱스: 멀티키 인덱스 

`programs`의 `tags`는 배열입니다. 배열 필드에 인덱스를 걸면 어떻게 될까요?

```javascript
db.getCollection('programs').createIndex({ tags: 1 });
```

```javascript
db.getCollection('programs').getIndexes();
```

결과에서 방금 만든 `tags_1` 인덱스가 생성되었는지 확인합니다. 배열 필드에 인덱스를 걸면 MongoDB가 **자동으로 멀티키 인덱스**로 만듭니다. 따로 "이건 배열이니 멀티키로 만들어줘"라고 지정할 필요가 없습니다.

> 멀티키 인덱스는 배열 안의 원소 하나하나를 각각 인덱스 항목으로 저장합니다. 예를 들어 `PG-001`의 `tags`가 `['공예', '초급', '주말']`이면, `'공예'`, `'초급'`, `'주말'` 각각에 대해 `PG-001`을 가리키는 항목이 만들어집니다. 그래서 `find({ tags: '주말' })`처럼 배열 안의 값 하나로 찾는 조회도 인덱스를 활용할 수 있습니다.

```javascript
db.getCollection('programs').find({ tags: '주말' }).explain('executionStats');
```

실행 계획에서 `IXSCAN` 단계와 `isMultiKey: true`인지 확인합니다.


---
## 6. 중복을 막는 인덱스: 고유 인덱스

> **이 장의 목적**: RDB의 `UNIQUE (participant_id, schedule_id)`와 같은 역할을 MongoDB의 고유 인덱스로 만든다.

RDB의 `registrations` 테이블에는 `UNIQUE (participant_id, schedule_id)`가 있었습니다. 같은 참가자가 같은 일정에 두 번 신청하는 것을 막는 규칙이었습니다. `reservations` 컬렉션에는 지금까지 이런 규칙이 없습니다.

### 6-1. 규칙 없이 중복 저장되는지 확인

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

### 6-2. 고유 인덱스 만들기

```javascript
db.getCollection('reservations').createIndex(
  { participantId: 1, scheduleId: 1 },
  { unique: true }
);
```

두 필드를 묶은 인덱스에 `unique: true`를 주면, 이 두 값의 **조합**이 중복되지 않게 막습니다. RDB의 `UNIQUE (participant_id, schedule_id)`와 정확히 같은 역할입니다.

### 6-3. 다시 중복 저장 시도 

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

### 6-4. 조건에 맞는 문서만 인덱싱하기: Partial index

지금까지 만든 인덱스는 컬렉션의 **모든 문서**를 대상으로 합니다. 그런데 운영자가 **자주 조회하는 건 대부분 `status: '신청'`인 예약이고, `'취소'`된 예약은 자주 안 찾는다**고 해봅니다. 취소된 건까지 포함해서 인덱싱하면 인덱스 크기만 불필요하게 커집니다.

```javascript
db.getCollection('reservations').createIndex(
  { participantId: 1 },
  { partialFilterExpression: { status: '신청' }, name: 'idx_participant_active' }
);
```

- `{ participantId: 1 }`: `participantId` 필드에 오름차순 인덱스를 만듭니다. 
- `partialFilterExpression: { status: '신청' }`: `status`가 `'신청'`인 문서만 인덱스에 포함합니다. 
- `name: 'idx_participant_active'`: 이 인덱스의 관리용 이름을 직접 지정합니다. 이름을 지정하지 않으면 MongoDB가 `participantId_1`처럼 기본 이름을 자동으로 붙입니다.

`P-019`는 `취소` 1건(`R-003`)과 `신청` 1건(`R-011`)이 있습니다. 조회 조건에 `status: '신청'`을 포함하면 이 partial index를 사용할 수 있습니다. 실제로 어떤 인덱스를 선택했는지는 `explain()` 결과의 인덱스 이름으로 확인합니다.

```javascript
db.getCollection('reservations').find({ participantId: 'P-019', status: '신청' }).explain('executionStats');
```

partial index는 `status: '신청'`인 예약만 저장한 인덱스입니다. 따라서 아래처럼 “신청 예약만 찾기”처럼 `status: '신청'` 조건이 있는 조회에 사용할 수 있습니다. 반대로 참가자의 신청·취소 예약을 모두 찾아야 하는 조회(`find({ participantId: 'P-019' })`)에는 사용할 수 없습니다. partial index 안에는 취소 예약이 없기 때문입니다.

```javascript 
db.getCollection('reservations') .find({ participantId: 'P-019', status: '신청' });
```

## 6-5. 업무 규칙이 바뀌면 검증 규칙도 함께 바꿉니다 [확장 실습·개인 미션]

운영 중 예약 상태에 `'대기'`를 추가해야 한다는 요구가 생겼다고 가정합니다.

현재 `reservations` 컬렉션의 `status`는 `'신청'`, `'취소'`만 허용합니다. 먼저 `'대기'` 상태의 예약을 저장해 봅니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-904',
  participantId: 'P-001',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-21 11:00',
  status: '대기'
});
````

현재 규칙에서는 다음과 비슷한 오류가 발생합니다.

```
MongoServerError: Document failed validation
```

`'대기'`는 현재 허용 목록에 없기 때문입니다. 업무에서 허용하는 상태가 바뀌었다면, 데이터를 저장하는 코드뿐 아니라 컬렉션의 검증 규칙도 함께 바꿔야 합니다.

### 1. `'대기'` 상태를 허용하도록 규칙을 수정합니다.

아래 명령을 실행합니다.

```javascript
db.runCommand({
  collMod: 'reservations',
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'reservationId',
        'participantId',
        'programId',
        'scheduleId',
        'status'
      ],
      properties: {
        status: {
          enum: ['신청', '취소', '대기'],
          description: "'status'는 '신청', '취소', '대기'만 허용합니다."
        }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
```

`collMod`는 이미 만들어진 `reservations` 컬렉션의 검증 규칙을 수정하는 명령입니다.

### 2. 같은 예약을 다시 저장합니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-904',
  participantId: 'P-001',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-21 11:00',
  status: '대기'
});
```

이번에는 정상 저장됩니다. 저장된 결과를 확인합니다.

```javascript
db.getCollection('reservations').find(
  { reservationId: 'R-904' },
  {
    _id: 0,
    reservationId: 1,
    participantId: 1,
    scheduleId: 1,
    status: 1
  }
);
```

예상 결과입니다.

```javascript
{
  reservationId: 'R-904',
  participantId: 'P-001',
  scheduleId: 'S-001',
  status: '대기'
}
```

---
## 개인 미션

이번에는 `'대기'` 대신 `'승인대기'`라는 상태가 필요하다고 가정합니다.

현재 규칙에서 `'대기'`를 제거하고, 대신 `'승인대기'`를 허용하도록 `enum`을 수정합니다.

먼저 앞 실습에서 추가한 `R-904` 문서를 삭제한 후 규칙을 수정합니다.

```javascript
db.getCollection('reservations').deleteOne({
  reservationId: 'R-904'
});
```

수정한 뒤 아래 문서가 저장되는지 확인합니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-905',
  participantId: 'P-001',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-21 11:30',
  status: '승인대기'
});
```

저장 결과를 조회합니다.

```javascript
db.getCollection('reservations').find(
  { reservationId: 'R-905' },
  { _id: 0, reservationId: 1, status: 1 }
);
```

## 실습을 마무리하고 원래 상태로 복구합니다.

개인 미션에서 추가한 문서를 삭제합니다.

```javascript
db.getCollection('reservations').deleteOne({
  reservationId: 'R-905'
});
```

그리고 M04의 기본 규칙인 `'신청'`, `'취소'`만 허용하는 상태로 되돌립니다.

---
## 7. 오늘 정리

> **이 장의 목적**: 스키마 검증과 인덱스가 각각 무엇을 위한 것인지, RDB의 어떤 개념과 대응하는지 정리한다.

| 목적             | RDB                                              | MongoDB(오늘 배운 것)                           |
| -------------- | ------------------------------------------------ | ------------------------------------------ |
| 필수 필드·자료형 검사   | `NOT NULL`, 열의 자료형, `CHECK`                      | `$jsonSchema` (`required`, `bsonType`)     |
| 특정 값만 허용       | `CHECK (col IN (...))`                           | `$jsonSchema`의 `enum`                      |
| 두 값 조합의 중복 방지  | `UNIQUE (col1, col2)`                            | 고유 인덱스 `createIndex({...}, {unique:true})` |
| 조회 속도 개선       | 인덱스(RDB에도 있지만 이 과정에서는 다루지 않음)                    | `createIndex()`                            |
| 배열 필드 인덱싱      | (RDB에는 배열 열이 없어 해당 개념 자체가 없음)                    | 멀티키 인덱스(자동 적용)                             |
| 조건에 맞는 문서만 인덱싱 | (RDB에도 조건부 인덱스가 있으나 이 과정에서는 다루지 않음)              | Partial index                              |
#### 확인합니다.

1. RDB는 테이블을 만들 때부터 `CHECK`, `UNIQUE`를 함께 정의했습니다. MongoDB는 오늘처럼 컬렉션을 만든 뒤에 나중에 규칙을 추가했습니다. 이 차이가 실무에서 어떤 상황에 유리하거나 불리할 수 있을지 생각해 봅니다.

---
## 8. 마무리 확인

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

