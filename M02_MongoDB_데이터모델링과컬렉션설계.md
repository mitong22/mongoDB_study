# M02. MongoDB 데이터 모델링과 컬렉션 설계

> 선행 조건: M01 완료. `programs` 컬렉션에 `PG-001`~`PG-006` 6건이 있습니다.
> 실습 파일: `M02_실습.mongodb.js` (학생용), `M02_실습_강사용.mongodb.js` (강사용)
> 사용 데이터: RDB `participants` 20건 전체, 신규 예약 데이터 22건, 신규 프로그램 1건(PG-007)

M01에서는 프로그램과 일정을 문서 하나로 합쳤습니다. 오늘은 아직 다루지 않은 정보 — 강사, 참가자, 예약 — 을 어디에 어떤 모양으로 저장할지 판단하고, 실제로 컬렉션을 만듭니다.

## 오늘 완성할 결과

- 포함(embed)과 참조(reference)를 구분하는 네 가지 판단 기준을 세운다.
- 강사 정보를 새 프로그램의 일정 배열에 포함해서 저장한다.
- 참가자 20명을 별도 컬렉션에 저장한다.
- 예약 22건을 별도 컬렉션에 저장한다.
- MongoDB의 참조가 RDB의 외래 키와 다르게 강제되지 않는다는 것을 확인한다.

---
## 1. 시작 전 확인 

> **이 장의 목적**: M01에서 저장한 6개 프로그램이 그대로 있는지 확인하고 오늘 작업을 시작한다.

```javascript
use('culture_program_service');
db.getCollection('programs').countDocuments({});
```

`6`이 나와야 합니다. `PG-001`부터 `PG-006`까지 있는지 한 번 더 확인합니다.

```javascript
db.getCollection('programs').find({});
```

`PG-001`부터 `PG-006`까지 6건이 있는지 확인합니다.

---
## 2. 포함이냐 참조냐: 판단 기준 세우기

> **이 장의 목적**: 정보를 문서 안에 포함할지, 별도 컬렉션으로 참조할지 판단하는 기준 네 가지를 세운다. 이 기준은 이후 3~5장에서 반복해서 적용한다.

### 2-1. 판단 기준 네 가지

| 질문                     | 포함(embed)에 가까운 답 | 참조(reference)에 가까운 답 |
| ---------------------- | ---------------- | -------------------- |
| 부모 문서와 항상 함께 읽습니까?     | 예                | 아니오, 따로 조회할 때가 많음    |
| 다른 문서에서도 독립적으로 필요합니까?  | 아니오              | 예 (여러 곳에서 재사용됨)      |
| 개수가 한 문서 안에서 계속 늘어납니까? | 아니오, 몇 건으로 제한적   | 예, 시간이 지날수록 늘어남      |
| 따로 자주 수정됩니까?           | 아니오              | 예                    |

하나의 질문만으로 결정하지 않고, 네 가지를 함께 고려합니다.

### 2-2. M01에서 이미 내린 결정, 기준으로 재확인 

M01에서는 `schedules`, `tags`, `preparationItems`를 모두 포함(배열)으로 저장했습니다. 위 네 기준으로 다시 확인합니다.

| 정보              | 네 기준 적용 결과                                         | M01의 결정 |
| --------------- | -------------------------------------------------- | ------- |
| `schedules`(일정) | 항상 함께 읽음 / 다른 곳에서 안 씀 / 프로그램당 몇 건뿐 / 통째로 안 바뀜 → 포함 | 포함 (일치) |
| `tags`(태그)      | 항상 함께 읽음 / 다른 곳에서 안 씀 / 몇 개뿐 / 거의 안 바뀜 → 포함        | 포함 (일치) |

오늘은 이 기준을 아직 판단하지 않은 세 가지(강사, 참가자, 예약)에 적용합니다.

#### 확인합니다.

1. 위 네 기준 중 하나만 참조 쪽으로 나오고 나머지 셋은 포함 쪽으로 나온다면, 어떻게 판단해야 할까요? (정답은 없습니다. 각자 생각을 말해 봅니다)

---
## 3. 강사 정보 배치 판단 

> **이 장의 목적**: 강사 정보에 네 가지 기준을 적용해서 포함으로 판단하고, 새 프로그램(PG-007)을 만들면서 실제로 반영한다.

### 3-1. 기준 적용하기

같은 프로그램이라도 회차(일정)마다 강사가 다를 수 있습니다. 예를 들어 1회차는 김도예 강사가, 2회차는 이공예 강사가 진행할 수 있습니다.

| 질문 | 강사 정보에 대한 답 |
|---|---|
| 부모(일정)와 항상 함께 읽는가? | 예. 일정을 볼 때 강사도 함께 봅니다. |
| 다른 문서에서도 독립적으로 필요한가? | 이번 서비스에서는 아니오. 강사 이름·연락처만 필요합니다. |
| 계속 늘어나는가? | 아니오. 일정 하나에 강사 하나입니다. |
| 따로 자주 수정되는가? | 아니오. |

네 기준 모두 포함 쪽입니다. 강사 정보는 **일정(`schedules`) 배열의 각 객체 안에 중첩 객체로 포함**합니다.

> 만약 강사 소속·경력·자격증까지 관리하고 여러 프로그램에 반복 배정한다면, 그때는 강사를 별도 컬렉션으로 분리하는 편이 나을 수 있습니다. 지금은 그 정도로 복잡하지 않습니다.

### 3-2. PG-007 작성하기 

M01에서 이미 배운 `insertOne()`만 사용합니다. (문서 값을 나중에 바꾸는 방법은 다음 자료 M03에서 배웁니다.)

`M02_실습.mongodb.js`의 `[1]`에 아래 자료로 `insertOne()`을 완성합니다.

**PG-007 입력 자료**

| 항목 | 값 |
|---|---|
| 번호 / 이름 | PG-007 / 가을 텃밭 가꾸기 |
| 분야 / 지역 | 생활원예 / 성남 |
| 설명 | 작은 텃밭에서 채소를 기르는 생활원예 활동 |
| 요금 / 온라인 여부 | 7000 / 아니오 |
| 기관 / 연락처 | 성남 도시농업센터 / 031-8000-1007 |
| 태그 | 원예, 텃밭, 주말 |
| 준비물 | 장갑, 모종삽 |

| 일정 번호 | 날짜         | 시각    | 장소      |  정원 | 상태  | 강사 이름 | 강사 연락처        |
| ----- | ---------- | ----- | ------- | --: | --- | ----- | ------------- |
| S-013 | 2026-09-19 | 10:00 | 성남 도시텃밭 |  16 | 모집중 | 노텃밭   | 010-2000-3001 |
| S-014 | 2026-09-26 | 10:00 | 성남 도시텃밭 |  16 | 모집중 | 하모종   | 010-2000-3002 |

`instructor`는 `schedules` 배열 안, 각 일정 객체 안에 중첩 객체로 넣습니다.

결과를 확인합니다.

```javascript
db.getCollection('programs').find({ programId: 'PG-007' });
```

두 일정 모두 `instructor`가 있고, 이름이 서로 다른지 확인합니다.

### 3-3. 스키마가 강제되지 않는다는 것 확인하기

```javascript
db.getCollection('programs').find({ programId: 'PG-001' });
```

`PG-001`은 여전히 `instructor`가 없습니다. 오류 없이 조회되고, 단지 필드가 없을 뿐입니다.

> RDB에서는 테이블의 모든 행이 같은 열 구조를 가집니다. `program_schedules`에 `instructor` 열을 추가하면 이미 있던 모든 행에도 그 열이 생기고 값이 없으면 `NULL`이 채워집니다. MongoDB는 다릅니다. 같은 컬렉션 안에서도 문서마다 필드 구성이 다를 수 있습니다. `PG-007`은 `instructor`가 있고 `PG-001`~`PG-006`은 없어도 일곱 문서 모두 정상입니다.

#### 확인합니다.

1. `PG-007`의 두 일정 중 하나는 아직 강사가 정해지지 않았다고 가정합니다. `instructor` 필드를 어떻게 처리하는 게 좋을까요? (필드 자체를 생략하기, 빈 문자열 넣기, `null` 넣기 등 여러 방법을 놓고 이야기해 봅니다)
2. 만약 강사가 여러 프로그램에 반복 배정되고 소속·경력까지 관리해야 한다면, 2-1의 네 기준 중 어느 것이 참조 쪽으로 바뀔까요?

---
## 4. 참가자 컬렉션 설계

> **이 장의 목적**: 참가자 정보에 네 가지 기준을 적용해서 참조(별도 컬렉션)로 판단하고, RDB의 참가자 20명 전체를 옮긴다.

### 4-1. 기준 적용하기

참가자 정보를 저장할 때 흔히 드는 유혹은 "예약 기록마다 참가자 이름·연락처를 그대로 복사해서 같이 넣는 것"입니다. 이렇게 하면 예약 하나만 조회해도 참가자 정보를 바로 볼 수 있어 편해 보입니다. 이 유혹을 기준으로 판단해봅니다.

| 질문                   | 참가자 정보에 대한 답                                       |
| -------------------- | -------------------------------------------------- |
| 부모(예약)와 항상 함께 읽는가?   | 아니오. 참가자 정보(연락처 등)는 예약과 상관없이 그 자체로 조회·수정될 때가 많습니다. |
| 다른 문서에서도 독립적으로 필요한가? | 예. 한 참가자가 여러 프로그램에 신청할 수 있습니다.                     |
| 계속 늘어나는가?            | 예. 참가자 수는 계속 늘어납니다.                                |
| 따로 자주 수정되는가?         | 예. 연락처·안내 수신 동의가 자주 바뀝니다.                          |

네 기준 모두 참조 쪽입니다. 참가자는 **별도의 `participants` 컬렉션**으로 만듭니다.

> 만약 예약마다 참가자 정보를 복사해서 넣었다면, 참가자가 전화번호를 바꿀 때마다 그 참가자의 **모든 예약 기록**을 찾아서 다 고쳐야 합니다. 참가자를 별도 컬렉션으로 두고 `participantId`만 참조하면, 참가자 문서 하나만 고치면 됩니다.

### 4-2. 문서 구조

RDB의 `participants` 테이블과 같은 정보를 사용합니다.

| 필드 | RDB의 대응 열 | 형태 |
|---|---|---|
| `participantId` | `participant_id` | 문자열 |
| `name` | `name` | 문자열 |
| `region` | `region` | 문자열 |
| `preferredCategory` | `preferred_category` | 문자열 |
| `phone` | `phone` | 문자열 |
| `joinedDate` | `joined_date` | 문자열 |
| `noticeAgreed` | `notice_agreed` | 불리언 (`true`/`false`) |

> RDB에서는 `notice_agreed`를 `'Y'`/`'N'` 문자열로 저장했습니다. **MongoDB에서는 `true`/`false` 불리언으로 저장**합니다.

### 4-3. 참가자 5명 직접 입력하기

`M02_실습.mongodb.js`의 `[1]`에 아래 5명을 `insertMany()`로 작성합니다.

| ID    | 이름  | 지역  | 관심 분야  | 연락처           | 등록일        | 안내수신  |
| ----- | --- | --- | ------ | ------------- | ---------- | ----- |
| P-001 | 김서윤 | 수원  | 공예     | 010-2468-1357 | 2026-08-01 | true  |
| P-002 | 박도윤 | 성남  | 건강     | 010-9753-2468 | 2026-08-01 | false |
| P-003 | 이민지 | 수원  | 디지털 생활 | 010-1357-8642 | 2026-08-02 | true  |
| P-004 | 최하준 | 용인  | 요리     | 010-8642-7531 | 2026-08-02 | false |
| P-005 | 정다은 | 안양  | 건강     | 010-5791-4682 | 2026-08-03 | true  |

작성 후 확인합니다.

```javascript
db.getCollection('participants').find({});
db.getCollection('participants').countDocuments({});
```

`5`가 나와야 하고, `noticeAgreed`가 불리언으로 보이는지 확인합니다.

### 4-4. 나머지 15명 붙여넣기 

아래 코드를 `M02_실습.mongodb.js`의 `[3]`에 복사하여 실행합니다.

```javascript
db.getCollection('participants').insertMany([
  { participantId: 'P-006', name: '한지후', region: '화성', preferredCategory: '공예', phone: '010-4682-5791', joinedDate: '2026-08-03', noticeAgreed: false },
  { participantId: 'P-007', name: '윤채원', region: '성남', preferredCategory: '디지털 생활', phone: '010-7913-2468', joinedDate: '2026-08-04', noticeAgreed: true },
  { participantId: 'P-008', name: '오민재', region: '수원', preferredCategory: '요리', phone: '010-2468-7913', joinedDate: '2026-08-04', noticeAgreed: false },
  { participantId: 'P-009', name: '문예린', region: '용인', preferredCategory: '공예', phone: '010-3579-2468', joinedDate: '2026-08-05', noticeAgreed: false },
  { participantId: 'P-010', name: '고은별', region: '화성', preferredCategory: '건강', phone: '010-1111-2222', joinedDate: '2026-08-06', noticeAgreed: true },
  { participantId: 'P-011', name: '배준호', region: '성남', preferredCategory: '요리', phone: '010-2222-3333', joinedDate: '2026-08-07', noticeAgreed: false },
  { participantId: 'P-012', name: '서유진', region: '수원', preferredCategory: '디지털 생활', phone: '010-3333-4444', joinedDate: '2026-08-08', noticeAgreed: false },
  { participantId: 'P-013', name: '유나경', region: '화성', preferredCategory: '요리', phone: '010-4000-1001', joinedDate: '2026-08-09', noticeAgreed: true },
  { participantId: 'P-014', name: '임현우', region: '안양', preferredCategory: '공예', phone: '010-4000-1002', joinedDate: '2026-08-09', noticeAgreed: false },
  { participantId: 'P-015', name: '조하린', region: '수원', preferredCategory: '건강', phone: '010-4000-1003', joinedDate: '2026-08-10', noticeAgreed: true },
  { participantId: 'P-016', name: '신도윤', region: '성남', preferredCategory: '디지털 생활', phone: '010-4000-1004', joinedDate: '2026-08-10', noticeAgreed: false },
  { participantId: 'P-017', name: '권서아', region: '용인', preferredCategory: '요리', phone: '010-4000-1005', joinedDate: '2026-08-11', noticeAgreed: true },
  { participantId: 'P-018', name: '차민준', region: '화성', preferredCategory: '공예', phone: '010-4000-1006', joinedDate: '2026-08-11', noticeAgreed: false },
  { participantId: 'P-019', name: '노지안', region: '안양', preferredCategory: '디지털 생활', phone: '010-4000-1007', joinedDate: '2026-08-12', noticeAgreed: true },
  { participantId: 'P-020', name: '송예준', region: '수원', preferredCategory: '건강', phone: '010-4000-1008', joinedDate: '2026-08-12', noticeAgreed: false }
]);
```

```javascript
db.getCollection('participants').countDocuments({});
```

`20`이 나와야 합니다.

#### 확인합니다.

1. 만약 참가자 수가 10만 명까지 늘어난다면, 오늘 참조로 결정한 것이 왜 더 유리해지는지 한 가지 이유를 더 들어 봅니다.
2. 지금 `participants` 컬렉션만으로 "이 참가자가 어떤 프로그램에 신청했는지" 확인할 수 있습니까?

---
## 5. 예약 컬렉션 설계 

> **이 장의 목적**: 예약 정보를 배열로 넣지 않고 별도 컬렉션으로 참조하는 이유를 판단하고, 예약 22건을 저장한다.

### 5-1. 기준 적용하기

"프로그램 하나에 신청자 목록을 배열로 넣으면 되지 않을까?"라는 질문이 자연스럽게 나올 수 있습니다. 기준으로 확인합니다.

| 질문 | 예약 정보에 대한 답 |
|---|---|
| 부모(프로그램/일정)와 항상 함께 읽는가? | 아니오. 운영자는 프로그램 상세와 예약 명단을 다른 화면에서 보는 경우가 많습니다. |
| 다른 문서에서도 독립적으로 필요한가? | 예. "이 참가자가 신청한 모든 프로그램"처럼 참가자 관점 조회도 필요합니다. |
| 계속 늘어나는가? | 예. 신청이 몰리면 한 일정에도 수십~수백 건이 쌓입니다. |
| 따로 자주 수정되는가? | 예. 신청 상태가 신청·취소로 자주 바뀝니다. |

네 기준 모두 참조 쪽입니다. 게다가 배열로 넣으면 구체적인 문제가 생깁니다.

- **문서 크기 문제**: **MongoDB 문서 하나는 16MB를 넘을 수 없습니다.** 인기 있는 일정에 신청이 계속 쌓이면 그 일정이 포함된 프로그램 문서가 계속 커집니다.
- **양방향 조회 문제**: "이 일정에 신청한 사람"과 "이 참가자가 신청한 일정"을 둘 다 조회해야 하는데, 예약을 프로그램 안에 넣으면 뒤쪽 질문에 답하기 어렵습니다.

예약은 **별도의 `reservations` 컬렉션**으로 만듭니다.

### 5-2. 문서 구조

| 필드              | 형태  | 설명                                      |
| --------------- | --- | --------------------------------------- |
| `reservationId` | 문자열 |                                         |
| `participantId` | 문자열 | `participants`의 `participantId`를 가리킴    |
| `programId`     | 문자열 | `programs`의 `programId`를 가리킴            |
| `scheduleId`    | 문자열 | `programs.schedules`의 `scheduleId`를 가리킴 |
| `appliedAt`     | 문자열 |                                         |
| `status`        | 문자열 | `'신청'` 또는 `'취소'`                        |

> `programId`는 RDB의 `registrations`에는 없던 필드입니다. RDB는 `schedule_id`로 `program_schedules`를 거쳐 `programs`까지 연결(JOIN)했습니다. MongoDB에는 JOIN이 기본 기능이 아니므로, 자주 함께 조회하는 값은 미리 한 번 더 저장해 두면 유리할 때가 있습니다. 이런 선택을 **비정규화**라고 합니다.

### 5-3. 예약 4건 직접 입력하기

`[4]`에 아래 4건을 `insertMany()`로 작성합니다.

| 예약번호 | 참가자 | 프로그램 | 일정 | 신청시각 | 상태 |
|---|---|---|---|---|---|
| R-001 | P-004 | PG-001 | S-001 | 2026-08-11 13:40 | 신청 |
| R-002 | P-005 | PG-006 | S-012 | 2026-08-15 10:05 | 취소 |
| R-003 | P-019 | PG-004 | S-007 | 2026-08-10 13:40 | 취소 |
| R-004 | P-008 | PG-005 | S-009 | 2026-08-14 13:40 | 신청 |

#### 확인합니다.

```javascript
db.getCollection('reservations').find({});
db.getCollection('reservations').countDocuments({});
```

`4`가 나와야 합니다.

### 5-4. 나머지 18건 붙여넣기

`[5]`에 아래코드를 복사하여 실행합니다.

```javascript
db.getCollection('reservations').insertMany([
  { reservationId: 'R-005', participantId: 'P-018', programId: 'PG-004', scheduleId: 'S-007', appliedAt: '2026-08-14 14:55', status: '신청' },
  { reservationId: 'R-006', participantId: 'P-001', programId: 'PG-007', scheduleId: 'S-013', appliedAt: '2026-08-15 17:30', status: '신청' },
  { reservationId: 'R-007', participantId: 'P-011', programId: 'PG-003', scheduleId: 'S-005', appliedAt: '2026-08-12 10:05', status: '신청' },
  { reservationId: 'R-008', participantId: 'P-003', programId: 'PG-004', scheduleId: 'S-007', appliedAt: '2026-08-12 14:55', status: '취소' },
  { reservationId: 'R-009', participantId: 'P-002', programId: 'PG-006', scheduleId: 'S-012', appliedAt: '2026-08-10 17:30', status: '신청' },
  { reservationId: 'R-010', participantId: 'P-003', programId: 'PG-005', scheduleId: 'S-009', appliedAt: '2026-08-15 16:10', status: '신청' },
  { reservationId: 'R-011', participantId: 'P-019', programId: 'PG-002', scheduleId: 'S-004', appliedAt: '2026-08-10 13:40', status: '신청' },
  { reservationId: 'R-012', participantId: 'P-010', programId: 'PG-001', scheduleId: 'S-002', appliedAt: '2026-08-10 17:30', status: '신청' },
  { reservationId: 'R-013', participantId: 'P-009', programId: 'PG-004', scheduleId: 'S-008', appliedAt: '2026-08-12 11:20', status: '신청' },
  { reservationId: 'R-014', participantId: 'P-012', programId: 'PG-003', scheduleId: 'S-006', appliedAt: '2026-08-12 10:05', status: '신청' },
  { reservationId: 'R-015', participantId: 'P-020', programId: 'PG-006', scheduleId: 'S-011', appliedAt: '2026-08-15 13:40', status: '신청' },
  { reservationId: 'R-016', participantId: 'P-006', programId: 'PG-004', scheduleId: 'S-008', appliedAt: '2026-08-15 13:40', status: '신청' },
  { reservationId: 'R-017', participantId: 'P-011', programId: 'PG-007', scheduleId: 'S-014', appliedAt: '2026-08-10 13:40', status: '신청' },
  { reservationId: 'R-018', participantId: 'P-002', programId: 'PG-007', scheduleId: 'S-013', appliedAt: '2026-08-12 10:05', status: '신청' },
  { reservationId: 'R-019', participantId: 'P-007', programId: 'PG-005', scheduleId: 'S-010', appliedAt: '2026-08-12 13:40', status: '신청' },
  { reservationId: 'R-020', participantId: 'P-016', programId: 'PG-004', scheduleId: 'S-007', appliedAt: '2026-08-15 19:05', status: '신청' },
  { reservationId: 'R-021', participantId: 'P-005', programId: 'PG-003', scheduleId: 'S-005', appliedAt: '2026-08-15 14:55', status: '취소' },
  { reservationId: 'R-022', participantId: 'P-012', programId: 'PG-002', scheduleId: 'S-004', appliedAt: '2026-08-11 19:05', status: '신청' }
]);
```

```javascript
db.getCollection('reservations').countDocuments({});
```

`22`가 나와야 합니다.

#### 확인합니다.

1. 그럼에도 예약을 프로그램 문서 안 배열로 넣기로 했다면, 어떤 서비스 상황에서는 그 선택이 오히려 합리적일 수 있을까요? (예: 아주 작은 1회성 행사 등)
2. `reservations`에 `programId`를 중복 저장한 이유는 무엇입니까? 이로 인해 생기는 부담은 무엇입니까?

---
## 6. MongoDB의 참조는 강제되지 않습니다 

> **이 장의 목적**: RDB의 외래 키와 달리, MongoDB의 참조는 존재하지 않는 값도 그대로 저장된다는 것을 직접 확인한다.

실제로 존재하지 않는 참가자 번호로 예약을 저장해 봅니다.

```javascript
db.getCollection('reservations').insertOne({
  reservationId: 'R-099',
  participantId: 'P-999',
  programId: 'PG-001',
  scheduleId: 'S-001',
  appliedAt: '2026-08-16 09:00',
  status: '신청'
});
```

RDB였다면 `FOREIGN KEY constraint failed` 오류가 났을 상황입니다. MongoDB에서는 오류 없이 저장됩니다.

```javascript
db.getCollection('reservations').find({ reservationId: 'R-099' });
```

문서가 그대로 저장되어 있음을 확인합니다. `participantId: 'P-999'`는 `participants`에 실제로 존재하지 않는 번호이지만, MongoDB는 이를 검사하지 않습니다.

> RDB의 `FOREIGN KEY`는 데이터베이스가 직접 참조 무결성을 지켜 줍니다. MongoDB의 참조는 **문자열 값이 같다는 약속**일 뿐이며, 그 값이 실제로 존재하는지는 애플리케이션(우리가 작성하는 코드)이 직접 확인해야 합니다.

실습용 데이터를 정리합니다.

```javascript
db.getCollection('reservations').deleteOne({ reservationId: 'R-099' });
db.getCollection('reservations').countDocuments({});
```

`22`로 돌아왔는지 확인합니다.

---
## 7. 오늘 결정 정리

> **이 장의 목적**: 오늘까지 판단한 다섯 가지 정보(일정, 태그, 강사, 참가자, 예약)의 포함/참조 결정을 한 표로 정리한다.

| 정보      | 결정  | 저장 위치                                             |
| ------- | --- | ------------------------------------------------- |
| 일정      | 포함  | `programs.schedules` (배열)                         |
| 태그, 준비물 | 포함  | `programs.tags`, `programs.preparationItems` (배열) |
| 강사      | 포함  | `programs.schedules[].instructor` (일정별 중첩 객체)     |
| 참가자     | 참조  | 별도 컬렉션 `participants`                             |
| 예약      | 참조  | 별도 컬렉션 `reservations`                             |

---
## 8. RDB와 비교 

> **이 장의 목적**: 오늘 만든 다섯 개 컬렉션(사실상 세 컬렉션) 구조를 RDB의 네 테이블 구조와 나란히 놓고 차이를 정리한다.

| 구분 | RDB | MongoDB(오늘 설계) |
|---|---|---|
| 프로그램과 일정 | 별도 테이블, `program_id`로 연결 | 한 문서 안에 포함 |
| 참가자 | 별도 테이블 | 별도 컬렉션 |
| 예약 | 별도 테이블, 두 개의 외래 키 | 별도 컬렉션, 문자열 값으로 참조 |
| 관계 무결성 | `FOREIGN KEY`로 DB가 강제 | 강제되지 않음, 애플리케이션이 책임 |
| 문서(행) 구조 | 모든 행이 같은 열 구조 | 문서마다 필드 구성이 달라도 됨 |

#### 확인합니다.

1. RDB와 MongoDB 모두에서 참가자와 예약을 별도로 분리했습니다. 이 결정의 근거(2-1의 네 기준)는 두 방식에서 같습니까, 다릅니까?
2. 오늘 판단한 다섯 가지 중, 만약 서비스 규모가 훨씬 커진다면 판단이 바뀔 수 있는 것은 무엇이라고 생각합니까?

---
## 9. 마무리 확인

> **이 장의 목적**: 오늘 만든 세 컬렉션이 의도한 구조와 건수대로 저장됐는지 최종 점검한다.

```javascript
db.getCollection('programs').countDocuments({});
db.getCollection('participants').countDocuments({});
db.getCollection('reservations').countDocuments({});
```

- [ ] `programs`는 7건(`PG-001`~`PG-007`)이고, `PG-007`의 두 일정 모두 `instructor`가 있습니다.
- [ ] `PG-001`~`PG-006`에는 `instructor`가 없습니다. 오류 없이 정상 조회됩니다.
- [ ] `participants`에 20건이 있습니다.
- [ ] `reservations`에 22건이 있고, `R-099`는 삭제되어 보이지 않습니다.
- [ ] `reservations`의 각 문서에 `participantId`, `programId`, `scheduleId`가 모두 있습니다.

오늘 작업한 Playground 파일을 저장합니다. 다음 자료에서는 이 세 컬렉션에 `updateOne()`, `deleteOne()` 같은 CRUD 명령과 다양한 조건 검색을 실습합니다.
