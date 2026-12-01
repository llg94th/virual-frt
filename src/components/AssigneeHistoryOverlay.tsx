import React, { useCallback, useEffect, useState } from 'react';

/** API public: tối đa 50 hoạt động Jira gần nhất (chỉ đọc từ cache RAM của server) */
const ASSIGNEE_HISTORY_API_URL = '/api/public/assignee-history';
const REFRESH_MS = 15_000;
const MAX_ITEMS = 50;

interface AssigneeHistoryItem {
  id: string;
  ticketKey: string;
  byAccount: string;
  byDisplayName: string;
  kind?: 'ASSIGNEE' | 'STATUS';
  targetLabel?: string;
  assigneeAccount?: string;
  assigneeDisplayName?: string;
  at: string;
}

function timeAgo(iso: string, nowMs: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const sec = Math.max(0, Math.round((nowMs - t) / 1000));
  if (sec < 60) return 'vừa xong';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} phút trước`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  return `${Math.round(hr / 24)} ngày trước`;
}

/**
 * Overlay nền mờ (glass) cao gần bằng màn hình, hiển thị hoạt động Jira gần nhất
 * (tối đa 50, không cuộn: chỉ hiện những dòng vừa khung). Không hiện tiêu đề/nội dung ticket.
 * - ĐỔI ASSIGNEE (🚶): nhân vật đi bộ mang hồ sơ sang người nhận
 * - ĐỔI TRẠNG THÁI (📌): chỉ là log, không có chuyến đi
 * Dữ liệu lấy từ `/api/public/assignee-history` (cache server, không gọi Jira trực tiếp).
 */
export const AssigneeHistoryOverlay: React.FC<{ isHudHidden: boolean }> = ({
  isHudHidden,
}) => {
  const [items, setItems] = useState<AssigneeHistoryItem[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = await fetch(ASSIGNEE_HISTORY_API_URL, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = (await res.json()) as { ok?: boolean; items?: AssigneeHistoryItem[] };
      if (json?.ok && Array.isArray(json.items)) {
        setItems(json.items.slice(0, MAX_ITEMS));
      }
      setNowMs(Date.now());
    } catch {
      // mất kết nối: giữ nguyên danh sách hiện tại
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  // Khi hiện HUD thì chừa chỗ cho thanh trên cùng và nút Activity Feed góc dưới trái
  const bottom = isHudHidden ? 'bottom-3' : 'bottom-20';
  const top = collapsed ? '' : isHudHidden ? 'top-3' : 'top-52';

  return (
    <aside
      className={`fixed left-3 z-30 flex w-[min(420px,calc(100vw-1.5rem))] flex-col rounded-2xl border border-white/40 bg-slate-900/55 text-slate-50 shadow-2xl backdrop-blur-md ${top} ${bottom}`}
      aria-label="Lịch sử hoạt động Jira"
    >
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex w-full shrink-0 items-center justify-between gap-2 px-4 py-2.5 text-left text-lg font-extrabold tracking-wide"
        aria-expanded={!collapsed}
      >
        <span>🕘 Lịch sử Jira</span>
        <span className="opacity-70">{collapsed ? '▲' : '▼'}</span>
      </button>

      {!collapsed && (
        // flex-wrap + overflow-hidden: dòng không vừa khung rơi sang cột ẩn, không bị cắt nửa
        <ul className="mx-4 mb-2 flex min-h-0 flex-1 flex-col flex-wrap content-start gap-x-8 overflow-hidden text-base leading-snug">
          {items.length === 0 && (
            <li className="w-full py-2 opacity-70">Chưa có hoạt động Jira nào gần đây.</li>
          )}
          {items.map((it) => {
            const isStatus = it.kind === 'STATUS';
            const target = isStatus
              ? it.targetLabel || '—'
              : it.targetLabel || it.assigneeDisplayName || it.assigneeAccount;
            return (
              <li key={it.id} className="w-full border-t border-white/15 py-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-extrabold text-sky-200">{it.ticketKey}</span>
                  <span className="shrink-0 text-sm opacity-70">{timeAgo(it.at, nowMs)}</span>
                </div>
                <div className="truncate" title={`${it.byAccount} → ${target}`}>
                  {isStatus ? '📌 ' : '🚶 '}
                  <span>{it.byAccount || '?'}</span>
                  <span className="mx-1 opacity-60">{isStatus ? 'chuyển' : 'giao'}</span>
                  <span className="mr-1 opacity-60">→</span>
                  <span className={`font-bold ${isStatus ? 'text-amber-200' : 'text-emerald-200'}`}>
                    {target}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
};

export default AssigneeHistoryOverlay;
