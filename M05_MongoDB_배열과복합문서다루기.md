# M05. MongoDB 배열과 복합 문서 다루기

> 선행 조건: M04 완료. `programs` 7건(검증 규칙 및 `tags` 인덱스 적용됨), `reservations` 22건(검증 규칙 및 인덱스 4개 적용됨).
> 실습 파일: `M05_실습.mongodb.js` 

오늘은 배열을 다루는 나머지 명령(`arrayFilters`, `$push`, `$pull`)과, 여러 쓰기 작업을 한 번에 전달하는 `bulkWrite()`를 배웁니다.

## 오늘 완성할 결과

- 조건에 맞는 배열 원소를 골라 고친다 (`arrayFilters`).
- 배열 끝에 새 원소를 추가한다 (`$push`). `$addToSet`과의 차이를 설명한다.
- 배열에서 특정 값을 제거한다 (`$pull`).
- 여러 개의 쓰기 작업(추가·수정·삭제)을 `bulkWrite()`로 한 번에 실행한다.

---
## 1. 시작 전 확인

> **이 장의 목적**: M04까지 저장한 데이터 건수와 인덱스 상태를 확인하고 오늘 작업을 시작합니다.

```javascript
use('culture_program_service');

db.getCollection('programs').countDocuments({});       // 7
db.getCollection('reservations').countDocuments({});    // 22
db.getCollection('reservations').getIndexes();
````

`reservations`에는 다음 4개 인덱스가 보여야 합니다.

- `_id_`: MongoDB가 자동으로 만드는 기본 인덱스
- `participantId_1`: 참가자별 예약 조회용 일반 인덱스
- `participantId_1_scheduleId_1`: 참가자와 일정 조합의 중복을 막는 복합 고유 인덱스
- `idx_participant_active`: `status`가 `'신청'`인 예약만 담는 partial index

---
## 2. 조건에 맞는 배열 원소만 고치기: `arrayFilters` 

> **이 장의 목적**: 배열 안에서 몇 번째인지가 아니라 "어떤 조건을 만족하는 원소인지"로 찾아 고치는 방법을 익힌다.

`PG-003`의 `S-006` 일정은 지금 `마감` 상태입니다. 자리가 생겨서 다시 모집을 시작합니다. M03에서는 `schedules.0`처럼 **몇 번째 원소인지** 지정해서 고쳤습니다. 이번에는 `S-006`이 배열에서 몇 번째 원소인지는 직접 세지 않습니다. 대신 각 일정에 붙어 있는 `scheduleId` 값을 기준으로, `scheduleId`가 `'S-006'`인 일정을 찾아 수정합니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-003' },
  { $set: { 'schedules.$[target].status': '모집중' } },
  { arrayFilters: [ { 'target.scheduleId': 'S-006' } ] }
);
```

| 부분 | 뜻 |
|---|---|
| `schedules.$[target]` | `arrayFilters`에서 `target`이라는 이름으로 지정한 조건에 맞는 배열 원소를 가리킴 |
| `arrayFilters: [ { 'target.scheduleId': 'S-006' } ]` | `target`이 가리킬 원소의 조건. `scheduleId`가 `S-006`인 원소를 찾음 |

결과를 확인합니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-003' }, { _id: 0, schedules: 1 });
```

`S-005`는 그대로 `모집중`이고, `S-006`도 이제 `모집중`으로 바뀌어야 합니다.

#### 직접 작성 문제 

`PG-005`의 `S-010` 일정은 현재 `취소` 상태입니다. `arrayFilters`를 사용하여 이 일정의 상태를 `모집중`으로 바꾸고 확인하세요.

#### 확인합니다.

1. `schedules.0`처럼 번호로 지정하는 방법과 `arrayFilters`로 조건을 지정하는 방법 중, 오늘처럼 “몇 번째인지 미리 모르는” 상황에는 어느 쪽이 안전합니까?

### 2-1. 조건에 맞는 일정이 없을 때 

이번에는 실제로 존재하지 않는 `S-999`를 조건으로 지정해 봅니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-003' },
  { $set: { 'schedules.$[target].status': '마감' } },
  { arrayFilters: [ { 'target.scheduleId': 'S-999' } ] }
);
````

실행 결과에서 `matchedCount`와 `modifiedCount`를 확인합니다.

- `matchedCount`는 `1`입니다. `PG-003` 문서 자체는 찾았기 때문입니다.
- `modifiedCount`는 `0`입니다. 배열 안에서 `S-999`에 해당하는 일정은 없기 때문입니다.

문서는 찾았지만 배열 안에서 고칠 대상이 없으면 오류 없이 변경만 일어나지 않을 수 있습니다.

---
## 3. 배열 끝에 새 원소 추가하기: `$push`

> **이 장의 목적**: 배열에 새 원소를 추가하는 `$push`를 익히고, M03에서 배운 `$addToSet`과 정확히 무엇이 다른지 실험으로 확인한다.

`programs` 문서의 `schedules`는 일정 여러 건을 담는 배열입니다. 새 회차 하나는 `scheduleId`, 날짜, 장소, 정원 등의 값을 함께 가진 **일정 객체 하나**로 저장합니다.

`$push`는 지정한 배열의 **맨 끝에 값 하나를 추가**합니다. 아래 코드에서는 `schedules` 배열 끝에 `S-016` 일정 객체 전체를 추가합니다.

다만 **`$push` 자체는 같은 값이 이미 있는지 검사하지 않습니다.** 같은 코드를 다시 실행하면 `S-016`이 또 추가될 수 있습니다. 그래서 조회 조건에 `'schedules.scheduleId': { $ne: 'S-016' }`를 넣었습니다.

- `programId: 'PG-004'`: `PG-004` 프로그램을 찾습니다.
- `'schedules.scheduleId': { $ne: 'S-016' }`: 그 프로그램의 일정 배열에 `S-016`이 **아직 없을 때만** 수정하도록 제한합니다.
- `$push: { schedules: { ... } }`: `schedules` 배열 끝에 새 일정 객체를 추가합니다.

여기서 “배열 끝”은 현재 저장된 배열의 마지막 위치를 뜻합니다. `$push`가 날짜나 시간 순서대로 자동 정렬해 주는 것은 아닙니다.

```javascript
db.getCollection('programs').updateOne(
  {
    programId: 'PG-004',
    'schedules.scheduleId': { $ne: 'S-016' }
  },
  {
    $push: {
      schedules: {
        scheduleId: 'S-016',
        date: '2026-09-06',
        startTime: '11:00',
        venue: '화성 공유부엌',
        capacity: 12,
        status: '모집중'
      }
    }
  }
);
```

처음 실행하면 `S-016`이 추가되어 `matchedCount`와 `modifiedCount`가 모두 `1`입니다. 같은 코드를 다시 실행하면 이미 `S-016`이 있으므로 조건에 맞지 않아 추가되지 않습니다. 이때는 `matchedCount`와 `modifiedCount`가 모두 `0`입니다.

추가 결과를 확인해봅니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, schedules: 1 });
```

`schedules` 배열에 `S-016`이 세 번째 원소로 추가되어야 합니다.

### 3-1. `$push`와 `$addToSet`의 차이를 실험으로 확인하기 

M03에서 `$addToSet`으로 태그를 추가했습니다. 이번엔 같은 값을 **두 번** 넣어서 `$push`와 비교합니다.

```javascript
// $push: 같은 값이어도 그대로 추가됨
db.getCollection('programs').updateOne(
  { programId: 'PG-004' },
  { $push: { tags: '신규' } }
);
db.getCollection('programs').updateOne(
  { programId: 'PG-004' },
  { $push: { tags: '신규' } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1 });
```

`tags` 배열에 `'신규'`가 **두 번** 들어가 있어야 합니다.

```javascript
// $addToSet: 같은 값이면 추가되지 않음
db.getCollection('programs').updateOne(
  { programId: 'PG-004' },
  { $addToSet: { tags: '신규' } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1 });
```

`modifiedCount: 0`이고, `'신규'`가 여전히 두 번만 들어있어야 합니다(세 번이 아님).

> 실습이 끝났으니 중복으로 들어간 `'신규'`를 정리합니다. 정리 방법은 4장(`$pull`)에서 배웁니다.


---
## 4. 배열에서 값 제거하기: `$pull`

> **이 장의 목적**: 배열에서 조건에 맞는 값을 제거하는 `$pull`을 익히고, 3장에서 중복으로 넣은 값을 정리한다.

### 4-1. 중복으로 들어간 태그 정리하기

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-004' },
  { $pull: { tags: '신규' } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1 });
```

`$pull`은 조건에 맞는 값을 **배열에 있는 만큼 전부** 제거합니다. `'신규'`가 두 번 들어있었지만 실행 한 번으로 둘 다 사라져야 합니다.

### 4-2. 정상적인 값도 조건에 따라 제거하기

`PG-005`는 이제 `S-010`도 `모집중`이라(2장에서 바꿈), 굳이 `주말`에만 열리는 프로그램이 아니게 되었다고 가정합니다. 태그에서 `주말`을 제거합니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-005' },
  { $pull: { tags: '주말' } }
);
db.getCollection('programs').find({ programId: 'PG-005' }, { _id: 0, tags: 1 });
```

---
## 5. 여러 쓰기 작업 한 번에: `bulkWrite()`

> **이 장의 목적**: 추가·수정·삭제처럼 서로 다른 종류의 쓰기 작업을 한 번의 명령으로 묶어 실행하는 `bulkWrite()`를 익힌다.

지금까지는 `insertOne()`, `updateOne()`, `deleteOne()`을 한 번에 하나씩 실행했습니다. 
실제 운영에서는 여러 참가자의 신청을 한 번에 등록하는 동시에, 이전에 저장된 신청 한 건의 상태를 취소로 변경하는 등 여러 쓰기 작업을 함께 처리해야 할 때가 있습니다.

이번 실습에서는 `bulkWrite()`에 추가 작업과 수정 작업을 함께 넣는 방법을 확인하기 위해, 새 신청 두 건을 등록하고 그중 한 건을 취소 상태로 바꾸는 예시를 사용합니다. 실제 운영에서 신청 직후 취소하는 상황이 일반적이라는 뜻은 아닙니다.

`P-013`, `P-014`는 지금까지 예약 이력이 없는 참가자입니다. 두 사람의 신청을 한 번에 등록하고, 그중 하나는 등록과 동시에 취소 상태로 처리해 봅니다.

```javascript
db.getCollection('reservations').bulkWrite([
  {
    insertOne: {
      document: {
        reservationId: 'R-901',
        participantId: 'P-013',
        programId: 'PG-001',
        scheduleId: 'S-002',
        appliedAt: '2026-08-20 09:00',
        status: '신청'
      }
    }
  },
  {
    insertOne: {
      document: {
        reservationId: 'R-902',
        participantId: 'P-014',
        programId: 'PG-004',
        scheduleId: 'S-008',
        appliedAt: '2026-08-20 09:10',
        status: '신청'
      }
    }
  },
  {
    updateOne: {
      filter: { reservationId: 'R-901' },
      update: { $set: { status: '취소' } }
    }
  }
]);
```

`bulkWrite()`는 여러 쓰기 작업을 하나의 목록에 넣어 한 번에 전달하는 기능입니다. 작업 하나가 실패했을 때 이미 성공한 작업까지 자동으로 되돌리는 트랜잭션은 아닙니다.

배열 안에 `insertOne`, `updateOne`, `deleteOne` 같은 작업을 원하는 만큼 넣을 수 있습니다. 실행 결과에서 `insertedCount: 2`, `matchedCount: 1`, `modifiedCount: 1`을 확인합니다.

```javascript
db.getCollection('reservations').find({ reservationId: { $in: ['R-901', 'R-902'] } });
db.getCollection('reservations').countDocuments({}); // 24
```

`R-901`은 `취소`, `R-902`는 `신청` 상태여야 합니다.

### 5-1. 실습 데이터 정리하기 

추가한 두 건은 연습용입니다. 이번에도 `bulkWrite()`로 한 번에 정리합니다.

```javascript
db.getCollection('reservations').bulkWrite([
  { deleteOne: { filter: { reservationId: 'R-901' } } },
  { deleteOne: { filter: { reservationId: 'R-902' } } }
]);
db.getCollection('reservations').countDocuments({}); // 22로 복귀
```

#### 확인합니다.

1. `bulkWrite()` 안의 작업 중 하나가 실패하면(예: 고유 인덱스 위반), 나머지 작업은 어떻게 될지 예상해 봅니다. 

---
## 6. RDB와 비교

> **이 장의 목적**: 오늘 배운 배열 조작·일괄 쓰기 문법을 RDB의 대응 개념과 나란히 정리한다.

| 하고 싶은 것            | RDB                                           | MongoDB(오늘 배운 것)               |
| ------------------ | --------------------------------------------- | ------------------------------ |
| 조건에 맞는 것만 콕 집어 수정  | `UPDATE ... WHERE schedule_id = ...`          | `updateOne()` + `arrayFilters` |
| 목록에 새 항목 추가(중복 허용) | `INSERT INTO ...` (새 행)                       | `$push`                        |
| 목록에 새 항목 추가(중복 방지) | `INSERT` 전에 존재 여부 확인 또는 `UNIQUE`              | `$addToSet`                    |
| 목록에서 항목 제거         | `DELETE FROM ... WHERE ...` (해당 테이블이 따로 있을 때) | `$pull`                        |
| 여러 쓰기 작업을 한 번에 전달  | 여러 SQL 문을 각각 실행                               | `bulkWrite()`                  |
`bulkWrite()`는 여러 쓰기 작업을 한 명령으로 전달하는 기능입니다. 반면 트랜잭션은 여러 작업 중 하나라도 실패했을 때, 앞에서 성공한 변경까지 함께 되돌릴 수 있도록 묶는 기능입니다.

---
## 7. 마무리 확인

> **이 장의 목적**: 오늘 실습으로 바뀐 데이터가 의도한 대로 반영됐는지, 연습용 데이터는 정리됐는지 최종 점검한다.

```javascript
db.getCollection('programs').find({ programId: 'PG-003' }, { _id: 0, schedules: 1 });
db.getCollection('programs').find({ programId: 'PG-005' }, { _id: 0, tags: 1, schedules: 1 });
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1, schedules: 1 });
db.getCollection('reservations').countDocuments({});
```

- [ ] `PG-003`의 `S-006`이 `모집중`으로 바뀌었습니다.
- [ ] `PG-005`의 `S-010`이 `모집중`으로 바뀌었고, `tags`에 `주말`이 없습니다.
- [ ] `PG-004`의 `schedules`에 `S-016`이 추가되어 3건이고, `tags`에 `신규`가 없습니다.
- [ ] `reservations`는 22건이고, `R-901`·`R-902`는 남아있지 않습니다.


