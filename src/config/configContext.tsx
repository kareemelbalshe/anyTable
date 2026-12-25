import React, { createContext, useContext, useMemo } from "react";
import { AnyTableGlobalConfig, TableFeaturesConfig } from "../types/table.types";
import { AnyTableThemeProvider } from "../theme/themeContext";

const AnyTableConfigContext = createContext<AnyTableGlobalConfig>({});

export interface AnyTableConfigProviderProps extends AnyTableGlobalConfig {
  children: React.ReactNode;
}

function mergeFeatures(
  parent?: boolean | TableFeaturesConfig<any>,
  child?: boolean | TableFeaturesConfig<any>
): boolean | TableFeaturesConfig<any> | undefined {
  if (child === undefined) return parent;
  if (child === false) return false;
  if (parent && typeof parent === "object" && typeof child === "object") {
    return { ...parent, ...child };
  }
  return child;
}

/**
 * Provides system-wide default feature selection, locale, direction, messages,
 * slots, and visual styling for all `<AnyTable>` and `useAnyTable()` instances inside its subtree.
 */
export const AnyTableConfigProvider: React.FC<AnyTableConfigProviderProps> = ({
  children,
  featurePreset,
  features,
  locale,
  dir,
  messages,
  preset,
  theme,
  slots,
  bordered,
  striped,
  hoverable,
  compact,
  stickyHeader,
  actionsTitle,
  actionsWidth,
}) => {
  const parentConfig = useContext(AnyTableConfigContext);

  const mergedConfig = useMemo<AnyTableGlobalConfig>(() => {
    const resolvedFeatures =
      featurePreset !== undefined && features === undefined
        ? undefined
        : mergeFeatures(
            featurePreset !== undefined ? undefined : parentConfig.features,
            features
          );

    return {
      featurePreset: featurePreset ?? parentConfig.featurePreset,
      features: resolvedFeatures,
      locale: locale ?? parentConfig.locale,
      dir: dir ?? parentConfig.dir,
      messages:
        parentConfig.messages || messages
          ? { ...(parentConfig.messages || {}), ...(messages || {}) }
          : undefined,
      preset: preset ?? parentConfig.preset,
      theme:
        parentConfig.theme || theme
          ? {
              ...(parentConfig.theme || {}),
              ...(theme || {}),
              colors: {
                ...(parentConfig.theme?.colors || {}),
                ...(theme?.colors || {}),
              },
              classes: {
                ...(parentConfig.theme?.classes || {}),
                ...(theme?.classes || {}),
              },
            }
          : undefined,
      slots:
        parentConfig.slots || slots
          ? { ...(parentConfig.slots || {}), ...(slots || {}) }
          : undefined,
      bordered: bordered ?? parentConfig.bordered,
      striped: striped ?? parentConfig.striped,
      hoverable: hoverable ?? parentConfig.hoverable,
      compact: compact ?? parentConfig.compact,
      stickyHeader: stickyHeader ?? parentConfig.stickyHeader,
      actionsTitle: actionsTitle ?? parentConfig.actionsTitle,
      actionsWidth: actionsWidth ?? parentConfig.actionsWidth,
    };
  }, [
    parentConfig,
    featurePreset,
    features,
    locale,
    dir,
    messages,
    preset,
    theme,
    slots,
    bordered,
    striped,
    hoverable,
    compact,
    stickyHeader,
    actionsTitle,
    actionsWidth,
  ]);

  const content = (
    <AnyTableConfigContext.Provider value={mergedConfig}>
      {children}
    </AnyTableConfigContext.Provider>
  );

  if (theme || preset) {
    return (
      <AnyTableThemeProvider theme={theme} preset={preset}>
        {content}
      </AnyTableThemeProvider>
    );
  }

  return content;
};

/**
 * Returns the nearest `<AnyTableConfigProvider>` global defaults (or `{}`).
 */
export function useAnyTableConfig(): AnyTableGlobalConfig {
  return useContext(AnyTableConfigContext);
}
