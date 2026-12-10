/** 영상 주소를 사이트 안에서 재생 가능한 형태로 변환합니다. */
export type VideoKind = 'file' | 'youtube' | 'instagram' | 'naver' | 'iframe' | 'link' | 'none';
export interface ResolvedVideo { kind: VideoKind; src: string; original: string }

export function resolveVideo(url?: string, embedUrl?: string): ResolvedVideo {
  if (embedUrl) return { kind: 'iframe', src: embedUrl, original: url || embedUrl };
  if (!url) return { kind: 'none', src: '', original: '' };
  const u = url.trim();
  if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u) || u.startsWith('videos/') || u.startsWith('./videos/'))
    return { kind: 'file', src: u, original: u };
  let m = u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/);
  if (m) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&playsinline=1`, original: u };
  m = u.match(/instagram\.com\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]+)/);
  if (m) return { kind: 'instagram', src: `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed/`, original: u };
  m = u.match(/tv\.naver\.com\/(?:v|embed)\/(\d+)/);
  if (m) return { kind: 'naver', src: `https://tv.naver.com/embed/${m[1]}?autoPlay=true`, original: u };
  return { kind: 'link', src: u, original: u };
}
