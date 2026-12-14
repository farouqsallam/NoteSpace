"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type OnlineUser = {
  userId: string;
  displayName: string;
  email: string;
  fileId: string | null;
};

type PresencePayload = {
  user_id?: string;
  display_name?: string;
  email?: string;
  file_id?: string | null;
};

type UseWorkspaceRealtimeOptions = {
  userId: string;
  displayName: string;
  userEmail: string;
  activeWorkspaceId: string | null;
  activeFileId: string | null;
  onFileUpdated?: (file: Tables<"files">) => void;
  onActiveFileDeleted?: () => void;
  onActiveWorkspaceLost?: () => void;
};

export function useWorkspaceRealtime({
  userId,
  displayName,
  userEmail,
  activeWorkspaceId,
  activeFileId,
  onFileUpdated,
  onActiveFileDeleted,
  onActiveWorkspaceLost,
}: UseWorkspaceRealtimeOptions) {
  const router = useRouter();
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);

  const workspaceChannelRef = useRef<RealtimeChannel | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeFileIdRef = useRef(activeFileId);
  const onFileUpdatedRef = useRef(onFileUpdated);
  const onActiveFileDeletedRef = useRef(onActiveFileDeleted);
  const onActiveWorkspaceLostRef = useRef(onActiveWorkspaceLost);

  useEffect(() => {
    activeFileIdRef.current = activeFileId;
    onFileUpdatedRef.current = onFileUpdated;
    onActiveFileDeletedRef.current = onActiveFileDeleted;
    onActiveWorkspaceLostRef.current = onActiveWorkspaceLost;
  });

  // Update presence metadata when switching notes without reconnecting the channel
  useEffect(() => {
    const channel = workspaceChannelRef.current;
    if (!channel || !isConnected) return;

    void channel.track({
      user_id: userId,
      display_name: displayName,
      email: userEmail,
      file_id: activeFileId,
    });
  }, [activeFileId, displayName, isConnected, userEmail, userId]);

  useEffect(() => {
    let isCancelled = false;
    const supabase = createClient();
    const channels: RealtimeChannel[] = [];

    function scheduleRefresh() {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      refreshTimerRef.current = setTimeout(() => {
        if (!isCancelled) {
          router.refresh();
        }
      }, 200);
    }

    const {
      data: { subscription: authSubscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }
    });

    async function setupChannels() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (isCancelled) return;

      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }

      // Channel 1: User-level changes (invites, role updates, workspace renames/deletes)
      const userChannel = supabase
        .channel(`user-workspaces:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "workspace_members",
          },
          (payload) => {
            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as Partial<
                Tables<"workspace_members">
              >;
              if (
                oldRow.user_id === userId &&
                oldRow.workspace_id === activeWorkspaceId
              ) {
                onActiveWorkspaceLostRef.current?.();
              }
            }
            scheduleRefresh();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "workspaces",
          },
          (payload) => {
            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as Partial<Tables<"workspaces">>;
              if (oldRow.id === activeWorkspaceId) {
                onActiveWorkspaceLostRef.current?.();
              }
            }
            scheduleRefresh();
          }
        )
        .subscribe();

      channels.push(userChannel);

      if (!activeWorkspaceId) {
        return;
      }

      // Channel 2: Active workspace live folders, files, and online presence
      const workspaceChannel = supabase
        .channel(`workspace:${activeWorkspaceId}`, {
          config: {
            presence: {
              key: userId,
            },
          },
        })
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "folders",
            filter: `workspace_id=eq.${activeWorkspaceId}`,
          },
          () => {
            scheduleRefresh();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "folders",
            filter: `workspace_id=eq.${activeWorkspaceId}`,
          },
          () => {
            scheduleRefresh();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "folders",
          },
          (payload) => {
            const oldRow = payload.old as Partial<Tables<"folders">>;
            if (
              !oldRow.workspace_id ||
              oldRow.workspace_id === activeWorkspaceId
            ) {
              scheduleRefresh();
            }
          }
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "files",
            filter: `workspace_id=eq.${activeWorkspaceId}`,
          },
          () => {
            scheduleRefresh();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "files",
            filter: `workspace_id=eq.${activeWorkspaceId}`,
          },
          (payload) => {
            const updatedFile = payload.new as Tables<"files">;
            onFileUpdatedRef.current?.(updatedFile);
            scheduleRefresh();
          }
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "files",
          },
          (payload) => {
            const oldRow = payload.old as Partial<Tables<"files">>;
            if (oldRow.id && oldRow.id === activeFileIdRef.current) {
              onActiveFileDeletedRef.current?.();
            }
            if (
              !oldRow.workspace_id ||
              oldRow.workspace_id === activeWorkspaceId
            ) {
              scheduleRefresh();
            }
          }
        )
        .on("presence", { event: "sync" }, () => {
          const state = workspaceChannel.presenceState<PresencePayload>();
          const byUserId = new Map<string, OnlineUser>();

          for (const presences of Object.values(state)) {
            for (const entry of presences) {
              if (!entry.user_id) continue;
              byUserId.set(entry.user_id, {
                userId: entry.user_id,
                displayName:
                  entry.display_name ||
                  entry.email?.split("@")[0] ||
                  "Collaborator",
                email: entry.email ?? "",
                fileId: entry.file_id ?? null,
              });
            }
          }

          setOnlineUsers(Array.from(byUserId.values()));
        })
        .subscribe(async (status) => {
          if (isCancelled) return;

          if (status === "SUBSCRIBED") {
            setIsConnected(true);
            await workspaceChannel.track({
              user_id: userId,
              display_name: displayName,
              email: userEmail,
              file_id: activeFileIdRef.current,
            });
          } else if (
            status === "CLOSED" ||
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT"
          ) {
            setIsConnected(false);
          }
        });

      workspaceChannelRef.current = workspaceChannel;
      channels.push(workspaceChannel);
    }

    void setupChannels();

    return () => {
      isCancelled = true;
      workspaceChannelRef.current = null;
      setIsConnected(false);
      setOnlineUsers([]);
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      authSubscription.unsubscribe();
      for (const ch of channels) {
        void supabase.removeChannel(ch);
      }
    };
  }, [activeWorkspaceId, displayName, router, userEmail, userId]);

  return { isConnected, onlineUsers };
}
