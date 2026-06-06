import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { Spinner } from '../components/ui/Spinner';
import { cn } from '../lib/utils';

interface DownloadTask {
  id: String;
  url: string;
  title: string;
  episode_name: string;
  status: 'pending' | 'downloading' | 'paused' | 'completed' | 'failed';
  progress: number;
  speed: string | null;
  error_message: string | null;
  file_path: string | null;
  created_at: number;
  updated_at: number;
}

export function DownloadsPage() {
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Video player modal state
  const [playingVideo, setPlayingVideo] = useState<{ url: string; title: string } | null>(null);

  const fetchTasks = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const data = await apiFetch<DownloadTask[]>('/downloads');
      setTasks(data);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch download tasks:', err);
      setError('无法获取下载任务列表，请检查后端服务是否正常。');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks(true);
    // Poll for progress updates every 2 seconds
    const interval = setInterval(() => {
      fetchTasks(false);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const handlePause = async (id: String) => {
    try {
      await fetch(`/api/downloads/${id}/pause`, { method: 'POST' });
      fetchTasks(false);
    } catch (err) {
      alert('暂停失败');
    }
  };

  const handleResume = async (id: String) => {
    try {
      await fetch(`/api/downloads/${id}/resume`, { method: 'POST' });
      fetchTasks(false);
    } catch (err) {
      alert('开始失败');
    }
  };

  const handleDelete = async (id: String) => {
    if (!confirm('确定要删除该下载任务吗？这也会删除本地已下载的数据。')) return;
    try {
      await fetch(`/api/downloads/${id}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      alert('删除失败');
    }
  };

  const handleOpenFolder = async (id: String) => {
    try {
      const resp = await fetch(`/api/downloads/${id}/open`, { method: 'POST' });
      if (!resp.ok) {
        const errData = await resp.json();
        alert(`打开失败: ${errData.error || '未知错误'}`);
      }
    } catch (err) {
      alert('无法连接后端服务');
    }
  };

  const startPlaying = (task: DownloadTask) => {
    if (!task.file_path) return;
    const url = `/api/downloads/file/${encodeURIComponent(task.file_path)}`;
    setPlayingVideo({
      url,
      title: `${task.title} - ${task.episode_name}`,
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-32">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex items-center justify-between border-b border-white/[0.04] pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            📥 下载管理 <span className="text-xs font-normal text-gray-400">({tasks.length} 个任务)</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            管理您离线缓存的视频。合并后的 MP4 视频将保存在服务端的 <code className="text-brand-300 font-mono">downloads/</code> 文件夹下。
          </p>
        </div>
        <button
          onClick={() => handleOpenFolder('default')}
          title="在系统资源管理器中打开下载文件夹"
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/5 text-xs font-semibold transition-all cursor-pointer"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.625-1.875a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 16.125s0-1.125 1.5-1.125h15c1.5 0 1.5 1.125 1.5 1.125M3 16.125v1.875A3.375 3.375 0 0 0 6.375 21h11.25A3.375 3.375 0 0 0 21 18v-1.875M3 16.125h18" />
          </svg>
          打开下载文件夹
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-xs font-semibold text-red-400">
          ⚠ {error}
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 rounded-3xl border border-dashed border-white/5 bg-surface-1/30">
          <div className="rounded-2xl bg-white/5 p-4 text-gray-400">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="w-8 h-8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-gray-200">暂无下载任务</p>
            <p className="text-xs text-gray-500 max-w-xs">
              在视频详情播放页中，激活“下载与批量导出”面板，勾选集数并点击“下载”，任务就会出现在这里。
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const isDownloading = task.status === 'downloading';
            const isPending = task.status === 'pending';
            const isPaused = task.status === 'paused';
            const isCompleted = task.status === 'completed';
            const isFailed = task.status === 'failed';

            return (
              <div
                key={task.id.toString()}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.03] bg-surface-1/40 p-4 transition-all duration-300 hover:border-white/10 hover:bg-surface-1/60 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Info Column */}
                <div className="flex-1 space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase',
                        isDownloading && 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
                        isPending && 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
                        isPaused && 'bg-gray-500/10 text-gray-400 border border-gray-500/20',
                        isCompleted && 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
                        isFailed && 'bg-red-500/10 text-red-400 border border-red-500/20'
                      )}
                    >
                      {isDownloading && '下载中'}
                      {isPending && '排队中'}
                      {isPaused && '已暂停'}
                      {isCompleted && '已完成'}
                      {isFailed && '失败'}
                    </span>
                    <h3 className="text-sm font-bold text-white truncate">{task.title}</h3>
                  </div>
                  <p className="text-xs text-gray-400 truncate">{task.episode_name}</p>

                  {/* Progress & Stats */}
                  <div className="pt-2 space-y-1.5 max-w-md">
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span>已下载 {task.progress.toFixed(1)}%</span>
                      {isDownloading && task.speed && (
                        <span className="font-mono text-brand-400 font-semibold">{task.speed}</span>
                      )}
                    </div>
                    {/* Progress Bar Container */}
                    <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500 ease-out',
                          isDownloading && 'bg-brand-500 shadow-[0_0_8px_#6366f1]',
                          isPending && 'bg-amber-500/40 animate-pulse',
                          isPaused && 'bg-gray-600',
                          isCompleted && 'bg-emerald-500',
                          isFailed && 'bg-red-500'
                        )}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                    {isFailed && task.error_message && (
                      <p className="text-[10px] font-medium text-red-400 truncate">
                        错误原因: {task.error_message}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions Column */}
                <div className="shrink-0 flex items-center gap-2 self-end md:self-center">
                  {(isDownloading || isPending) && (
                    <button
                      onClick={() => handlePause(task.id)}
                      title="暂停下载"
                      className="rounded-xl p-2.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/5 transition-colors cursor-pointer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5" />
                      </svg>
                    </button>
                  )}

                  {(isPaused || isFailed) && (
                    <button
                      onClick={() => handleResume(task.id)}
                      title="继续下载"
                      className="rounded-xl p-2.5 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 hover:text-brand-300 border border-brand-500/25 transition-colors cursor-pointer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" className="w-4 h-4">
                        <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
                      </svg>
                    </button>
                  )}

                  {isCompleted && task.file_path && (
                    <>
                      <button
                        onClick={() => startPlaying(task)}
                        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold shadow-md shadow-emerald-500/10 transition-all cursor-pointer"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" className="w-3.5 h-3.5">
                          <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
                        </svg>
                        离线播放
                      </button>

                      <a
                        href={`/api/downloads/file/${encodeURIComponent(task.file_path)}`}
                        download={task.file_path}
                        target="_blank"
                        rel="noreferrer"
                        title="保存到浏览器默认下载目录"
                        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold shadow-md shadow-blue-500/10 transition-all cursor-pointer"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2.5" stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                        保存到电脑
                      </a>

                      <button
                        onClick={() => handleOpenFolder(task.id)}
                        title="在系统资源管理器中定位文件"
                        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/5 transition-all cursor-pointer text-xs"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.625-1.875a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 16.125s0-1.125 1.5-1.125h15c1.5 0 1.5 1.125 1.5 1.125M3 16.125v1.875A3.375 3.375 0 0 0 6.375 21h11.25A3.375 3.375 0 0 0 21 18v-1.875M3 16.125h18" />
                        </svg>
                        定位文件
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => handleDelete(task.id)}
                    title="删除任务与文件"
                    className="rounded-xl p-2.5 bg-red-500/5 hover:bg-red-500/15 text-red-400 border border-red-500/10 hover:border-red-500/20 transition-colors cursor-pointer"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Player Modal */}
      {playingVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-white/[0.04] bg-[#07070a] shadow-2xl animate-zoom-in flex flex-col">
            <div className="flex items-center justify-between border-b border-white/[0.04] p-4">
              <h3 className="text-sm font-bold text-white truncate">{playingVideo.title}</h3>
              <button
                onClick={() => setPlayingVideo(null)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {/* HTML5 video player */}
            <div className="relative bg-black aspect-video flex items-center justify-center">
              <video
                src={playingVideo.url}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
