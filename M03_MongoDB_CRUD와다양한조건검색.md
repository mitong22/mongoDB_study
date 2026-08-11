# M03. MongoDB CRUD와 다양한 조건 검색

> 선행 조건: M02 완료. `programs` 7건, `participants` 20건, `reservations` 22건.
> 실습 파일: `M03_실습.mongodb.js` (학생용), `M03_실습_강사용.mongodb.js` (강사용)

M01~M02에서는 `insertOne()`, `insertMany()`, `find()`, `countDocuments()`, `deleteOne()`을 배웠습니다. 오늘은 조건 검색 연산자를 폭넓게 다루고, 저장된 문서의 값을 바꾸는 `updateOne()`을 배웁니다.

## 오늘 완성할 결과

- 비교 연산자(`$gt`, `$gte`, `$lt`, `$lte`, `$ne`)로 조건을 검색한다.
- 배열·중첩 객체 안의 값, 필드 존재 여부(`$exists`)로 조건을 검색한다.
- `$in`, `$nin`, `$or`로 여러 조건 중 하나(또는 모두 아님)를 검색한다.
- 조회 결과를 필드·정렬·건너뛰기·개수로 다듬는다.
- 배열 조건(`$all`, `$elemMatch`)의 차이를 구분한다.
- `updateOne()`으로 값을 바꾸고, `upsert` 옵션까지 다룬다.
- CRUD 전체 흐름(생성→조회→수정→삭제)을 프로그램 하나로 직접 경험한다.

---
## 1. 시작 전 확인

> **이 장의 목적**: M02까지 저장한 세 컬렉션의 건수를 확인하고 오늘 작업을 시작한다.

```javascript
use('culture_program_service');
db.getCollection('programs').countDocuments({});      // 7
db.getCollection('participants').countDocuments({});   // 20
db.getCollection('reservations').countDocuments({});   // 22
```

---
## 2. 비교 연산자로 조건 찾기

> **이 장의 목적**: `$gte`, `$lte`뿐 아니라 `$gt`, `$lt`, `$ne`까지 비교 연산자를 폭넓게 익힌다.

### 2-1. 요금 범위로 찾기

```javascript
// 요금이 10,000원 이하인 프로그램
db.getCollection('programs').find({ fee: { $lte: 10000 } });
```

| 연산자    | 뜻                          |
| ------ | -------------------------- |
| `$gte` | 이상 (greater than or equal) |
| `$lte` | 이하 (less than or equal)    |

실행하면 `PG-002`, `PG-003`, `PG-005`, `PG-006`, `PG-007` 5건이 나옵니다.

> 지금까지 써온 `{ region: '수원' }`처럼 조건에 연산자 없이 값만 쓰는 것도 사실 `{ region: { $eq: '수원' } }`의 줄임 표현입니다. `$eq`(같음)를 매번 쓰지 않아도 되도록 MongoDB가 생략을 허용하는 것입니다.

#### 직접 작성 문제 

요금이 5,000원 이상 12,000원 이하인 프로그램을 찾으세요. 한 조건 안에 `$gte`와 `$lte`를 함께 씁니다. (결과 5건: `PG-003`, `PG-004`, `PG-005`, `PG-006`, `PG-007`)

### 2-2. 경곗값을 포함할지 정하기: `$gt`, `$lt`

`$gte`/`$lte`는 경곗값을 포함하고, `$gt`/`$lt`는 포함하지 않습니다. `PG-003`의 요금이 정확히 10,000원이라 이 차이를 확인하기 좋습니다.

```javascript
// 10,000원 이상(경곗값 포함)
db.getCollection('programs').find({ fee: { $gte: 10000 } });
```

결과는 `PG-001`, `PG-003`, `PG-004` 3건입니다(`PG-003`의 10,000원 포함).

```javascript
// 10,000원 초과(경곗값 제외)
db.getCollection('programs').find({ fee: { $gt: 10000 } });
```

결과는 `PG-001`, `PG-004` 2건입니다(`PG-003`이 빠집니다).

### 2-3. 같지 않음 찾기: `$ne`

"요금이 무료(0원)가 아닌 프로그램"을 찾습니다.

```javascript
db.getCollection('programs').find({ fee: { $ne: 0 } });
```

결과는 `PG-002`를 제외한 6건입니다.

#### 직접 작성 문제 

지역이 `수원`이 아닌 프로그램을 찾으세요.

---
## 3. 배열·중첩 객체 안의 값 찾기

> **이 장의 목적**: 배열 안의 값, 점(.) 표기로 중첩 객체 안의 값, 필드 존재 여부로 조건을 검색하는 법을 익힌다.

### 3-1. 태그 배열 안의 값

```javascript
db.getCollection('programs').find({ tags: '주말' });
```

`tags` 배열 안에 `'주말'`이 들어 있는 문서를 찾습니다. 결과는 `PG-001`, `PG-004`, `PG-005`, `PG-007` 4건입니다.

> `tags: ['주말']`은 배열 전체가 정확히 `['주말']` 하나뿐인 문서를 찾는 조건이라 다릅니다. 지금 데이터에는 그런 문서가 없어 결과가 0건입니다.

#### 직접 작성 문제

태그에 `주말`이 있고 요금이 10,000원 이상인 프로그램을 찾으세요. (결과 2건: `PG-001`, `PG-004`)

### 3-2. 중첩 객체 안의 값

```javascript
db.getCollection('programs').find({ 'organizer.name': '수원 생활문화센터' });
```

점(`.`)으로 이어 쓰고, `'organizer.name'` 전체를 따옴표로 감쌉니다. 결과는 `PG-001` 1건입니다.

### 3-3. 일정 배열 안의 상태값

```javascript
db.getCollection('programs').find({ 'schedules.status': '마감' });
```

일정 중 하나라도 `마감`이면 프로그램 문서 전체가 나옵니다. 결과는 `PG-003` 1건입니다. (`PG-003`의 두 일정 중 `S-006`만 마감이지만, 프로그램 문서 전체가 결과에 포함됩니다.)

#### 확인합니다.

1. 안양 지역이면서 태그에 `주말`이 있는 프로그램을 찾으려면 조건을 어떻게 써야 합니까? (직접 작성해서 실행해 봅니다)

### 3-4. 필드가 있는지 없는지로 찾기: `$exists`

M02에서 `PG-007`의 일정에만 `instructor`를 넣고, `PG-001`~`PG-006`에는 넣지 않았습니다. 이 차이를 조건으로 써 봅니다.

```javascript
// 강사 정보가 있는 일정을 가진 프로그램
db.getCollection('programs').find({ 'schedules.instructor': { $exists: true } });
```

결과는 `PG-007` 1건입니다.

```javascript
// 강사 정보가 아직 없는 일정을 가진 프로그램
db.getCollection('programs').find({ 'schedules.instructor': { $exists: false } });
```

결과는 나머지 6건입니다.

> 값이 무엇인지가 아니라 **필드 자체가 있는지 없는지**로 찾을 때 `$exists`를 씁니다. `$exists: true`는 필드 값이 `null`이거나 빈 문자열이어도, **필드 자체가 존재하기만 하면 매치**합니다. 
> 오히려 `{ instructor: null }`처럼 값으로 찾는 조건이 헷갈릴 수 있는데, 이 조건은 값이 정확히 `null`인 문서뿐 아니라 **`instructor` 필드가 아예 없는 문서까지 함께** 찾아버립니다. "필드가 있는지"를 명확히 물으려면 `{ instructor: null }`이 아니라 `$exists`를 쓰는 것이 더 정확합니다.

---
## 4. 여러 조건 중 하나: `$in`, `$nin`, `$or`

> **이 장의 목적**: 같은 필드의 여러 값 중 하나(`$in`)·모두 아님(`$nin`)과, 서로 다른 필드에 걸친 조건 중 하나(`$or`)를 구분해서 쓴다.

### 4-1. 같은 필드의 여러 값 중 하나: `$in`

```javascript
db.getCollection('programs').find({ region: { $in: ['수원', '용인'] } });
```

결과는 `PG-001`, `PG-003`, `PG-006` 3건입니다.

> `region: '수원' OR region: '용인'`과 같은 뜻이지만, 같은 필드를 비교할 때는 `$in`이 더 짧고 읽기 쉽습니다.

### 4-2. 서로 다른 필드에 걸친 조건 중 하나: `$or`

```javascript
db.getCollection('programs').find({
  $or: [
    { region: '성남' },
    { fee: 0 }
  ]
});
```

결과는 `PG-002`, `PG-007` 2건입니다. `PG-002`는 두 조건을 모두 만족하지만(성남이면서 무료), `$or`는 하나만 만족해도 결과에 포함합니다.

> `$or`의 반대로 "어느 조건도 맞지 않음"을 뜻하는 `$nor`, 조건 하나를 부정하는 `$not`도 있습니다. 오늘은 다루지 않지만, 필요할 때 찾아 쓸 수 있다는 것만 알아 둡니다.

#### 직접 작성 문제

분야가 `공예` 또는 `건강`인 프로그램을 찾으세요. (결과 2건: `PG-001`, `PG-002`. 같은 필드이므로 `$in`으로도, `$or`로도 쓸 수 있습니다. 둘 다 써서 결과가 같은지 비교합니다)

#### 확인합니다.

1. `$in`이 있는데도 `$or`가 따로 필요한 경우는 어떤 상황입니까?

### 4-3. 여러 값 중 아무것도 아닌 것: `$nin`

`$in`의 반대입니다. "수원, 용인이 아닌 지역"을 찾습니다.

```javascript
db.getCollection('programs').find({ region: { $nin: ['수원', '용인'] } });
```

결과는 `PG-002`, `PG-004`, `PG-005`, `PG-007` 4건입니다.

#### 확인합니다.

1. `{ region: { $nin: ['수원', '용인'] } }`과 `{ region: { $ne: '수원' } }`(2-3에서 배움)은 어떻게 다릅니까? 어떤 상황에 각각 써야 합니까?

---
## 5. 조회 결과 다듬기 

> **이 장의 목적**: 필요한 필드만 보기(Projection), 정렬(`sort`), 건너뛰기(`skip`), 개수 제한(`limit`), 개수 세기(`countDocuments`)를 익힌다.

### 5-1. 필요한 필드만 보기: Projection

```javascript
db.getCollection('programs').find(
  { region: '수원' },
  { _id: 0, programId: 1, programName: 1, fee: 1 }
);
```

`find()`의 두 번째 자리에서, `1`로 쓴 필드만 결과에 표시합니다. `_id: 0`은 자동 생성된 `_id`를 숨깁니다.

**주의**: `1`(포함)과 `0`(제외)은 **섞어 쓸 수 없습니다.** 유일한 예외가 `_id`입니다. 아래 코드는 오류가 납니다.

```javascript
// 오류: programId는 제외(0), programName·fee는 포함(1)이 섞여 있음
db.getCollection('programs').find(
  { region: '수원' },
  { _id: 0, programId: 0, programName: 1, fee: 1 }
);
```

보여줄 필드만 나열하는 **포함(`1`) 방식**과, 감출 필드만 나열하는 **제외(`0`) 방식** 중 하나로 통일해야 합니다. 실무에서는 결과를 예측하기 쉬운 **포함 방식을 더 많이** 씁니다.

#### 확인합니다.

1. `{ programId: 0, programName: 0 }`처럼 `_id`를 언급하지 않고 나머지를 전부 `0`으로 쓰면, `_id`는 결과에 나옵니까 안 나옵니까?

### 5-2. 정렬하고 일부만 보기: `sort()`, `limit()`

```javascript
db.getCollection('programs')
  .find({})
  .sort({ fee: -1 })
  .limit(3);
```

| 값 | 뜻 |
|---|---|
| `1` | 오름차순(작은 값 → 큰 값) |
| `-1` | 내림차순(큰 값 → 작은 값) |

내림차순 정렬(`-1`)해서 앞 3개만 봅니다. 결과는 `PG-001`(15000), `PG-004`(12000), `PG-003`(10000) 순입니다.

`.sort()`와 `.limit()`이 `find({})` 뒤에 마침표로 이어 붙은 것을 확인합니다. `find()`는 조건에 맞는 문서 묶음을 돌려주고, 그 묶음에 `.sort()`로 순서를 정하고 `.limit()`으로 개수를 자릅니다. 이렇게 결과 뒤에 계속 기능을 이어 붙일 수 있는 이 조회 결과의 묶음을 **커서**라고 부릅니다.

#### 직접 작성 문제 

오프라인 프로그램(`isOnline: false`) 중 요금이 낮은 순서로 정렬해서 첫 번째 프로그램만 보이게 하세요.

### 5-3. 개수만 세기: `countDocuments()`

```javascript
db.getCollection('programs').countDocuments({ region: '수원' });
```

문서 목록 대신 개수만 돌려줍니다. 결과는 `2`입니다.

#### 확인합니다.

1. `countDocuments({})`처럼 조건을 비워두면 무엇을 세게 됩니까?

---
## 6. 배열 조건 다루기: `$all`, `$elemMatch`

> **이 장의 목적**: 배열에 값이 여러 개 다 있는지(`$all`)와, 배열의 같은 원소 하나에서 여러 조건이 함께 만족되는지(`$elemMatch`)를 구분한다.

### 6-1. 배열에 값이 모두 포함되어 있는지: `$all`

태그에 `주말`**과** `초급`이 **둘 다** 있는 프로그램을 찾습니다.

```javascript
db.getCollection('programs').find({ tags: { $all: ['주말', '초급'] } });
```

결과는 `PG-001` 1건뿐입니다. `PG-004`(주말만), `PG-003`·`PG-006`(초급만)은 둘 중 하나만 있어서 빠집니다.

> `$in`은 "여러 값 중 **하나라도**"이고, `$all`은 "여러 값이 **전부 다**"입니다. 오늘 4-1에서 배운 `$in`과 헷갈리지 않도록 주의합니다.

> 배열의 원소 개수로 찾는 `$size`(예: 일정이 정확히 2개인 프로그램)도 있습니다. 지금 데이터는 대부분 일정이 2개뿐이라 예시로 쓰기엔 마땅치 않아 오늘은 다루지 않습니다.

#### 확인합니다.

1. `{ tags: { $all: ['주말', '초급'] } }`과 `{ tags: '주말', tags: '초급' }`(같은 필드를 두 번 쓰는 것)을 비교하면 어느 쪽이 올바른 문법입니까? (힌트: 같은 키를 객체에 두 번 쓰면 어떻게 될지 생각해 봅니다)

### 6-2. 같은 배열 원소 안에서 조건 찾기: `$elemMatch`

`schedules`에는 일정이 여러 개 들어 있습니다. "정원이 15명 이상이면서 모집중인 일정이 있는 프로그램"을 찾고 싶다고 해봅니다.

```javascript
// 점 표기로 두 조건을 각각 쓴 경우
db.getCollection('programs').find({
  'schedules.capacity': { $gte: 15 },
  'schedules.status': '모집중'
});
```

이렇게 쓰면 정원 조건과 상태 조건이 **서로 다른 일정**에서 각각 맞아도 결과에 포함됩니다. 두 조건이 **같은 일정 하나**에서 함께 맞는지 확인하려면 `$elemMatch`를 씁니다.

> 지금은 **결과가 똑같이 5건**입니다.
```javascript
db.getCollection('programs').find({
  schedules: {
    $elemMatch: { capacity: { $gte: 15 }, status: '모집중' }
  }
});
```

#### 실제로 다른 결과가 나오는 경우 만들어보기

지금 데이터로 위 두 쿼리를 각각 실행하면 **결과가 똑같이 5건**입니다. 두 방식이 언제 갈리는지 직접 보려면, 일부러 그런 경우를 하나 만들어봅니다.

```javascript
db.getCollection('programs').insertOne({
  programId: 'PG-901',
  programName: '점검용 프로그램',
  category: '테스트',
  region: '테스트',
  description: '$elemMatch 확인용',
  fee: 0,
  isOnline: false,
  organizer: { name: '테스트', contactPhone: '000-0000-0000' },
  tags: [],
  preparationItems: [],
  schedules: [
    { scheduleId: 'S-901', date: '2026-01-01', startTime: '09:00', venue: '테스트', capacity: 20, status: '마감' },
    { scheduleId: 'S-902', date: '2026-01-02', startTime: '09:00', venue: '테스트', capacity: 5, status: '모집중' }
  ]
});
```

`PG-901`은 정원이 15 이상인 일정(`S-901`, 20명)과 모집중인 일정(`S-902`)이 있지만, **그 둘이 같은 일정이 아닙니다.**

이제 두 쿼리를 다시 실행합니다. 점 표기 쿼리에는 `PG-901`이 **포함**되고(정원 조건은 `S-901`에서, 상태 조건은 `S-902`에서 각각 만족), `$elemMatch` 쿼리에는 `PG-901`이 **빠집니다**(정원 15 이상이면서 동시에 모집중인 일정이 하나도 없으므로).

실습이 끝났으니 정리합니다.

```javascript
db.getCollection('programs').deleteOne({ programId: 'PG-901' });
db.getCollection('programs').countDocuments({}); // 7로 복귀
```

#### 확인합니다.

1. `PG-901`을 넣기 전에는 두 쿼리의 결과 건수가 같았는데, 왜 같았을까요? (힌트: 원래 데이터에는 "정원 15 이상인 일정"과 "모집중인 일정"이 서로 다른 일정으로만 존재하는 프로그램이 없었습니다)
2. 실무에서 배열 조건을 쓸 때, 점 표기 대신 항상 `$elemMatch`를 쓰면 안전하다고 할 수 있을까요? 아니면 상황에 따라 점 표기가 더 적절할 때도 있을까요?

---
## 7. CRUD 전체 흐름 직접 해보기: PG-008

> **이 장의 목적**: 오늘 배운 조건 검색이 아니라, 문서 하나를 만들고(Create) 확인하고(Read) 고치고(Update) 지우는(Delete) 전체 흐름을 처음부터 끝까지 실습한다.

### 7-1. 추가 전 확인

```javascript
db.getCollection('programs').find({ programId: 'PG-008' });
```

결과가 없음을 확인합니다.

### 7-2. PG-008 추가: Create 

| 항목 | 값 |
|---|---|
| 번호 / 이름 | PG-008 / 겨울 손뜨개 교실 |
| 분야 / 지역 | 공예 / 안양 |
| 요금 / 온라인 여부 | 9000 / 아니오 |
| 기관 / 연락처 | 안양 문화공간 / 031-8000-1008 |
| 태그 | 공예, 겨울, 초급 |
| 준비물 | 뜨개바늘, 실 |
| 일정 | S-015 / 2026-10-03 / 14:00 / 안양 문화공간 / 12 / 모집중 |

### 7-3. 저장 확인: Read

```javascript
db.getCollection('programs').find({ programId: 'PG-008' });
```

### 7-4. 값 바꾸기: Update — `updateOne()`, `$set`

정원이 12명에서 15명으로 늘었습니다. `updateOne()`을 오늘 처음 정식으로 씁니다.

```javascript
updateOne(찾을조건, 바꿀내용)
```

- 첫 번째 자리(객체): **어떤 문서를 바꿀지** 찾는 조건
- 두 번째 자리(`$set`): **무엇을 어떻게 바꿀지**

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-008' },
  { $set: { 'schedules.0.capacity': 15 } }
);
```

`schedules.0`은 배열의 첫 번째 원소(`S-015`)입니다. 배열은 0부터 셉니다.

실행 결과에서 세 값을 확인합니다.

| 결과 필드 | 뜻 |
|---|---|
| `matchedCount` | 조건에 맞아 찾은 문서 수 |
| `modifiedCount` | 실제로 값이 바뀐 문서 수 |
| `upsertedCount` | 없어서 새로 추가된 문서 수 |

`matchedCount: 1`, `modifiedCount: 1`이어야 합니다. 다시 조회해서 확인합니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-008' });
```

> 같은 `updateOne()`을 한 번 더 실행하면 `matchedCount: 1`은 그대로지만 `modifiedCount: 0`이 됩니다. 이미 15이므로 바뀐 게 없기 때문입니다. 직접 실행해서 확인해 봅니다.

#### 직접 작성 문제 

`PG-008`의 요금을 9000원에서 8000원으로 바꾸세요. `$set`을 직접 작성합니다.

### 7-4-1. 여러 필드를 한 번에 바꾸기

`PG-008`이 온라인으로도 함께 진행되고, 요금도 무료로 바뀌었습니다. `$set` 안에 두 필드를 함께 씁니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-008' },
  { $set: { isOnline: true, fee: 0 } }
);
```

```javascript
db.getCollection('programs').find({ programId: 'PG-008' }, { _id: 0, isOnline: 1, fee: 1 });
```

`isOnline: true`, `fee: 0` 두 값이 한 번에 바뀌어야 합니다.

#### 확인합니다.

1. `$set: { venue: '새 장소' }`처럼 최상위에 없는 필드 이름을 쓰면 어떻게 될지 예상해 봅니다. (`venue`는 지금 최상위가 아니라 `schedules` 배열 안에만 있습니다. MongoDB가 배열 안까지 찾아 들어가서 바꿔줄까요, 아니면 다른 일이 벌어질까요? 직접 실행해서 확인해 봅니다)

### 7-4-2. 없으면 새로 만들기: `upsert` 

"`PG-950`이라는 프로그램의 요금을 5000원으로 맞춰라"는 요청이 왔는데, `PG-950`이 아직 없다고 해봅니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-950' });
```

결과가 없음을 확인합니다. 이 상태에서 평소처럼 `updateOne()`을 실행하면 아무 일도 안 일어납니다(`matchedCount: 0`). `upsert: true` 옵션을 주면 다릅니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-950' },
  { $set: { programName: '임시 등록 프로그램', fee: 5000 } },
  { upsert: true }
);
```

| 부분 | 뜻 |
|---|---|
| `upsert: true` | 조건에 맞는 문서가 없으면, 조건과 `$set` 내용을 합쳐서 **새 문서를 만듭니다.** |

`update`와 `insert`를 합친 이름이 `upsert`입니다. 결과의 `upsertedCount: 1`을 확인합니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-950' });
```

`programId: 'PG-950'`(조건에 쓴 값)과 `programName`, `fee`(`$set`에 쓴 값)가 합쳐진 문서가 새로 생겼어야 합니다.

실습이 끝났으니 정리합니다.

```javascript
db.getCollection('programs').deleteOne({ programId: 'PG-950' });
db.getCollection('programs').countDocuments({});
```

> `$set`의 반대로, 필드를 아예 지워버리는 `$unset`도 있습니다. 오늘은 다루지 않지만 필요할 때 찾아 쓸 수 있습니다.

#### 확인합니다.

1. `upsert: true`를 습관적으로 아무 수정 명령에나 붙이면 어떤 위험이 있을까요? (힌트: 조건에 오타가 있었다면 무슨 일이 벌어질지 생각해 봅니다)

### 7-5. 배열에 값 하나 추가하기: `$addToSet`

`PG-008`의 태그에 `주말`을 추가합니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-008' },
  { $addToSet: { tags: '주말' } }
);
```

`$addToSet`은 배열에 같은 값이 없을 때만 추가합니다.

### 7-5-1. 여러 값을 한 번에 추가하기: `$each`

태그에 `인기`, `추천` **두 개를 한 번에** 추가하고 싶습니다. 배열을 그대로 넣으면 어떻게 되는지 먼저 확인합니다.

```javascript
// 이렇게 쓰면?
db.getCollection('programs').updateOne(
  { programId: 'PG-008' },
  { $addToSet: { tags: ['인기', '추천'] } }
);
db.getCollection('programs').find({ programId: 'PG-008' }, { _id: 0, tags: 1 });
```

`tags` 배열 안에 `['인기', '추천']`이라는 **배열 하나가 통째로 새 원소로** 들어갑니다. `인기`, `추천`이 각각 따로 추가되길 원했다면 의도와 다른 결과입니다. 여러 값을 각각 추가하려면 `$each`를 씁니다.

```javascript
db.getCollection('programs').updateOne(
  { programId: 'PG-008' },
  { $addToSet: { tags: { $each: ['인기', '추천'] } } }
);
db.getCollection('programs').find({ programId: 'PG-008' }, { _id: 0, tags: 1 });
```

이번엔 `인기`와 `추천`이 각각 독립된 원소로 들어갑니다.

### 7-6. 삭제: Delete [필수]

`PG-008`은 오늘 CRUD 연습용입니다.

```javascript
db.getCollection('programs').deleteOne({ programId: 'PG-008' });
db.getCollection('programs').find({ programId: 'PG-008' }); // 빈 결과여야 함
db.getCollection('programs').countDocuments({}); // 7로 돌아와야 함
```

`PG-008`에는 일정(`S-015`)과 태그·준비물이 포함되어 있었습니다. `deleteOne()` 한 번으로 이 모든 게 함께 사라집니다. RDB였다면 `programs`에서 행 하나를 지우기 전에, 그 프로그램을 참조하는 `program_schedules`의 관련 행도 따로 찾아 지워야 했습니다. 일정을 배열로 포함시킨 덕분에, 오늘은 삭제도 문서 하나로 끝났습니다.

---
## 8. RDB와 비교

> **이 장의 목적**: 오늘 배운 조건 검색·수정 문법을 RDB의 대응 문법과 나란히 정리한다.

| 하고 싶은 것        | RDB(SQL)                                   | MongoDB                         |
| -------------- | ------------------------------------------ | ------------------------------- |
| 범위 조건          | `WHERE fee <= 10000`                       | `{ fee: { $lte: 10000 } }`      |
| 여러 값 중 하나      | `WHERE region IN ('수원','용인')`              | `{ region: { $in: [...] } }`    |
| 여러 값 중 아무것도 아님 | `WHERE region NOT IN (...)`                | `{ region: { $nin: [...] } }`   |
| 서로 다른 조건 중 하나  | `WHERE region='성남' OR fee=0`               | `{ $or: [...] }`                |
| 정렬+일부만         | `ORDER BY fee DESC LIMIT 3`                | `.sort({fee:-1}).limit(3)`      |
| 값 수정           | `UPDATE ... SET ... WHERE ...`             | `updateOne(조건, {$set:{...}})`   |
| 없으면 새로 만들기     | (RDB는 `INSERT ... ON CONFLICT` 등 별도 문법 필요) | `updateOne(..., {upsert:true})` |

---
## 9. 마무리 확인 [필수]

> **이 장의 목적**: 오늘 실습으로 컬렉션 상태가 원래대로(PG-008 제외) 돌아왔는지 최종 점검한다.

```javascript
db.getCollection('programs').countDocuments({});
db.getCollection('programs').find({ programId: 'PG-008' });
```

- [ ] `programs`는 다시 7건입니다 (`PG-001`~`PG-007`).
- [ ] `PG-008`, `PG-901`, `PG-950`은 삭제되어 보이지 않습니다.
- [ ] `$gte`/`$lte`/`$gt`/`$lt`/`$ne`, `$in`/`$nin`/`$or`, `$exists`로 조건 검색을 실행해봤습니다.
- [ ] Projection, `sort()`, `skip()`, `limit()`, `countDocuments()`로 결과를 다듬어봤습니다.
- [ ] `$all`과 `$elemMatch`의 차이를 실제로 확인했습니다.
- [ ] `updateOne()` + `$set`, `upsert`, `$addToSet`(+`$each`)으로 값을 바꿔봤습니다.

오늘 작업한 Playground 파일을 저장합니다. 다음 자료(M04)에서는 스키마 검증(`$jsonSchema`)과 인덱스(`createIndex`, `explain()`)를 다룹니다.
