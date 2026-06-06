import { useNavigate, useSearchParams } from 'react-router-dom';
import { convertFileSrc, isTauri } from '@tauri-apps/api/core';
import { VideoPlayer } from '../components/video/VideoPlayer';

export function OfflinePlayerPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const filePath = params.get('file');
  const title = params.get('title') ?? '离线播放';

  if (!filePath) {
    return (
      <main className="flex flex-col items-center justify-center gap-4 py-32">
        <p className="text-sm text-red-400">缺少文件参数</p>
        <button
          onClick={() => navigate('/downloads')}
          className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500 transition-colors"
        >
          返回下载管理
        </button>
      </main>
    );
  }

  // In Tauri, use convertFileSrc for local files; fallback to API proxy for web dev
  const fileUrl = isTauri()
    ? convertFileSrc(filePath)
    : `/api/downloads/file/${encodeURIComponent(filePath)}`;

  return (
    <main className="mx-auto max-w-6xl px-4 md:px-6 py-5 md:py-8">
      {/* Back button */}
      <button
        onClick={() => navigate('/downloads')}
        className="mb-5 inline-flex items-center gap-2 rounded-xl bg-surface-2/40 border border-white/[0.03] px-3.5 py-2 text-sm font-medium text-gray-400 hover:text-white hover:border-white/10 hover:bg-surface-2/70 transition-all duration-300 cursor-pointer shadow-sm transform active:scale-95"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        </svg>
        返回下载管理
      </button>

      {/* Player */}
      <div className="relative group/player animate-fade-in">
        <div className="absolute inset-0 -m-3 rounded-3xl bg-gradient-to-tr from-brand-600/10 via-purple-600/5 to-pink-500/10 opacity-70 blur-2xl group-hover/player:opacity-95 transition-opacity duration-500 pointer-events-none" />
        <div className="relative rounded-2xl overflow-hidden bg-black shadow-2xl border border-white/[0.03] z-10">
          <VideoPlayer
            key={fileUrl}
            src={fileUrl}
            autoPlay
            localFile
          />
        </div>
      </div>

      <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-white leading-tight">{title}</h1>
      <p className="mt-1 text-xs text-gray-500 font-mono truncate">{filePath}</p>
    </main>
  );
}
