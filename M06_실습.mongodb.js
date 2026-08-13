// ============================================================
// M06. MongoDB 집계 파이프라인 심화 - 학생용 실습 파일
// 강의자료: M06_MongoDB_집계파이프라인.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('reservations').countDocuments({});


// ------------------------------------------------------------
// [1] $group (2장)
// ------------------------------------------------------------
// aggregate: 여러 stage를 위에서 아래 순서대로 실행
// $group: 같은 field 값을 가진 문서끼리 묶음 (RDB의 GROUP BY)
// _id: 묶을 기준, $sum: 1은 문서마다 1씩 더해서 개수를 셈
db.getCollection('programs').aggregate([
  { $group: { _id: '$category', programCount: { $sum: 1 } } },
  // programCount가 큰 순서로 정렬
  { $sort: { programCount: -1 } }
]);

// 직접 작성: 지역별 프로그램 수
db.getCollection('programs').aggregate([
  { $group: { _id: '$region', programCount: { $sum: 1 } } },
  { $sort: { programCount: -1 } }
]);

// ------------------------------------------------------------
// [2] $unwind (3장)
// ------------------------------------------------------------
// 비교용: $unwind 없이
// 배열을 바로 group하면 태그 하나가 아니라 배열 전체가 하나의 묶음이 됨
db.getCollection('programs').aggregate([
  { $group: { _id: '$tags', programCount: { $sum: 1 } } }
]);

// $unwind 사용
// $unwind: 배열 원소를 하나씩 풀어서 각각의 파이프라인 문서로 만듦
// tags가 3개인 프로그램 1건 -> tag가 하나씩 들어간 문서 3건
db.getCollection('programs').aggregate([
  { $unwind: '$tags' },
  // 배열을 푼 뒤 group해야 태그 하나하나의 등장 횟수를 셀 수 있음
  { $group: { _id: '$tags', programCount: { $sum: 1 } } },
  { $sort: { programCount: -1 } }
]);


// ------------------------------------------------------------
// [3] $lookup (4장)
// ------------------------------------------------------------
// 현재 신청 상태인 예약은 총 몇 건인지 먼저 확인
db.getCollection('reservations').countDocuments({ status: '신청' });
db.getCollection('reservations').find({});
db.getCollection('reservations').aggregate([
  // $match: 조건에 맞는 문서만 다음 stage로 전달
  // 취소 예약은 lookup 전에 제외해서 불필요한 연결 작업을 줄임
  { $match: { status: '신청' } },
  // $lookup: 다른 collection의 문서를 연결 (RDB의 JOIN과 비슷)
  { $lookup: {
    // reservations.participantId = participants.participantId로 연결
    from: 'participants',
    localField: 'participantId',
    foreignField: 'participantId',
    // 연결된 참가자 정보는 한 건이어도 participantInfo 배열로 들어감
    as: 'participantInfo'
  } },
  // lookup 결과 배열을 풀어 participantInfo.region을 일반 field처럼 사용
  { $unwind: '$participantInfo' },
  // 참가자의 지역별로 현재 신청 건수를 계산
  { $group: { _id: '$participantInfo.region', reservationCount: { $sum: 1 } } },
  { $sort: { reservationCount: -1 } }
]);

// 4-1

// 임시 데이터 입력
// INNER JOIN과 LEFT JOIN의 차이를 확인하기 위한 임시 데이터입니다.
db.getCollection('reservations').insertOne({
  reservationId: 'R-LEFT-TEST',
  participantId: 'P-999',   // participants에 없는 참가자 번호
  programId: 'PG-001',
  scheduleId: 'S-001',      // 실제 존재하는 일정 번호로 교체
  status: '신청'
});

db.getCollection('reservations').find({});
db.getCollection('reservations').countDocuments({});

db.getCollection('participants').find({});

db.getCollection('reservations').updateOne(
  {reservationId: 'R-003'},
  {$set: {participantId: 'P-019'}}
);


// INNER JOIN
// 기본 $unwind는 participantInfo가 빈 배열이면 해당 예약을 결과에서 제외
// 따라서 참가자 정보가 실제로 연결되는 예약만 남음

db.getCollection('reservations').aggregate([
  { $lookup: {
    from: 'participants',
    localField: 'participantId',
    foreignField: 'participantId',
    as: 'participantInfo'
  } },
  { $unwind: '$participantInfo' }
]);


db.getCollection('reservations').aggregate([
  { $lookup: {
    from: 'participants',
    localField: 'participantId',
    foreignField: 'participantId',
    as: 'participantInfo'
  } },
  { $unwind: '$participantInfo' },
  { $count: 'resultCount' }
]);


// LEFT JOIN
// preserveNullAndEmptyArrays: true -> 연결 정보가 없어도 원본 예약을 남김
// P-999 예약까지 남으므로 INNER JOIN 결과보다 1건 많음
db.getCollection('reservations').aggregate([
  { $lookup: {
    from: 'participants',
    localField: 'participantId',
    foreignField: 'participantId',
    as: 'participantInfo'
  } },
  { $unwind: { path: '$participantInfo', preserveNullAndEmptyArrays: true } },
  { $count: 'resultCount' }
]);


//임시 테스트 예약 삭제
db.getCollection('reservations').deleteOne({
  reservationId: 'R-LEFT-TEST'
});


// ------------------------------------------------------------
// [4] $bucket (5장)
// ------------------------------------------------------------
// $bucket: 숫자를 경계값에 따라 여러 구간으로 나눠 집계
db.getCollection('programs').aggregate([
  { $bucket: {
    // fee를 기준으로 0~4999, 5000~9999, 10000~19999 구간 생성
    groupBy: '$fee',
    boundaries: [0, 5000, 10000, 20000],
    // 위 구간에 속하지 않는 20000 이상 값의 그룹 이름
    default: '20000 이상',
    // 각 요금 구간에 들어간 프로그램 수
    output: { programCount: { $sum: 1 } }
  } }
]);


// ------------------------------------------------------------
// [5] $project, $cond (6장)
// ------------------------------------------------------------
// $project: 결과에 보여줄 field를 고르고 계산한 새 field도 추가
db.getCollection('programs').aggregate([
  { $project: {
    _id: 0,
    programId: 1,
    programName: 1,
    fee: 1,
    // $eq로 fee가 0인지 비교하고 $cond가 무료/유료 중 하나를 선택
    // 원본 문서는 바뀌지 않고 집계 결과에 feeType만 추가됨
    feeType: { $cond: { if: { $eq: ['$fee', 0] }, then: '무료', else: '유료' } }
  } }
]);


// ------------------------------------------------------------
// [6] 종합 미션 (7장)
// ------------------------------------------------------------
// 요청 1. 분야별 평균 요금
// $avg: 같은 category 그룹에 들어온 fee의 평균
db.getCollection('programs').aggregate([
  { $group: { _id: '$category', averageFee: { $avg: '$fee' } } },
  { $sort: { averageFee: -1 } }
]);

// 요청 2. 신청 상태별 건수
// 전체 예약을 status별로 비교해야 하므로 앞에 $match를 사용하지 않음
db.getCollection('reservations').aggregate([
  { $group: { _id: '$status', reservationCount: { $sum: 1 } } },
  { $sort: { reservationCount: -1 } }
]);

// 요청 3. 현재 신청 기준 프로그램별 신청 건수 + 프로그램 이름
// 시작할 컬렉션: reservations
// 필요한 스테이지: $match -> $group -> $lookup -> $unwind -> $project -> $sort
db.getCollection('reservations').aggregate([
  // 1. $match: 취소 예약을 제외하고 현재 '신청' 상태만 남김
  { $match: { status: '신청' } },

  // 2. $group: 같은 programId끼리 묶고 신청 건수를 셈
  // group 결과의 _id에는 programId가 들어감
  { $group: { _id: '$programId', reservationCount: { $sum: 1 } } },

  // 3. $lookup: group 결과의 _id와 programs.programId를 연결
  // 프로그램 이름은 reservations에 없으므로 programs에서 가져옴
  { $lookup: {
    from: 'programs',
    localField: '_id',
    foreignField: 'programId',
    as: 'programInfo'
  } },

  // 4. $unwind: lookup 결과인 programInfo 배열을 풀어서 programName에 접근
  { $unwind: '$programInfo' },

  // 5. $project: 필요한 field만 표시
  // group 결과의 _id를 programId라는 이름으로 바꿔서 보여줌
  { $project: {
    _id: 0,
    programId: '$_id',
    programName: '$programInfo.programName',
    reservationCount: 1
  } },

  // 6. $sort: 신청 건수 내림차순, 건수가 같으면 programId 오름차순
  { $sort: { reservationCount: -1, programId: 1 } }
]);

// 예상 결과
// PG-004: 4건
// PG-005, PG-007: 각 3건
// PG-001, PG-002, PG-003, PG-006: 각 2건

// ------------------------------------------------------------
// [7] 마무리 확인 (9장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('reservations').countDocuments({});

// 체크리스트
// - [ ] $group으로 분야별/지역별 프로그램 수 구함
// - [ ] $unwind + $group으로 태그별 등장 횟수 구함
// - [ ] $lookup으로 지역별 신청 건수 구함
// - [ ] $bucket으로 요금대별 프로그램 수 구함
// - [ ] $project + $cond로 무료/유료 표시함
// - [ ] 종합 미션 세 가지 모두 시도함
