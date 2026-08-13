// ============================================================
// M04. MongoDB 스키마 검증과 인덱스 - 학생용 실습 파일
// 강의자료: M04_MongoDB_스키마검증과인덱스.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('participants').countDocuments({});
db.getCollection('reservations').countDocuments({});


// ------------------------------------------------------------
// [1] 검증 규칙 없이 저장해보기 (2장)
// ------------------------------------------------------------
// validator가 없으면 필수 field 누락이나 잘못된 자료형도 그대로 저장됨
db.getCollection('programs').insertOne({
  programId: 'PG-900', programName: '검증 실습용 프로그램',
  fee: '오천원', isOnline: '아니오'
});
db.getCollection('programs').find({ programId: 'PG-900' });
db.getCollection('programs').deleteOne({ programId: 'PG-900' });

// ------------------------------------------------------------
// [2] $jsonSchema 검증 규칙 걸기 (3-1) *중요*
// ------------------------------------------------------------
// collMod: 이미 존재하는 collection의 설정을 변경
// $jsonSchema: 저장할 문서의 필수 field, 자료형, 허용값 등을 검사
db.runCommand({
  collMod: 'programs',
  validator: { $jsonSchema: {
    // 최상위 문서는 object여야 함
    bsonType: 'object',
    // required: 반드시 존재해야 하는 field
    required: ['programId', 'programName', 'category', 'fee', 'isOnline'],
    properties: {
      // bsonType: field에 허용할 BSON 자료형
      // minimum: 숫자의 최솟값 -> fee는 0 이상만 가능
      programId: { bsonType: 'string' }, programName: { bsonType: 'string' },
      category: { bsonType: 'string' }, fee: { bsonType: 'number', minimum: 0 },
      isOnline: { bsonType: 'bool' }
    }
  } },
  // strict: 새 문서뿐 아니라 기존 문서를 수정할 때도 검사
  // error: 규칙을 어기면 저장을 막음
  validationLevel: 'strict', validationAction: 'error'
});

// [2-1] 규칙 위반 확인 (3-2) - 오류가 나야 정상
db.getCollection('programs').insertOne({
  programId: 'PG-900', programName: '검증 실습용 프로그램',
  fee: '오천원', isOnline: '아니오'
});

// [2-2] 규칙을 지키는 저장 (3-3)
// category, fee(숫자), isOnline(불리언)을 포함한 정상 문서
db.getCollection('programs').insertOne({
  programId: 'PG-900', programName: '검증 실습용 프로그램',
  category: '테스트', fee: 5000, isOnline: false
});
db.getCollection('programs').find({ programId: 'PG-900' });
db.getCollection('programs').deleteOne({ programId: 'PG-900' });

// [2-3] 기존 문서 수정 시도 (3-4) - 오류가 나야 정상
// strict이므로 기존 문서의 fee를 문자열로 바꾸는 것도 막힘
db.getCollection('programs').updateOne(
  { programId: 'PG-001' }, { $set: { fee: '만오천원' } }
);
db.getCollection('programs').find({ programId: 'PG-001' }, { _id: 0, fee: 1 });

// [2-4] enum으로 특정 값만 허용하기 (3-5)
// enum: 나열한 값 중 하나만 허용 -> status는 '신청' 또는 '취소'
db.runCommand({
  collMod: 'reservations',
  validator: { $jsonSchema: {
    bsonType: 'object',
    required: ['reservationId', 'participantId', 'programId', 'scheduleId', 'status'],
    properties: { status: { enum: ['신청', '취소'] } }
  } },
  validationLevel: 'strict', validationAction: 'error'
});

// 오류가 나야 정상
db.getCollection('reservations').insertOne({
  reservationId: 'R-902', participantId: 'P-001', programId: 'PG-001',
  scheduleId: 'S-001', appliedAt: '2026-08-21 09:00', status: '취소함'
});
// [2-5] 검증 규칙의 범위 확인 (3-6)
// $jsonSchema는 현재 문서의 형식만 검사함
// 다른 collection에 P-999, S-999가 실제로 존재하는지는 확인하지 못함
db.getCollection('reservations').insertOne({
  reservationId: 'R-903', participantId: 'P-999', programId: 'PG-001',
  scheduleId: 'S-999', appliedAt: '2026-08-21 10:00', status: '신청'
});
db.getCollection('reservations').find({ reservationId: 'R-903' });
db.getCollection('reservations').deleteOne({ reservationId: 'R-903' });

// ------------------------------------------------------------
// [3] explain() 두 가지 모드 (4장)
// ------------------------------------------------------------

// 4-1. executionStats: 조회를 실제 실행하고 검사한 문서 수와 반환 건수까지 확인
// 인덱스 전에는 전체 문서를 확인하는 COLLSCAN이 나옴
db.getCollection('reservations')
  .find({ participantId: 'P-004' }).explain('executionStats');
// 4-2. explain(): 조회를 실행하지 않고 사용할 계획(queryPlanner)만 확인
db.getCollection('reservations').find({ participantId: 'P-004' }).explain();

// ------------------------------------------------------------
// [4] 인덱스 만들기 (5장)
// ------------------------------------------------------------
// 5-1. 단일 필드 인덱스
// participantId 오름차순 인덱스 -> 참가자별 예약 조회에 사용
db.getCollection('reservations').createIndex({ participantId: 1 });
// 인덱스 생성 후 COLLSCAN 대신 IXSCAN을 사용하는지 확인
db.getCollection('reservations')
  .find({ participantId: 'P-004' }).explain('executionStats');
// 5-1-1. participantId 조건은 현재 단일 인덱스로 먼저 찾을 수 있음
// status는 인덱스에 없으므로 찾은 문서에서 추가로 조건을 검사
db.getCollection('reservations')
  .find({ participantId: 'P-004' }).explain('executionStats');
db.getCollection('reservations')
  .find({ participantId: 'P-019', status: '신청' }).explain('executionStats');
// 5-2. 멀티키 인덱스
// 배열 field에 createIndex하면 원소마다 색인을 만드는 멀티키 인덱스가 자동 생성됨
db.getCollection('programs').createIndex({ tags: 1 });
db.getCollection('programs').getIndexes();
db.getCollection('programs').find({ tags: '주말' }).explain('executionStats');

// ------------------------------------------------------------
// [5] 고유 인덱스, partial index (6장)
// ------------------------------------------------------------
// [5-1] 규칙 없이 중복 저장 시도 (6-1) - 지금은 저장됨
// participantId와 scheduleId 조합을 막는 규칙이 아직 없어서 중복 저장됨
db.getCollection('reservations').insertOne({
  reservationId: 'R-900', participantId: 'P-004', programId: 'PG-001',
  scheduleId: 'S-001', appliedAt: '2026-08-20 10:00', status: '신청'
});
db.getCollection('reservations').deleteOne({ reservationId: 'R-900' });

// [5-2] 고유 인덱스 만들기 (6-2)
// unique: 두 field의 조합이 중복되는 것을 막음
// participantId 하나 또는 scheduleId 하나가 같은 것은 허용됨
db.getCollection('reservations').createIndex(
  { participantId: 1, scheduleId: 1 }, { unique: true }
);
// [5-3] 다시 중복 저장 시도 (6-3) - 오류가 나야 정상
// P-004 + S-001 조합이 이미 있으므로 E11000 duplicate key 오류
db.getCollection('reservations').insertOne({
  reservationId: 'R-900', participantId: 'P-004', programId: 'PG-001',
  scheduleId: 'S-001', appliedAt: '2026-08-20 10:00', status: '신청'
});

// [5-4] partial index (6-4)
// partial index: 조건에 맞는 문서만 인덱스에 포함
// 여기서는 status가 '신청'인 예약의 participantId만 인덱싱
db.getCollection('reservations').createIndex(
  { participantId: 1 },
  { partialFilterExpression: { status: '신청' }, name: 'idx_participant_active' }
);
db.getCollection('reservations')
  .find({ participantId: 'P-019', status: '신청' }).explain('executionStats');

// [5-5] 업무 규칙 변경: enum에 상태 추가하기 (6-5, 확장 실습)
// 1. '대기' 상태 저장 시도
// 현재 enum에는 '대기'가 없으므로 오류가 나야 정상
db.getCollection('reservations').insertOne({
  reservationId: 'R-904', participantId: 'P-001', programId: 'PG-001',
  scheduleId: 'S-001', appliedAt: '2026-08-21 11:00', status: '대기'
});
// 2. validator에 '대기' 추가
// 업무에서 허용하는 상태가 바뀌면 validator의 enum도 같이 수정해야 함
db.runCommand({
  collMod: 'reservations',
  validator: { $jsonSchema: {
    bsonType: 'object',
    required: ['reservationId', 'participantId', 'programId', 'scheduleId', 'status'],
    properties: { status: { enum: ['신청', '취소', '대기'] } }
  } },
  validationLevel: 'strict', validationAction: 'error'
});
// 3. 같은 문서를 다시 저장
db.getCollection('reservations').insertOne({
  reservationId: 'R-904', participantId: 'P-001', programId: 'PG-001',
  scheduleId: 'S-001', appliedAt: '2026-08-21 11:00', status: '대기'
});
// 4. 저장 결과 확인
db.getCollection('reservations').find({ reservationId: 'R-904' });
// 개인 미션
// '대기' 문서를 지우고 enum을 '승인대기'로 변경해서 저장 확인
db.getCollection('reservations').deleteOne({ reservationId: 'R-904' });
db.runCommand({
  collMod: 'reservations',
  validator: { $jsonSchema: {
    bsonType: 'object',
    required: ['reservationId', 'participantId', 'programId', 'scheduleId', 'status'],
    properties: { status: { enum: ['신청', '취소', '승인대기'] } }
  } },
  validationLevel: 'strict', validationAction: 'error'
});
db.getCollection('reservations').insertOne({
  reservationId: 'R-905', participantId: 'P-001', programId: 'PG-001',
  scheduleId: 'S-001', appliedAt: '2026-08-21 11:30', status: '승인대기'
});
db.getCollection('reservations').find(
  { reservationId: 'R-905' }, { _id: 0, reservationId: 1, status: 1 }
);
db.getCollection('reservations').deleteOne({ reservationId: 'R-905' });

// 기본 규칙으로 복구
// 실습이 끝났으므로 status는 다시 '신청', '취소'만 허용
db.runCommand({
  collMod: 'reservations',
  validator: { $jsonSchema: {
    bsonType: 'object',
    required: ['reservationId', 'participantId', 'programId', 'scheduleId', 'status'],
    properties: { status: { enum: ['신청', '취소'] } }
  } },
  validationLevel: 'strict', validationAction: 'error'
});

// ------------------------------------------------------------
// [6] 마무리 확인 (8장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('programs').find({});
db.getCollection('reservations').countDocuments({});
db.getCollection('programs').getIndexes();
db.getCollection('reservations').getIndexes();

// 체크리스트
// - [ ] programs 7건, PG-900 없음
// - [ ] reservations 22건, R-900/R-902 없음
// - [ ] programs에 $jsonSchema 검증 규칙 적용됨
// - [ ] reservations에도 status enum 검증 규칙 적용됨
// - [ ] programs에 tags 멀티키 인덱스 있음
// - [ ] reservations에 participantId 인덱스, 고유 인덱스, partial index 있음
