import { useData } from './context';

/**
 * 화면 문구(UI 텍스트) 기본값. public/data/texts.json 의 "texts" 에 같은 키로 넣으면 덮어씁니다.
 * group·label 은 문구를 찾기 쉽게 붙인 설명입니다.
 */
export const TEXT_DEFS: { key: string; group: string; label: string; def: string; multi?: boolean }[] = [
  // 상단 메뉴
  { key: 'nav.recruit', group: '상단 메뉴', label: '전시관 입장 버튼', def: '🚉 채용·협업 포트폴리오' },
  { key: 'nav.back', group: '상단 메뉴', label: '지도 복귀 버튼', def: '🗺 지도로 돌아가기' },
  { key: 'nav.portfolio', group: '상단 메뉴', label: '일반 포트폴리오 버튼', def: '일반 포트폴리오' },
  { key: 'nav.works', group: '상단 메뉴', label: '작품 목록 버튼', def: ' 작품' },
  // 지도
  { key: 'map.eyebrow', group: '메인 지도', label: '수첩 머리말', def: 'MY TRAVEL MAP' },
  { key: 'map.stat.places', group: '메인 지도', label: '통계: 장소', def: '기록한 장소' },
  { key: 'map.stat.videos', group: '메인 지도', label: '통계: 영상', def: '게시 영상' },
  { key: 'map.stat.districts', group: '메인 지도', label: '통계: 시군구', def: '시·군·구' },
  { key: 'map.pending', group: '메인 지도', label: '확인 중 안내 ({n} = 개수)', def: '등록 확인 중인 장소 {n}곳은 통계에서 제외됩니다.' },
  { key: 'map.filter.all', group: '메인 지도', label: '필터: 전체', def: '전체' },
  { key: 'map.legend.recorded', group: '메인 지도', label: '범례: 촬영 장소', def: '촬영·게시된 장소 (확대하면 깃발로 보여요)' },
  { key: 'map.legend.pending', group: '메인 지도', label: '범례: 확인 중', def: '등록 확인 중' },
  { key: 'map.legend.land', group: '메인 지도', label: '범례: 콘텐츠 지역', def: '다녀온 시·군·구' },
  { key: 'map.legend.empty', group: '메인 지도', label: '범례: 빈 지역', def: '아직 기록이 없는 시·군·구' },
  { key: 'map.legend.hall', group: '메인 지도', label: '범례: 전시관', def: '포트폴리오 전시관 (가상 공간)' },
  { key: 'map.hall.title', group: '메인 지도', label: '전시관 이름표', def: '포트폴리오 전시회 입장' },
  { key: 'map.hall.sub', group: '메인 지도', label: '전시관 이름표 아랫줄', def: '가상 전시관 · 실제 시설이 아닙니다' },
  { key: 'map.tip.title', group: '메인 지도', label: '첫 안내 제목', def: '반가워요! 탐험가 호랑이예요.' },
  { key: 'map.tip.body', group: '메인 지도', label: '첫 안내 내용', def: '드래그로 지도를 이동하고, 휠·핀치로 확대해 보세요. 핀을 누르면 여행 엽서가 열려요. 서해의 기차역은 포트폴리오 전시관 입구예요.', multi: true },
  { key: 'map.tip.enter', group: '메인 지도', label: '첫 안내: 입장 버튼', def: '전시관 바로 입장' },
  { key: 'map.tip.list', group: '메인 지도', label: '첫 안내: 목록 버튼', def: '조작 없이 작품 보기' },
  // 전시관
  { key: 'station.loc', group: '전시관', label: '현재 위치 라벨', def: '현재 위치' },
  { key: 'station.next', group: '전시관', label: '다음 구역 버튼 ({name})', def: '다음: {name} →' },
  { key: 'station.hint', group: '전시관', label: '마우스 안내', def: '화면을 클릭하면 마우스로 둘러볼 수 있어요 · ESC 로 해제' },
  { key: 'station.help.title', group: '전시관', label: '관람 안내 제목', def: '빈티지 역 포트폴리오 전시관' },
  { key: 'station.help.body', group: '전시관', label: '관람 안내 내용', def: '추천 동선: 출발역 → 공모전관 → 로컬관 → 인천관 → 미래관. 바닥의 철로 카펫을 따라가거나 상단 바로가기로 이동하세요. 1~3분이면 핵심을 볼 수 있어요. 입구 왼쪽 안내데스크의 탐험가 호랑이에게 자기소개 책자를 받아 보세요!', multi: true },
  { key: 'station.help.start', group: '전시관', label: '관람 시작 버튼', def: '관람 시작' },
  { key: 'station.desk.sign', group: '전시관', label: '안내데스크 간판', def: '안내데스크 INFORMATION' },
  { key: 'station.desk.sub', group: '전시관', label: '안내데스크 간판 아랫줄', def: '여행의 시작 · 자기소개' },
  { key: 'station.exit.sign', group: '전시관', label: '출구 간판', def: '지도로 돌아가기' },
  { key: 'station.contest.title', group: '전시관', label: '공모전관 안내판 제목', def: '도전과 성과' },
  { key: 'station.contest.body', group: '전시관', label: '공모전관 안내판 내용 (줄마다 한 문단)', def: '충남 · 강화 · 신나장 공모전 출품작을 소개합니다.\n결과물뿐 아니라 타깃, 소재 선정, 전달 방식, 기획 의도와 제작 과정을 함께 봐 주세요.\n각 공모전의 정확한 명칭·연도·수상 등급은 공식 자료 확인 후 표시됩니다.', multi: true },
  { key: 'station.local.title', group: '전시관', label: '로컬관 간판 제목', def: '사람과 지역을 잇는 여행' },
  { key: 'station.local.sub', group: '전시관', label: '로컬관 간판 아랫줄', def: '정읍 2주살이 할MONEY → 산내왕실배추 사계문화축제' },
  { key: 'station.incheon.title', group: '전시관', label: '인천관 지도 제목', def: '인천 — 일상 가까이에서 발견한 여행' },
  { key: 'station.future.map', group: '전시관', label: '미래관 지도 제목', def: '앞으로 채워갈 지도' },
  { key: 'station.future.letter', group: '전시관', label: '미래관 편지 제목', def: '다음 여행에게' },
  { key: 'station.future.next', group: '전시관', label: '미래관 안내판 제목', def: '다음 목적지' },
  { key: 'station.booklet', group: '전시관', label: '책자 표지 제목', def: '자기소개 & 경력' },
];
const DEFAULTS: Record<string, string> = Object.fromEntries(TEXT_DEFS.map((d) => [d.key, d.def]));

/** t('key', {n: 3}) — texts.json 값이 있으면 그것을, 없으면 기본값 */
export function useT() {
  const d = useData();
  return (key: string, vars?: Record<string, string | number>) => {
    let s = d.texts?.[key] ?? DEFAULTS[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}
