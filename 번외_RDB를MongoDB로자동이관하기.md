# RDB(SQLite)를 MongoDB로 자동 이관하기

관계형 데이터베이스(SQLite)에 저장된 데이터를 **Python 스크립트로 읽어서 MongoDB에 자동으로 저장**하는 실습입니다.

> 이 자료는 개념을 토론하는 수업이 아니라 **설치하고 그대로 따라 실행하는 실습**입니다. 각 단계마다 "이 결과가 나오면 정상"이라는 확인 지점만 있고, 별도의 생각해보기 질문은 없습니다.
>
> 이관 결과는 `culture_program_migrated`라는 새 MongoDB 데이터베이스에 저장합니다. 기존에 다른 이름으로 MongoDB를 쓰고 있었다면 그 데이터와 섞이지 않습니다.

---
## 1. 이 자료의 목적

- RDB의 `programs`, `program_schedules`, `participants`, `registrations`를 MongoDB의 `programs`, `participants`, `reservations` 컬렉션으로 자동 변환합니다.
- 일정을 배열로 포함하고, 예약에 `programId`를 비정규화해서 추가하는 등 RDB→MongoDB 구조 변환 판단을 **코드로 구현**해봅니다.
- 실행 한 번으로 RDB 데이터 전체가 MongoDB로 옮겨지는 것을 확인합니다.

---
## 2. 사전 준비

### 2-1. Python 설치 확인

PowerShell을 열고 확인합니다.

```powershell
python --version
```

버전이 나오지 않으면 [python.org](https://www.python.org/downloads/)에서 설치합니다. 설치 시 **"Add Python to PATH"** 체크박스를 반드시 선택합니다.

### 2-2. pymongo 설치

MongoDB에 연결하는 Python 라이브러리를 설치합니다. (SQLite는 Python에 기본 포함되어 있어 따로 설치하지 않습니다.)

```powershell
pip install pymongo
```

설치가 끝나면 확인합니다.

```powershell
python -c "import pymongo; print(pymongo.version)"
```

버전 번호가 나오면 정상입니다.

### 2-3. MongoDB 서버 실행 확인

MongoDB 서버가 설치되어 실행 중이어야 합니다. Windows라면 서비스 앱에서 `MongoDB` 상태가 **실행 중**인지 확인합니다. 아직 MongoDB 서버가 없다면 [MongoDB Community Server 다운로드 페이지](https://www.mongodb.com/try/download/community)에서 먼저 설치합니다.

---
## 3. 이관 매핑 표

RDB의 무엇이 MongoDB의 무엇이 되는지 먼저 정리합니다.

| RDB 테이블 | MongoDB | 변환 내용 |
|---|---|---|
| `programs` | `programs` 컬렉션의 기본 필드 | 프로그램 번호·이름·분야·설명·연락처·운영여부 |
| `program_schedules` | `programs` 컬렉션의 `schedules` 배열로 흡수 | 같은 `program_id`의 일정들을 배열로 묶어 프로그램 문서 안에 포함 |
| `participants` | `participants` 컬렉션 | `notice_agreed`의 `'Y'`/`'N'`을 `true`/`false`로 변환 |
| `registrations` | `reservations` 컬렉션 | `schedule_id`로 `program_schedules`를 조회해 `programId`를 추가 저장(비정규화) |

필드 이름은 MongoDB 관례에 맞춰 스네이크 표기(`program_id`)를 카멜 표기(`programId`)로 바꿉니다.

---
## 4. 이관 스크립트

`migrate_to_mongo.py` 파일을 만들고 아래 내용을 그대로 붙여넣습니다.

```python
import sqlite3
from pymongo import MongoClient

# ---- 환경에 맞게 수정할 값 ----
SQLITE_PATH = 'culture_program_05.db'          # RDB 파일 경로
MONGO_URI = 'mongodb://localhost:27017'
MONGO_DB_NAME = 'culture_program_migrated'      # 새로 만들 MongoDB 데이터베이스 이름
# --------------------------------


def build_documents(sqlite_path):
    conn = sqlite3.connect(sqlite_path)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    # 1. programs + program_schedules -> programs
    cur.execute("SELECT * FROM programs")
    program_docs = []
    for p in cur.fetchall():
        sub_cur = conn.cursor()
        sub_cur.execute(
            "SELECT * FROM program_schedules WHERE program_id = ? ORDER BY schedule_id",
            (p["program_id"],)
        )
        schedules = []
        for s in sub_cur.fetchall():
            schedules.append({
                "scheduleId": s["schedule_id"],
                "date": s["schedule_date"],
                "startTime": s["start_time"],
                "venue": s["venue"],
                "capacity": s["capacity"],
                "status": s["status"]
            })
        program_docs.append({
            "programId": p["program_id"],
            "programName": p["program_name"],
            "category": p["category"],
            "description": p["description"],
            "contactPhone": p["contact_phone"],
            "isActive": (p["is_active"] == "Y"),
            "schedules": schedules
        })

    # 2. participants -> participants
    cur.execute("SELECT * FROM participants")
    participant_docs = []
    for row in cur.fetchall():
        participant_docs.append({
            "participantId": row["participant_id"],
            "name": row["name"],
            "region": row["region"],
            "preferredCategory": row["preferred_category"],
            "phone": row["phone"],
            "joinedDate": row["joined_date"],
            "noticeAgreed": (row["notice_agreed"] == "Y")
        })

    # 3. registrations -> reservations (programId 비정규화 추가)
    cur.execute("""
        SELECT r.registration_id, r.participant_id, r.schedule_id, r.applied_at,
               r.registration_status, s.program_id
        FROM registrations r
        JOIN program_schedules s ON r.schedule_id = s.schedule_id
    """)
    reservation_docs = []
    for row in cur.fetchall():
        reservation_docs.append({
            "reservationId": row["registration_id"],
            "participantId": row["participant_id"],
            "programId": row["program_id"],
            "scheduleId": row["schedule_id"],
            "appliedAt": row["applied_at"],
            "status": row["registration_status"]
        })

    conn.close()
    return program_docs, participant_docs, reservation_docs


def main():
    programs, participants, reservations = build_documents(SQLITE_PATH)

    client = MongoClient(MONGO_URI)
    db = client[MONGO_DB_NAME]

    # 같은 스크립트를 다시 실행해도 중복 저장되지 않도록 기존 컬렉션을 정리합니다.
    db.programs.drop()
    db.participants.drop()
    db.reservations.drop()

    if programs:
        db.programs.insert_many(programs)
    print(f"programs 이관 완료: {len(programs)}건")

    if participants:
        db.participants.insert_many(participants)
    print(f"participants 이관 완료: {len(participants)}건")

    if reservations:
        db.reservations.insert_many(reservations)
    print(f"reservations 이관 완료: {len(reservations)}건")

    client.close()
    print("전체 이관 완료.")


if __name__ == "__main__":
    main()
```

---
## 5. 실행 방법

### 5-1. 파일 준비

`migrate_to_mongo.py`와 RDB 파일(`culture_program_05.db`)을 **같은 폴더**에 둡니다. 다른 폴더에 있다면 스크립트 위쪽의 `SQLITE_PATH`를 실제 경로로 고칩니다.

```python
SQLITE_PATH = 'C:/Users/사용자이름/Documents/culture_program_05.db'
```

경로에 `\` 대신 `/`를 쓰거나, `\\`처럼 두 번 씁니다.

### 5-2. 실행

PowerShell에서 그 폴더로 이동한 뒤 실행합니다.

```powershell
python migrate_to_mongo.py
```

**이 결과가 나와야 정상입니다.**

```text
programs 이관 완료: 6건
participants 이관 완료: 20건
reservations 이관 완료: 4건
전체 이관 완료.
```

---
## 6. 실행 후 검증

VS Code Playground나 `mongosh`에서 확인합니다.

```javascript
use('culture_program_migrated');
db.getCollection('programs').countDocuments({});       // 6
db.getCollection('participants').countDocuments({});    // 20
db.getCollection('reservations').countDocuments({});     // 4

db.getCollection('programs').findOne({ programId: 'PG-001' });
```

`PG-001` 문서에 `schedules` 배열이 있고, 그 안에 일정 2건이 들어 있어야 합니다.

```javascript
db.getCollection('reservations').findOne({ reservationId: 'R-001' });
```

`programId` 필드가 있어야 합니다. RDB의 `registrations` 테이블에는 없던 필드인데, 스크립트가 `program_schedules`와 조인해서 새로 만들어 넣은 것입니다.

**체크리스트**

- [ ] `programs` 6건, `participants` 20건, `reservations` 4건입니다.
- [ ] `programs` 문서마다 `schedules` 배열이 있습니다.
- [ ] `participants`의 `noticeAgreed`가 `true`/`false`(불리언)입니다.
- [ ] `reservations` 문서마다 `programId`가 있습니다.

---
## 7. 문제 해결

| 증상 | 원인 | 해결 |
|---|---|---|
| `ModuleNotFoundError: No module named 'pymongo'` | pymongo 미설치 | `pip install pymongo` 다시 실행 |
| `sqlite3.OperationalError: unable to open database file` | `SQLITE_PATH` 경로가 틀림 | 실제 `.db` 파일 위치를 정확히 확인하고 경로 다시 입력 |
| `pymongo.errors.ServerSelectionTimeoutError` | MongoDB 서비스가 꺼져 있음 | 서비스 앱에서 `MongoDB` 상태를 **실행 중**으로 시작 |
| 실행은 됐는데 건수가 0건 | RDB 파일에 데이터가 없거나 다른 파일을 가리킴 | `SQLITE_PATH`가 옮기려는 실제 `.db` 파일이 맞는지 확인 |
| 한글이 깨져서 보임(예: `?????`) | 터미널 인코딩 문제 | PowerShell에서 `chcp 65001` 실행 후 다시 시도 |
| 다시 실행했더니 데이터가 중복됨 | (이 스크립트는 실행 시마다 컬렉션을 지우고 새로 넣으므로 정상적으로는 발생하지 않음) | `db.programs.drop()` 등 정리 코드가 삭제되지 않았는지 스크립트를 확인 |
