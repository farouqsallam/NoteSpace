"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import {
  createFile,
  createFolder,
  createWorkspace,
  deleteFile,
  deleteFolder,
  deleteWorkspace,
  updateFile,
  updateFolder,
  updateWorkspace,
} from "@/app/workspace/actions";
import { BrandLogo } from "@/components/brand-logo";
import {
  ConfirmDeleteModal,
  type DeleteModalConfig,
} from "@/components/workspace/confirm-delete-modal";
import {
  CreateItemModal,
  type CreateModalConfig,
} from "@/components/workspace/create-item-modal";
import {
  EditItemModal,
  type EditModalConfig,
} from "@/components/workspace/edit-item-modal";
import { FileTree } from "@/components/workspace/file-tree";
import { NoteEditor } from "@/components/workspace/note-editor";
import { ShareWorkspaceModal } from "@/components/workspace/share-workspace-modal";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import type { Tables } from "@/lib/supabase/database.types";
import {
  canDeleteInWorkspace,
  canWriteWorkspace,
  formatRoleLabel,
  isWorkspaceOwner,
  type WorkspaceMemberWithProfile,
  type WorkspaceRole,
} from "@/lib/workspace-permissions";

type WorkspaceShellProps = {
  currentUserId: string;
  userEmail: string;
  displayName: string;
  workspaces: Tables<"workspaces">[];
  memberRolesByWorkspace: Record<string, WorkspaceRole>;
  activeWorkspace: Tables<"workspaces"> | null;
  activeRole: WorkspaceRole | null;
  activeMembers: WorkspaceMemberWithProfile[];
  folders: Tables<"folders">[];
  files: Tables<"files">[];
  initialFileId: string | null;
};

export function WorkspaceShell({
  currentUserId,
  userEmail,
  displayName,
  workspaces,
  memberRolesByWorkspace,
  activeWorkspace,
  activeRole,
  activeMembers,
  folders,
  files,
  initialFileId,
}: WorkspaceShellProps) {
  const router = useRouter();
  const [modalConfig, setModalConfig] = useState<CreateModalConfig | null>(null);
  const [editConfig, setEditConfig] = useState<EditModalConfig | null>(null);
  const [deleteConfig, setDeleteConfig] = useState<DeleteModalConfig | null>(
    null
  );
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [firstWorkspaceName, setFirstWorkspaceName] = useState("");
  const [firstWorkspaceError, setFirstWorkspaceError] = useState<string | null>(
    null
  );
  const [isCreatingFirst, setIsCreatingFirst] = useState(false);

  const canWrite = canWriteWorkspace(activeRole);
  const canDelete = canDeleteInWorkspace(activeRole);
  const isOwner = isWorkspaceOwner(activeRole);

  const selectedFile =
    files.find((file) => file.id === initialFileId) ?? null;

  const remoteFileHandlerRef = useRef<((file: Tables<"files">) => void) | null>(
    null
  );

  const { isConnected: isRealtimeConnected, onlineUsers } =
    useWorkspaceRealtime({
      userId: currentUserId,
      displayName,
      userEmail,
      activeWorkspaceId: activeWorkspace?.id ?? null,
      activeFileId: selectedFile?.id ?? null,
      onFileUpdated: (updatedFile) => {
        remoteFileHandlerRef.current?.(updatedFile);
      },
      onActiveFileDeleted: () => {
        if (activeWorkspace) {
          router.push(`/?workspace=${activeWorkspace.id}`);
        }
      },
      onActiveWorkspaceLost: () => {
        const fallback = workspaces.find((w) => w.id !== activeWorkspace?.id);
        router.push(fallback ? `/?workspace=${fallback.id}` : "/");
      },
    });

  const collaboratorsOnNote = selectedFile
    ? onlineUsers.filter(
        (person) =>
          person.userId !== currentUserId && person.fileId === selectedFile.id
      )
    : [];

  function buildFolderTrail(folderId: string | null): string[] {
    const trail: string[] = [];
    const folderMap = new Map(folders.map((folder) => [folder.id, folder]));
    let currentId = folderId;
    while (currentId) {
      const folder = folderMap.get(currentId);
      if (!folder) break;
      trail.unshift(folder.name);
      currentId = folder.parent_folder_id;
    }
    return trail;
  }

  function handleSelectWorkspace(workspaceId: string) {
    setIsMobileSidebarOpen(false);
    router.push(`/?workspace=${workspaceId}`);
  }

  function handleSelectFile(fileId: string) {
    if (!activeWorkspace) return;
    setIsMobileSidebarOpen(false);
    router.push(`/?workspace=${activeWorkspace.id}&file=${fileId}`);
  }

  async function handleCreateFirstWorkspace(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setFirstWorkspaceError(null);
    setIsCreatingFirst(true);

    const result = await createWorkspace(firstWorkspaceName);
    setIsCreatingFirst(false);

    if (result.error) {
      setFirstWorkspaceError(result.error);
      return;
    }

    setFirstWorkspaceName("");
    if (result.data) {
      router.push(`/?workspace=${result.data.id}`);
      router.refresh();
    }
  }

  async function handleModalSubmit(value: string): Promise<string | null> {
    if (!modalConfig) return null;

    if (modalConfig.kind === "workspace") {
      const result = await createWorkspace(value);
      if (result.error) return result.error;
      if (result.data) {
        router.push(`/?workspace=${result.data.id}`);
        router.refresh();
      }
      return null;
    }

    if (!activeWorkspace) {
      return "Create or select a workspace first.";
    }

    if (modalConfig.kind === "folder") {
      const result = await createFolder({
        workspaceId: activeWorkspace.id,
        name: value,
        parentFolderId: modalConfig.parentFolderId,
      });
      if (result.error) return result.error;
      router.refresh();
      return null;
    }

    const result = await createFile({
      workspaceId: activeWorkspace.id,
      title: value,
      folderId: modalConfig.folderId,
    });
    if (result.error) return result.error;
    if (result.data) {
      router.push(`/?workspace=${activeWorkspace.id}&file=${result.data.id}`);
      router.refresh();
    }
    return null;
  }

  async function handleEditSubmit(values: {
    name: string;
    targetFolderId: string | null;
  }): Promise<string | null> {
    if (!editConfig) return null;

    if (editConfig.kind === "workspace") {
      const result = await updateWorkspace({
        workspaceId: editConfig.workspace.id,
        name: values.name,
      });
      if (result.error) return result.error;
      router.refresh();
      return null;
    }

    if (editConfig.kind === "folder") {
      const result = await updateFolder({
        folderId: editConfig.folder.id,
        name: values.name,
        parentFolderId: values.targetFolderId,
      });
      if (result.error) return result.error;
      router.refresh();
      return null;
    }

    const result = await updateFile({
      fileId: editConfig.file.id,
      title: values.name,
      folderId: values.targetFolderId,
    });
    if (result.error) return result.error;
    if (result.data) {
      remoteFileHandlerRef.current?.(result.data);
    }
    router.refresh();
    return null;
  }

  async function handleDeleteConfirm(): Promise<string | null> {
    if (!deleteConfig) return null;

    if (deleteConfig.kind === "workspace") {
      const deletedWorkspaceId = deleteConfig.workspace.id;
      const result = await deleteWorkspace(deletedWorkspaceId);
      if (result.error) return result.error;

      if (activeWorkspace?.id === deletedWorkspaceId) {
        const fallback = workspaces.find((w) => w.id !== deletedWorkspaceId);
        router.push(fallback ? `/?workspace=${fallback.id}` : "/");
      }
      router.refresh();
      return null;
    }

    if (deleteConfig.kind === "folder") {
      const result = await deleteFolder(deleteConfig.folder.id);
      if (result.error) return result.error;
      router.refresh();
      return null;
    }

    const deletedFileId = deleteConfig.file.id;
    const result = await deleteFile(deletedFileId);
    if (result.error) return result.error;

    if (selectedFile?.id === deletedFileId && activeWorkspace) {
      router.push(`/?workspace=${activeWorkspace.id}`);
    }
    router.refresh();
    return null;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-blue-100 px-4">
        <BrandLogo size="sm" layout="horizontal" />
        <button
          type="button"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-label="Close sidebar"
          className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-slate-700 lg:hidden"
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

      {/* Workspace Switcher + Share Trigger */}
      <div className="space-y-2.5 border-b border-blue-50 p-3.5">
        <WorkspaceSwitcher
          currentUserId={currentUserId}
          workspaces={workspaces}
          memberRolesByWorkspace={memberRolesByWorkspace}
          activeWorkspace={activeWorkspace}
          onSelectWorkspace={handleSelectWorkspace}
          onCreateWorkspaceClick={() => setModalConfig({ kind: "workspace" })}
          onEditWorkspace={(workspace) =>
            setEditConfig({ kind: "workspace", workspace })
          }
          onDeleteWorkspace={(workspace) =>
            setDeleteConfig({ kind: "workspace", workspace })
          }
        />

        {activeWorkspace && (
          <>
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs font-medium text-blue-700 transition hover:border-blue-200 hover:bg-blue-50/70"
            >
              <span className="flex items-center gap-2">
                <svg
                  className="h-4 w-4 text-blue-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"
                  />
                </svg>
                <span>{isOwner ? "Share workspace" : "Workspace members"}</span>
              </span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {activeMembers.length}
              </span>
            </button>

            {/* Realtime status & online presence */}
            <div className="flex items-center justify-between rounded-xl border border-blue-50 bg-blue-50/40 px-3 py-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRealtimeConnected
                      ? "animate-pulse bg-emerald-500"
                      : "bg-slate-300"
                  }`}
                />
                <span>
                  {isRealtimeConnected ? "Live sync on" : "Connecting..."}
                </span>
              </div>

              {onlineUsers.length > 0 && (
                <div
                  className="flex items-center gap-1.5"
                  title={`Online now: ${onlineUsers
                    .map((u) => u.displayName)
                    .join(", ")}`}
                >
                  <div className="flex -space-x-1.5">
                    {onlineUsers.slice(0, 4).map((person) => (
                      <span
                        key={person.userId}
                        className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-[10px] font-semibold text-white ring-2 ring-white"
                      >
                        {person.displayName.charAt(0).toUpperCase()}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-blue-700">
                    {onlineUsers.length} online
                  </span>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Explorer header + actions */}
      <div className="flex flex-1 flex-col overflow-hidden px-3 py-3">
        <div className="mb-2.5 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Explorer
          </span>

          {activeWorkspace && canWrite && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setModalConfig({ kind: "folder", parentFolderId: null })
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-100 bg-blue-50/60 px-2 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
              >
                <span>+ Folder</span>
              </button>
              <button
                type="button"
                onClick={() => setModalConfig({ kind: "file", folderId: null })}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-xs font-medium text-white transition hover:bg-blue-700"
              >
                <span>+ File</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto pr-0.5">
          {activeWorkspace ? (
            <FileTree
              folders={folders}
              files={files}
              selectedFileId={selectedFile?.id ?? null}
              canWrite={canWrite}
              canDelete={canDelete}
              onSelectFile={handleSelectFile}
              onCreateFolderIn={(parentFolderId, parentFolderName) =>
                setModalConfig({
                  kind: "folder",
                  parentFolderId,
                  parentFolderName,
                })
              }
              onCreateFileIn={(folderId, folderName) =>
                setModalConfig({ kind: "file", folderId, folderName })
              }
              onEditFolder={(folder) =>
                setEditConfig({ kind: "folder", folder })
              }
              onDeleteFolder={(folder) =>
                setDeleteConfig({ kind: "folder", folder })
              }
              onEditFile={(file) => setEditConfig({ kind: "file", file })}
              onDeleteFile={(file) => setDeleteConfig({ kind: "file", file })}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/30 p-4 text-center">
              <p className="text-xs text-slate-500">
                Create a workspace to start adding folders and files.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* User Footer */}
      <div className="border-t border-blue-100 bg-blue-50/30 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-slate-500">{userEmail}</p>
            </div>
          </div>

          <form action={signOut}>
            <button
              type="submit"
              className="cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-50"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-1 bg-gradient-to-br from-sky-50/60 via-white to-blue-50/70">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-blue-100 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-blue-100 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-blue-100 bg-white/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="Open workspace sidebar"
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/50 px-2.5 py-1.5 text-xs font-medium text-blue-700"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
            <span>{activeWorkspace?.name ?? "Workspaces"}</span>
          </button>

          <BrandLogo size="sm" layout="horizontal" showText={false} />
        </header>

        {/* Body */}
        {!activeWorkspace ? (
          /* First-time empty state: No workspaces yet */
          <main className="flex flex-1 items-center justify-center px-6 py-12">
            <div className="w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-xl shadow-blue-950/5">
              <div
                aria-hidden="true"
                className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
              />
              <div className="p-8">
                <BrandLogo size="md" layout="vertical" />
                <h1 className="mt-5 text-center text-xl font-semibold tracking-tight text-slate-900">
                  Create your first workspace
                </h1>
                <p className="mt-2 text-center text-sm text-slate-500">
                  Workspaces keep your folders and notes organized — for
                  example, Personal, Study, or Work.
                </p>

                <form
                  onSubmit={handleCreateFirstWorkspace}
                  className="mt-6 space-y-4"
                >
                  {firstWorkspaceError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                    >
                      {firstWorkspaceError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="first-workspace-name"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Workspace name
                    </label>
                    <input
                      id="first-workspace-name"
                      type="text"
                      required
                      value={firstWorkspaceName}
                      onChange={(e) => setFirstWorkspaceName(e.target.value)}
                      placeholder="e.g. Personal Notes"
                      className="w-full rounded-xl border border-blue-100 bg-blue-50/30 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isCreatingFirst}
                    className="flex w-full cursor-pointer items-center justify-center rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-blue-600/25 transition hover:from-sky-600 hover:via-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isCreatingFirst ? "Creating..." : "Create workspace"}
                  </button>
                </form>
              </div>
            </div>
          </main>
        ) : selectedFile ? (
          /* Active file editor */
          <NoteEditor
            key={selectedFile.id}
            file={selectedFile}
            workspaceName={activeWorkspace.name}
            folderTrail={buildFolderTrail(selectedFile.folder_id)}
            canWrite={canWrite}
            canDelete={canDelete}
            isRealtimeConnected={isRealtimeConnected}
            collaboratorsOnNote={collaboratorsOnNote}
            remoteFileHandlerRef={remoteFileHandlerRef}
            onBackToOverview={() =>
              router.push(`/?workspace=${activeWorkspace.id}`)
            }
            onMoveFile={() => setEditConfig({ kind: "file", file: selectedFile })}
            onDeleteFile={() =>
              setDeleteConfig({ kind: "file", file: selectedFile })
            }
            onSaved={() => router.refresh()}
          />
        ) : (
          /* Workspace Overview */
          <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-10">
            <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm shadow-blue-950/5">
              <div
                aria-hidden="true"
                className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
              />
              <div className="flex flex-col justify-between gap-6 p-7 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                      {isOwner ? "Your Workspace" : "Shared Workspace"}
                    </span>
                    {activeRole && (
                      <span className="inline-flex items-center rounded-full border border-blue-100 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
                        Access: {formatRoleLabel(activeRole)}
                      </span>
                    )}
                  </div>
                  <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                    {activeWorkspace.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    {folders.length}{" "}
                    {folders.length === 1 ? "folder" : "folders"} &middot;{" "}
                    {files.length} {files.length === 1 ? "file" : "files"}{" "}
                    &middot; {activeMembers.length}{" "}
                    {activeMembers.length === 1 ? "member" : "members"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsShareModalOpen(true)}
                    className="cursor-pointer rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-sm font-medium text-blue-700 transition hover:bg-blue-50"
                  >
                    {isOwner ? "Share" : "Members"} ({activeMembers.length})
                  </button>

                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setEditConfig({
                            kind: "workspace",
                            workspace: activeWorkspace,
                          })
                        }
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfig({
                            kind: "workspace",
                            workspace: activeWorkspace,
                          })
                        }
                        className="cursor-pointer rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </>
                  )}

                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setModalConfig({ kind: "folder", parentFolderId: null })
                        }
                        className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm font-medium text-blue-700 transition hover:bg-blue-100"
                      >
                        + New Folder
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModalConfig({ kind: "file", folderId: null })
                        }
                        className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-blue-600/25 transition hover:from-sky-600 hover:via-blue-700 hover:to-indigo-700"
                      >
                        + New File
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Folders Grid */}
            <section className="mt-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Folders
                </h2>
              </div>

              {folders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-blue-200 bg-white/70 p-6 text-center">
                  <p className="text-sm text-slate-500">
                    No folders in <strong>{activeWorkspace.name}</strong> yet.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {folders.map((folder) => {
                    const countInFolder = files.filter(
                      (f) => f.folder_id === folder.id
                    ).length;
                    return (
                      <div
                        key={folder.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-blue-100 bg-white p-4 shadow-xs transition hover:border-blue-200 hover:shadow-sm"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <svg
                              className="h-5 w-5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={1.8}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z"
                              />
                            </svg>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {folder.name}
                            </p>
                            <p className="text-xs text-slate-400">
                              {countInFolder}{" "}
                              {countInFolder === 1 ? "file" : "files"}
                            </p>
                          </div>
                        </div>

                        {canWrite && (
                          <div className="flex items-center justify-end gap-1.5 border-t border-blue-50 pt-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setModalConfig({
                                  kind: "file",
                                  folderId: folder.id,
                                  folderName: folder.name,
                                })
                              }
                              className="cursor-pointer rounded-lg border border-blue-100 bg-blue-50/50 px-2.5 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                            >
                              + File
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditConfig({ kind: "folder", folder })
                              }
                              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                            >
                              Edit
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfig({ kind: "folder", folder })
                                }
                                className="cursor-pointer rounded-lg border border-red-100 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Files Grid */}
            <section className="mt-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Files
                </h2>
              </div>

              {files.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-blue-200 bg-white/70 p-6 text-center">
                  <p className="text-sm text-slate-500">
                    No files in <strong>{activeWorkspace.name}</strong> yet.
                    {canWrite && (
                      <>
                        {" "}
                        Click <strong>+ New File</strong> to create your first
                        note.
                      </>
                    )}
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {files.map((file) => {
                    const parentFolder = folders.find(
                      (f) => f.id === file.folder_id
                    );
                    return (
                      <div
                        key={file.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-blue-100 bg-white p-4 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectFile(file.id)}
                          className="flex min-w-0 cursor-pointer items-center gap-3 text-left"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-blue-600">
                            <svg
                              className="h-5 w-5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={1.8}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
                              />
                            </svg>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {file.title}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {parentFolder
                                ? `In ${parentFolder.name}`
                                : "Workspace root"}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center justify-end gap-1.5 border-t border-blue-50 pt-2.5">
                          <button
                            type="button"
                            onClick={() => handleSelectFile(file.id)}
                            className="cursor-pointer rounded-lg border border-blue-100 bg-blue-50/50 px-2.5 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
                          >
                            {canWrite ? "Open" : "View"}
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() =>
                                setEditConfig({ kind: "file", file })
                              }
                              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfig({ kind: "file", file })
                              }
                              className="cursor-pointer rounded-lg border border-red-100 bg-white px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </main>
        )}
      </div>

      {/* Create Modal */}
      <CreateItemModal
        key={modalConfig ? JSON.stringify(modalConfig) : "create-closed"}
        config={modalConfig}
        onClose={() => setModalConfig(null)}
        onSubmit={handleModalSubmit}
      />

      {/* Rename / Move Modal */}
      <EditItemModal
        key={editConfig ? JSON.stringify(editConfig) : "edit-closed"}
        config={editConfig}
        folders={folders}
        onClose={() => setEditConfig(null)}
        onSubmit={handleEditSubmit}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        key={deleteConfig ? JSON.stringify(deleteConfig) : "delete-closed"}
        config={deleteConfig}
        onClose={() => setDeleteConfig(null)}
        onConfirm={handleDeleteConfirm}
      />

      {/* Share / Members Modal */}
      <ShareWorkspaceModal
        key={isShareModalOpen ? `share-${activeWorkspace?.id ?? ""}` : "share-closed"}
        isOpen={isShareModalOpen}
        workspace={activeWorkspace}
        currentUserId={currentUserId}
        isOwner={isOwner}
        members={activeMembers}
        onClose={() => setIsShareModalOpen(false)}
        onChanged={(leftWorkspace) => {
          if (leftWorkspace && activeWorkspace) {
            const fallback = workspaces.find(
              (w) => w.id !== activeWorkspace.id
            );
            router.push(fallback ? `/?workspace=${fallback.id}` : "/");
          }
          router.refresh();
        }}
      />
    </div>
  );
}
