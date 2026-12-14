"use client";

import { useEffect, useState } from "react";
import type { Tables } from "@/lib/supabase/database.types";

export type DeleteModalConfig =
  | { kind: "workspace"; workspace: Tables<"workspaces"> }
  | { kind: "folder"; folder: Tables<"folders"> }
  | { kind: "file"; file: Tables<"files"> };

type ConfirmDeleteModalProps = {
  config: DeleteModalConfig | null;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
};

export function ConfirmDeleteModal({
  config,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!config) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [config, onClose]);

  if (!config) return null;

  const kindLabel = config.kind;
  const itemName =
    config.kind === "workspace"
      ? config.workspace.name
      : config.kind === "folder"
        ? config.folder.name
        : config.file.title;

  const description =
    config.kind === "workspace"
      ? "All folders and files inside this workspace will be permanently deleted and cannot be recovered."
      : config.kind === "folder"
        ? "Any subfolders inside it will also be deleted. Files inside this folder will be moved back to the workspace root so you won't lose your notes."
        : "This note will be permanently deleted and cannot be recovered.";

  async function handleConfirm() {
    setError(null);
    setIsDeleting(true);

    const err = await onConfirm();
    setIsDeleting(false);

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
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-red-100 bg-white shadow-2xl shadow-slate-900/15">
        <div className="p-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                />
              </svg>
            </span>

            <div className="min-w-0">
              <h2
                id="delete-modal-title"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                Delete {kindLabel} &ldquo;{itemName}&rdquo;?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {description}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-blue-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isDeleting}
              className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDeleting ? "Deleting..." : `Delete ${kindLabel}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
