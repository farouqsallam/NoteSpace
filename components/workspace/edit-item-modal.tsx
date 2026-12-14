"use client";

import { useEffect, useState } from "react";
import type { Tables } from "@/lib/supabase/database.types";

export type EditModalConfig =
  | { kind: "workspace"; workspace: Tables<"workspaces"> }
  | { kind: "folder"; folder: Tables<"folders"> }
  | { kind: "file"; file: Tables<"files"> };

type EditItemModalProps = {
  config: EditModalConfig | null;
  folders: Tables<"folders">[];
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    targetFolderId: string | null;
  }) => Promise<string | null>;
};

function getDescendantFolderIds(
  rootId: string,
  allFolders: Tables<"folders">[]
): Set<string> {
  const excluded = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const folder of allFolders) {
      if (
        folder.parent_folder_id &&
        excluded.has(folder.parent_folder_id) &&
        !excluded.has(folder.id)
      ) {
        excluded.add(folder.id);
        changed = true;
      }
    }
  }
  return excluded;
}

export function EditItemModal({
  config,
  folders,
  onClose,
  onSubmit,
}: EditItemModalProps) {
  const [name, setName] = useState(() => {
    if (!config) return "";
    if (config.kind === "workspace") return config.workspace.name;
    if (config.kind === "folder") return config.folder.name;
    return config.file.title;
  });
  const [targetFolderId, setTargetFolderId] = useState<string>(() => {
    if (!config || config.kind === "workspace") return "";
    if (config.kind === "folder") return config.folder.parent_folder_id ?? "";
    return config.file.folder_id ?? "";
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!config) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [config, onClose]);

  if (!config) return null;

  const isWorkspace = config.kind === "workspace";
  const isFolder = config.kind === "folder";

  const heading = isWorkspace
    ? "Edit workspace"
    : isFolder
      ? "Rename or move folder"
      : "Rename or move file";

  const fieldLabel = isWorkspace
    ? "Workspace name"
    : isFolder
      ? "Folder name"
      : "File title";

  const excludedIds = isFolder
    ? getDescendantFolderIds(config.folder.id, folders)
    : new Set<string>();
  const availableFolders = folders.filter((f) => !excludedIds.has(f.id));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const err = await onSubmit({
      name,
      targetFolderId: targetFolderId || null,
    });
    setIsSubmitting(false);

    if (err) {
      setError(err);
      return;
    }

    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-950/15">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
        />

        <form onSubmit={handleSubmit} className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2
              id="edit-modal-title"
              className="text-lg font-semibold tracking-tight text-slate-900"
            >
              {heading}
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

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="edit-item-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                {fieldLabel}
              </label>
              <input
                id="edit-item-name"
                type="text"
                autoFocus
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-blue-100 bg-blue-50/30 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15"
              />
            </div>

            {!isWorkspace && (
              <div>
                <label
                  htmlFor="edit-item-location"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Location
                </label>
                <select
                  id="edit-item-location"
                  value={targetFolderId}
                  onChange={(e) => setTargetFolderId(e.target.value)}
                  className="w-full rounded-xl border border-blue-100 bg-blue-50/30 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15"
                >
                  <option value="">Workspace root</option>
                  {availableFolders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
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
              {isSubmitting ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
