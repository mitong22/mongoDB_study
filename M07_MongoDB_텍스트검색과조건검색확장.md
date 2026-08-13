# M07. 텍스트 검색과 조건 검색 확장

> 선행 조건: M06 완료. `programs` 7건, `participants` 20건, `reservations` 22건.
> 실습 파일: `M07_실습.mongodb.js`

오늘은 지금까지 배운 `find()` 조건 조회를 확장합니다. 문자열 일부가 포함된 문서를 찾는 `$regex`와, 텍스트 인덱스를 이용하는 `$text` 검색을 비교합니다.

## 오늘 완성할 결과

- `$regex`로 부분 문자열이 포함된 문서를 찾는다.
- 텍스트 인덱스와 `$text` 검색을 만들고, `$regex`와 결과가 다를 수 있는 이유를 설명한다.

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
## 2. 부분 문자열로 찾기: `$regex`

> **이 장의 목적**: 정확히 일치하는 값이 아니라, 문자열 중간에 특정 글자가 포함된 문서를 `$regex`로 찾는다.('regular expression(정규 표현식)'의 줄임말)

지금까지 `find({ programName: '생활 공예 입문' })`처럼 정확히 일치하는 값만 찾았습니다. "설명(`description`)에 `생활`이라는 글자가 들어간 프로그램을 전부 찾고 싶다"처럼 **부분 일치**가 필요할 때는 `$regex`를 씁니다.

```javascript
db.getCollection('programs').find({ description: { $regex: '생활' } });
```

결과는 `PG-002`, `PG-003`, `PG-004`, `PG-005`, `PG-007` 5건입니다. `description`의 어느 위치에 있든 `생활`이라는 글자가 포함되면 찾습니다.

#### 직접 작성 문제

태그에 `'말'`이 포함된 프로그램을 찾으세요. 

---
## 3. 텍스트 인덱스와 `$text` 검색

> **이 장의 목적**: 여러 문서를 검색어로 찾는 또 다른 방법(텍스트 인덱스)을 익히고, `$regex`와 결과가 다를 수 있다는 것을 실제로 확인한다.

### 3-1. 텍스트 인덱스 만들기

```javascript
db.getCollection('programs').createIndex({ description: 'text' });
```

M04에서 배운 `createIndex()`와 같은 명령이지만, `1`이나 `-1` 대신 `'text'`를 씁니다. 이 필드에서 검색어로 찾을 수 있게 준비하는 인덱스입니다.

### 3-2. `$text`로 검색하기

```javascript
db.getCollection('programs').find({ $text: { $search: '생활' } });
```

결과를 확인합니다. **`PG-002`, `PG-004`, `PG-005` 3건**만 나와야 합니다. 2장의 `$regex` 결과(5건)와 다릅니다.

### 3-3. 왜 결과가 다른가

`$regex`는 문자열 어디에 있든 글자가 **포함**되면 찾습니다. `$text` 검색은 문장을 띄어쓰기 기준으로 **단어(토큰)** 단위로 나눈 뒤, 검색어와 **정확히 같은 단어**가 있는지 찾습니다.

`PG-003`, `PG-007`이 왜 `$text` 검색에서 빠졌는지 원문을 다시 봅니다.

| 프로그램 | 설명 원문 | `생활`이 포함된 부분 | 단어로 쪼개면 |
|---|---|---|---|
| `PG-003` | 생활**에** 필요한 스마트폰 기능 연습 | `생활에` | `생활에`(조사 `에`가 붙은 하나의 단어) |
| `PG-007` | 작은 텃밭에서 채소를 기르는 **생활원예** 활동 | `생활원예` | `생활원예`(하나로 붙은 단어) |

`PG-003`의 `생활에`, `PG-007`의 `생활원예`는 `생활`이라는 글자를 포함하지만, 띄어쓰기 기준으로는 `생활`과 **다른 단어**입니다. `$regex`는 글자 포함 여부만 확인하기 때문에 둘 다 찾지만, `$text`는 단어 단위로 비교하므로 찾지 못합니다.

> 한국어는 조사(`은`, `는`, `이`, `가`, `에`, `을`, `를`...)가 단어 뒤에 바로 붙고, 복합어(`생활원예`처럼 단어 두 개가 붙어 새 단어가 되는 것)도 많습니다. 영어 기준으로 만들어진 기본 텍스트 인덱스는 이런 한국어 특성을 완벽히 처리하지 못합니다. 그래서 한국어 서비스에서는 검색 기능을 `$text`만으로 완성하지 않고, `$regex`나 별도의 한국어 검색 엔진을 함께 검토하는 경우가 많습니다.

#### 확인합니다.

1. 만약 검색 대상 문서가 수십만 건이라면, `$regex`로 전체를 뒤지는 것과 `$text` 인덱스를 쓰는 것 중 어느 쪽이 유리할지 M04에서 배운 내용과 연결해서 생각해 봅니다.

---
## 4. 마무리 확인

> **이 장의 목적**: 텍스트 인덱스가 생성되었는지와 세 컬렉션의 기본 데이터가 그대로인지 확인한다.

```javascript
db.getCollection('programs').countDocuments({});        // 7
db.getCollection('participants').countDocuments({});    // 20
db.getCollection('reservations').countDocuments({});    // 22
db.getCollection('programs').getIndexes();
```

- [ ] `programs`, `participants`, `reservations`가 각각 7건, 20건, 22건입니다.
- [ ] `programs`에 `description` 텍스트 인덱스가 추가되어 있습니다.
- [ ] `$regex`와 `$text` 검색 결과가 서로 다를 수 있는 이유를 설명할 수 있습니다.

