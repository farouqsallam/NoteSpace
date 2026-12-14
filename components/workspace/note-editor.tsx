"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { updateFile } from "@/app/workspace/actions";
import type { OnlineUser } from "@/hooks/use-workspace-realtime";
import type { Tables } from "@/lib/supabase/database.types";

type NoteEditorProps = {
  file: Tables<"files">;
  workspaceName: string;
  folderTrail: string[];
  canWrite: boolean;
  canDelete: boolean;
  isRealtimeConnected: boolean;
  collaboratorsOnNote: OnlineUser[];
  remoteFileHandlerRef: RefObject<((file: Tables<"files">) => void) | null>;
  onBackToOverview: () => void;
  onMoveFile: () => void;
  onDeleteFile: () => void;
  onSaved: () => void;
};

function extractText(content: Tables<"files">["content"]): string {
  if (
    content &&
    typeof content === "object" &&
    !Array.isArray(content) &&
    typeof content.text === "string"
  ) {
    return content.text;
  }
  return "";
}

export function NoteEditor({
  file,
  workspaceName,
  folderTrail,
  canWrite,
  canDelete,
  isRealtimeConnected,
  collaboratorsOnNote,
  remoteFileHandlerRef,
  onBackToOverview,
  onMoveFile,
  onDeleteFile,
  onSaved,
}: NoteEditorProps) {
  const [title, setTitle] = useState(file.title);
  const [text, setText] = useState(() => extractText(file.content));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveNotice, setLiveNotice] = useState(false);
  const [pendingRemoteFile, setPendingRemoteFile] =
    useState<Tables<"files"> | null>(null);

  const isDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const lastOwnSavedAtRef = useRef<string | null>(file.updated_at);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saveContent = useCallback(
    async (nextTitle: string, nextText: string) => {
      if (!canWrite) return;

      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      isSavingRef.current = true;
      setStatus("saving");
      setErrorMessage(null);

      const result = await updateFile({
        fileId: file.id,
        title: nextTitle,
        text: nextText,
      });

      isSavingRef.current = false;

      if (result.error) {
        setStatus("error");
        setErrorMessage(result.error);
        return;
      }

      if (result.data?.updated_at) {
        lastOwnSavedAtRef.current = result.data.updated_at;
      }
      isDirtyRef.current = false;
      setPendingRemoteFile(null);
      setStatus("saved");
      onSaved();
    },
    [canWrite, file.id, onSaved]
  );

  function scheduleAutosave(nextTitle: string, nextText: string) {
    if (!canWrite) return;
    isDirtyRef.current = true;
    setStatus("idle");

    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }

    autosaveTimerRef.current = setTimeout(() => {
      void saveContent(nextTitle, nextText);
    }, 700);
  }

  // Register live incoming-file handler on ref (called from Supabase Realtime WebSocket)
  useEffect(() => {
    remoteFileHandlerRef.current = (incomingFile: Tables<"files">) => {
      if (incomingFile.id !== file.id) return;

      // Ignore the Realtime echo of our own save
      if (
        incomingFile.updated_at &&
        incomingFile.updated_at === lastOwnSavedAtRef.current
      ) {
        return;
      }

      const incomingText = extractText(incomingFile.content);

      // If user has unsaved local edits right now, offer a one-click merge/apply
      if (isDirtyRef.current || isSavingRef.current) {
        setPendingRemoteFile(incomingFile);
        return;
      }

      lastOwnSavedAtRef.current = incomingFile.updated_at;
      setTitle(incomingFile.title);
      setText(incomingText);
      setPendingRemoteFile(null);
      setLiveNotice(true);

      if (liveNoticeTimerRef.current) {
        clearTimeout(liveNoticeTimerRef.current);
      }
      liveNoticeTimerRef.current = setTimeout(() => {
        setLiveNotice(false);
      }, 2500);
    };

    return () => {
      remoteFileHandlerRef.current = null;
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      if (liveNoticeTimerRef.current) clearTimeout(liveNoticeTimerRef.current);
    };
  }, [file.id, remoteFileHandlerRef]);

  function handleApplyPendingRemote() {
    if (!pendingRemoteFile) return;
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    isDirtyRef.current = false;
    lastOwnSavedAtRef.current = pendingRemoteFile.updated_at;
    setTitle(pendingRemoteFile.title);
    setText(extractText(pendingRemoteFile.content));
    setPendingRemoteFile(null);
    setStatus("idle");
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-8">
      {/* Breadcrumb + Live Status + Actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500"
        >
          <button
            type="button"
            onClick={onBackToOverview}
            className="cursor-pointer rounded-md bg-blue-50 px-2 py-1 text-blue-700 transition hover:bg-blue-100"
          >
            {workspaceName}
          </button>
          {folderTrail.map((folderName, idx) => (
            <span
              key={`${folderName}-${idx}`}
              className="flex items-center gap-1.5"
            >
              <span className="text-slate-300">/</span>
              <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-600">
                {folderName}
              </span>
            </span>
          ))}
          <span className="text-slate-300">/</span>
          <span className="text-slate-900">{title || "Untitled"}</span>
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          {/* Collaborators currently viewing this same note */}
          {collaboratorsOnNote.length > 0 && (
            <div
              className="flex items-center gap-1.5 rounded-full border border-blue-100 bg-white px-2.5 py-1"
              title={`Also viewing: ${collaboratorsOnNote
                .map((u) => u.displayName)
                .join(", ")}`}
            >
              <div className="flex -space-x-1.5">
                {collaboratorsOnNote.slice(0, 3).map((person) => (
                  <span
                    key={person.userId}
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-[10px] font-semibold text-white ring-2 ring-white"
                  >
                    {person.displayName.charAt(0).toUpperCase()}
                  </span>
                ))}
              </div>
              <span className="text-[11px] font-medium text-slate-600">
                {collaboratorsOnNote.length === 1
                  ? `${collaboratorsOnNote[0].displayName} viewing`
                  : `${collaboratorsOnNote.length} viewing`}
              </span>
            </div>
          )}

          {/* Live connection pill */}
          {isRealtimeConnected && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              {liveNotice ? "Updated live" : "Live"}
            </span>
          )}

          {!canWrite ? (
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              Read-only (r)
            </span>
          ) : (
            <>
              {status === "saving" && (
                <span className="text-xs font-medium text-slate-400">
                  Saving...
                </span>
              )}
              {status === "saved" && (
                <span className="text-xs font-medium text-blue-600">Saved</span>
              )}
              {status === "error" && errorMessage && (
                <span className="text-xs font-medium text-red-600">
                  {errorMessage}
                </span>
              )}
              <button
                type="button"
                onClick={onMoveFile}
                className="cursor-pointer rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
              >
                Move
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={onDeleteFile}
                  className="cursor-pointer rounded-xl border border-red-100 bg-white px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                >
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => void saveContent(title, text)}
                disabled={status === "saving"}
                className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-blue-600/25 transition hover:from-sky-600 hover:via-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Save note
              </button>
            </>
          )}
        </div>
      </div>

      {/* Conflict banner if remote update arrived mid-keystroke */}
      {pendingRemoteFile && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-800">
          <span>
            Another member just updated this note while you were typing.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyPendingRemote}
              className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700"
            >
              Load latest
            </button>
            <button
              type="button"
              onClick={() => setPendingRemoteFile(null)}
              className="cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-medium text-blue-700 hover:bg-blue-100"
            >
              Keep mine
            </button>
          </div>
        </div>
      )}

      {/* Note Canvas Card */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm shadow-blue-950/5">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-[linear-gradient(90deg,#06b6d4_0%,#2563eb_45%,#6366f1_75%,#ff5d87_100%)]"
        />

        <div className="flex flex-1 flex-col p-6 sm:p-8">
          <input
            type="text"
            value={title}
            readOnly={!canWrite}
            onChange={(e) => {
              if (!canWrite) return;
              const nextTitle = e.target.value;
              setTitle(nextTitle);
              scheduleAutosave(nextTitle, text);
            }}
            placeholder="Untitled note"
            className="w-full border-none bg-transparent text-2xl font-semibold tracking-tight text-slate-900 placeholder:text-slate-300 outline-none sm:text-3xl"
          />

          <div className="my-4 h-px w-full bg-blue-50" />

          <textarea
            value={text}
            readOnly={!canWrite}
            onChange={(e) => {
              if (!canWrite) return;
              const nextText = e.target.value;
              setText(nextText);
              scheduleAutosave(title, nextText);
            }}
            placeholder={
              canWrite
                ? "Start writing your note here... (autosaves automatically)"
                : "This note is empty."
            }
            className="min-h-[340px] w-full flex-1 resize-none border-none bg-transparent text-sm leading-7 text-slate-700 placeholder:text-slate-400 outline-none sm:text-base"
          />
        </div>
      </div>
    </div>
  );
}
