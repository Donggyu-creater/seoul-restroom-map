# 급할땐 서울 (Seoul Restroom)

서울에서 급할 때 **지금 바로 이용할 수 있는 공중화장실, 개방화장실, 지하철역 화장실, 건물 화장실**을 한눈에 찾고 길안내까지 연결해 주는 모바일 우선 반응형 웹앱(PWA)입니다.

- **라이브 서비스**: https://seoul-restroom-map-970958191749.asia-east1.run.app

---

## 주요 기능

### 1. 급할 때 3초 탐색 & 길안내
- **가장 가까운 지금 열린 화장실 원탭 추천**: 앱 진입 즉시 현재 위치(GPS) 또는 지도 중심 기준 가장 가까운 이용 가능 화장실과 도보 거리·예상 소요시간을 하단 카드에 바로 표시합니다.
- **상태별 컬러 핀**:
  - 초록: 지금 열림 / 24시간 개방
  - 파랑: 지하철역 화장실
  - 보라: 사용자 제보 건물 화장실
  - 주황: 휴지 없음 등 최근 주의 신고 있음
  - 회색: 운영 종료 / 문 닫힘·고장
- **도보 경로 & 외부 지도 앱 바로 길찾기**: 지도 위 도보 경로 폴리라인 표시와 함께 **카카오맵 · 네이버지도 · 구글맵** 딥링크 길안내를 지원합니다.

### 2. 빠른 필터 & 서울 주요 권역 탐색
- **빠른 필터 칩**: `지금 열림`(기본 ON), `24시간`, `개찰구 밖`, `남녀분리`, `장애인용`, `기저귀교환대`, `사용자 제보`
- **자동완성 검색 & 권역 빠른 점프**: 서울 권역에 바이어스된 장소 자동완성 검색과 `시청·명동`, `강남역`, `홍대입구`, `여의도`, `잠실`, `성수·건대` 원탭 이동 지원
- **다크모드 & PWA 오프라인 캐시**: 야간 시인성을 위한 다크모드 토글과 지하/통신 불량 환경에서 마지막 불러온 주변 목록을 유지하는 Service Worker 캐시 지원

### 3. 실시간 현장 상태 체크 & 사용자 제보
- **비로그인 즉시 열람 / 제보 시 Google 로그인**: 탐색과 길안내는 로그인 없이 바로 이용할 수 있으며, 새 화장실 제보·실시간 상태 체크·공공데이터 일괄 반영 시에만 Google 로그인을 요구합니다.
- **원탭 실시간 상태 체크**: `방금 이용함·열림`, `깨끗함`, `휴지 없음`, `문 닫힘·고장` 상태와 한줄 팁을 실시간으로 누적 표시합니다.
- **도어락 비밀번호 보호 정책**: 법적 분쟁 및 무단출입 방지를 위해 실제 도어락 비밀번호 숫자 입력을 차단하고, 출입 방식(`자유 출입`, `비밀번호·열쇠 필요`, `영수증·카운터 문의`)과 출입 팁만 공유합니다.

### 4. 서울시 공공데이터 CSV/JSON 동기화 임포터
- 서울 열린데이터광장(**OA-22586 서울시 공중화장실 위치정보**) 또는 공공데이터포털(**전국공중화장실표준데이터**) CSV(UTF-8/EUC-KR)·JSON 파일을 웹 UI 또는 CLI 스크립트(`scripts/import-seoul-csv.mjs`)로 파싱하여 서울 좌표만 자동 필터링해 반영할 수 있습니다.

---

## 기술 스택 및 아키텍처

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, `@vis.gl/react-google-maps`, `lucide-react`, PWA (`manifest.webmanifest`, `sw.js`)
- **Backend**: Node.js (Express, `server.js`) — Google Maps Platform 서버 키 전용 프록시 (`/api/places/restrooms`, `/api/places/autocomplete`, `/api/places/:placeId`, `/api/routes`) 및 정적 빌드 서빙
- **Database & Auth**: Firebase Authentication (Google Sign-In), Cloud Firestore Enterprise (`seoul-restroom-db`, `firestore.rules` 스키마·좌표·소유권 검증 적용)
- **Deployment**: Google Cloud Run (`asia-east1`)

```text
seoul-restroom-map/
├── public/
│   ├── icon.svg
│   ├── manifest.webmanifest
│   └── sw.js
├── scripts/
│   └── import-seoul-csv.mjs       # 서울시 공공데이터 CSV/JSON 정규화 CLI
├── src/
│   ├── components/
│   │   ├── AddRestroomModal.tsx   # 새 화장실 제보 모달
│   │   ├── ImportSeoulDataModal.tsx # 공공데이터 CSV/JSON 업로드 모달
│   │   ├── RestroomDetailSheet.tsx # 하단 추천 카드·리스트·상세·상태 체크
│   │   └── RestroomMap.tsx        # Google Maps 인터랙티브 지도 & 경로
│   ├── utils/
│   │   └── seoulUtils.ts          # KST 운영시간, 거리, 딥링크, CSV 파서
│   ├── App.tsx
│   ├── firebase.ts
│   ├── main.tsx
│   └── types.ts
├── firebase-blueprint.json        # Firestore 데이터 모델 명세
├── firestore.rules                # Firestore 보안 규칙
├── server.js                      # Express 백엔드 프록시 & SPA 서버
└── package.json
```

---

## 로컬 실행 방법

### 1. 환경 변수 설정
프로젝트 루트에 `.env` 파일을 생성하고 Google Maps Platform API 키를 설정합니다 (`.env`는 `.gitignore`에 포함되어 커밋되지 않습니다):

```bash
VITE_GOOGLE_MAPS_API_KEY=your_client_api_key
VITE_GOOGLE_MAPS_MAP_ID=DEMO_MAP_ID
GOOGLE_MAPS_API_KEY=your_server_api_key
```

### 2. 의존성 설치 및 개발 서버 실행
```bash
bun install

# 터미널 1: 백엔드 API 프록시 (포트 3001)
bun run server

# 터미널 2: 프론트엔드 Vite 개발 서버
bun run dev
```

### 3. 프로덕션 빌드 및 실행
```bash
bun run build
npm start
```

### 4. 공공데이터 CSV/JSON 정규화 CLI (선택)
```bash
node scripts/import-seoul-csv.mjs ./seoul_toilets.csv ./normalized.json
```

---

## 보안 및 라이선스 안내
- `.env*` 파일과 서버 API 키는 저장소에 포함되지 않으며, 서버 키는 백엔드 프록시(`server.js`)에서만 사용됩니다.
- Google Maps Platform 사용은 [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms)를 따릅니다.
