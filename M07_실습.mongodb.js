// ============================================================
// M07. 텍스트 검색과 조건 검색 확장 - 강사용 정답 파일
// 강의자료: M07_MongoDB_텍스트검색과조건검색확장.md
// ============================================================

use('culture_program_service');

// ------------------------------------------------------------
// [0] 시작 전 확인 (1장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});        // 7
db.getCollection('participants').countDocuments({});     // 20
db.getCollection('reservations').countDocuments({});     // 22


// ------------------------------------------------------------
// [1] $regex (2장) // 부문 문자열 찾기: '%string%' 같은 느낌~ 
// ------------------------------------------------------------
db.getCollection('programs').find({description:{
    $regex: '생활'
}});


// 직접 작성: 태그에 '말'이 포함된 프로그램
// TODO
db.getCollection('programs').find({
    tags: {
        $regex: '말'
    }
});


/// ------------------------------------------------------------
// [2] 텍스트 인덱스와 $text (3장)
// ------------------------------------------------------------
// 3-1. 텍스트 인덱스 만들기
db.getCollection('programs').createIndex({
    description: 'text'
});

// 3-2. $text로 검색 // '%생활%'같은 느낌이 아닌, 정확히 생활이 들어간 것만 검색
// 생활에(x), 생활원예(x)/ 생활 장면(o), 생활 요리(o)
db.getCollection('programs').find({
    $text: {
        $search: '생활'
    }
});

// ------------------------------------------------------------
// [3] 마무리 확인 (4장)
// ------------------------------------------------------------
db.getCollection('programs').countDocuments({});        // 7
db.getCollection('participants').countDocuments({});     // 20
db.getCollection('reservations').countDocuments({});     // 22
db.getCollection('programs').getIndexes();               // _id + description text 인덱스

// 체크리스트
// - [ ] programs 7건, participants 20건, reservations 22건
// - [ ] programs에 텍스트 인덱스(description) 추가됨
// - [ ] $regex와 $text의 결과 차이를 설명할 수 있음






