import { useState, useEffect, useMemo } from "react";
import { ResponsiveConfig, ResponsiveMode } from "../types/table.types";

export interface UseAnyTableResponsiveParams<TData = any> {
  config?: ResponsiveMode | ResponsiveConfig<TData>;
}

function getIsNarrowViewport(breakpoint: number): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    if (mq.matches) return true;
  }
  return typeof window.innerWidth === "number" && window.innerWidth < breakpoint;
}

export function useAnyTableResponsive<TData = any>({
  config,
}: UseAnyTableResponsiveParams<TData> = {}) {
  const responsiveConfig = useMemo<ResponsiveConfig<TData>>(() => {
    if (typeof config === "string") {
      return { mode: config };
    }
    if (typeof config === "object" && config !== null) {
      return config;
    }
    return { mode: "scroll" };
  }, [config]);

  const mode: ResponsiveMode = responsiveConfig.mode || "scroll";
  const breakpoint = responsiveConfig.breakpoint ?? 768;
  const alwaysCards = Boolean(responsiveConfig.alwaysCards);

  const [isNarrow, setIsNarrow] = useState<boolean>(() => {
    if (mode !== "cards") return false;
    if (alwaysCards) return true;
    return getIsNarrowViewport(breakpoint);
  });

  useEffect(() => {
    if (mode !== "cards") {
      setIsNarrow(false);
      return;
    }
    if (alwaysCards) {
      setIsNarrow(true);
      return;
    }

    const update = () => {
      setIsNarrow(getIsNarrowViewport(breakpoint));
    };

    update();

    let mq: MediaQueryList | null = null;
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", update);
      } else if (typeof (mq as any).addListener === "function") {
        (mq as any).addListener(update);
      }
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", update);
    }

    return () => {
      if (mq) {
        if (typeof mq.removeEventListener === "function") {
          mq.removeEventListener("change", update);
        } else if (typeof (mq as any).removeListener === "function") {
          (mq as any).removeListener(update);
        }
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", update);
      }
    };
  }, [mode, breakpoint, alwaysCards]);

  const isCardView = mode === "cards" && (alwaysCards || isNarrow);

  return {
    mode,
    breakpoint,
    isCardView,
    renderCard: responsiveConfig.renderCard,
  };
}
