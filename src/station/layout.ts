import { createStore } from '../data/store';

/** 전시관 평면 (단위 m). 남쪽 입구(z=0) → 북쪽 미래관(z=-44) 일자형 갤러리 */
export const HALL = { minX: -7, maxX: 7, minZ: -44, maxZ: 0, height: 6.2 };
export interface ZoneDef { id: string; z0: number; z1: number; entry: [number, number]; yaw: number }
export const ZONES: ZoneDef[] = [
  { id: 'departure', z0: 0, z1: -12, entry: [0, -2.2], yaw: 0 },
  { id: 'contest', z0: -12, z1: -20, entry: [0, -13.2], yaw: 0 },
  { id: 'local', z0: -20, z1: -28, entry: [0, -21.2], yaw: 0 },
  { id: 'incheon', z0: -28, z1: -36, entry: [0, -29.2], yaw: 0 },
  { id: 'future', z0: -36, z1: -44, entry: [0, -37.2], yaw: 0 },
];
export const zoneAt = (z: number) => ZONES.find((zn) => z <= zn.z0 && z > zn.z1) ?? ZONES[ZONES.length - 1];
export const BOUNDARIES = [-12, -20, -28, -36];

/** 충돌 박스 [minX, minZ, maxX, maxZ] */
export type Box = [number, number, number, number];
export const OBSTACLES: Box[] = [
  // 칸막이 벽 (각 구역 경계 양쪽 1.4m)
  ...BOUNDARIES.flatMap((z): Box[] => [[-7, z - .25, -5.6, z + .25], [5.6, z - .25, 7, z + .25]]),
  // 출발역: 매표소, 벤치, 안내 스탠드
  [-7, -7.6, -4.3, -3.2],
  [2.6, -4.4, 3.6, -3.6],
  // 미래관: 편지 책상
  [-4.2, -42.2, -1.6, -40.8],
  // 미래관: 이정표
  [3.2, -41.6, 4, -40.8],
];
/** 벽면 전시 슬롯: 좌측 벽(x=-6.86, +x 방향을 봄) / 우측 벽(x=6.86) */
export function wallSlots(z0: number, count: number, side: 'left' | 'right', start = 2, step = 2.4): { x: number; z: number; ry: number }[] {
  const x = side === 'left' ? -6.86 : 6.86, ry = side === 'left' ? Math.PI / 2 : -Math.PI / 2;
  return Array.from({ length: count }, (_, i) => ({ x, z: z0 - start - i * step, ry }));
}

// ---------- 전시관 런타임 상태 (DOM UI ↔ 3D 공유) ----------
export interface StationState {
  zone: string; prompt: string | null; view: 'first' | 'third'; locked: boolean;
  teleport: { x: number; z: number; yaw: number; n: number } | null;
  player: { x: number; z: number; yaw: number };
}
export const stationStore = createStore<StationState>({
  zone: 'departure', prompt: null, view: 'first', locked: false, teleport: null, player: { x: 0, z: -2.2, yaw: 0 },
});
/** 모바일/화면 입력 */
export const touchInput = { mx: 0, my: 0, lookX: 0, lookY: 0, interact: 0 };
/** 상호작용 레지스트리 */
export interface Interactable { id: string; x: number; y: number; z: number; label: string; action: () => void }
export const interactables = new Map<string, Interactable>();

// 자동 테스트/디버그용 핸들
if (typeof window !== 'undefined') (window as any).__aligoStation = stationStore;
