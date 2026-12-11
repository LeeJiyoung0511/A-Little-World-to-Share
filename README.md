# 알리고 싶은 세상 — A Little World to Share

알리고싶음(@aligo_sifum)의 **3D 대한민국 여행 지도**(메인)와 **빈티지 기차역 포트폴리오 전시관**(지도 위 특별한 건물).

- 메인 지도: Map Concept 05 방향 — 책상 위 미니어처 디오라마, 실제 해안선·시군구 경계(통계청 SGIS 가공본) 위에 다녀온 시·군·구를 계절색으로 칠하고, 확대하면 호랑이 깃발로 장소 표시
- 전시관: Train Concept 01 방향 — 하나의 일자형 역 로비 갤러리, 1인칭 실제 이동, 안내데스크 직원 호랑이
- 일반 포트폴리오(HTML): `#/portfolio` — 상단 "노션 포트폴리오" 버튼은 site.json `links.notion` 이 있으면 노션으로, 비어 있으면 이 페이지로 이동

## 실행 / 빌드 / 배포

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # dist/ 생성 (정적 파일)
npm run preview      # 빌드 결과 확인
npm run validate-data  # public/data/*.json 검사
```

`dist/` 폴더를 그대로 정적 호스팅에 올리면 됩니다 (`base: './'` 이라 하위 경로도 OK, 해시 라우팅이라 서버 설정 불필요).
- **Netlify**: dist 폴더를 app.netlify.com/drop 에 드래그
- **Vercel**: `npx vercel` (Build: `npm run build`, Output: `dist`)
- **GitHub Pages (자동)**: `.github/workflows/deploy.yml` — main 에 push 하면 빌드 후 자동 배포. 처음 한 번 Settings → Pages → Source 를 "GitHub Actions" 로 선택. 주소: https://leejiyoung0511.github.io/A-Little-World-to-Share/

## 주소(라우트)

| 주소 | 화면 |
|---|---|
| `#/` | 메인 여행 지도 |
| `#/station` · `#/station/contest` 등 | 전시관 (구역 직접 진입: departure, contest, local, incheon, future) |
| `#/portfolio` | 일반 포트폴리오 (WebGL 미지원 시 자동 대체) |

## 영상 추가·변경 (사이트 안에서 바로 재생)

모든 콘텐츠는 `public/data/*.json` 에 있고 **3D 코드와 분리**되어 있습니다. 빌드 후에도 `dist/data/*.json` 만 바꾸면 반영됩니다(재빌드 불필요).

### JSON 직접 수정
`public/data/contents.json` 에 항목 추가:

```json
{
  "id": "wolmi-sea-train",
  "title": "월미바다열차",
  "placeIds": ["wolmi-sea-train"],
  "category": "attraction",
  "thumbnail": "images/wolmi.jpg",
  "video": { "url": "https://www.youtube.com/shorts/XXXXXXXX", "orientation": "vertical" },
  "sourceUrl": "https://www.instagram.com/reel/XXXX/",
  "filmedAt": "2026-08-01", "publishedAt": "2026-08-05",
  "status": "published", "visibility": "public",
  "summary": "한 줄 소개",
  "purpose": "", "target": "", "role": "", "process": "", "outcomes": "", "learned": "",
  "travelInfo": { "address": "", "hours": "", "price": "", "tip": "" },
  "evidenceUrls": [], "notionUrl": ""
}
```

`video.url` 지원 형식:
| 형식 | 예시 | 재생 |
|---|---|---|
| 직접 올린 영상 | `videos/파일명.mp4` (파일은 `public/videos/`에) | 사이트 내 재생 |
| YouTube / Shorts | `https://youtube.com/shorts/ID`, `https://youtu.be/ID` | 사이트 내 재생 |
| Instagram 릴스/게시물 | `https://www.instagram.com/reel/ID/` | 사이트 내 임베드 |
| 네이버TV | `https://tv.naver.com/v/번호` | 사이트 내 임베드 |
| 기타 임베드 | `"embedUrl": "https://..."` 필드에 iframe 주소 | 사이트 내 임베드 |
| 네이버 클립 등 임베드 미지원 | 게시물 주소 | "원본 게시물에서 보기" 링크 |

> 가장 확실한 방법은 mp4 파일을 `public/videos/`에 넣는 것입니다(용량이 크면 YouTube 비공개(일부공개) 업로드 후 링크 권장).
> 영상은 선택 시에만 로드되고 동시에 하나만 재생되며, 재생 중 BGM은 자동으로 줄어듭니다.

- **세로 숏폼**은 `"orientation": "vertical"`(9:16 액자), **가로 영상**은 `"horizontal"`(16:9 액자)
- **전시관에 걸기**: `exhibits.json` 의 `items` 에 `{ "id", "stationId": "contest|local|incheon|future", "contentId", "displayOrder", "featured", "curatorNote" }` 추가. 관당 벽면 수용량(공모전 5 / 로컬 3 / 인천 3 / 미래 2)을 넘으면 '전체 작품 보기' 스탠드에서 열람
- **장소 추가**: `places.json` — `lat/lng`(WGS84), `regionCode`(KR-28 인천 등), `status`: `published | filmed | visited | candidate`
- **통계**(기록한 장소·게시 영상·시군구)는 데이터에서 자동 계산됩니다. `candidate` 장소와 `draft` 영상은 통계에서 제외
- `site.json` 의 `showDraftPins: false` 로 하면 확인 중 깃발을 지도에서 숨깁니다(공개 전 권장)

## 네이버 클립 영상 자동 가져오기

네이버 클립(@aligo_sifum)의 공개 영상과 각 영상에 붙인 **장소 스티커(네이버 플레이스 이름·주소·좌표)**를 읽어 지도·통계·전시관에 반영합니다.

```bash
npm i -D playwright && npx playwright install chromium   # 최초 1회
node scripts/fetch-naver-clips.cjs aligo_sifum   # → scripts/naver-clips.raw.json
node scripts/import-naver-clips.mjs              # → public/data/*.json 병합
npm run validate-data
```
- 새 영상은 추가, 기존 영상(`naverMediaId`)은 영상·썸네일·날짜·장소만 갱신하고 직접 쓴 기획 의도·역할 등은 유지합니다.
- 자동 생성 제목은 장소명입니다. 직접 바꾼 제목을 지키려면 `"titleLocked": true`.
- 협찬·제작지원 문구는 `disclosure` 로 상세 화면에 표시됩니다.
- 네이버 클립은 외부 임베드를 지원하지 않아 상세 화면에서 썸네일 + "네이버 클립에서 보기"(새 창)로 연결됩니다. 사이트 안에서 바로 재생하려면 같은 영상을 YouTube(일부공개)나 mp4 로 `video.url` 에 넣으세요.

## 계절 / 이벤트 / 사운드
- `seasons.json`: 한국 시간 기준 월로 자동 계절(3~5 봄, 6~8 여름, 9~11 가을, 12~2 겨울). 기간 수정 가능
- 이벤트(크리스마스 12-01~12-25 제안값)는 `compatibleSeasons` 계절에서만 표시 → 수동으로 '여름'을 골라도 크리스마스 장식이 붙지 않음. 설정에서 미리보기 가능(호환 계절로 자동 전환)
- 지형·전시관 구조·콘텐츠는 그대로, 바뀌는 것: 지형/나무 색, 입자(꽃잎·반딧불·낙엽·눈), 산 눈덮임, 창밖 풍경, 트리·리스·전구, 호랑이 모자(산타)·스카프
- BGM은 기본 ON. 브라우저 자동재생 정책 때문에 방문자의 첫 클릭·터치·키 입력 때부터 재생되고, 상단 ♪ 버튼이나 설정에서 끌 수 있습니다(끈 상태는 저장됨)
- 곡이 바뀔 때(계절 변경·기본/테마 전환) 처음부터가 아니라 재생 중이던 위치에서 이어서 재생하고, 0.9초 동안 자연스럽게 겹쳐 바뀝니다
- 설정 → 사운드에서 '계절 테마곡'(계절마다 다른 곡) 또는 '기본 BGM'(계절과 상관없이 한 곡)을 고를 수 있습니다

## 지도 계절 잔디
메인 지도에는 산·나무 대신 계절 땅 색 + 군데군데 무리 지은 잔디로 계절을 표현합니다 (`src/map/Grass.tsx`, 바람에 흔들림).
- 봄: 초록 땅 + 잔디와 꽃 / 여름: 진한 초록 땅 + 잔디 / 가을: 노란 땅 + 노란 벼 이삭 / 겨울: 흰 땅 + 눈이 얹힌 잔디·눈 더미
- 콘텐츠가 있는 지역은 선명한 색, 아직 없는 지역은 흐린 색. 색·높이·무리 수는 `GRASS`·`PATCHES` 에서 조절 (고품질 약 160무리 / 저사양 80무리)
- 이전 여름 나무 GLB 변환 스크립트(`scripts/bake-map-tree.mjs`)는 다시 쓸 수 있게 남겨 두었습니다.

## 계절 소품 (나무·화분·조명)
4계절 Props Set 콘셉트 아트를 기준으로 코드로 생성합니다 (`src/three/seasonProps.ts`, 컴포넌트는 `src/three/SeasonProps.tsx`).
- 나무: 봄 벚꽃 캐노피 / 여름 수국 / 가을 단풍잎·호박·열매 / 겨울 눈 덮인 상록수 + 눈송이 장식
- 화분: 가마솥형 크림 화분 + 밧줄 리본 + 계절 무늬, 봄 은방울꽃·분홍 꽃 / 여름 수국·늘어지는 덩굴 / 가을 국화·데이지·열매 / 겨울 상록 가지·눈·열매·솔방울
- 조명: 곡선 팔 나무 가로등 + 육각 랜턴(계절 지붕) + 기둥을 감는 덩굴 + 돌 받침 / 실내 펜던트·벽 랜턴도 같은 랜턴 사용
- 색은 `PAL` 팔레트에서 바꿀 수 있고, 소품은 하나의 메시로 합쳐 캐시되어 성능 부담이 적습니다 (지도 나무는 인스턴싱)

## 배치 · 문구 · 음악 바꾸기 (JSON 직접 수정)
사이트 안의 편집 기능은 없앴습니다. 아래 파일을 고친 뒤 다시 배포하면 됩니다.
- **배치**: `public/data/layout.json` — 화분·조명·벤치 등 전시관 장식의 종류(type)·위치(x, z)·회전(ry)·크기(s)
- **문구**: `site.json` `profile.json` `exhibits.json` `texts.json` (화면 문구 키 목록은 `src/data/texts.ts`)
- **음악**: `seasons.json` 의 계절별 `bgm`, 기본곡 `basicBgm` (`public/audio/` 안의 파일 경로. piano·guitar·jazz·musicbox 를 쓰면 합성 음악)

## 계절 소품을 3D 모델(GLB)로 교체
`site.json` → `seasonModels` 에 계절별 경로를 적으면 그 계절의 화분·가로등이 GLB 모델로 바뀝니다 (비우면 코드 생성 소품).
  - 키: `pot`(꽃화분) · `potLow`(가벼운 꽃화분) · `potTall`(나무 화분) · `lamp`(스탠드 조명·정원 가로등) · `wallLamp`(액자 위·안내데스크 벽 조명, 천장에 매달린 랜턴은 그대로) · `tree`(창밖 나무)
  - `lampGlow` / `wallLampGlow`: `{ "c": [x, y, z], "r": 반지름, "halo": 빛 번짐 크기, "strength": 1 }` — 원본 모델 좌표의 전구 위치. 이 안의 밝은 색 부분이 스스로 빛나고 빛 번짐이 생깁니다.
  - 현재 봄 세트(v2): spring-pot / spring-pot-low / spring-pot-tall / spring-lamp / spring-wall-lamp / spring-tree (`--compress quantize`, webp)
- 현재: **봄** 화분·가로등 = Meshy 벚꽃 모델 (`public/models/spring-pot.glb`, `spring-pot-low.glb`, `spring-lamp.glb`)
- 원본(84MB·97MB, 삼각형 약 200만 개, 4K 텍스처)을 아래처럼 줄여 넣었습니다:
  `npx @gltf-transform/cli optimize 원본.glb public/models/spring-lamp.glb --simplify-ratio 0.03 --simplify-error 0.004 --texture-size 1024 --texture-compress webp --compress quantize`
  (여러 개 놓이는 화분용 가벼운 버전은 `--simplify-ratio 0.012 --texture-size 512`)
- 크기는 자동으로 맞춥니다(화분 1.0m / 큰 화분 1.9m / 가로등 2.3m). 가로등 랜턴 방향은 `lampYaw`(라디안)로 보정

## 마스코트 호랑이 (GLB · 말하기 애니메이션 · 말풍선)
- 현재: **Tiger Conductor** 모델 (`public/models/tiger-conductor.glb`, 원본 23.3MB·38만 삼각형 → 1.56MB·3.8만 삼각형, 뼈대·애니메이션 유지)
  `npx @gltf-transform/cli optimize 원본.glb public/models/tiger-conductor.glb --simplify-ratio 0.1 --simplify-error 0.002 --texture-size 1024 --texture-compress webp --compress quantize --join false`
- 모델 압축은 `--compress quantize` 를 씁니다. meshopt·draco 는 더 작지만 브라우저에서 WebAssembly 로 풀어야 해서, 보안 정책이 엄격한 곳(일부 임베드·미리보기)에서는 모델이 안 보이고 기본 호랑이로 대체될 수 있습니다.
- 애니메이션 "Smile, Chat and Wave"(5초)를 무한 반복. 턱이 움직이는 **말하기 구간(0.2~4.4초)** 마다 안내데스크 말풍선이 뜨고, 루프마다 `profile.json` 의 `tigerLines` 중 다음 문장으로 바뀝니다. 구간은 `site.json → mascotModels.talk` 에서 조정
- 메인 지도 호랑이(동해 남쪽 섬)도 같은 애니메이션으로 말하며, `profile.json` 의 `mapTigerLines` 세 문장을 순서대로 반복합니다 (`profile.json` 에서 수정)
- 전시관에 들어올 때마다 입구 정면 시점으로 초기화됩니다
- 계절마다 다른 모델을 쓰려면 `mascotModels.spring/summer/autumn/winter` 경로를 각각 바꾸세요. 모델이 없거나 불러오지 못하면 코드로 만든 기본 호랑이(계절 모자)가 나옵니다.

### (예비) 코드 호랑이
- 기본: 코드로 만든 치비 스타일 호랑이(큰 동그란 머리·반짝이는 눈·ω 입). 계절 구분은 모자+스카프 — 봄 꽃 단 역무원 모자·분홍 / 여름 해바라기 밀짚모자·하늘색 / 가을 단풍잎 베레모·주황 / 겨울 빨간 털모자·빨강
- 가을에는 지도와 전시관 창밖에 단풍잎(5갈래 3D 잎)이 빙글빙글 돌며 흩날립니다 (`src/three/FallingLeaves.tsx`, 환경 설정의 입자 효과 OFF 시 꺼짐)
- 3D 모델로 교체: Tripo Studio 등에서 계절별 모델을 **GLB** 로 내보내 `public/models/` 에 넣고 `site.json` 의 `mascotModels` 에 경로를 적으면 지도·안내데스크 호랑이가 그 모델로 바뀝니다 (예: `"spring": "models/tiger-spring.glb"`). 키는 자동으로 맞춰지고, GLB 에 애니메이션이 있으면 첫 동작을 재생합니다. 파일이 없거나 실패하면 기본 호랑이를 씁니다.
- 용량 줄이기(권장, 모델당 2~5MB 이하): `npx @gltf-transform/cli optimize in.glb public/models/tiger-spring.glb --compress meshopt --texture-compress webp --texture-size 1024` (Draco·meshopt 압축 모두 지원)
- 외부 생성 모델은 해당 서비스의 이용 약관·라이선스(상업적 이용 가능 여부)를 확인하세요.

## 조작
- 지도: 드래그 이동, 휠/핀치 확대, 우측 ＋/－/⌂, 확대 3단계 — 멀리: 시·도(수도권 묶음)별 장소 수 / 중간: 시·군·구마다 깃발 하나(영상 5편 이상이면 "🐯 이름 · 영상 N" 이름표 달린 큰 깃발) / 가까이: 장소별 작은 깃발(겹치면 살짝 벌림). 지도 위 깃발은 표시만 하고, 장소 이름·클릭은 지역 포커스에서
- 지역 포커스: 다녀온 시·군·구 땅이나 깃발을 클릭하면 그 지역이 들려 올라와 크게 보이고(나머지는 어둡게), 장소 깃발에 이름이 모두 표시되고(깃발 클릭 → 여행 엽서) 오른쪽 패널에 장소·영상 목록이 열립니다. ✕ / ESC / 바깥 클릭으로 닫기
- 전시관(1인칭): WASD/방향키 이동(Shift 달리기), 화면 클릭 → 마우스 시선(Pointer Lock; 위로 움직이면 위를 봄), 드래그로도 시선, E/클릭 상세, ESC 닫기/해제. 모바일: 조이스틱 + 드래그 + 상호작용 버튼
- 출발역 안내데스크: 직원 호랑이가 `profile.json` 의 `tigerLines` 문장을 말풍선으로 순서대로 표시. 카운터의 책자를 클릭/E → 표지가 넘어간 뒤 자기소개 & 경력 책자 팝업

## 프로젝트 구조
```
public/data/      site · profile · places · contents · exhibits · seasons (.json)  ← 콘텐츠
public/geo/       korea-map.json (메인 지도: 시도·시군구 경계, 아래 출처 참고)
                  korea-provinces.json (전시관 안 지도: Natural Earth 1:10m 시도 경계, 퍼블릭 도메인)
public/videos/    직접 올리는 mp4     public/images/  썸네일
src/data/         타입·로딩·검증·통계·계절·영상 URL 해석
src/map/          메인 지도 3D 씬 (지형 압출, 숲, 산, 시군구 색칠·호랑이 깃발, 전시관 섬)
src/station/      전시관 3D (평면 layout.ts, 벽·소품 parts.tsx, 패널 텍스처 art.ts, 씬/플레이어)
src/three/        공용: 절차적 텍스처, 탐험가 호랑이, 입자, 미니어처 역 건물
src/ui/           앱/라우팅, 오버레이, 모달·영상 플레이어, 일반 포트폴리오
src/audio/        BGM 재생기 (음원 파일 / 예비 합성)
```
기술: React 19 + TypeScript + Vite 8 + three.js 0.187 + @react-three/fiber 9 + drei 10 (물리엔진 없이 AABB 충돌로 충분해 Rapier 미사용)

## 에셋 · 라이선스
| 항목 | 출처 | 라이선스 |
|---|---|---|
| 메인 지도 시도·시군구 경계 | 통계청 SGIS 행정동 경계 → vuski/admdongkor ver20261001 가공본을 시·군·구로 병합·단순화 | CC BY 4.0 (원자료 공공누리 제1유형) |
| 전시관 안 지도 시도 경계 | Natural Earth 1:10m admin-1 | 퍼블릭 도메인 |
| 3D 모델(호랑이·역·소품·지형) | 코드로 직접 생성 | 자체 제작 |
| 텍스처(나무·회벽·종이·카펫) | 캔버스 절차적 생성 | 자체 제작 |
| BGM (public/audio: 기본·봄·여름·가을·겨울) | 알리고싶음(aligosifum) 제작, Suno 생성 | Suno Pro 요금제 기간(2026-12-16 만료 전)에 생성 — 상업적 이용 가능 |
| 글꼴 | Gowun Batang(Google Fonts), Pretendard(jsDelivr) | SIL OFL 1.1 |
| 참고 이미지(콘셉트 아트, Oops! Tidy Up) | 내부 참고용 | **사이트에 포함하지 않음** |

> 본 데이터는 통계청 통계지리정보서비스(SGIS, https://sgis.kostat.go.kr)에서 공공누리 제1유형으로 개방한 행정동 경계를 가공한 것이며(가공: vuski/admdongkor, https://github.com/vuski/admdongkor), CC BY 4.0으로 배포됩니다.

## 미확정 / 필요한 자료 (임의로 채우지 않았습니다)
- 네이버 클립 45편은 가져옴(2026-12-09 기준, 프로필 표시 46편 중 공개 목록에 나온 45편). 인스타그램 전용 영상은 미수집
- 월미바다열차·월미도 불꽃크루즈·동인천 트리 3곳: 클립에서 찾지 못해 '등록 확인 중'으로 남김
- 공모전 3건: 출품작과 공모전명은 해시태그로 확인(충남관광숏폼공모전·강화군관광숏폼공모전·신나장숏폼공모전). 수상 여부·등급·연도·상장 자료는 미확인
- 경력 기간·업무, 지원 동기 (profile.json `career`, `motivation`), 미래관 문구 최종 확인(`visionConfirmed`)
- 연락처 이메일, 노션 주소, 이력서 PDF (site.json `links`)
- 전시관 건물 지도 위 위치(현재 인천 서쪽 바다 위 가상 섬 — `site.json exhibitionBuilding`), 크리스마스 기간
- 각 작품의 기획 의도/타깃/역할/과정/결과/배운 점

## 알려진 한계
- 메인 지도 경계는 2026-10-01 기준 행정동 자료입니다(전남·광주가 '전남광주통합특별시'로 묶여 있음). 작은 섬(5㎢ 미만)은 생략했고, 해안선 밖에 찍힌 장소는 가장 가까운 시·군·구로 칩니다
- 전시관 안 지도는 Natural Earth 1:10m 데이터라 인천 섬 지역 해안선이 단순화되어 있습니다
- 해외(세계→국가) 지도 확장은 데이터 구조(`countryCode`)만 준비, 화면 미구현
- 벌꿀오소리·카피바라 NPC, 봄/여름/가을 전용 소품 에셋은 미구현(색·입자·풍경만 계절 대응)
- 모델은 절차적 기본 도형 조합입니다. 최종 아트 승인 후 GLB(핸드페인팅) 모델로 교체하면 품질이 크게 올라갑니다
- 네이버 클립은 공식 임베드가 확인되지 않아 원본 링크로 연결됩니다
