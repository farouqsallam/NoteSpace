"use client";

import { useEffect, useState } from "react";
import {
  inviteWorkspaceMember,
  removeWorkspaceMember,
  updateWorkspaceMemberRole,
} from "@/app/workspace/actions";
import type { Tables } from "@/lib/supabase/database.types";
import {
  formatRoleBadge,
  INVITE_ROLE_OPTIONS,
  type InviteRole,
  type WorkspaceMemberWithProfile,
} from "@/lib/workspace-permissions";

type ShareWorkspaceModalProps = {
  isOpen: boolean;
  workspace: Tables<"workspaces"> | null;
  currentUserId: string;
  isOwner: boolean;
  members: WorkspaceMemberWithProfile[];
  onClose: () => void;
  onChanged: (leftWorkspace?: boolean) => void;
};

export function ShareWorkspaceModal({
  isOpen,
  workspace,
  currentUserId,
  isOwner,
  members,
  onClose,
  onChanged,
}: ShareWorkspaceModalProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("read");
  const [isInviting, setIsInviting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !workspace) return null;

  const selectedOption = INVITE_ROLE_OPTIONS.find((opt) => opt.value === role);
  const workspaceId = workspace.id;

  async function handleInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setIsInviting(true);

    const result = await inviteWorkspaceMember({
      workspaceId,
      email,
      role,
    });
    setIsInviting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    const shortCode = selectedOption?.shortCode ?? role;
    setSuccess(`Invited ${email.trim()} with "${shortCode}" permission.`);
    setEmail("");
    onChanged();
  }

  async function handleRoleChange(userId: string, nextRole: InviteRole) {
    setError(null);
    setSuccess(null);
    setBusyUserId(userId);

    const result = await updateWorkspaceMemberRole({
      workspaceId,
      userId,
      role: nextRole,
    });
    setBusyUserId(null);

    if (result.error) {
      setError(result.error);
      return;
    }

    setSuccess("Permission updated.");
    onChanged();
  }

  async function handleRemove(userId: string) {
    setError(null);
    setSuccess(null);
    setBusyUserId(userId);

    const result = await removeWorkspaceMember({
      workspaceId,
      userId,
    });
    setBusyUserId(null);

    if (result.error) {
      setError(result.error);
      return;
    }

    const isSelf = userId === currentUserId;
    if (isSelf) {
      onClose();
      onChanged(true);
      return;
    }

    setSuccess("Member removed from workspace.");
    onChanged();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-950/15">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
        />

        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="share-modal-title"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                Share &ldquo;{workspace.name}&rdquo;
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {isOwner
                  ? "Invite registered NoteSpace users by email and choose their access level."
                  : "People with access to this shared workspace."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close share modal"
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

          {success && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm text-blue-800"
            >
              {success}
            </div>
          )}

          {/* Invite Form (Owner only) */}
          {isOwner && (
            <form onSubmit={handleInvite} className="mt-5 space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-[1fr_auto]">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter user's email..."
                  aria-label="User email to invite"
                  className="w-full rounded-xl border border-blue-100 bg-blue-50/30 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as InviteRole)}
                  aria-label="Permission level"
                  className="rounded-xl border border-blue-100 bg-blue-50/30 px-3 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/15"
                >
                  {INVITE_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  {selectedOption?.description}
                </p>
                <button
                  type="submit"
                  disabled={isInviting}
                  className="shrink-0 cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-blue-600/25 transition hover:from-sky-600 hover:via-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isInviting ? "Inviting..." : "Invite"}
                </button>
              </div>
            </form>
          )}

          {/* Permission Legend */}
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-blue-100 bg-blue-50/40 p-2.5 text-center">
            {INVITE_ROLE_OPTIONS.map((opt) => (
              <div key={opt.value} className="rounded-lg bg-white/80 px-2 py-1.5">
                <span className="inline-block rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                  {opt.shortCode}
                </span>
                <p className="mt-1 text-[11px] text-slate-500">
                  {opt.value === "read"
                    ? "View only"
                    : opt.value === "read_write"
                      ? "Create & edit"
                      : "Full CRUD"}
                </p>
              </div>
            ))}
          </div>

          {/* Members List */}
          <div className="mt-5">
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Members ({members.length})
            </p>

            <div className="max-h-60 space-y-2 overflow-y-auto pr-0.5">
              {members.map((member) => {
                const isMemberOwner = member.role === "owner";
                const isSelf = member.user_id === currentUserId;
                const labelName =
                  member.display_name || member.email.split("@")[0] || "User";
                const isBusy = busyUserId === member.user_id;

                return (
                  <div
                    key={member.user_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100/80 bg-white px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                        {labelName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {labelName}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-normal text-slate-400">
                              (you)
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {member.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isMemberOwner ? (
                        <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                          Owner
                        </span>
                      ) : isOwner ? (
                        <>
                          <select
                            value={member.role}
                            disabled={isBusy}
                            aria-label={`Change role for ${member.email}`}
                            onChange={(e) =>
                              handleRoleChange(
                                member.user_id,
                                e.target.value as InviteRole
                              )
                            }
                            className="rounded-lg border border-blue-100 bg-blue-50/40 px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 disabled:opacity-60"
                          >
                            {INVITE_ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.shortCode}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemove(member.user_id)}
                            className="cursor-pointer rounded-lg border border-red-100 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                          >
                            Remove
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700">
                            {formatRoleBadge(member.role)}
                          </span>
                          {isSelf && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRemove(member.user_id)}
                              className="cursor-pointer rounded-lg border border-red-100 px-2 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                            >
                              Leave
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
