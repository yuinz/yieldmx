import React, { useState, useMemo, useCallback, useEffect } from 'react';

export const LAZY_LIST_SCROLL_CLASS =
  'max-h-[min(340px,52vh)] sm:max-h-[400px] overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]';

const LAZY_LIST_BASE_SCROLL =
  'overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]';

const LAZY_LIST_DEFAULT_MAX = 'max-h-[min(340px,52vh)] sm:max-h-[400px]';

export function useLazyList<T>(items: T[], pageSize = 8) {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [items.length, pageSize]);

  const visibleItems = useMemo(() => items.slice(0, visibleCount), [items, visibleCount]);
  const hasMore = visibleCount < items.length;
  const remaining = items.length - visibleCount;

  const loadMore = useCallback(() => {
    setVisibleCount((count) => Math.min(count + pageSize, items.length));
  }, [items.length, pageSize]);

  return {
    visibleItems,
    hasMore,
    loadMore,
    total: items.length,
    shown: Math.min(visibleCount, items.length),
    remaining,
    pageSize,
  };
}

/** Recent items last — for chat-style chronological lists. */
export function useLazyListRecent<T>(items: T[], pageSize = 12) {
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [items.length, pageSize]);

  const startIndex = Math.max(0, items.length - visibleCount);
  const visibleItems = useMemo(() => items.slice(startIndex), [items, startIndex]);
  const hasMore = startIndex > 0;
  const remaining = startIndex;

  const loadMore = useCallback(() => {
    setVisibleCount((count) => Math.min(count + pageSize, items.length));
  }, [items.length, pageSize]);

  return {
    visibleItems,
    hasMore,
    loadMore,
    total: items.length,
    shown: visibleItems.length,
    remaining,
    pageSize,
  };
}

export function LazyListScroll({
  children,
  className = '',
  id,
  maxHeightClass = LAZY_LIST_DEFAULT_MAX,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
  maxHeightClass?: string;
}) {
  return (
    <div id={id} className={`${maxHeightClass} ${LAZY_LIST_BASE_SCROLL} ${className}`.trim()}>
      {children}
    </div>
  );
}

export function ListViewMoreFooter({
  shown,
  total,
  hasMore,
  onLoadMore,
  remaining,
  pageSize,
  noun = 'entries',
  loadMoreLabel,
}: {
  shown: number;
  total: number;
  hasMore: boolean;
  onLoadMore: () => void;
  remaining: number;
  pageSize: number;
  noun?: string;
  loadMoreLabel?: string;
}) {
  if (total === 0 || (!hasMore && total <= pageSize)) return null;

  const moreCount = Math.min(remaining, pageSize);
  const buttonText = loadMoreLabel ?? `View more (${moreCount})`;

  return (
    <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
      <p className="text-[10px] text-slate-500 font-medium tabular-nums text-center sm:text-left">
        Showing {shown} of {total} {noun}
      </p>
      {hasMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="shrink-0 text-[11px] font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 px-4 py-2 rounded-lg transition-colors cursor-pointer"
        >
          {buttonText}
        </button>
      ) : (
        <span className="text-[10px] text-slate-400 font-medium text-center sm:text-right">All loaded</span>
      )}
    </div>
  );
}
