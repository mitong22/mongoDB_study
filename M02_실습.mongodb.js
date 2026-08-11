// ============================================================
// M02. MongoDB 데이터 모델링과 컬렉션 설계 - 학생용 실습 파일
// 강의자료: M02_MongoDB_데이터모델링과컬렉션설계.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});
db.getCollection('programs').find({});


// ------------------------------------------------------------
// [1] PG-007 작성하기 (3-2)
// 강의자료 3-2의 표를 보고 아래 빈칸을 채우세요.
// ------------------------------------------------------------
db.getCollection('programs').insertOne({
  programId: 'PG-007',
  programName: '가을 텃밭 가꾸기',        // TODO
  category: '생활원예',           // TODO
  region: '성남',             // TODO
  description: '작은 텃밭에서 채소를 기르는 생활원예 활동',        // TODO
  fee: 7000,                 // TODO
  isOnline: false,        // TODO
  organizer: {
    name: '성남 도시농업센터',             // TODO
    contactPhone: '031-8000-1007'      // TODO
  },
  tags: ['원예','텃밭','주말'],               // TODO
  preparationItems: ['장갑','모종삽'],   // TODO
  schedules: [
    {
      scheduleId: 'S-013',
      date: '2026-09-19',           // TODO
      startTime: '10:00',      // TODO
      venue: '성남 도시텃밭',          // TODO
      capacity: 16,        // TODO
      status: '모집중',         // TODO
      instructor: {
        name: '노텃밭',         // TODO
        contactPhone: '010-2000-3001'  // TODO
      }
    },
    {
      scheduleId: 'S-014',
      date: '2026-09-26',           // TODO
      startTime: '10:00',      // TODO
      venue: '성남 도시텃밭',          // TODO
      capacity: 16,        // TODO
      status: '모집중',         // TODO
      instructor: {
        name: '노텃밭',         // TODO
        contactPhone: '010-2000-3002'  // TODO
      }
    }
  ]
});

db.getCollection('programs').find({ programId: 'PG-007' });

// [1-1] 스키마 유연성 확인 (3-3)
db.getCollection('programs').find({ programId: 'PG-001' });


// ------------------------------------------------------------
// [2] 참가자 5명 직접  입력하기 (4-3)
// 강의자료 4-2와 4-3의 표를 보고 작성하세요.
// ------------------------------------------------------------

db.getCollection('participants').insertMany([
  {
    participantId: 'P-001',
    name: '김서윤',
    region: '수원',
    preferredCategory: '공예',
    phone: '010-2468-1357',
    joinedDate: '2026-08-01',
    noticeAgreed: true
  },
  {
    participantId: 'P-002',
    name: '박도윤',
    region: '성남',
    preferredCategory: '건강',
    phone: '010-9753-2468',
    joinedDate: '2026-08-01',
    noticeAgreed: false 
  },
  {
    participantId: 'P-003',
    name: '이민지',
    region: '수원',
    preferredCategory: '디지털생활',
    phone: '010-1357-8642',
    joinedDate: '2026-08-02',
    noticeAgreed: true
  },
  {
    participantId: 'P-004',
    name: '최하준',
    region: '용인',
    preferredCategory: '요리',
    phone: '010-8642-7531',
    joinedDate: '2026-08-02',
    noticeAgreed: false
  },
  {
    participantId: 'P-005',
    name: '정다은',
    region: '안양',
    preferredCategory: '건강',
    phone: '010-5791-4682',
    joinedDate: '2026-08-03',
    noticeAgreed: true
  }
]);



db.getCollection('participants').find({});
db.getCollection('participants').countDocuments({});


// ------------------------------------------------------------
// [3] 참가자 나머지 15명 붙여넣기 (4-4)
// 강의자료 4-4의 코드를 그대로 실행하세요.
// ------------------------------------------------------------

db.getCollection('participants').insertMany([
  { participantId: 'P-006', name: '한지후', region: '화성', preferredCategory: '공예', phone: '010-4682-5791', joinedDate: '2026-08-03', noticeAgreed: false },
  { participantId: 'P-007', name: '윤채원', region: '성남', preferredCategory: '디지털 생활', phone: '010-7913-2468', joinedDate: '2026-08-04', noticeAgreed: true },
  { participantId: 'P-008', name: '오민재', region: '수원', preferredCategory: '요리', phone: '010-2468-7913', joinedDate: '2026-08-04', noticeAgreed: false },
  { participantId: 'P-009', name: '문예린', region: '용인', preferredCategory: '공예', phone: '010-3579-2468', joinedDate: '2026-08-05', noticeAgreed: false },
  { participantId: 'P-010', name: '고은별', region: '화성', preferredCategory: '건강', phone: '010-1111-2222', joinedDate: '2026-08-06', noticeAgreed: true },
  { participantId: 'P-011', name: '배준호', region: '성남', preferredCategory: '요리', phone: '010-2222-3333', joinedDate: '2026-08-07', noticeAgreed: false },
  { participantId: 'P-012', name: '서유진', region:   '수원', preferredCategory: '디지털 생활', phone: '010-3333-4444', joinedDate: '2026-08-08', noticeAgreed: false },
  { participantId: 'P-013', name: '유나경', region: '화성', preferredCategory: '요리', phone: '010-4000-1001', joinedDate: '2026-08-09', noticeAgreed: true },
  { participantId: 'P-014', name: '임현우', region: '안양', preferredCategory: '공예', phone: '010-4000-1002', joinedDate: '2026-08-09', noticeAgreed: false },
  { participantId: 'P-015', name: '조하린', region: '수원', preferredCategory: '건강', phone: '010-4000-1003', joinedDate: '2026-08-10', noticeAgreed: true },
  { participantId: 'P-016', name: '신도윤', region: '성남', preferredCategory: '디지털 생활', phone: '010-4000-1004', joinedDate: '2026-08-10', noticeAgreed: false },
  { participantId: 'P-017', name: '권서아', region: '용인', preferredCategory: '요리', phone: '010-4000-1005', joinedDate: '2026-08-11', noticeAgreed: true },
  { participantId: 'P-018', name: '차민준', region: '화성', preferredCategory: '공예', phone: '010-4000-1006', joinedDate: '2026-08-11', noticeAgreed: false },
  { participantId: 'P-019', name: '노지안', region: '안양', preferredCategory: '디지털 생활', phone: '010-4000-1007', joinedDate: '2026-08-12', noticeAgreed: true },
  { participantId: 'P-020', name: '송예준', region: '수원', preferredCategory: '건강', phone: '010-4000-1008', joinedDate: '2026-08-12', noticeAgreed: false }
]);


db.getCollection('participants').countDocuments({}); // 20이어야 함


// ------------------------------------------------------------
// [4] 예약 4건 직접 입력하기 (5-3)
// 강의자료 5-3의 표를 보고 작성하세요.
// ------------------------------------------------------------

db.getCollection('reservations').insertMany([
  {
    reservationId: 'R-001',
    participantId: 'P-004',
    programId: 'PG-001',
    scheduleId: 'S-001',
    appliedAt: '2026-08-11 13:40',
    status: '신청'
  },
  {
    reservationId: 'R-002',
    participantId: 'P-005',
    programId: 'PG-006',
    scheduleId: 'S-012',
    appliedAt: '2026-08-15 10:05',
    status: '취소'
  },
  {
    reservationId: 'R-003',
    participantId: 'P-0019',
    programId: 'PG-004',
    scheduleId: 'S-007',
    appliedAt: '2026-08-10 13:40',
    status: '취소' 
  },
  {
    reservationId: 'R-004',
    participantId: 'P-008',
    programId: 'PG-005',
    scheduleId: 'S-009',
    appliedAt: '2026-08-14 13:40',
    status: '신청'
  }
]);


db.getCollection('reservations').find({});
db.getCollection('reservations').countDocuments({});


// ------------------------------------------------------------
// [5] 예약 나머지 18건 붙여넣기 (5-4)
// 강의자료 5-4의 코드를 그대로 실행하세요.
// ------------------------------------------------------------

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


db.getCollection('reservations').countDocuments({}); // 22이어야 함


// ------------------------------------------------------------
// [6] 참조가 강제되지 않음 확인 (6장)
// ------------------------------------------------------------


db.getCollection('reservations').countDocuments({}); // 22로 돌아와야 함


// ------------------------------------------------------------
// [7] 마무리 확인 (9장)
// ------------------------------------------------------------


// 체크리스트 (강의자료 9장 참고)
// - [ ] programs 7건, PG-007 두 일정 모두 instructor 있음
// - [ ] PG-001~PG-006은 instructor 없음 (정상)
// - [ ] participants 20건
// - [ ] reservations 22건, R-099 삭제됨
