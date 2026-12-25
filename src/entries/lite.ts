// CSS-free, ultra-lightweight entry point: @kareemelbalshe/any-table/lite
export { AnyTableLite, AnyTableLiteInner } from "../components/AnyTableLite";
export { default } from "../components/AnyTableLite";

// Theme & Global Config (import directly to avoid pulling in full AnyTable)
export { AnyTableThemeProvider, useAnyTableTheme } from "../theme/themeContext";
export { TABLE_PRESETS } from "../theme/presets";
export { AnyTableConfigProvider, useAnyTableConfig } from "../config/configContext";
export {
  TABLE_FEATURE_PRESETS,
  resolveTableFeatures,
  useResolvedTableFeatures,
} from "../config/featurePresets";
export type { ResolvedTableFeatures } from "../config/featurePresets";
export type { AnyTableConfigProviderProps } from "../config/configContext";

// Localization
export { resolveMessages, enMessages, arMessages } from "../i18n";
export type { TableMessages } from "../i18n";

// Core Types
export type {
  AnyTableLiteProps,
  ColumnDef,
  TableAction,
  SwitchAction,
  ApiConfig,
  TableInstance,
  TableState,
  TableFeaturePreset,
  TableFeaturesConfig,
  AnyTableGlobalConfig,
  AnyTableTheme,
  TablePreset,
} from "../types";
