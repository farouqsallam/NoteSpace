"use client";

import { useEffect, useRef, useState } from "react";
import type { Tables } from "@/lib/supabase/database.types";
import {
  formatRoleBadge,
  type WorkspaceRole,
} from "@/lib/workspace-permissions";

type WorkspaceSwitcherProps = {
  currentUserId: string;
  workspaces: Tables<"workspaces">[];
  memberRolesByWorkspace: Record<string, WorkspaceRole>;
  activeWorkspace: Tables<"workspaces"> | null;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspaceClick: () => void;
  onEditWorkspace: (workspace: Tables<"workspaces">) => void;
  onDeleteWorkspace: (workspace: Tables<"workspaces">) => void;
};

export function WorkspaceSwitcher({
  currentUserId,
  workspaces,
  memberRolesByWorkspace,
  activeWorkspace,
  onSelectWorkspace,
  onCreateWorkspaceClick,
  onEditWorkspace,
  onDeleteWorkspace,
}: WorkspaceSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const activeInitial = activeWorkspace?.name.charAt(0).toUpperCase() ?? "+";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-blue-100 bg-blue-50/50 px-3 py-2.5 text-left transition hover:border-blue-200 hover:bg-blue-50"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 text-xs font-semibold text-white shadow-xs">
            {activeInitial}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-blue-600/80">
              Workspace
            </p>
            <p className="truncate text-sm font-semibold text-slate-900">
              {activeWorkspace ? activeWorkspace.name : "No workspace yet"}
            </p>
          </div>
        </div>

        <svg
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            isOpen ? "rotate-180 text-blue-600" : ""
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
            d="m19.5 8.25-7.5 7.5-7.5-7.5"
          />
        </svg>
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-blue-100 bg-white py-1.5 shadow-xl shadow-blue-950/10"
        >
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Your workspaces ({workspaces.length})
          </div>

          {workspaces.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-500">
              Create your first workspace below.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto px-1.5">
              {workspaces.map((workspace) => {
                const isActive = workspace.id === activeWorkspace?.id;
                const isOwner = workspace.owner_id === currentUserId;
                const role = memberRolesByWorkspace[workspace.id];

                return (
                  <div
                    key={workspace.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-sm transition ${
                      isActive
                        ? "bg-blue-50 font-medium text-blue-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        setIsOpen(false);
                        if (!isActive) {
                          onSelectWorkspace(workspace.id);
                        }
                      }}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-0.5 text-left"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ${
                          isActive
                            ? "bg-blue-600 text-white"
                            : "bg-blue-100/70 text-blue-700"
                        }`}
                      >
                        {workspace.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate">{workspace.name}</span>
                    </button>

                    {isOwner ? (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          title={`Rename ${workspace.name}`}
                          aria-label={`Rename workspace ${workspace.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            onEditWorkspace(workspace);
                          }}
                          className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-blue-100 hover:text-blue-700"
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
                            />
                          </svg>
                        </button>
                        <button
                          type="button"
                          title={`Delete ${workspace.name}`}
                          aria-label={`Delete workspace ${workspace.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            onDeleteWorkspace(workspace);
                          }}
                          className="cursor-pointer rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <svg
                            className="h-3.5 w-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                            />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      role && (
                        <span className="shrink-0 rounded-md bg-blue-100/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                          {formatRoleBadge(role)}
                        </span>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-1.5 border-t border-blue-50 px-1.5 pt-1.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onCreateWorkspaceClick();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-blue-600 transition hover:bg-blue-50"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-blue-300 bg-blue-50 text-blue-600">
                +
              </span>
              Create new workspace
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
