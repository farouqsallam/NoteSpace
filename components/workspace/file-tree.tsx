"use client";

import { useEffect, useRef, useState } from "react";
import type { Tables } from "@/lib/supabase/database.types";

type FileTreeProps = {
  folders: Tables<"folders">[];
  files: Tables<"files">[];
  selectedFileId: string | null;
  canWrite: boolean;
  canDelete: boolean;
  onSelectFile: (fileId: string) => void;
  onCreateFolderIn: (
    parentFolderId: string | null,
    parentFolderName?: string
  ) => void;
  onCreateFileIn: (folderId: string | null, folderName?: string) => void;
  onEditFolder: (folder: Tables<"folders">) => void;
  onDeleteFolder: (folder: Tables<"folders">) => void;
  onEditFile: (file: Tables<"files">) => void;
  onDeleteFile: (file: Tables<"files">) => void;
};

export function FileTree({
  folders,
  files,
  selectedFileId,
  canWrite,
  canDelete,
  onSelectFile,
  onCreateFolderIn,
  onCreateFileIn,
  onEditFolder,
  onDeleteFolder,
  onEditFile,
  onDeleteFile,
}: FileTreeProps) {
  const [expandedFolders, setExpandedFolders] = useState<
    Record<string, boolean>
  >({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const treeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    function handleOutsideClick(event: MouseEvent) {
      if (treeRef.current && !treeRef.current.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenuId(null);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  function toggleFolder(folderId: string) {
    setExpandedFolders((prev) => ({
      ...prev,
      [folderId]: !(prev[folderId] ?? true),
    }));
  }

  function renderFolder(folder: Tables<"folders">, depth: number) {
    const isExpanded = expandedFolders[folder.id] ?? true;
    const childFolders = folders.filter(
      (f) => f.parent_folder_id === folder.id
    );
    const childFiles = files.filter((f) => f.folder_id === folder.id);
    const menuKey = `folder:${folder.id}`;
    const isMenuOpen = openMenuId === menuKey;

    return (
      <div key={folder.id}>
        <div
          className="group relative flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-sm text-slate-700 transition hover:bg-blue-50/70"
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          <button
            type="button"
            onClick={() => toggleFolder(folder.id)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
          >
            <svg
              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                isExpanded ? "rotate-90 text-blue-500" : ""
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m8.25 4.5 7.5 7.5-7.5 7.5"
              />
            </svg>
            <svg
              className="h-4 w-4 shrink-0 text-blue-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.8}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z"
              />
            </svg>
            <span className="truncate font-medium">{folder.name}</span>
          </button>

          {/* Folder action menu trigger */}
          {canWrite && (
            <button
              type="button"
              aria-label={`Actions for folder ${folder.name}`}
              aria-expanded={isMenuOpen}
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId(isMenuOpen ? null : menuKey);
              }}
              className={`shrink-0 cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-blue-100 hover:text-blue-700 ${
                isMenuOpen
                  ? "bg-blue-100 text-blue-700 opacity-100"
                  : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              }`}
            >
              <svg
                className="h-4 w-4"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path d="M6 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm5.5 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM15.5 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
              </svg>
            </button>
          )}

          {canWrite && isMenuOpen && (
            <div
              role="menu"
              className="absolute right-1 top-8 z-30 w-44 overflow-hidden rounded-xl border border-blue-100 bg-white py-1 shadow-lg shadow-blue-950/10"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                  onCreateFileIn(folder.id, folder.name);
                }}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              >
                <span>+ New file</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                  onCreateFolderIn(folder.id, folder.name);
                }}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              >
                <span>+ New subfolder</span>
              </button>
              <div className="my-1 h-px bg-blue-50" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  onEditFolder(folder);
                }}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
              >
                <span>Rename / Move</span>
              </button>
              {canDelete && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenuId(null);
                    onDeleteFolder(folder);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <span>Delete folder</span>
                </button>
              )}
            </div>
          )}
        </div>

        {isExpanded && (
          <div>
            {childFolders.map((sub) => renderFolder(sub, depth + 1))}
            {childFiles.map((file) => renderFile(file, depth + 1))}
            {childFolders.length === 0 && childFiles.length === 0 && (
              <p
                className="py-1 text-xs italic text-slate-400"
                style={{ paddingLeft: `${(depth + 1) * 14 + 26}px` }}
              >
                Empty folder
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  function renderFile(file: Tables<"files">, depth: number) {
    const isSelected = file.id === selectedFileId;
    const menuKey = `file:${file.id}`;
    const isMenuOpen = openMenuId === menuKey;

    return (
      <div
        key={file.id}
        style={{ paddingLeft: `${depth * 14 + 12}px` }}
        className={`group relative flex items-center justify-between gap-1 rounded-lg py-1 pr-1.5 text-sm transition ${
          isSelected
            ? "bg-blue-50 font-medium text-blue-700"
            : "text-slate-600 hover:bg-blue-50/50 hover:text-slate-900"
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectFile(file.id)}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-0.5 text-left"
        >
          <svg
            className={`h-4 w-4 shrink-0 ${
              isSelected ? "text-blue-600" : "text-slate-400"
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
          </svg>
          <span className="truncate">{file.title}</span>
        </button>

        {/* File action menu trigger */}
        {canWrite && (
          <button
            type="button"
            aria-label={`Actions for file ${file.title}`}
            aria-expanded={isMenuOpen}
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuId(isMenuOpen ? null : menuKey);
            }}
            className={`shrink-0 cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-blue-100 hover:text-blue-700 ${
              isMenuOpen
                ? "bg-blue-100 text-blue-700 opacity-100"
                : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            }`}
          >
            <svg
              className="h-4 w-4"
              fill="currentColor"
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path d="M6 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm5.5 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM15.5 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
            </svg>
          </button>
        )}

        {canWrite && isMenuOpen && (
          <div
            role="menu"
            className="absolute right-1 top-8 z-30 w-40 overflow-hidden rounded-xl border border-blue-100 bg-white py-1 shadow-lg shadow-blue-950/10"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenuId(null);
                onEditFile(file);
              }}
              className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
            >
              <span>Rename / Move</span>
            </button>
            {canDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  onDeleteFile(file);
                }}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-red-600 hover:bg-red-50"
              >
                <span>Delete file</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const rootFolders = folders.filter((f) => f.parent_folder_id === null);
  const rootFiles = files.filter((f) => f.folder_id === null);

  if (rootFolders.length === 0 && rootFiles.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/30 p-4 text-center">
        <p className="text-xs font-medium text-slate-600">
          This workspace is empty
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {canWrite
            ? "Create a folder or file above to get started."
            : "No folders or notes have been added yet."}
        </p>
      </div>
    );
  }

  return (
    <div ref={treeRef} className="space-y-0.5 pb-16">
      {rootFolders.map((folder) => renderFolder(folder, 0))}
      {rootFiles.map((file) => renderFile(file, 0))}
    </div>
  );
}
