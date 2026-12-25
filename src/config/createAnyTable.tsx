import React from "react";
import { AnyTable } from "../components/AnyTable";
import { AnyTableProps, TableFeaturesConfig, TableInstance } from "../types/table.types";

function mergeFactoryFeatures<TData>(
  base?: boolean | TableFeaturesConfig<any>,
  override?: boolean | TableFeaturesConfig<TData>
): boolean | TableFeaturesConfig<TData> | undefined {
  if (override === undefined) return base as boolean | TableFeaturesConfig<TData> | undefined;
  if (override === false) return false;
  if (base && typeof base === "object" && typeof override === "object") {
    return { ...base, ...override };
  }
  return override;
}

/**
 * Factory helper to create a pre-configured, system-specific `<AnyTable>` component
 * tailored to your app's exact feature set, locale, theme, and slots.
 *
 * Call-site props always override defaults; object maps (`features`, `slots`, `messages`, `theme`)
 * are merged cleanly, and passing `features={false}` at the call site disables default features.
 */
export function createAnyTable(defaults: Partial<AnyTableProps<any>> = {}) {
  const ConfiguredAnyTable = React.forwardRef(function ConfiguredAnyTable<TData = any>(
    props: AnyTableProps<TData>,
    ref: React.Ref<TableInstance<TData>>
  ) {
    const mergedFeatures =
      props.featurePreset !== undefined && props.features === undefined
        ? undefined
        : mergeFactoryFeatures<TData>(
            props.featurePreset !== undefined ? undefined : defaults.features,
            props.features
          );

    const mergedProps: AnyTableProps<TData> = {
      ...(defaults as Partial<AnyTableProps<TData>>),
      ...props,
      featurePreset: props.featurePreset ?? defaults.featurePreset,
      features: mergedFeatures,
      slots:
        defaults.slots || props.slots
          ? { ...(defaults.slots || {}), ...(props.slots || {}) }
          : undefined,
      messages:
        defaults.messages || props.messages
          ? { ...(defaults.messages || {}), ...(props.messages || {}) }
          : undefined,
      theme:
        defaults.theme || props.theme
          ? {
              ...(defaults.theme || {}),
              ...(props.theme || {}),
              colors: {
                ...(defaults.theme?.colors || {}),
                ...(props.theme?.colors || {}),
              },
              classes: {
                ...(defaults.theme?.classes || {}),
                ...(props.theme?.classes || {}),
              },
            }
          : undefined,
    };

    return <AnyTable<TData> {...mergedProps} ref={ref} />;
  });

  ConfiguredAnyTable.displayName = "ConfiguredAnyTable";

  return ConfiguredAnyTable as <TData = any>(
    props: AnyTableProps<TData> & { ref?: React.Ref<TableInstance<TData>> }
  ) => React.ReactElement | null;
}
