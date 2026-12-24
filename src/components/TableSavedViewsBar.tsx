import React, { useState } from "react";
import { TableSavedView } from "../types/table.types";
import { TableMessages, enMessages } from "../i18n";

export interface TableSavedViewsBarProps {
  views: TableSavedView[];
  activeViewId: string | null;
  allowCreate?: boolean;
  onSelectView: (viewId: string | null) => void;
  onSaveView: (name: string) => void;
  onDeleteView: (viewId: string) => void;
  messages?: TableMessages;
  dir?: "ltr" | "rtl" | "auto";
}

export function TableSavedViewsBar({
  views,
  activeViewId,
  allowCreate = true,
  onSelectView,
  onSaveView,
  onDeleteView,
  messages = enMessages,
  dir = "ltr",
}: TableSavedViewsBarProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const handleSave = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onSaveView(trimmed);
    setNewName("");
    setIsCreating(false);
  };

  return (
    <div
      dir={dir}
      data-testid="saved-views-bar"
      className="w-full flex flex-wrap items-center gap-2 py-1"
    >
      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 me-1">
        {messages.savedViews}:
      </span>

      {/* Default "All" Pill */}
      <button
        type="button"
        onClick={() => onSelectView(null)}
        aria-pressed={activeViewId === null}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
          activeViewId === null
            ? "bg-primary text-white border-primary shadow-sm shadow-primary/20"
            : "bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-primary/40"
        }`}
      >
        <span>{messages.allRecordsView}</span>
      </button>

      {/* Preset & Custom Saved View Pills */}
      {views.map((view) => {
        const isActive = activeViewId === view.id;
        return (
          <div
            key={view.id}
            className={`inline-flex items-center rounded-full border transition ${
              isActive
                ? "bg-primary text-white border-primary shadow-sm shadow-primary/20"
                : "bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-primary/40"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectView(view.id)}
              aria-pressed={isActive}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold cursor-pointer"
            >
              {view.icon && <span>{view.icon}</span>}
              <span>{view.name}</span>
            </button>

            {!view.isPreset && (
              <button
                type="button"
                aria-label={`${messages.deleteView} ${view.name}`}
                title={messages.deleteView}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteView(view.id);
                }}
                className={`pe-2 ps-0.5 text-[11px] leading-none opacity-75 hover:opacity-100 transition cursor-pointer ${
                  isActive ? "text-white" : "text-gray-400 hover:text-red-500"
                }`}
              >
                ✕
              </button>
            )}
          </div>
        );
      })}

      {/* Inline Save Current View Creator */}
      {allowCreate && (
        isCreating ? (
          <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-primary/40 rounded-full ps-3 pe-1 py-0.5 shadow-sm">
            <input
              type="text"
              autoFocus
              aria-label={messages.viewNamePlaceholder}
              placeholder={messages.viewNamePlaceholder}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSave();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setIsCreating(false);
                  setNewName("");
                }
              }}
              className="w-32 bg-transparent text-xs text-gray-800 dark:text-gray-100 placeholder-gray-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSave}
              className="px-2.5 py-0.5 rounded-full bg-primary text-white text-[11px] font-bold hover:bg-primary-soft transition cursor-pointer"
            >
              {messages.save}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewName("");
              }}
              className="px-1.5 py-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs cursor-pointer"
              title={messages.cancelButton}
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-dashed border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-primary hover:text-primary transition cursor-pointer"
          >
            <span>＋</span>
            <span>{messages.saveCurrentView}</span>
          </button>
        )
      )}
    </div>
  );
}
