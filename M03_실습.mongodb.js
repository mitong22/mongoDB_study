// ============================================================
// M03. MongoDB CRUD와 다양한 조건 검색 - 학생용 실습 파일
// 강의자료: M03_MongoDB_CRUD와다양한조건검색.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('participants').countDocuments({});
db.getCollection('reservations').countDocuments({});


// ------------------------------------------------------------
// [1] 비교 연산자 (2장)
// ------------------------------------------------------------
// 2-1. 요금 10,000원 이하
db.getCollection('programs').find({fee: {$lte: 10000}});

// 직접 작성: 요금 5,000원 이상 12,000원 이하 
// TODO
// 이상: $gte, 이하: $lte
db.getCollection('programs').find({fee: {$lte: 12000, $gte: 5000}});

// 2-2. 경곗값 포함 여부
// 초과: $gt, 미만: $lt
db.getCollection('programs').find({fee: {$lte: 12000, $gte: 5000}});

// 2-3. 같지 않음: $ne
db.getCollection('programs').fine({fee: {$ne: 0}});

// 직접 작성: 지역이 수원이 아닌 프로그램
// TODO



// ------------------------------------------------------------
// [2] 배열·중첩 객체 조건, $exists (3장)
// ------------------------------------------------------------
// 3-1. 태그 배열

// 직접 작성: 태그에 주말이 있고 요금 10,000원 이상
// TODO


// 3-2. 중첩 객체

// 3-3. 일정 배열 상태

// 확인질문 2: 안양 지역이면서 태그에 주말이 있는 프로그램
// TODO

// 3-4. $exists



// ------------------------------------------------------------
// [3] $in, $nin, $or (4장)
// ------------------------------------------------------------
// 4-1. $in

// 4-2. $or


// 직접 작성: 분야가 공예 또는 건강 ($in, $or 둘 다 작성)
// TODO ($in 버전)

// TODO ($or 버전)

// 4-3. $nin



// ------------------------------------------------------------
// [4] 조회 결과 다듬기 (5장)
// ------------------------------------------------------------
// 5-1. Projection


// 5-2. sort, limit


// 직접 작성: 오프라인 프로그램 중 요금 낮은 순 1개만
// TODO


// 5-3. countDocuments



// ------------------------------------------------------------
// [5] $all, $elemMatch (6장)
// ------------------------------------------------------------
// 6-1. $all

// 6-2. $elemMatch


// 실제로 다른 결과가 나오는 경우 만들어보기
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





// ------------------------------------------------------------
// [6] PG-008 CRUD 전체 흐름 (7장)
// ------------------------------------------------------------
// 7-1. 추가 전 확인
db.getCollection('programs').find({ programId: 'PG-008' });

// 7-2. PG-008 추가 (Create) - 강의자료 표를 보고 작성
db.getCollection('programs').insertOne({
  programId: 'PG-008',
  programName: '',       // TODO
  category: '',          // TODO
  region: '',             // TODO
  description: '',        // TODO
  fee: 0,                 // TODO
  isOnline: false,        // TODO
  organizer: { name: '', contactPhone: '' },  // TODO
  tags: [],                // TODO
  preparationItems: [],    // TODO
  schedules: [
    { scheduleId: 'S-015', date: '', startTime: '', venue: '', capacity: 0, status: '' } // TODO
  ]
});

// 7-3. 저장 확인 (Read)

// 7-4. 값 바꾸기 (Update) - 정원 12 -> 15


// 직접 작성: 요금 9000 -> 8000
// TODO

// 7-4-1. 여러 필드 한 번에 바꾸기

// 확인질문 1 실험: venue를 최상위에 $set 해보기

// 7-4-2. upsert

// 7-5. $addToSet으로 태그에 '주말' 추가


// 7-5-1. $each 없이 (배열 통째로 들어감을 확인)

// $each로 각각 추가
// TODO

// 7-6. 삭제 (Delete)



// ------------------------------------------------------------
// [7] 마무리 확인 (9장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('programs').find({ programId: 'PG-008' });

// 체크리스트
// - [ ] programs 7건으로 복귀
// - [ ] PG-008, PG-901, PG-950 없음
// - [ ] $gte/$lte/$gt/$lt/$ne, $in/$nin/$or, $exists 실행해봄
// - [ ] Projection, sort(), skip(), limit(), countDocuments() 실행해봄
// - [ ] $all과 $elemMatch 차이 확인함
// - [ ] updateOne + $set, upsert, $addToSet(+$each) 실행해봄
