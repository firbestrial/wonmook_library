/* ============================================================
   books.js  자료 검색과 책 정보에 쓰는 책 목록이에요.

   지금은 예시 자료 100권이에요. 제목과 지은이는 실제 책이지만
   분류 번호, 권수, 대출 상태는 화면을 보여 주려고 넣은 예시예요.
   도서관의 책 목록 파일(엑셀, CSV)이 있으면 도서 목록 가져오기 화면(import.html)이
   이 파일을 새로 만들어 줘요.

   { }로 묶은 한 덩어리가 책 한 권이에요.
     kdc        분류 번호 (어느 서가에 있는지는 data.js의 shelves가 이 번호로 정해요)
     callNumber 청구기호 (책등의 라벨에 적힌 그대로. 예시 자료에는 없어서 사이트가 만들어 붙여요)
     mark       청구기호의 뒷부분 (목록에 분류 번호와 저자 기호가 따로 적혀 있을 때)
     title      제목
     author     지은이
     publisher  출판사 (모르면 비워 둬요)
     year       펴낸 해 (모르면 비워 둬요)
     isbn       ISBN (모르면 비워 둬요. 적으면 책 정보에 나와요)
     summary    책 소개 한두 문장 (비워 두면 책 정보에 소개가 안 나와요)
     copies     도서관에 있는 권수 (적지 않으면 1권)
     out        대출 중인 책이 돌아오는 날. 예시라서 "오늘부터 며칠 뒤"로 적었어요.
                out: [5]는 한 권이 대출 중이고 5일 뒤에 돌아온다는 뜻이에요.
                실제 날짜는 out: ["2026-12-24"]처럼 적어요. 날짜를 모르면 out: [""]
     inside     도서관 안에서만 보는 권수 (사전처럼 빌려 갈 수 없는 책)
     cover      표지 그림 경로 (비워 두면 임시 표지)

   출판사나 판이 다른 같은 제목의 책은 따로따로 적어요. 검색 결과에 따로 나오고,
   책 정보에서는 "제목이 같은 다른 책"으로 서로 이어져요.

   책 소개(summary)는 이 사이트에 넣으려고 한 문장씩 써 둔 예시예요.
   ============================================================ */

// 이 목록을 만든 때. "2026-12-16 10:20"처럼 적으면 책 정보와 검색 결과 아래에
// "대출 상태는 12월 16일 10:20 기준이에요."라고 나와요.
// 지금은 예시 자료라서 비워 뒀어요. 비워 두면 예시 자료라는 안내가 대신 나와요.
const LIBRARY_BOOKS_AS_OF = "";

// 목록에 대출 상태가 없을 때는 아래 줄을 넣어요. 그러면 "대출 가능" 같은 표시를 하지 않고
// 도서관에서 확인해 달라고 안내해요.
//   const LIBRARY_BOOKS_HAS_STATUS = false;

const LIBRARY_BOOKS = [
  /* 000 총류 */
  { kdc: "001.2", title: "공부란 무엇인가", author: "김영민", publisher: "어크로스", year: 2020,
    summary: "정치학자 김영민이 공부하는 태도와 방법에 대해 쓴 책이에요." },
  { kdc: "001.3", title: "지적 대화를 위한 넓고 얕은 지식 1", author: "채사장", publisher: "웨일북", year: 2020, copies: 2, out: [3],
    summary: "역사, 경제, 정치, 사회, 윤리의 기본 개념을 하나의 흐름으로 정리한 책이에요." },
  { kdc: "004.73", title: "마스터 알고리즘", author: "페드로 도밍고스", publisher: "비즈니스북스", year: 2016,
    summary: "기계 학습의 여러 갈래와 그 생각을 설명하는 책이에요." },
  { kdc: "005.1", title: "클린 코드", author: "로버트 C. 마틴", publisher: "인사이트", year: 2013,
    summary: "읽기 쉬운 코드를 쓰는 방법을 다룬 프로그래밍 책이에요." },
  { kdc: "005.133", title: "혼자 공부하는 파이썬", author: "윤인성", publisher: "한빛미디어", year: 2019, copies: 2, out: [6, 9],
    summary: "파이썬을 처음 배우는 사람을 위한 프로그래밍 입문서예요." },
  { kdc: "005.133", title: "Do it! 점프 투 파이썬", author: "박응용", publisher: "이지스퍼블리싱", year: 2019,
    summary: "파이썬 기초 문법을 차례대로 익히는 입문서예요." },
  { kdc: "029.4", title: "책은 도끼다", author: "박웅현", publisher: "북하우스", year: 2011,
    summary: "광고인 박웅현이 자신이 읽은 책을 강의로 풀어낸 책이에요." },
  { kdc: "070.4", title: "기자의 글쓰기", author: "박종인", publisher: "북라이프", year: 2016,
    summary: "기자 박종인이 쉽고 분명하게 글 쓰는 법을 정리한 책이에요." },

  /* 100 철학 */
  { kdc: "100", title: "철학은 어떻게 삶의 무기가 되는가", author: "야마구치 슈", publisher: "다산초당", year: 2019,
    summary: "철학의 주요 개념 쉰 가지를 일상과 일에 이어서 설명한 책이에요." },
  { kdc: "152.2", title: "논어", author: "공자",
    summary: "공자와 제자들이 나눈 말을 모은 책이에요." },
  { kdc: "160.2", title: "소크라테스의 변명", author: "플라톤",
    summary: "재판정에 선 소크라테스가 자신을 변론한 말을 플라톤이 기록한 책이에요." },
  { kdc: "181.3", title: "생각에 관한 생각", author: "대니얼 카너먼", publisher: "김영사", year: 2012,
    summary: "사람이 판단할 때 자주 하는 실수를 심리학으로 설명한 대니얼 카너먼의 책이에요." },
  { kdc: "189", title: "미움받을 용기", author: "기시미 이치로, 고가 후미타케", publisher: "인플루엔셜", year: 2014, copies: 2, out: [2],
    summary: "철학자와 청년의 대화로 아들러 심리학을 풀어 쓴 책이에요." },
  { kdc: "189.1", title: "죽음의 수용소에서", author: "빅터 프랭클", publisher: "청아출판사", year: 2005,
    summary: "정신과 의사 빅터 프랭클이 강제 수용소에서 겪은 일과 그 뒤의 생각을 쓴 책이에요." },
  { kdc: "190", title: "정의란 무엇인가", author: "마이클 샌델", publisher: "와이즈베리", year: 2014, out: [8],
    summary: "마이클 샌델이 여러 사례로 정의를 묻는 대학 강의를 책으로 옮긴 거예요." },
  { kdc: "199.1", title: "아주 작은 습관의 힘", author: "제임스 클리어", publisher: "비즈니스북스", year: 2019,
    summary: "작은 습관을 만들고 이어 가는 방법을 다룬 책이에요." },
  { kdc: "199.1", title: "데일 카네기 인간관계론", author: "데일 카네기",
    summary: "사람을 대하는 방법을 여러 사례로 풀어 쓴 책이에요." },

  /* 200 종교 */
  { kdc: "201", title: "만들어진 신", author: "리처드 도킨스", publisher: "김영사", year: 2007,
    summary: "리처드 도킨스가 과학의 눈으로 종교를 따져 묻는 책이에요." },
  { kdc: "219", title: "그리스 로마 신화", author: "토머스 불핀치",
    summary: "그리스와 로마의 신과 영웅 이야기를 모은 책이에요." },
  { kdc: "219", title: "이윤기의 그리스 로마 신화 1", author: "이윤기", publisher: "웅진지식하우스", year: 2000, out: [4],
    summary: "이윤기가 그리스 로마 신화를 우리말로 풀어 쓴 책의 첫 권이에요." },

  /* 300 사회과학 */
  { kdc: "304", title: "팩트풀니스", author: "한스 로슬링", publisher: "김영사", year: 2019,
    summary: "세계에 대한 흔한 오해를 통계로 바로잡는 한스 로슬링의 책이에요." },
  { kdc: "320.1", title: "넛지", author: "리처드 탈러, 캐스 선스타인", publisher: "리더스북", year: 2009,
    summary: "사람의 선택을 부드럽게 이끄는 방법을 행동경제학으로 설명한 책이에요." },
  { kdc: "327.04", title: "돈의 속성", author: "김승호", publisher: "스노우폭스북스", year: 2020, out: [11] },
  { kdc: "327.04", title: "부자 아빠 가난한 아빠", author: "로버트 기요사키", publisher: "민음인", year: 2018 },
  { kdc: "331.2", title: "90년생이 온다", author: "임홍택", publisher: "웨일북", year: 2018 },
  { kdc: "334", title: "공정하다는 착각", author: "마이클 샌델", publisher: "와이즈베리", year: 2020,
    summary: "능력주의가 정말 공정한지를 묻는 마이클 샌델의 책이에요." },
  { kdc: "334.2", title: "선량한 차별주의자", author: "김지혜", publisher: "창비", year: 2019, copies: 2,
    summary: "일상에서 무심코 하는 차별을 돌아보게 하는 책이에요." },
  { kdc: "340.9", title: "지리의 힘", author: "팀 마샬", publisher: "사이", year: 2016,
    summary: "지리가 나라의 정치와 역사에 어떤 영향을 주는지 설명한 책이에요." },
  { kdc: "362", title: "헌법의 풍경", author: "김두식", publisher: "교양인", year: 2004,
    summary: "법학자 김두식이 헌법과 법조계 이야기를 쉽게 풀어 쓴 책이에요." },
  { kdc: "373", title: "평균의 종말", author: "토드 로즈", publisher: "21세기북스", year: 2018 },

  /* 400 자연과학 */
  { kdc: "404", title: "정재승의 과학 콘서트", author: "정재승", publisher: "어크로스", year: 2020, copies: 2, out: [7],
    summary: "일상에서 보는 현상을 복잡계 과학으로 풀어 쓴 책이에요." },
  { kdc: "410", title: "이상한 수학책", author: "벤 올린", publisher: "북라이프", year: 2020,
    summary: "그림과 농담으로 수학의 생각을 설명하는 책이에요." },
  { kdc: "410.9", title: "페르마의 마지막 정리", author: "사이먼 싱", publisher: "영림카디널",
    summary: "350년 넘게 풀리지 않던 수학 문제와 그것을 풀려고 한 사람들의 이야기예요." },
  { kdc: "420", title: "떨림과 울림", author: "김상욱", publisher: "동아시아", year: 2018,
    summary: "물리학자 김상욱이 물리학의 눈으로 세상을 읽어 주는 책이에요." },
  { kdc: "420", title: "파인만의 여섯 가지 물리 이야기", author: "리처드 파인만", publisher: "승산", year: 2003,
    summary: "리처드 파인만의 물리학 강의 가운데 쉬운 여섯 편을 골라 엮은 책이에요." },
  { kdc: "421.3", title: "김상욱의 양자 공부", author: "김상욱", publisher: "사이언스북스", year: 2017,
    summary: "양자역학을 처음 만나는 사람에게 설명하는 책이에요." },
  { kdc: "431", title: "사라진 스푼", author: "샘 킨", publisher: "해나무", year: 2011,
    summary: "주기율표의 원소에 얽힌 이야기를 모은 책이에요." },
  { kdc: "443.1", title: "코스모스", author: "칼 세이건", publisher: "사이언스북스", year: 2006, copies: 2, out: [10],
    summary: "칼 세이건이 우주와 별, 생명의 역사를 이야기하듯 풀어 쓴 과학책이에요." },
  { kdc: "443.1", title: "시간의 역사", author: "스티븐 호킹", publisher: "까치",
    summary: "스티븐 호킹이 우주의 시작과 블랙홀을 일반 독자에게 설명한 책이에요." },
  { kdc: "476.01", title: "종의 기원", author: "찰스 다윈",
    summary: "찰스 다윈이 자연 선택에 따른 진화를 설명한 책이에요." },
  { kdc: "476.1", title: "이기적 유전자", author: "리처드 도킨스", publisher: "을유문화사", year: 2018, out: [5],
    summary: "생물의 행동을 유전자의 눈으로 설명한 리처드 도킨스의 책이에요." },
  { kdc: "485", title: "랩 걸", author: "호프 자런", publisher: "알마", year: 2017,
    summary: "식물을 연구하는 과학자 호프 자런이 자신의 삶과 나무 이야기를 함께 쓴 책이에요." },
  { kdc: "490.4", title: "물고기는 존재하지 않는다", author: "룰루 밀러", publisher: "곰출판", year: 2021,
    summary: "한 생물학자의 삶을 따라가며 질서와 분류에 대해 묻는 책이에요." },

  /* 500 기술과학 */
  { kdc: "510.4", title: "숨결이 바람 될 때", author: "폴 칼라니티", publisher: "흐름출판", year: 2016,
    summary: "신경외과 의사였던 폴 칼라니티가 암 진단을 받은 뒤에 쓴 글이에요." },
  { kdc: "511.1", title: "우리 몸 연대기", author: "대니얼 리버먼", publisher: "웅진지식하우스", year: 2018,
    summary: "사람의 몸이 진화해 온 과정을 오늘날의 건강과 이어서 설명한 책이에요." },
  { kdc: "517", title: "아픔이 길이 되려면", author: "김승섭", publisher: "동아시아", year: 2017,
    summary: "사회가 사람의 건강에 어떤 영향을 주는지 다룬 김승섭의 책이에요." },
  { kdc: "539.9", title: "침묵의 봄", author: "레이첼 카슨", publisher: "에코리브르", year: 2011,
    summary: "살충제가 자연에 끼치는 해를 알린 레이첼 카슨의 책이에요." },
  { kdc: "550", title: "도구와 기계의 원리", author: "데이비드 맥컬레이",
    summary: "여러 기계가 움직이는 원리를 그림으로 설명한 책이에요." },

  /* 600 예술 */
  { kdc: "609", title: "서양미술사", author: "E. H. 곰브리치", publisher: "예경",
    summary: "곰브리치가 선사 시대부터 현대까지 서양 미술의 흐름을 설명한 책이에요." },
  { kdc: "650.4", title: "방구석 미술관", author: "조원재", publisher: "블랙피쉬", year: 2018,
    summary: "이름난 화가들의 삶과 그림 이야기를 쉽게 풀어 쓴 책이에요." },
  { kdc: "650.4", title: "미술관에 간 화학자", author: "전창림", publisher: "어바웃어북", year: 2013,
    summary: "명화 속 색과 재료를 화학으로 설명한 책이에요." },
  { kdc: "657.1", title: "슬램덩크 1", author: "이노우에 다케히코", publisher: "대원씨아이", out: [1],
    summary: "농구를 시작한 강백호와 북산고 농구부의 이야기를 그린 만화예요." },
  { kdc: "670.4", title: "1일 1클래식 1기쁨", author: "클레먼시 버턴힐", publisher: "윌북", year: 2020,
    summary: "하루에 한 곡씩 클래식 음악을 소개하는 책이에요." },
  { kdc: "688", title: "영화를 찍으며 생각한 것", author: "고레에다 히로카즈", publisher: "바다출판사", year: 2017,
    summary: "영화감독 고레에다 히로카즈가 자신의 작품과 만드는 과정을 돌아본 책이에요." },

  /* 700 언어 */
  { kdc: "701", title: "언어의 줄다리기", author: "신지영", publisher: "21세기북스", year: 2018,
    summary: "우리가 쓰는 말에 담긴 생각을 따져 보는 신지영의 책이에요." },
  { kdc: "710.3", title: "우리말 어감 사전", author: "안상순", publisher: "유유", year: 2021,
    summary: "뜻이 비슷한 낱말의 작은 차이를 풀어 쓴 책이에요." },
  { kdc: "714", title: "국어 실력이 밥 먹여준다: 낱말편 1", author: "김경원, 김철호", publisher: "유토피아", year: 2006,
    summary: "헷갈리는 우리말 낱말을 짝지어 비교해 주는 책이에요." },
  { kdc: "740", title: "영어책 한 권 외워봤니?", author: "김민식", publisher: "위즈덤하우스", year: 2017 },
  { kdc: "745", title: "Grammar in Use Intermediate", author: "Raymond Murphy", publisher: "Cambridge University Press", copies: 3, out: [12],
    summary: "영어 문법을 단원별로 설명하고 연습하는 책이에요." },

  /* 800 문학 */
  { kdc: "811.6", title: "하늘과 바람과 별과 시", author: "윤동주", publisher: "정음사", year: 1948, copies: 2,
    summary: "윤동주가 남긴 시를 모은 시집이에요. 「서시」, 「별 헤는 밤」, 「자화상」이 실려 있어요." },
  { kdc: "811.6", title: "진달래꽃", author: "김소월", publisher: "매문사", year: 1925,
    summary: "김소월의 시집이에요. 「진달래꽃」, 「산유화」, 「엄마야 누나야」처럼 노래처럼 읽히는 시가 실려 있어요." },
  { kdc: "811.6", title: "님의 침묵", author: "한용운", publisher: "회동서관", year: 1926,
    summary: "한용운의 시집이에요. 떠나간 '님'을 그리는 시 여든여덟 편이 실려 있어요." },
  { kdc: "811.7", title: "꽃을 보듯 너를 본다", author: "나태주", publisher: "지혜", year: 2015, out: [6],
    summary: "나태주 시인의 시 가운데 인터넷에서 많이 읽힌 시를 모은 시집이에요." },
  { kdc: "813.6", title: "날개", author: "이상",
    summary: "이상이 1936년에 발표한 단편 소설이에요. 좁은 방에서 지내는 '나'의 하루하루를 따라가요." },
  { kdc: "813.6", title: "운수 좋은 날", author: "현진건",
    summary: "현진건의 단편 소설이에요. 비 오는 날 유난히 손님이 많았던 인력거꾼 김 첨지의 하루를 그려요." },
  { kdc: "813.6", title: "메밀꽃 필 무렵", author: "이효석",
    summary: "이효석의 단편 소설이에요. 달밤에 메밀꽃 핀 길을 걷는 장돌뱅이들의 이야기예요." },
  { kdc: "813.6", title: "광장", author: "최인훈", publisher: "문학과지성사",
    summary: "최인훈의 장편 소설이에요. 남과 북 어디에서도 자리를 찾지 못한 이명준의 이야기예요." },
  { kdc: "813.6", title: "난장이가 쏘아올린 작은 공", author: "조세희", publisher: "이성과힘", out: [9],
    summary: "조세희의 연작 소설이에요. 1970년대 도시 변두리에서 살아가는 난장이 가족의 이야기예요." },
  { kdc: "813.7", title: "아몬드", author: "손원평", publisher: "창비", year: 2017, copies: 3, out: [4, 13],
    summary: "감정을 잘 느끼지 못하는 소년 윤재가 다른 사람들을 만나며 달라져 가는 이야기예요." },
  { kdc: "813.7", title: "소년이 온다", author: "한강", publisher: "창비", year: 2014, copies: 2, out: [2, 7],
    summary: "1980년 5월 광주에서 있었던 일을, 그때 그곳에 있던 사람들의 목소리로 들려주는 소설이에요." },
  { kdc: "813.7", title: "불편한 편의점", author: "김호연", publisher: "나무옆의자", year: 2021, copies: 2, out: [5],
    summary: "서울역에서 지내던 독고 씨가 동네 편의점에서 밤에 일하게 되면서 벌어지는 이야기예요." },
  { kdc: "813.7", title: "달러구트 꿈 백화점", author: "이미예", publisher: "팩토리나인", year: 2020,
    summary: "잠든 사람들이 꿈을 사러 오는 백화점에서 일하게 된 페니의 이야기예요." },
  { kdc: "813.7", title: "완득이", author: "김려령", publisher: "창비", year: 2008,
    summary: "열일곱 살 완득이와 담임 선생님 '똥주'가 티격태격하며 가까워지는 이야기예요." },
  { kdc: "813.7", title: "위저드 베이커리", author: "구병모", publisher: "창비", year: 2009,
    summary: "집을 나온 소년이 마법의 빵을 파는 빵집에 숨어 지내며 겪는 이야기예요." },
  { kdc: "813.7", title: "시간을 파는 상점", author: "김선영", publisher: "자음과모음", year: 2012,
    summary: "다른 사람의 부탁을 대신 들어주는 인터넷 카페를 연 고등학생 온조의 이야기예요." },
  { kdc: "813.7", title: "페인트", author: "이희영", publisher: "창비", year: 2019, out: [3],
    summary: "나라가 아이를 키우는 미래에, 부모를 면접으로 고르게 된 열일곱 살 제누의 이야기예요." },
  { kdc: "813.7", title: "긴긴밤", author: "루리", publisher: "문학동네", year: 2021,
    summary: "세상에 하나 남은 흰바위코뿔소와 어린 펭귄이 바다를 찾아 함께 걷는 이야기예요." },
  { kdc: "813.7", title: "지구 끝의 온실", author: "김초엽", publisher: "자이언트북스", year: 2021,
    summary: "먼지로 뒤덮였던 지구가 되살아난 뒤, 한 식물에 얽힌 지난 이야기를 찾아가는 소설이에요." },
  { kdc: "813.7", title: "우리가 빛의 속도로 갈 수 없다면", author: "김초엽", publisher: "허블", year: 2019, out: [10],
    summary: "김초엽의 과학 소설 일곱 편을 모은 책이에요." },
  { kdc: "813.7", title: "천 개의 파랑", author: "천선란", publisher: "허블", year: 2020,
    summary: "달리지 못하게 된 경주마와 기수 로봇 콜리, 그리고 그 곁에 있는 사람들의 이야기예요." },
  { kdc: "814.6", title: "무소유", author: "법정", publisher: "범우사",
    summary: "법정 스님이 쓴 수필을 모은 책이에요." },
  { kdc: "814.7", title: "여행의 이유", author: "김영하", publisher: "문학동네", year: 2019,
    summary: "소설가 김영하가 여행하며 겪은 일과 생각을 쓴 산문집이에요." },
  { kdc: "833.6", title: "나미야 잡화점의 기적", author: "히가시노 게이고", publisher: "현대문학", year: 2012, out: [8],
    summary: "오래된 잡화점에 숨어든 세 사람이 과거에서 온 고민 편지에 답장을 쓰게 되는 이야기예요." },
  { kdc: "843", title: "호밀밭의 파수꾼", author: "J. D. 샐린저", publisher: "민음사",
    summary: "학교에서 쫓겨난 열여섯 살 홀든이 뉴욕에서 보낸 며칠을 들려주는 소설이에요." },
  { kdc: "843", title: "1984", author: "조지 오웰",
    summary: "모든 것을 감시하는 사회에서 살아가는 윈스턴 스미스의 이야기예요." },
  { kdc: "843", title: "앵무새 죽이기", author: "하퍼 리", publisher: "열린책들", year: 2015,
    summary: "1930년대 미국 남부의 작은 마을에서, 어린 스카웃의 눈으로 본 재판 이야기예요." },
  { kdc: "843", title: "해리 포터와 마법사의 돌", author: "J. K. 롤링", publisher: "문학수첩", copies: 2, out: [1, 14],
    summary: "열한 살 생일에 자신이 마법사라는 것을 알게 된 해리가 호그와트에서 보내는 첫해 이야기예요." },
  { kdc: "853", title: "데미안", author: "헤르만 헤세", publisher: "민음사", copies: 2,
    summary: "소년 싱클레어가 데미안을 만나 자기 자신을 찾아가는 이야기예요." },
  { kdc: "853", title: "모모", author: "미하엘 엔데", publisher: "비룡소",
    summary: "사람들의 시간을 빼앗는 회색 신사들에 맞서는 아이 모모의 이야기예요." },
  { kdc: "863", title: "어린 왕자", author: "생텍쥐페리", copies: 2, out: [6],
    summary: "사막에 불시착한 조종사가 작은 별에서 온 어린 왕자를 만나는 이야기예요." },
  { kdc: "863", title: "이방인", author: "알베르 카뮈", publisher: "민음사",
    summary: "어머니의 장례를 치른 뫼르소에게 일어나는 일을 담담하게 따라가는 소설이에요." },
  { kdc: "879", title: "연금술사", author: "파울로 코엘료", publisher: "문학동네", year: 2001,
    summary: "보물을 찾아 길을 떠난 양치기 산티아고의 이야기예요." },

  /* 900 역사 */
  { kdc: "901", title: "역사의 쓸모", author: "최태성", publisher: "다산초당", year: 2019,
    summary: "역사 강사 최태성이 역사 속 인물에게서 배울 점을 들려주는 책이에요." },
  { kdc: "909", title: "사피엔스", author: "유발 하라리", publisher: "김영사", year: 2015, copies: 2, out: [9],
    summary: "유발 하라리가 인류의 역사를 큰 흐름으로 풀어 쓴 책이에요." },
  { kdc: "909", title: "총, 균, 쇠", author: "재레드 다이아몬드", publisher: "문학사상", year: 2005,
    summary: "대륙마다 문명이 다르게 발전한 까닭을 환경에서 찾는 재레드 다이아몬드의 책이에요." },
  { kdc: "909", title: "거꾸로 읽는 세계사", author: "유시민", publisher: "돌베개", year: 2021,
    summary: "20세기 세계사의 큰 사건을 하나씩 짚어 쓴 유시민의 책이에요." },
  { kdc: "911.05", title: "박시백의 조선왕조실록 1", author: "박시백", publisher: "휴머니스트",
    summary: "조선왕조실록을 만화로 풀어 쓴 책의 첫 권이에요." },
  { kdc: "911.054", title: "난중일기", author: "이순신",
    summary: "이순신이 임진왜란 동안 쓴 일기예요." },
  { kdc: "981.1", title: "나의 문화유산답사기 1", author: "유홍준", publisher: "창비",
    summary: "유홍준이 우리 땅의 문화유산을 찾아다니며 쓴 답사기예요." },
  { kdc: "991.1", title: "백범일지", author: "김구",
    summary: "김구가 자신의 삶과 독립운동을 기록한 책이에요." },
];
