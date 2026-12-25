import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { VirtualizedConfig } from "../types/table.types";

export interface UseAnyTableVirtualizerParams {
  config?: boolean | VirtualizedConfig;
  totalCount: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onReachEnd?: () => void;
  reachEndThreshold?: number;
  estimateRowHeight?: (index: number) => number;
  heightVersion?: string | number;
}

export interface UseAnyTableVirtualizerReturn {
  isVirtualized: boolean;
  totalHeight: number;
  paddingTop: number;
  paddingBottom: number;
  startIndex: number;
  endIndex: number;
  rowHeight: number;
  maxHeight: number | string;
  scrollToIndex: (index: number, align?: "start" | "center" | "end" | "auto") => void;
  sliceRows: <T>(rows: T[]) => T[];
}

/**
 * Binary search over prefix-sum offsets array (length = totalCount + 1)
 * to find the row index containing a given scroll offset in O(log N).
 */
function findIndexAtOffset(offsets: Float64Array, targetOffset: number, totalCount: number): number {
  if (targetOffset <= 0 || totalCount <= 0) return 0;
  let low = 0;
  let high = totalCount - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (offsets[mid + 1] <= targetOffset) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

export function useAnyTableVirtualizer({
  config,
  totalCount,
  scrollContainerRef,
  onReachEnd,
  reachEndThreshold = 150,
  estimateRowHeight,
  heightVersion = 0,
}: UseAnyTableVirtualizerParams): UseAnyTableVirtualizerReturn {
  const virtualConfig = useMemo<VirtualizedConfig>(() => {
    if (typeof config === "object" && config !== null) {
      return {
        enabled: config.enabled !== false,
        rowHeight: config.rowHeight ?? 48,
        maxHeight: config.maxHeight ?? 520,
        overscan: config.overscan ?? 10,
        expandedRowHeight: config.expandedRowHeight,
        estimateRowHeight: config.estimateRowHeight,
      };
    }
    return {
      enabled: Boolean(config),
      rowHeight: 48,
      maxHeight: 520,
      overscan: 10,
    };
  }, [config]);

  const isVirtualized = Boolean(virtualConfig.enabled && totalCount > 0);
  const rowHeight = virtualConfig.rowHeight || 48;
  const maxHeight = virtualConfig.maxHeight || 520;
  const overscan = virtualConfig.overscan ?? 10;
  const activeEstimator = virtualConfig.estimateRowHeight ?? estimateRowHeight;

  const [scrollTop, setScrollTop] = useState<number>(0);
  const [containerHeight, setContainerHeight] = useState<number>(
    typeof maxHeight === "number" ? maxHeight : 520
  );

  const rafIdRef = useRef<number | null>(null);
  const onReachEndRef = useRef(onReachEnd);
  onReachEndRef.current = onReachEnd;
  const reachEndThresholdRef = useRef(reachEndThreshold);
  reachEndThresholdRef.current = reachEndThreshold;

  // Measure container height and listen to passive scroll events with requestAnimationFrame
  useEffect(() => {
    if (!isVirtualized) return;

    const el = scrollContainerRef.current;
    if (!el) return;

    if (el.clientHeight > 0) {
      setContainerHeight(el.clientHeight);
    }

    const handleScroll = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        if (el) {
          setScrollTop(el.scrollTop);
          if (
            onReachEndRef.current &&
            el.scrollHeight > 0 &&
            el.scrollHeight - (el.scrollTop + el.clientHeight) <= reachEndThresholdRef.current
          ) {
            onReachEndRef.current();
          }
        }
      });
    };

    el.addEventListener("scroll", handleScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cr = entry.contentRect;
          if (cr.height > 0) {
            setContainerHeight(cr.height);
          }
        }
      });
      resizeObserver.observe(el);
    }

    return () => {
      el.removeEventListener("scroll", handleScroll);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, [isVirtualized, scrollContainerRef]);

  // Prefix-sum offsets array ONLY when a variable height estimator is provided (O(1) fixed path otherwise!)
  const offsets = useMemo<Float64Array | null>(() => {
    if (!isVirtualized || !activeEstimator || totalCount <= 0) return null;
    const arr = new Float64Array(totalCount + 1);
    for (let i = 0; i < totalCount; i++) {
      arr[i + 1] = arr[i] + Math.max(1, activeEstimator(i));
    }
    return arr;
  }, [isVirtualized, totalCount, activeEstimator, heightVersion]);

  const totalHeight = offsets ? offsets[totalCount] : totalCount * rowHeight;

  const { startIndex, endIndex, paddingTop, paddingBottom } = useMemo(() => {
    if (!isVirtualized || totalCount === 0) {
      return {
        startIndex: 0,
        endIndex: Math.max(0, totalCount - 1),
        paddingTop: 0,
        paddingBottom: 0,
      };
    }

    if (offsets) {
      const rawStart = findIndexAtOffset(offsets, scrollTop, totalCount);
      const rawEnd = findIndexAtOffset(offsets, scrollTop + containerHeight, totalCount);
      const start = Math.max(0, rawStart - overscan);
      const end = Math.min(totalCount - 1, rawEnd + overscan);
      const top = offsets[start];
      const bottom = Math.max(0, totalHeight - offsets[end + 1]);
      return {
        startIndex: start,
        endIndex: end,
        paddingTop: top,
        paddingBottom: bottom,
      };
    }

    // Fixed rowHeight O(1) fast path
    const rawStart = Math.floor(scrollTop / rowHeight);
    const visibleCount = Math.ceil(containerHeight / rowHeight);
    const start = Math.max(0, rawStart - overscan);
    const end = Math.min(totalCount - 1, rawStart + visibleCount + overscan);
    const top = start * rowHeight;
    const bottom = Math.max(0, (totalCount - 1 - end) * rowHeight);

    return {
      startIndex: start,
      endIndex: end,
      paddingTop: top,
      paddingBottom: bottom,
    };
  }, [isVirtualized, totalCount, rowHeight, scrollTop, containerHeight, overscan, offsets, totalHeight]);

  // Programmatic scrollToIndex (supports both fixed and variable row heights)
  const scrollToIndex = useCallback(
    (index: number, align: "start" | "center" | "end" | "auto" = "auto") => {
      const el = scrollContainerRef.current;
      if (!el) return;

      const clampedIndex = Math.max(0, Math.min(index, Math.max(0, totalCount - 1)));
      const targetTop = offsets ? offsets[clampedIndex] : clampedIndex * rowHeight;
      const itemHeight = offsets
        ? offsets[clampedIndex + 1] - offsets[clampedIndex]
        : rowHeight;
      const currentScrollTop = el.scrollTop;
      const clientH = el.clientHeight || (typeof maxHeight === "number" ? maxHeight : 520);

      let nextScrollTop = targetTop;

      if (align === "start") {
        nextScrollTop = targetTop;
      } else if (align === "end") {
        nextScrollTop = targetTop - clientH + itemHeight;
      } else if (align === "center") {
        nextScrollTop = targetTop - clientH / 2 + itemHeight / 2;
      } else {
        if (targetTop < currentScrollTop) {
          nextScrollTop = targetTop;
        } else if (targetTop + itemHeight > currentScrollTop + clientH) {
          nextScrollTop = targetTop - clientH + itemHeight;
        } else {
          return;
        }
      }

      const clampedTop = Math.max(0, Math.min(nextScrollTop, Math.max(0, totalHeight - clientH)));

      if (typeof el.scrollTo === "function") {
        el.scrollTo({
          top: clampedTop,
          behavior: "smooth",
        });
      } else {
        el.scrollTop = clampedTop;
      }
    },
    [offsets, totalCount, rowHeight, maxHeight, totalHeight, scrollContainerRef]
  );

  const sliceRows = useCallback(
    <T>(rows: T[]): T[] => {
      if (!isVirtualized) return rows;
      return rows.slice(startIndex, endIndex + 1);
    },
    [isVirtualized, startIndex, endIndex]
  );

  return {
    isVirtualized,
    totalHeight,
    paddingTop,
    paddingBottom,
    startIndex,
    endIndex,
    rowHeight,
    maxHeight,
    scrollToIndex,
    sliceRows,
  };
}
