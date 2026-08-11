// ============================================================
// M01. MongoDB와 JSON 문서 데이터 기초 - 학생용 실습 파일
// 강의자료: D1_MongoDB와_JSON문서데이터기초.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.connection_check.find({});


// ------------------------------------------------------------
// [1] PG-001 입력하기 (4장)
// 강의자료 4장의 표를 보고 아래 빈칸을 채우세요.
// ------------------------------------------------------------
db.getCollection('programs').insertOne({
  programId: 'PG-001',
  programName: '생활 공예 입문',       // TODO: 프로그램 이름
  category: '공예',          // TODO: 분야
  region: '수원',            // TODO: 지역
  description: '일상 소품을 만드는 기초 활동',       // TODO: 설명
  fee: 15000,                // TODO: 요금 (숫자만)
  isOnline: false,       // TODO: 온라인 여부 (true/false)
  organizer: {
    name: '수원 생활문화센터',            // TODO: 기관 이름
    contactPhone: '031-8000-1001'     // TODO: 연락처
  },
  tags: ['공예', '초급', '주말'],              // TODO: 태그 배열
  preparationItems: ['앞치마', '개인 물병'],  // TODO: 준비물 배열
  schedules: [
    {
      scheduleId: 'S-001',
      date: '2026-08-20',          // TODO
      startTime: '10:00',     // TODO
      venue: '수원 시민회관 2층',         // TODO
      capacity: 18,       // TODO
      status: '모집중'         // TODO
    },
    {
      scheduleId: 'S-002',
      date: '2026-08-27',          // TODO
      startTime: '10:00',     // TODO
      venue: '수원 시민회관 2층',         // TODO
      capacity: 18,       // TODO
      status: '모집중'         // TODO
    }
  ]
});

// PG-001 저장 확인
db.getCollection('programs').find({ programId: 'PG-001' });

// [1-1] findOne()으로도 확인 (4-1)
db.getCollection('programs').findOne({ programId: 'PG-001' });
 
// 존재하지 않는 번호로 findOne 실행 -> null 반환
db.getCollection('programs').findOne({ programId: 'PG-777' });

// ------------------------------------------------------------
// [2] 문법 오류 찾기 (5장)
// 아래 코드를 실행해서 오류를 확인하고, 세 군데를 직접 고치세요.
// ------------------------------------------------------------
db.getCollection('programs').insertOne({
  programId: 'PG-999',
  programName: '오류 확인용 프로그램',
  fee: '10000',
  isOnline: false,
  tags: ['테스트']
});

// [3] 오류 실습용 문서(PG-999) 정리 (5-1)
// TODO: deleteOne으로 PG-999를 삭제하는 코드를 직접 작성하세요.
db.getCollection('programs').deleteOne({programId: 'PG-999'});

db.getCollection('programs').findOne({ programId: 'PG-999' });


// ------------------------------------------------------------
// [4] PG-002 ~ PG-006 한 번에 입력하기 (6장)
// 강의자료 6장의 표를 보고 아래 배열 안에 5개 문서를 작성하세요.
// ------------------------------------------------------------
db.getCollection('programs').insertMany([
  {
    programId: 'PG-002',
    programName: '건강한 일상',
    category: '건강',
    region: '성남',
    description: '가벼운 생활 운동과 건강 습관',
    fee: 0,
    isOnline: false,
    organizer: { name: '성남 생활문화센터', contactPhone: '031-8000-1002' },
    tags: ['건강', '생활운동', '평일'],
    preparationItems: ['편한 복장'],
    schedules: [
      { scheduleId: 'S-003', date: '2026-08-22', startTime: '14:00', venue: '성남 생활문화센터', capacity: 20, status: '모집중' },
      { scheduleId: 'S-004', date: '2026-08-29', startTime: '14:00', venue: '성남 생활문화센터', capacity: 20, status: '모집중' }
    ]
  },
  {
    programId: 'PG-003',
    programName: '스마트폰 생활 활용',
    category: '디지털 생활',
    region: '용인',
    description: '생활에 필요한 스마트폰 기능 연습',
    fee: 10000,
    isOnline: false,
    organizer: { name: '용인 생활학습관', contactPhone: '031-8000-1003' },
    tags: ['디지털', '스마트폰', '초급'],
    preparationItems: ['스마트폰', '충전기'],
    schedules: [
      { scheduleId: 'S-005', date: '2026-08-21', startTime: '19:00', venue: '용인 생활학습관', capacity: 16, status: '모집중' },
      { scheduleId: 'S-006', date: '2026-08-28', startTime: '19:00', venue: '용인 생활학습관', capacity: 16, status: '마감' }
    ]
  },
{
    programId: 'PG-004',
    programName: '함께 만드는 계절 요리',
    category: '요리',
    region: '화성',
    description: '제철 재료로 만드는 간단한 생활 요리',
    fee: 12000,
    isOnline: false,
    organizer: { name: '화성 공유부엌', contactPhone: '031-8000-1004' },
    tags: ['요리', '주말', '제철'],
    preparationItems: ['앞치마', '위생장갑'],
    schedules: [
      { scheduleId: 'S-007', date: '2026-08-23', startTime: '11:00', venue: '화성 공유부엌', capacity: 12, status: '모집중' },
      { scheduleId: 'S-008', date: '2026-08-30', startTime: '11:00', venue: '화성 공유부엌', capacity: 12, status: '모집중' }
    ]
  },
  {
    programId: 'PG-005',
    programName: '동네 기록 사진',
    category: '생활예술',
    region: '안양',
    description: '휴대전화로 생활 장면을 기록하는 사진 활동',
    fee: 5000,
    isOnline: false,
    organizer: { name: '안양 문화공간', contactPhone: '031-8000-1005' },
    tags: ['사진', '지역기록', '주말'],
    preparationItems: ['스마트폰'],
    schedules: [
      { scheduleId: 'S-009', date: '2026-08-24', startTime: '15:00', venue: '안양 문화공간', capacity: 15, status: '모집중' },
      { scheduleId: 'S-010', date: '2026-08-31', startTime: '15:00', venue: '안양 문화공간', capacity: 15, status: '취소' }
    ]
  },
  {
    programId: 'PG-006',
    programName: '기초 디지털 문서',
    category: '디지털 생활',
    region: '수원',
    description: '문서 작성과 파일 정리의 기초',
    fee: 8000,
    isOnline: false,
    organizer: { name: '수원 시민회관', contactPhone: '031-8000-1006' },
    tags: ['디지털', '문서', '초급'],
    preparationItems: ['노트북 또는 스마트폰'],
    schedules: [
      { scheduleId: 'S-011', date: '2026-09-02', startTime: '18:30', venue: '수원 시민회관 3층', capacity: 14, status: '모집중' },
      { scheduleId: 'S-012', date: '2026-09-09', startTime: '18:30', venue: '수원 시민회관 3층', capacity: 14, status: '모집중' }
    ]
  }
]);

// 전체 확인
db.getCollection('programs').find({});
db.getCollection('programs').countDocuments({});


// ------------------------------------------------------------
// [5] 마무리 확인 (8장)
// ------------------------------------------------------------
db.getCollection('programs').find({});

// 체크리스트 (강의자료 8장 참고)
// - [ ] PG-001 ~ PG-006 6개 문서
// - [ ] organizer, tags, preparationItems, schedules 구조 확인
// - [ ] schedules 배열에 일정 총 12건
// - [ ] fee/capacity 숫자, isOnline 불리언
// - [ ] PG-999 삭제됨
