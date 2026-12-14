"use client";

import { useEffect, useState } from "react";

export type CreateModalConfig =
  | { kind: "workspace" }
  | { kind: "folder"; parentFolderId: string | null; parentFolderName?: string }
  | { kind: "file"; folderId: string | null; folderName?: string };

type CreateItemModalProps = {
  config: CreateModalConfig | null;
  onClose: () => void;
  onSubmit: (value: string) => Promise<string | null>;
};

export function CreateItemModal({
  config,
  onClose,
  onSubmit,
}: CreateItemModalProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!config) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [config, onClose]);

  if (!config) return null;

  const title =
    config.kind === "workspace"
      ? "Create new workspace"
      : config.kind === "folder"
        ? config.parentFolderName
          ? `New subfolder in "${config.parentFolderName}"`
          : "Create new folder"
        : config.folderName
          ? `New file in "${config.folderName}"`
          : "Create new file";

  const label =
    config.kind === "workspace"
      ? "Workspace name"
      : config.kind === "folder"
        ? "Folder name"
        : "File title";

  const placeholder =
    config.kind === "workspace"
      ? "e.g. Personal, Work, University"
      : config.kind === "folder"
        ? "e.g. Projects, Meeting Notes"
        : "e.g. Ideas, Weekly Plan";

  const submitLabel =
    config.kind === "workspace"
      ? "Create workspace"
      : config.kind === "folder"
        ? "Create folder"
        : "Create file";

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const err = await onSubmit(value);
    setIsSubmitting(false);

    if (err) {
      setError(err);
      return;
    }

    setValue("");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-950/15">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
        />

        <form onSubmit={handleFormSubmit} className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2
              id="create-modal-title"
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="cursor-pointer rounded-lg p-1 text-slate-400 transition hover:bg-blue-50 hover:text-slate-700"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18 18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-4">
            <label
              htmlFor="create-item-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {label}
            </label>
            <input
              id="create-item-input"
              type="text"
              autoFocus
              required
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-xl border border-blue-100 bg-blue-50/30 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15"
            />
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-blue-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-blue-600/25 transition hover:from-sky-600 hover:via-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Creating..." : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
