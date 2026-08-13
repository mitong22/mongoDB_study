/// ============================================================
// M08. 여러 컬렉션 변경·백업과 8일 종합 정리 - 강사용 정답 파일
// 강의자료: M08_MongoDB_여러컬렉션변경과백업종합정리.md
// 주의: mongoexport/mongoimport 명령은 PowerShell(터미널)에서 실행합니다.
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});       // 7
db.getCollection('participants').countDocuments({});    // 20
db.getCollection('reservations').countDocuments({});     // 22



// ------------------------------------------------------------
// [1] 트랜잭션 없이 안전하게 처리하기 (3장)
// ------------------------------------------------------------

// 3-0. '취소처리중' 상태를 검증 규칙에 추가




// 3-1. 연습용 예약 만들기



// 3-2. 1단계: 중간 상태로 표시



// 3-3. 2단계: 정원 되돌리기 ($inc)



// 3-4. 3단계: 최종 상태로 확정




// 3-5. 실습 데이터 정리




// ------------------------------------------------------------
// [2] mongoexport (4장) - PowerShell에서 실행
// ------------------------------------------------------------
// mongoexport --db=culture_program_service --collection=programs --out=programs_backup.json
// 실행 후 programs_backup.json 파일에 프로그램 7건이 있어야 합니다.


// ------------------------------------------------------------
// [3] 컬렉션 삭제 후 복원 (5장)
// ------------------------------------------------------------

// 5-1. PowerShell에서 실행
// mongoexport --db=culture_program_service --collection=participants --out=participants_backup.json



// 5-2. Playground에서 실행: 컬렉션 삭제



// 5-3. PowerShell에서 실행
// mongoimport --db=culture_program_service --collection=participants --file=participants_backup.json

// 복원 뒤 Playground에서 확인


use('culture_program_migrated');
db.getCollection('programs').countDocuments({});       // 6
db.getCollection('participants').countDocuments({});    // 20
db.getCollection('reservations').countDocuments({});     // 4
db.getCollection('programs').findOne({ programId: 'PG-001' });

use('culture_program_migrated');
db.getCollection('reservations').findOne({ reservationId: 'R-001' });