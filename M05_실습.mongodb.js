// ============================================================
// M05. MongoDB 배열과 복합 문서 다루기 - 학생용 실습 파일
// 강의자료: M05_MongoDB_배열과복합문서다루기.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('programs').find({});
db.getCollection('reservations').countDocuments({});
db.getCollection('reservations').getIndexes();


// ------------------------------------------------------------
// [1] arrayFilters (2장)
// ------------------------------------------------------------
// arrayFilters: 배열에서 몇 번째인지가 아니라 조건에 맞는 원소를 찾아 수정
// $[target]: arrayFilters에서 target이라는 이름으로 지정한 배열 원소

// 직접 작성: PG-005의 S-010을 모집중으로 되돌리기
// 정답
db.getCollection('programs').updateOne(
  { programId: 'PG-005' },
  // schedules 중 target 조건을 만족한 원소의 status만 변경
  { $set: { 'schedules.$[target].status': '모집중' } },
  // target은 scheduleId가 S-010인 일정
  { arrayFilters: [{ 'target.scheduleId': 'S-010' }] }
);
db.getCollection('programs').find({ programId: 'PG-005' }, { _id: 0, schedules: 1 });

// 2-1
// 배열 안에 조건에 맞는 원소가 있으면 그 원소만 수정됨
db.getCollection('programs').updateOne(
  { programId: 'PG-003' },
  { $set: { 'schedules.$[target].status': '모집중' } },
  { arrayFilters: [{ 'target.scheduleId': 'S-006' }] }
);
db.getCollection('programs').find({ programId: 'PG-003' }, { _id: 0, schedules: 1 });

// PG-003 문서는 존재하므로 matchedCount는 1
// S-999 일정은 없어서 실제 변경은 없으므로 modifiedCount는 0
db.getCollection('programs').updateOne(
  { programId: 'PG-003' },
  { $set: { 'schedules.$[target].status': '마감' } },
  { arrayFilters: [{ 'target.scheduleId': 'S-999' }] }
);

// ------------------------------------------------------------
// [2] $push (3장)
// ------------------------------------------------------------
// $push: 배열의 맨 끝에 값을 추가, 같은 값이 있어도 중복 추가됨
db.getCollection('programs').updateOne(
  // S-016이 아직 없을 때만 update해서 같은 일정을 중복 추가하지 않음
  { programId: 'PG-004', 'schedules.scheduleId': { $ne: 'S-016' } },
  { $push: { schedules: {
    scheduleId: 'S-016', date: '2026-09-06', startTime: '11:00',
    venue: '화성 공유부엌', capacity: 12, status: '모집중'
  } } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, schedules: 1 });

// [2-1] $push vs $addToSet 실험 (3-1)
// $push는 중복을 검사하지 않으므로 '신규'가 두 번 들어감
db.getCollection('programs').updateOne(
  { programId: 'PG-004' }, { $push: { tags: '신규' } }
);
db.getCollection('programs').updateOne(
  { programId: 'PG-004' }, { $push: { tags: '신규' } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1 });

// $addToSet: 배열에 같은 값이 없을 때만 추가
// 이미 '신규'가 있으므로 세 번째 값은 추가되지 않음
db.getCollection('programs').updateOne(
  { programId: 'PG-004' }, { $addToSet: { tags: '신규' } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1 });

// ------------------------------------------------------------
// [3] $pull (4장)
// ------------------------------------------------------------
// 4-1. 중복 태그 정리
// $pull: 배열에서 조건과 일치하는 값을 전부 제거
// '신규'가 두 개 있어도 한 번 실행하면 둘 다 제거됨
db.getCollection('programs').updateOne(
  { programId: 'PG-004' }, { $pull: { tags: '신규' } }
);
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1 });
// 4-2. 정상 값 제거
// $pull은 중복 정리뿐 아니라 필요 없어진 정상 값 제거에도 사용
db.getCollection('programs').updateOne(
  { programId: 'PG-005' }, { $pull: { tags: '주말' } }
);
db.getCollection('programs').find({ programId: 'PG-005' }, { _id: 0, tags: 1 });


// ------------------------------------------------------------
// [4] bulkWrite (5장)
// ------------------------------------------------------------
// bulkWrite: insert/update/delete 여러 작업을 배열에 담아 한 번에 서버로 전달
// 트랜잭션은 아니므로 중간 작업이 실패해도 앞에서 성공한 작업이 자동 취소되지는 않음
db.getCollection('reservations').bulkWrite([
  // 예약 2건 추가
  { insertOne: { document: {
    reservationId: 'R-901', participantId: 'P-013', programId: 'PG-001',
    scheduleId: 'S-002', appliedAt: '2026-08-20 09:00', status: '신청'
  } } },
  { insertOne: { document: {
    reservationId: 'R-902', participantId: 'P-014', programId: 'PG-004',
    scheduleId: 'S-008', appliedAt: '2026-08-20 09:10', status: '신청'
  } } },
  // 앞에서 추가한 R-901의 status를 '취소'로 변경
  { updateOne: {
    filter: { reservationId: 'R-901' },
    update: { $set: { status: '취소' } }
  } }
]);
db.getCollection('reservations').find({ reservationId: { $in: ['R-901', 'R-902'] } });
db.getCollection('reservations').countDocuments({});

// [4-1] 실습 데이터 정리 (5-1)
// deleteOne 두 개도 bulkWrite로 한 번에 전달
db.getCollection('reservations').bulkWrite([
  { deleteOne: { filter: { reservationId: 'R-901' } } },
  { deleteOne: { filter: { reservationId: 'R-902' } } }
]);
db.getCollection('reservations').countDocuments({});

// ------------------------------------------------------------
// [5] 마무리 확인 (7장)
// ------------------------------------------------------------
db.getCollection('programs').find({ programId: 'PG-003' }, { _id: 0, schedules: 1 });
db.getCollection('programs').find({ programId: 'PG-005' }, { _id: 0, tags: 1, schedules: 1 });
db.getCollection('programs').find({ programId: 'PG-004' }, { _id: 0, tags: 1, schedules: 1 });
db.getCollection('reservations').countDocuments({});
db.getCollection('reservations').find();

// 체크리스트
// - [ ] PG-003의 S-006이 모집중으로 바뀜
// - [ ] PG-005의 S-010이 모집중, tags에 주말 없음
// - [ ] PG-004의 schedules에 S-016 추가(3건), tags에 신규 없음
// - [ ] reservations 22건, R-901/R-902 없음
