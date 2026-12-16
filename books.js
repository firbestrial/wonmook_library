/* ============================================================
   books.js  자료 검색과 책 정보에 쓰는 책 목록이에요.

   지금은 예시 자료 100권이에요. 제목과 지은이는 실제 책이지만
   분류 번호, 권수, 대출 상태는 화면을 보여 주려고 넣은 예시예요.
   학교 도서 자료(DLS)가 연결되면 이 파일 대신 그 자료를 쓰게 돼요.

   한 줄이 책 한 권이에요.
     kdc       분류 번호 (어느 서가에 있는지는 data.js의 shelves가 이 번호로 정해요)
     title     제목
     author    지은이
     publisher 출판사 (모르면 비워 둬요)
     year      펴낸 해 (모르면 비워 둬요)
     copies    도서관에 있는 권수 (적지 않으면 1권)
     out       대출 중인 책이 돌아오는 날. 예시라서 "오늘부터 며칠 뒤"로 적었어요.
               out: [5]는 한 권이 대출 중이고 5일 뒤에 돌아온다는 뜻이에요.
     cover     표지 그림 경로 (비워 두면 임시 표지)
   ============================================================ */

const LIBRARY_BOOKS = [
  /* 000 총류 */
  { kdc: "001.2", title: "공부란 무엇인가", author: "김영민", publisher: "어크로스", year: 2020 },
  { kdc: "001.3", title: "지적 대화를 위한 넓고 얕은 지식 1", author: "채사장", publisher: "웨일북", year: 2020, copies: 2, out: [3] },
  { kdc: "004.73", title: "마스터 알고리즘", author: "페드로 도밍고스", publisher: "비즈니스북스", year: 2016 },
  { kdc: "005.1", title: "클린 코드", author: "로버트 C. 마틴", publisher: "인사이트", year: 2013 },
  { kdc: "005.133", title: "혼자 공부하는 파이썬", author: "윤인성", publisher: "한빛미디어", year: 2019, copies: 2, out: [6, 9] },
  { kdc: "005.133", title: "Do it! 점프 투 파이썬", author: "박응용", publisher: "이지스퍼블리싱", year: 2019 },
  { kdc: "029.4", title: "책은 도끼다", author: "박웅현", publisher: "북하우스", year: 2011 },
  { kdc: "070.4", title: "기자의 글쓰기", author: "박종인", publisher: "북라이프", year: 2016 },

  /* 100 철학 */
  { kdc: "100", title: "철학은 어떻게 삶의 무기가 되는가", author: "야마구치 슈", publisher: "다산초당", year: 2019 },
  { kdc: "152.2", title: "논어", author: "공자" },
  { kdc: "160.2", title: "소크라테스의 변명", author: "플라톤" },
  { kdc: "181.3", title: "생각에 관한 생각", author: "대니얼 카너먼", publisher: "김영사", year: 2012 },
  { kdc: "189", title: "미움받을 용기", author: "기시미 이치로, 고가 후미타케", publisher: "인플루엔셜", year: 2014, copies: 2, out: [2] },
  { kdc: "189.1", title: "죽음의 수용소에서", author: "빅터 프랭클", publisher: "청아출판사", year: 2005 },
  { kdc: "190", title: "정의란 무엇인가", author: "마이클 샌델", publisher: "와이즈베리", year: 2014, out: [8] },
  { kdc: "199.1", title: "아주 작은 습관의 힘", author: "제임스 클리어", publisher: "비즈니스북스", year: 2019 },
  { kdc: "199.1", title: "데일 카네기 인간관계론", author: "데일 카네기" },

  /* 200 종교 */
  { kdc: "201", title: "만들어진 신", author: "리처드 도킨스", publisher: "김영사", year: 2007 },
  { kdc: "219", title: "그리스 로마 신화", author: "토머스 불핀치" },
  { kdc: "219", title: "이윤기의 그리스 로마 신화 1", author: "이윤기", publisher: "웅진지식하우스", year: 2000, out: [4] },

  /* 300 사회과학 */
  { kdc: "304", title: "팩트풀니스", author: "한스 로슬링", publisher: "김영사", year: 2019 },
  { kdc: "320.1", title: "넛지", author: "리처드 탈러, 캐스 선스타인", publisher: "리더스북", year: 2009 },
  { kdc: "327.04", title: "돈의 속성", author: "김승호", publisher: "스노우폭스북스", year: 2020, out: [11] },
  { kdc: "327.04", title: "부자 아빠 가난한 아빠", author: "로버트 기요사키", publisher: "민음인", year: 2018 },
  { kdc: "331.2", title: "90년생이 온다", author: "임홍택", publisher: "웨일북", year: 2018 },
  { kdc: "334", title: "공정하다는 착각", author: "마이클 샌델", publisher: "와이즈베리", year: 2020 },
  { kdc: "334.2", title: "선량한 차별주의자", author: "김지혜", publisher: "창비", year: 2019, copies: 2 },
  { kdc: "340.9", title: "지리의 힘", author: "팀 마샬", publisher: "사이", year: 2016 },
  { kdc: "362", title: "헌법의 풍경", author: "김두식", publisher: "교양인", year: 2004 },
  { kdc: "373", title: "평균의 종말", author: "토드 로즈", publisher: "21세기북스", year: 2018 },

  /* 400 자연과학 */
  { kdc: "404", title: "정재승의 과학 콘서트", author: "정재승", publisher: "어크로스", year: 2020, copies: 2, out: [7] },
  { kdc: "410", title: "이상한 수학책", author: "벤 올린", publisher: "북라이프", year: 2020 },
  { kdc: "410.9", title: "페르마의 마지막 정리", author: "사이먼 싱", publisher: "영림카디널" },
  { kdc: "420", title: "떨림과 울림", author: "김상욱", publisher: "동아시아", year: 2018 },
  { kdc: "420", title: "파인만의 여섯 가지 물리 이야기", author: "리처드 파인만", publisher: "승산", year: 2003 },
  { kdc: "421.3", title: "김상욱의 양자 공부", author: "김상욱", publisher: "사이언스북스", year: 2017 },
  { kdc: "431", title: "사라진 스푼", author: "샘 킨", publisher: "해나무", year: 2011 },
  { kdc: "443.1", title: "코스모스", author: "칼 세이건", publisher: "사이언스북스", year: 2006, copies: 2, out: [10] },
  { kdc: "443.1", title: "시간의 역사", author: "스티븐 호킹", publisher: "까치" },
  { kdc: "476.01", title: "종의 기원", author: "찰스 다윈" },
  { kdc: "476.1", title: "이기적 유전자", author: "리처드 도킨스", publisher: "을유문화사", year: 2018, out: [5] },
  { kdc: "485", title: "랩 걸", author: "호프 자런", publisher: "알마", year: 2017 },
  { kdc: "490.4", title: "물고기는 존재하지 않는다", author: "룰루 밀러", publisher: "곰출판", year: 2021 },

  /* 500 기술과학 */
  { kdc: "510.4", title: "숨결이 바람 될 때", author: "폴 칼라니티", publisher: "흐름출판", year: 2016 },
  { kdc: "511.1", title: "우리 몸 연대기", author: "대니얼 리버먼", publisher: "웅진지식하우스", year: 2018 },
  { kdc: "517", title: "아픔이 길이 되려면", author: "김승섭", publisher: "동아시아", year: 2017 },
  { kdc: "539.9", title: "침묵의 봄", author: "레이첼 카슨", publisher: "에코리브르", year: 2011 },
  { kdc: "550", title: "도구와 기계의 원리", author: "데이비드 맥컬레이" },

  /* 600 예술 */
  { kdc: "609", title: "서양미술사", author: "E. H. 곰브리치", publisher: "예경" },
  { kdc: "650.4", title: "방구석 미술관", author: "조원재", publisher: "블랙피쉬", year: 2018 },
  { kdc: "650.4", title: "미술관에 간 화학자", author: "전창림", publisher: "어바웃어북", year: 2013 },
  { kdc: "657.1", title: "슬램덩크 1", author: "이노우에 다케히코", publisher: "대원씨아이", out: [1] },
  { kdc: "670.4", title: "1일 1클래식 1기쁨", author: "클레먼시 버턴힐", publisher: "윌북", year: 2020 },
  { kdc: "688", title: "영화를 찍으며 생각한 것", author: "고레에다 히로카즈", publisher: "바다출판사", year: 2017 },

  /* 700 언어 */
  { kdc: "701", title: "언어의 줄다리기", author: "신지영", publisher: "21세기북스", year: 2018 },
  { kdc: "710.3", title: "우리말 어감 사전", author: "안상순", publisher: "유유", year: 2021 },
  { kdc: "714", title: "국어 실력이 밥 먹여준다: 낱말편 1", author: "김경원, 김철호", publisher: "유토피아", year: 2006 },
  { kdc: "740", title: "영어책 한 권 외워봤니?", author: "김민식", publisher: "위즈덤하우스", year: 2017 },
  { kdc: "745", title: "Grammar in Use Intermediate", author: "Raymond Murphy", publisher: "Cambridge University Press", copies: 3, out: [12] },

  /* 800 문학 */
  { kdc: "811.6", title: "하늘과 바람과 별과 시", author: "윤동주", publisher: "정음사", year: 1948, copies: 2 },
  { kdc: "811.6", title: "진달래꽃", author: "김소월", publisher: "매문사", year: 1925 },
  { kdc: "811.6", title: "님의 침묵", author: "한용운", publisher: "회동서관", year: 1926 },
  { kdc: "811.7", title: "꽃을 보듯 너를 본다", author: "나태주", publisher: "지혜", year: 2015, out: [6] },
  { kdc: "813.6", title: "날개", author: "이상" },
  { kdc: "813.6", title: "운수 좋은 날", author: "현진건" },
  { kdc: "813.6", title: "메밀꽃 필 무렵", author: "이효석" },
  { kdc: "813.6", title: "광장", author: "최인훈", publisher: "문학과지성사" },
  { kdc: "813.6", title: "난장이가 쏘아올린 작은 공", author: "조세희", publisher: "이성과힘", out: [9] },
  { kdc: "813.7", title: "아몬드", author: "손원평", publisher: "창비", year: 2017, copies: 3, out: [4, 13] },
  { kdc: "813.7", title: "소년이 온다", author: "한강", publisher: "창비", year: 2014, copies: 2, out: [2, 7] },
  { kdc: "813.7", title: "불편한 편의점", author: "김호연", publisher: "나무옆의자", year: 2021, copies: 2, out: [5] },
  { kdc: "813.7", title: "달러구트 꿈 백화점", author: "이미예", publisher: "팩토리나인", year: 2020 },
  { kdc: "813.7", title: "완득이", author: "김려령", publisher: "창비", year: 2008 },
  { kdc: "813.7", title: "위저드 베이커리", author: "구병모", publisher: "창비", year: 2009 },
  { kdc: "813.7", title: "시간을 파는 상점", author: "김선영", publisher: "자음과모음", year: 2012 },
  { kdc: "813.7", title: "페인트", author: "이희영", publisher: "창비", year: 2019, out: [3] },
  { kdc: "813.7", title: "긴긴밤", author: "루리", publisher: "문학동네", year: 2021 },
  { kdc: "813.7", title: "지구 끝의 온실", author: "김초엽", publisher: "자이언트북스", year: 2021 },
  { kdc: "813.7", title: "우리가 빛의 속도로 갈 수 없다면", author: "김초엽", publisher: "허블", year: 2019, out: [10] },
  { kdc: "813.7", title: "천 개의 파랑", author: "천선란", publisher: "허블", year: 2020 },
  { kdc: "814.6", title: "무소유", author: "법정", publisher: "범우사" },
  { kdc: "814.7", title: "여행의 이유", author: "김영하", publisher: "문학동네", year: 2019 },
  { kdc: "833.6", title: "나미야 잡화점의 기적", author: "히가시노 게이고", publisher: "현대문학", year: 2012, out: [8] },
  { kdc: "843", title: "호밀밭의 파수꾼", author: "J. D. 샐린저", publisher: "민음사" },
  { kdc: "843", title: "1984", author: "조지 오웰" },
  { kdc: "843", title: "앵무새 죽이기", author: "하퍼 리", publisher: "열린책들", year: 2015 },
  { kdc: "843", title: "해리 포터와 마법사의 돌", author: "J. K. 롤링", publisher: "문학수첩", copies: 2, out: [1, 14] },
  { kdc: "853", title: "데미안", author: "헤르만 헤세", publisher: "민음사", copies: 2 },
  { kdc: "853", title: "모모", author: "미하엘 엔데", publisher: "비룡소" },
  { kdc: "863", title: "어린 왕자", author: "생텍쥐페리", copies: 2, out: [6] },
  { kdc: "863", title: "이방인", author: "알베르 카뮈", publisher: "민음사" },
  { kdc: "879", title: "연금술사", author: "파울로 코엘료", publisher: "문학동네", year: 2001 },

  /* 900 역사 */
  { kdc: "901", title: "역사의 쓸모", author: "최태성", publisher: "다산초당", year: 2019 },
  { kdc: "909", title: "사피엔스", author: "유발 하라리", publisher: "김영사", year: 2015, copies: 2, out: [9] },
  { kdc: "909", title: "총, 균, 쇠", author: "재레드 다이아몬드", publisher: "문학사상", year: 2005 },
  { kdc: "909", title: "거꾸로 읽는 세계사", author: "유시민", publisher: "돌베개", year: 2021 },
  { kdc: "911.05", title: "박시백의 조선왕조실록 1", author: "박시백", publisher: "휴머니스트" },
  { kdc: "911.054", title: "난중일기", author: "이순신" },
  { kdc: "981.1", title: "나의 문화유산답사기 1", author: "유홍준", publisher: "창비" },
  { kdc: "991.1", title: "백범일지", author: "김구" },
];
