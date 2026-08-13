# M06. MongoDB 집계 파이프라인

> 선행 조건: M05 완료. `programs` 7건(일부 값 변경됨), `participants` 20건, `reservations` 22건.
> 실습 파일: `M06_실습.mongodb.js`

## 집계 파이프라인이란?

집계 파이프라인은 여러 문서를 대상으로 **필요한 문서를 고르고, 값을 연결하고, 묶어 계산하고, 결과를 정렬하는 처리 방식**입니다.

`find()`는 조건에 맞는 문서를 찾아 보여 주는 데 주로 사용했습니다. 반면 집계 파이프라인은 여러 문서를 함께 처리해 “분야별 프로그램 수”, “지역별 현재 신청 건수”, “요금 구간별 프로그램 수”처럼 **요약된 결과**를 만듭니다.

파이프라인이라는 이름은 문서가 여러 처리 단계를 **위에서 아래로 차례대로 통과**하기 때문입니다. 한 단계의 결과가 바로 다음 단계의 입력이 됩니다.

```javascript
db.getCollection('reservations').aggregate([
  { $match: { status: '신청' } },
  { $group: { _id: '$programId', reservationCount: { $sum: 1 } } },
  { $sort: { reservationCount: -1 } }
]);
````

위 코드는 다음 순서로 읽습니다.

1. `$match` 단계에서 상태가 `신청`인 예약만 남깁니다.
2. `$group` 단계에서 같은 `programId`의 예약을 묶고 신청 건수를 계산합니다.
3. `$sort` 단계에서 신청 건수가 많은 프로그램부터 정렬합니다.

> 집계 파이프라인은 데이터를 수정하는 기능이 아닙니다. 기본적으로 원본 컬렉션은 그대로 두고, 처리 결과만 반환합니다.

## 코드 안의 역할을 구분합니다

MongoDB 코드에서 `$`로 시작한다고 모두 같은 종류는 아닙니다. 아래 구분을 먼저 잡고 각 장의 코드를 읽습니다.

| 구분            | 예                                                                        | 하는 일                                                                                                     |
| ------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| 컬렉션 메서드       | `db.getCollection('programs').aggregate([...])`                          | `programs` 컬렉션에 집계 파이프라인 실행을 요청합니다. `aggregate()`는 **메서드**입니다.                                           |
| 집계 파이프라인      | `[{ $group: ... }, { $sort: ... }]`                                      | 데이터를 처리할 스테이지를 순서대로 적은 배열입니다.                                                                            |
| 집계 파이프라인 스테이지 | `$match`, `$group`, `$unwind`, `$lookup`, `$bucket`, `$project`, `$sort` | 파이프라인의 한 단계입니다. 문서를 거르거나, 묶거나, 펼치거나, 연결하거나, 결과 모양을 바꿉니다. `$group`과 `$unwind`는 **명령이나 메서드가 아니라 스테이지**입니다. |
| 집계 표현식·연산자    | `$sum`, `$avg`, `$cond`, `$eq`                                           | 스테이지 안에서 합계·평균·조건 비교·조건 분기를 계산합니다.                                                                       |
| 필드 경로 표현식     | `'$category'`, `'$fee'`                                                  | 현재 파이프라인 문서에서 그 필드의 값을 가져옵니다. 문자열처럼 보이지만 앞의 `$`는 필드값 참조를 뜻합니다.                                           |

> **읽는 순서**: `aggregate()`가 파이프라인을 실행하고 → 파이프라인 안의 스테이지가 위에서 아래로 문서를 처리하며 → 각 스테이지 안에서 표현식·연산자가 값을 계산합니다.

## 오늘 완성할 결과

- `$group`으로 같은 값끼리 묶어 개수·평균을 구한다.
- `$unwind`로 배열을 풀어서 원소 단위로 집계한다.
- `$lookup`으로 참조된 다른 컬렉션의 값을 끌어와 집계한다.
- `$bucket`으로 숫자 값을 구간으로 나눠 묶는다.
- `$project`, `$cond`로 집계 결과에 새 필드를 계산해서 추가한다.
- `$match`로 현재 신청처럼 필요한 문서만 먼저 남긴다.

---
## 1. 시작 전 확인

```javascript
use('culture_program_service');
db.getCollection('programs').countDocuments({});       // 7
db.getCollection('reservations').countDocuments({});    // 22
```

> M05에서 `PG-003`의 `S-006`, `PG-005`의 `S-010`이 `모집중`으로 바뀌었고, `PG-004`에는 `S-016`이 추가됐습니다. 오늘 집계 결과는 이 최신 상태를 기준으로 합니다.

---
## 2. 배열 없이 묶기: `$group`

> **이 장의 목적**: `aggregate()`와 `$group`의 기본 구조를 익히고, 배열이 아닌 단일 값 필드를 기준으로 개수를 센다.

```javascript
db.getCollection('programs').aggregate([
  { $group: { _id: '$category', programCount: { $sum: 1 } } },
  { $sort: { programCount: -1 } }
]);
```

| 부분 | 뜻 |
|---|---|
| `aggregate([...])` | 집계 파이프라인 배열을 실행하는 **컬렉션 메서드**입니다. |
| `$group` | 같은 값끼리 묶는 **집계 파이프라인 스테이지**입니다. RDB의 `GROUP BY`와 같은 역할입니다. |
| `_id: '$category'` | `$group` 스테이지의 묶는 기준입니다. `'$category'`는 문서의 `category` 필드값을 뜻하고, 결과의 `_id`는 그룹 이름처럼 표시됩니다. |
| `$sum: 1` | `$group` 안에서 쓰는 집계 연산자입니다. 그룹에 문서가 한 건 들어올 때마다 1을 더해 `COUNT(*)`처럼 셉니다. |
| `$sort` | 결과를 정렬하는 집계 파이프라인 스테이지입니다. `-1`은 내림차순입니다. |

실행 결과는 `디지털 생활`이 2건, 나머지 다섯 분야가 각각 1건입니다.

> **코드 흐름**: 처음에는 `programs` 문서 7건이 들어옵니다. `$group`이 `category` 값이 같은 문서를 한 묶음으로 만들고, 각 묶음에서 `$sum: 1`이 문서 수를 셉니다. 그 결과를 `$sort`가 많은 순으로 정렬합니다. 집계는 결과만 만들며 원본 문서는 바꾸지 않습니다.

#### 직접 작성 문제

지역(`region`)별 프로그램 수를 구하세요.

---
## 3. 배열을 풀어서 묶기: `$unwind`

> **이 장의 목적**: 배열 필드는 `$group` 전에 먼저 풀어야 한다는 것을 이해하고, 태그별 등장 횟수를 구한다.

`tags`는 문서 하나에 값이 여러 개 든 배열입니다. 이대로 `$group`하면 **배열 전체가 하나의 값처럼 취급**됩니다.

```javascript
// 이렇게 하면 원하는 결과가 안 나옵니다
db.getCollection('programs').aggregate([
  { $group: { _id: '$tags', programCount: { $sum: 1 } } }
]);
```

`_id`에 태그 하나하나가 아니라 배열 전체(`['공예','초급','주말']`)가 그대로 나옵니다. 태그 하나씩 세려면 먼저 **배열을 풀어야** 합니다.

```javascript
db.getCollection('programs').aggregate([
  { $unwind: '$tags' },
  { $group: { _id: '$tags', programCount: { $sum: 1 } } },
  { $sort: { programCount: -1 } }
]);
```

| 부분                 | 뜻                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------- |
| `$unwind`          | 배열의 원소를 한 개씩 꺼내 파이프라인 문서를 늘리는 **집계 파이프라인 스테이지**입니다.                                   |
| `$unwind: '$tags'` | `tags` 배열을 대상으로 지정합니다. 태그가 3개인 문서 1건은, 다른 필드는 그대로 둔 채 태그 하나씩을 가진 파이프라인 문서 3건으로 펼쳐집니다. |
| `$group`           | 펼쳐진 문서의 `tags` 값이 같은 것끼리 묶습니다. 따라서 태그 하나의 등장 횟수를 셀 수 있습니다.                            |

`초급`과 `주말`이 각각 3건, `디지털`이 2건, 나머지는 1건씩입니다.

> **왜 필요한가**: `category`는 문서마다 값이 하나인 단일 값 필드입니다. 반면 `tags`는 한 문서에 여러 값이 들어 있는 배열입니다. 배열 전체를 `$group`하면 `['공예', '초급', '주말']` 같은 배열 묶음이 생길 뿐, `초급`이라는 태그만 따로 셀 수 없습니다. `$unwind`가 **배열을 원소 단위로 바꾼 뒤에야 `$group`이 태그별로** 묶을 수 있습니다.

#### 확인합니다.

1. 어떤 프로그램의 `tags`가 `['초급', '초급', '주말']`이라면, 현재 `$unwind`와 `$group` 결과에서 `초급`은 몇 건 입니까? 이 결과는 “초급 태그가 적힌 횟수”와 “초급 프로그램 수” 중 무엇을 뜻합니까?

---
## 4. 참조된 컬렉션 끌어오기: `$lookup`

> **이 장의 목적**: `reservations`와 `participants`처럼 참조로 나뉜 컬렉션을 `$lookup`으로 연결하고, 취소를 제외한 **현재 신청 건수**를 지역별로 집계한다.

먼저 현재 신청 상태의 예약 수를 확인합니다.

```javascript
db.getCollection('reservations').countDocuments({ status: '신청' }); // 18
```

**지역별 현재 신청 건수를 구합니다**. `region`은 `participants`에 있고, 예약 상태와 예약 정보는 `reservations`에 있으므로 두 컬렉션을 연결해야 합니다.

```javascript
db.getCollection('reservations').aggregate([
  { $match: { status: '신청' } },
  {
    $lookup: {
      from: 'participants',
      localField: 'participantId',
      foreignField: 'participantId',
      as: 'participantInfo'
    }
  },
  { $unwind: '$participantInfo' },
  { $group: { _id: '$participantInfo.region', reservationCount: { $sum: 1 } } },
  { $sort: { reservationCount: -1 } }
]);
```

| 부분                              | 뜻                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| `$match`                        | 조건에 맞는 문서만 다음 단계로 보내는 **집계 파이프라인 스테이지**입니다. 여기서는 `status`가 `'신청'`인 18건만 남겨 취소 4건을 제외합니다.            |
| `$lookup`                       | 다른 컬렉션의 문서를 연결하는 **집계 파이프라인 스테이지**입니다. RDB의 `JOIN`에 가장 가까운 역할입니다.                                   |
| `from: 'participants'`          | 연결할 대상 컬렉션 이름입니다.                                                                                   |
| `localField: 'participantId'`   | 현재 컬렉션인 `reservations`에서 연결 기준으로 쓸 필드입니다.                                                           |
| `foreignField: 'participantId'` | 대상 컬렉션인 `participants`에서 비교할 필드입니다.                                                                 |
| `as: 'participantInfo'`         | 연결된 참가자 문서를 담을 새 배열 필드 이름입니다. `$lookup`의 결과는 **연결 문서가 한 건이어도 배열**입니다.                               |
| `$unwind: '$participantInfo'`   | `$lookup`이 만든 `participantInfo` 배열을 한 문서씩 풀어, 이후 스테이지에서 `participantInfo.region`을 일반 필드처럼 사용하게 합니다. |
| `$group`                        | 펼쳐진 참가자 정보의 지역별로 현재 신청 건수를 셉니다.                                                                     |
| `$sort`                         | 신청 건수가 많은 지역부터 결과를 정렬합니다.                                                                           |

결과는 수원 6건, 성남 6건, 화성 3건, 용인 2건, 안양 1건입니다. 합계는 앞에서 확인한 현재 신청 18건과 같아야 합니다.

> **코드 흐름**: `$match`가 취소 예약을 먼저 제외합니다. `$lookup`이 각 예약에 참가자 정보를 배열로 붙이고, `$unwind`가 그 배열을 한 건씩 풉니다. 그 뒤 `$group`이 참가자 지역별로 수를 세고, `$sort`가 결과를 정렬합니다. `$match`를 맨 앞에 둔 이유는 필요 없는 취소 예약을 연결·집계하기 전에 제외하기 위해서 입니다.

#### 확인합니다.

1. 현재 파이프라인의 `$match`를 `$lookup` 뒤로 옮겨도 지역별 현재 신청 건수는 같게 나옵니다. 그런데도 `$match`를 맨 앞에 두는 편이 더 적절한 이유는 무엇입니까?

2. `participants` 컬렉션에 같은 `participantId`를 가진 문서가 실수로 두 건 들어 있다면, `$lookup` 뒤의 지역별 신청 건수에는 어떤 문제가 생길 수 있습니까?

### 4-1. `$lookup`, `$unwind`과 SQL JOIN 비교

`$lookup`은 다른 컬렉션의 관련 정보를 연결한다는 점에서 SQL의 `JOIN`과 비슷합니다.

예를 들어 `reservations` 컬렉션에는 예약 번호, 참가자 번호 등이 저장되어 있고, `participants` 컬렉션에는 참가자의 지역 정보가 저장되어 있습니다.

예약 문서의 `participantId`와 참가자 문서의 `participantId`를 연결하면, **예약 정보와 함께 참가자의 지역도 사용**할 수 있습니다.

SQL에서는 다음과 같이 작성합니다.

```sql
SELECT *
FROM reservations r
JOIN participants p
  ON r.participant_id = p.participant_id;
````

MongoDB에서는 집계 파이프라인 안에서 `$lookup`을 사용합니다.

```javascript
{
  $lookup: {
    from: 'participants',
    localField: 'participantId',
    foreignField: 'participantId',
    as: 'participantInfo'
  }
}
```

`$lookup`의 연결 목적은 SQL JOIN과 비슷하지만, 결과 형태에는 차이가 있습니다.

| 구분             | SQL `JOIN`              | MongoDB `$lookup`                          |
| -------------- | ----------------------- | ------------------------------------------ |
| 연결 대상          | 테이블                     | 컬렉션                                        |
| 연결 결과          | 상대 테이블의 열이 한 행에 결합됩니다.  | 연결된 문서가 지정한 필드의 배열에 들어갑니다.                 |
| 연결 결과가 한 건일 때  | 바로 열처럼 사용할 수 있습니다.      | `participantInfo: [ { ... } ]`처럼 배열 형태입니다. |
| 연결 결과가 여러 건일 때 | 조건에 맞는 행이 여러 행으로 나타납니다. | 배열 안에 여러 문서가 들어갑니다.                        |

예를 들어 `$lookup` 실행 뒤 예약 문서는 아래처럼 보일 수 있습니다.

```javascript
{
  reservationId: 'R-001',
  participantId: 'P-001',
  participantInfo: [
    {
      participantId: 'P-001',
      region: '수원'
    }
  ]
}
```

이후 `participantInfo.region`을 일반 필드처럼 사용하려면, 배열을 한 건씩 펼치는 `$unwind`를 사용합니다.

```javascript
{ $unwind: '$participantInfo' }
```

`$lookup`과 기본 `$unwind`를 함께 사용하면 SQL의 `INNER JOIN`과 가장 비슷하게 동작합니다.

```javascript
{
  $lookup: {
    from: 'participants',
    localField: 'participantId',
    foreignField: 'participantId',
    as: 'participantInfo'
  }
},
{ $unwind: '$participantInfo' }
```

기본 `$unwind`는 `participantInfo` 배열이 비어 있는 예약 문서를 결과에서 제외합니다. 즉, 참가자 정보가 연결되는 예약만 남습니다. 따라서, 반대로 **참가자 정보가 연결되지 않은 예약도 결과에 남기고 싶다면, `$unwind`에 `preserveNullAndEmptyArrays: true`를 지정**합니다.

```javascript
{
  $unwind: {
    path: '$participantInfo',
    preserveNullAndEmptyArrays: true // 옵션
  }
}
```

> path는 펼칠 배열을 지정하는 항목입니다. 따라서, `{ $unwind: '$participantInfo' }`와 `$unwind: { path: '$participantInfo' }` 는 같은 동작입니다.

이는 SQL의 `LEFT JOIN`과 가장 비슷합니다.

```sql
SELECT *
FROM reservations r
LEFT JOIN participants p
  ON r.participant_id = p.participant_id;
```

연결되지 않은 예약은 남지만, 참가자 정보는 없는 상태가 됩니다. 따라서 `participantInfo.region`은 값이 없거나 `null`처럼 보일 수 있습니다.

> **정리:** `$lookup`은 연결 결과를 배열로 붙입니다.  
> 기본 `$unwind`는 연결 결과가 없는 문서를 제외하므로 `INNER JOIN`과 비슷합니다.  
> `preserveNullAndEmptyArrays: true`를 사용하면 연결되지 않은 문서도 남으므로 `LEFT JOIN`과 비슷합니다.

**현재 실습 데이터에서는 모든 예약의 참가자 정보가 정상적으로 연결**됩니다. 따라서 INNER JOIN 형태와 LEFT JOIN 형태를 실행해도 **결과 건수는 같게 나옵니다**. 두 방식의 차이는 참가자 정보가 없는 예약이 존재할 때 나타납니다.

**실습파일에서 임시 데이터를 입력하고 각 JOIN의 결과 건수를 확인해봅니다.**
> `$group`과 `$sort`는 필요 없습니다. 건수 확인은 파이프라인 마지막에 `{ $count: 'resultCount' }` 만 추가합니다.

---
## 5. 숫자를 구간으로 묶기: `$bucket`

> **이 장의 목적**: 프로그램 요금을 금액 하나하나로 나누어 세는 대신, 5,000원 미만·5,000원 이상 10,000원 미만처럼 **요금 구간별**로 묶어 분포를 확인하는 `$bucket`을 익힙니다.

요금을 그대로 `$group` 기준으로 쓰면 프로그램마다 요금이 달라 그룹이 의미 없게 나뉩니다. 구간으로 나눕니다.

```javascript
db.getCollection('programs').aggregate([
  {
    $bucket: {
      groupBy: '$fee',
      boundaries: [0, 5000, 10000, 20000],
      default: '20000 이상',
      output: { programCount: { $sum: 1 } }
    }
  }
]);
```

| 부분 | 뜻 |
|---|---|
| `$bucket` | 숫자값을 미리 정한 구간으로 나누는 **집계 파이프라인 스테이지**입니다. |
| `groupBy: '$fee'` | 각 프로그램의 `fee` 값을 가져와 어느 구간에 넣을지 판단합니다. |
| `boundaries: [0, 5000, 10000, 20000]` | 네 경계값이 세 구간을 만듭니다. 각 구간은 시작값 이상, 다음 경계값 미만입니다. 따라서 `0 이상 5000 미만`, `5000 이상 10000 미만`, `10000 이상 20000 미만`입니다. |
| `default: '20000 이상'` | 위 세 구간에 속하지 않는 값의 결과 그룹 이름입니다. 현재 자료에는 없지만 요금이 20,000원 이상이면 이 그룹에 들어갑니다. |
| `output: { programCount: { $sum: 1 } }` | 각 요금 구간에 들어온 문서 수를 셉니다. `$sum`은 `$bucket` 스테이지 안에서 쓰는 집계 연산자입니다. |

결과는 `0`(0~4999원) 1건, `5000`(5000~9999원) 3건, `10000`(10000~19999원) 3건입니다.

> `$bucket` 결과의 `_id`는 각 구간의 **시작 경계값**입니다. 따라서 `_id: 5000`은 요금이 정확히 5,000원이라는 뜻이 아니라, `5,000 이상 10,000 미만` 구간을 뜻합니다.

#### 확인합니다.

1. 요금이 각각 `5000`, `10000`, `20000`원인 프로그램을 추가했다면, 세 프로그램은 어느 `_id` 그룹에 들어갑니까? 그 이유도 설명해 봅니다.

---
## 6. 계산된 필드 추가하기: `$project`, `$cond` [필수]

> **이 장의 목적**: 원래 없던 값을 조건에 따라 계산해서 새 필드로 추가하는 `$project`와 `$cond`를 익힌다.

```javascript
db.getCollection('programs').aggregate([
  {
    $project: {
      _id: 0,
      programId: 1,
      programName: 1,
      fee: 1,
      feeType: { $cond: { if: { $eq: ['$fee', 0] }, then: '무료', else: '유료' } }
    }
  }
]);
```

| 부분 | 뜻 |
|---|---|
| `$project` | 결과에 표시할 필드와 새 계산 필드를 정하는 **집계 파이프라인 스테이지**입니다. 원본 문서를 수정하지 않고 파이프라인 결과의 모양만 정합니다. |
| `_id: 0` | MongoDB가 자동으로 포함하는 `_id`를 결과에서 제외합니다. |
| `programId: 1`, `programName: 1`, `fee: 1` | 원본 문서의 해당 필드값을 결과에 그대로 포함합니다. |
| `$cond` | 조건에 따라 둘 중 하나의 값을 고르는 집계 표현식입니다. RDB의 `CASE WHEN`과 비슷합니다. |
| `$eq: ['$fee', 0]` | `fee` 필드값과 `0`이 같은지 비교하는 표현식입니다. 참 또는 거짓을 만듭니다. |
| `if`, `then`, `else` | 조건(`if`)이 참이면 `then`, 거짓이면 `else` 값을 사용합니다. |

`fee`가 `0`인 `PG-002`만 `feeType: '무료'`이고, 나머지는 `'유료'`여야 합니다.

> **코드 흐름**: 문서마다 `$eq`가 `fee`가 0인지 판단합니다. 그 결과를 `$cond`가 받아 `무료` 또는 `유료`를 고릅니다. `$project`는 이 계산값을 `feeType`이라는 새 결과 필드로 표시합니다.

#### 확인합니다.

1. 결과에는 `programId`, `programName`, `feeType`만 표시하고 싶고, `fee`는 표시하지 않으려 합니다. `find()`의 Projection만으로 같은 결과를 만들 수 있습니까? 만들 수 없다면 이유는 무엇입니까?

---
## 7. 종합 미션: 운영 요청 라운드

> **이 장의 목적**: 오늘 배운 `$group`, `$unwind`, `$lookup`, `$bucket`, `$project`를 조합해서 새로운 요청을 스스로 해결한다.

각 요청을 실행하기 전에 **어떤 컬렉션에서 시작하고, 어떤 스테이지가 필요한지** 먼저 적어 봅니다.

### 요청 1. 분야별 평균 요금

**프로그램의 분야(`category`)별로 평균 요금을 구하고 정렬하세요. `$sum` 대신 `$avg`를 사용합니다.**

> `$avg`는 `$group` 안에서 쓰는 집계 연산자입니다. 같은 그룹에 들어온 숫자값의 평균을 계산합니다. `$group`은 스테이지이고 `$avg`는 그 스테이지 안의 계산 역할이라는 점을 구분합니다.

- 시작할 컬렉션: `______` / 필요한 스테이지: `______`

**(결과: 공예 15000, 요리 12000, 디지털 생활 9000, 생활원예 7000, 생활예술 5000, 건강 0)**

### 요청 2. 신청 상태별 건수

**`reservations`에서 `status`(`신청`/`취소`)별 건수를 구하세요. 참조 연결이 필요 없는 간단한 집계입니다.**

> 이 요청은 전체 예약 22건을 상태별로 나누는 것입니다. 따라서 `$match`를 쓰지 않습니다. `$match`를 추가하면 특정 상태만 남아 두 상태를 비교할 수 없게 됩니다.

- 시작할 컬렉션: `______` / 필요한 스테이지: `______`

**(결과: 신청 18, 취소 4)**

### 요청 3. 현재 신청 기준 프로그램별 신청 건수, 프로그램 이름과 함께 보기

**취소된 예약을 제외하고 `reservations`를 `programId`로 묶어 현재 신청 건수를 셉니다. 그다음 `$lookup`으로 `programs`를 연결해 프로그램 이름과 함께 표시하세요.**

> 이 요청의 순서는 `$match` → `$group` → `$lookup` → `$unwind` → `$project` → `$sort`입니다. 먼저 현재 신청만 남기고, 그 결과를 프로그램별로 묶은 뒤 프로그램 정보를 연결합니다.

- 시작할 컬렉션: `______` / 필요한 스테이지: `______`

**(결과: `PG-004` 4건, `PG-005`·`PG-007` 각 3건, `PG-001`·`PG-002`·`PG-003`·`PG-006` 각 2건입니다)**

작성한 파이프라인을 실행하고, 결과가 요청과 맞는지 확인합니다.

---
## 8. RDB와 비교

> **이 장의 목적**: 오늘 배운 집계 문법을 RDB의 대응 문법과 나란히 정리한다.

| 하고 싶은 것 | RDB(SQL) | MongoDB |
|---|---|---|
| 같은 값끼리 묶어 개수 세기 | `GROUP BY`, `COUNT(*)` | `$group`, `$sum: 1` |
| 평균 구하기 | `AVG()` | `$avg` |
| 여러 값 목록을 펼쳐서 집계 | `tags` 테이블과 프로그램-태그 연결 테이블 같은 별도 구조 필요 | `$unwind` 후 `$group` |
| 다른 테이블 연결 | `JOIN` | `$lookup` |
| 숫자를 구간으로 나누기 | `CASE WHEN fee < 5000 THEN ... END` + `GROUP BY` | `$bucket` |
| 조건에 따라 다른 값 표시 | `CASE WHEN ... THEN ... END` | `$project` + `$cond` |

---
## 9. 마무리 확인

> **이 장의 목적**: 오늘 만든 집계 파이프라인들이 올바른 결과를 내는지, 데이터가 변경 없이 그대로인지 최종 점검한다.

```javascript
db.getCollection('programs').countDocuments({});       // 7
db.getCollection('reservations').countDocuments({});    // 22
```

- [ ] 분야별, 지역별 프로그램 수를 `$group`으로 구했습니다.
- [ ] 태그별 등장 횟수를 `$unwind` + `$group`으로 구했습니다.
- [ ] `$lookup`으로 지역별 신청 건수를 구했습니다.
- [ ] `$bucket`으로 요금대별 프로그램 수를 구했습니다.
- [ ] `$project` + `$cond`로 무료/유료를 표시했습니다.
- [ ] 종합 미션 세 가지를 모두 시도했습니다.
- [ ] `programs`, `reservations` 건수는 오늘 실습 전후로 그대로입니다(집계는 원본 데이터를 바꾸지 않습니다).

