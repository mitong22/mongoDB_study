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
db.getCollection('programs').find({region: {$ne: '수원'}});


// ------------------------------------------------------------
// [2] 배열·중첩 객체 조건, $exists (3장)
// ------------------------------------------------------------
// 3-1. 태그 배열

// 직접 작성: 태그에 주말이 있고 요금 10,000원 이상
// TODO
db.getCollection('programs').find({tags: '주말', fee:{$gte: 10000}});

// 3-2. 중첩 객체
db.getCollection('programs').find({'organizer.name': '수원 생활문화센터'});

// 3-3. 일정 배열 상태
db.getCollection('programs').find({'schedules.status': '마감'});
// 확인질문 2: 안양 지역이면서 태그에 주말이 있는 프로그램
// TODO
db.getCollection('programs').find({region: '안양', tags: '주말'});
db.getCollection('programs').find({});

// 3-4. $exists
db.getCollection('programs').find({'schedules.instructor':{$exists: true}});
db.getCollection('programs').find({'schedules.instructor':{$exists: false}});

db.getCollection('programs').find({});

// ------------------------------------------------------------
// [3] $in, $nin, $or (4장)
// ------------------------------------------------------------
// 4-1. $in: 같은 field에서만 가능
db.getCollection('programs').find({region: {$in: ['수원','용인']}});

// 4-2. $or: 다르 field에서도 가능
db.getCollection('programs').find({
  $or: [
    {region: '성남'},
    {fee: 0}
  ]
});

// 직접 작성: 분야가 공예 또는 건강 ($in, $or 둘 다 작성)
// TODO ($in 버전)
db.getCollection('programs').find({
  category: {$in: ['공예', '건강']}
});

// TODO ($or 버전)
db.getCollection('programs').find({
  $or: [
    {category: '공예'},
    {category: '건강'}
  ]
});

// 4-3. $nin
db.getCollection('programs').find({
  region: {$nin: ['수원', '용인']}
});


// ------------------------------------------------------------
// [4] 조회 결과 다듬기 (5장)
// ------------------------------------------------------------
// 5-1. Projection: 원하는 field만 조회
// 하지만 _id빼고는 전부 0: 안보임, 1: 보임이 통일되어야 함
db.getCollection('programs').find(
  { region: '수원'},
  {_id: 0, programId: 1, programName: 1, fee: 1}
);

// 이렇게 나옴
// {
//   programId: 'PG-006',
//   programName: '기초 디지털 문서',
//   fee: NumberInt('8000')
// }

// 오류: programId는 제외(0), programName·fee는 포함(1)이 섞여 있음
db.getCollection('programs').find(
  { region: '수원' },
  { _id: 0, programId: 0, programName: 1, fee: 1 }
);

// 5-2. sort(정렬: 1(작은 값-> 큰 값)/ -1(큰 값-> 작은 값)), limit(일부만 조회) 
db.getCollection('programs')
  .find({})
  .sort({fee: -1})
  .limit(3);


// 직접 작성: 오프라인 프로그램 중 요금 낮은 순 1개만
// TODO
db.getCollection('programs')
  .find({})
  .sort({fee: 1})
  .limit(1)


// 5-3. countDocuments
db.getCollection('programs').countDocuments({
  region: '수원'
});


// ------------------------------------------------------------
// [5] $all, $elemMatch (6장)
// ------------------------------------------------------------
// 6-1. $all: 같은 field 내 and 조건
db.getCollection('programs').find({
  tags: {$all: ['주말', '초급']}
});

// 6-2. $elemMatch: 배열의 같은 요소에서 여러 field조건을 동시(and) 만족
db.getCollection('programs').find({
  schedules: {
    $elemMatch: { capacity: { $gte: 15 }, status: '모집중' }
  }
});
// => 같은 schedules에 있는 요소(capacity, status)가 두 조건을 동시(and)에 만족 


// 이건 같은 schedules 객체일 필요가 없음
db.getCollection('programs').find({
  'schedules.capacity': {$gte: 15},
  'schedules.status': '모집중'
});
// 서로 다른 schedules 요소가 만족해도 가능~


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

db.getCollection('programs').deleteOne({ programId: 'PG-901' });
db.getCollection('programs').countDocuments({}); // 7로 복귀




// ------------------------------------------------------------
// [6] PG-008 CRUD 전체 흐름 (7장)
// ------------------------------------------------------------
// 7-1. 추가 전 확인
db.getCollection('programs').find({ programId: 'PG-008' });

// 7-2. PG-008 추가 (Create) - 강의자료 표를 보고 작성
db.getCollection('programs').insertOne({
  programId: 'PG-008',
  programName: '겨울 손뜨개 교실',       // TODO
  category: '공예',          // TODO
  region: '안양',             // TODO
  description: '',        // TODO
  fee: 0,                 // TODO
  isOnline: false,        // TODO
  organizer: { name: '안양 문화공간', contactPhone: '031-8000-1008' },  // TODO
  tags: ['공예', '겨울', '초급'],                // TODO
  preparationItems: ['뜨개바늘', '실'],    // TODO
  schedules: [
    { scheduleId: 'S-015', date: '2026-10-03', startTime: '14:00', venue: '안양 문화공간', capacity: 12, status: '모집중' } // TODO
  ]
});

// 7-3. 저장 확인 (Read)
db.getCollection('programs').find({ programId: 'PG-008' });


// 7-4. 값 바꾸기 (Update) - 정원 12 -> 15
db.getCollection('programs').updateOne(
  {programId: 'PG-008'},
  {$set: {'schedules.0.capacity': 15}}
);

// 직접 작성: 요금 9000 -> 8000
// TODO
db.getCollection('programs').updateOne(
  {programId: 'PG-008'},
  {$set: {fee: 8000}}
);

// 7-4-1. 여러 필드 한 번에 바꾸기
db.getCollection('programs').updateOne(
  {programId: 'PG-008'},
  {$set: {isOnline: true, fee: 0}}
);
db.getCollection('programs').find({ programId: 'PG-008' }, { _id: 0, isOnline: 1, fee: 1 });


// 확인질문 1 실험: venue를 최상위에 $set 해보기

// 7-4-2. upsert: 조건에 맞는 data가 없으면 조건과 $set 내용을 합쳐서 새로운 data를 생성
db.getCollection('programs').find({ programId: 'PG-950' });

db.getCollection('programs').updateOne(
  { programId: 'PG-950' },
  { $set: { programName: '임시 등록 프로그램', fee: 5000 } },
  { upsert: true }
);

db.getCollection('programs').deleteOne({ programId: 'PG-950' });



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
