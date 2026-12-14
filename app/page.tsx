import { Suspense } from "react";
import { redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import type {
  WorkspaceMemberWithProfile,
  WorkspaceRole,
} from "@/lib/workspace-permissions";

type HomeSearchParams = Promise<{
  workspace?: string;
  file?: string;
}>;

async function WorkspaceLoader({
  searchParams,
}: {
  searchParams: HomeSearchParams;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;

  const [{ data: profile }, { data: workspacesData }, { data: myMemberships }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("workspaces")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("workspace_members")
        .select("workspace_id, role")
        .eq("user_id", user.id),
    ]);

  const workspaces = workspacesData ?? [];
  const memberRolesByWorkspace: Record<string, WorkspaceRole> = {};
  for (const membership of myMemberships ?? []) {
    memberRolesByWorkspace[membership.workspace_id] = membership.role;
  }

  const activeWorkspace =
    workspaces.find((w) => w.id === params.workspace) ?? workspaces[0] ?? null;

  const activeRole: WorkspaceRole | null = activeWorkspace
    ? (memberRolesByWorkspace[activeWorkspace.id] ??
      (activeWorkspace.owner_id === user.id ? "owner" : null))
    : null;

  let folders: Tables<"folders">[] = [];
  let files: Tables<"files">[] = [];
  let activeMembers: WorkspaceMemberWithProfile[] = [];

  if (activeWorkspace) {
    const [foldersResult, filesResult, membersResult] = await Promise.all([
      supabase
        .from("folders")
        .select("*")
        .eq("workspace_id", activeWorkspace.id)
        .order("name", { ascending: true }),
      supabase
        .from("files")
        .select("*")
        .eq("workspace_id", activeWorkspace.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("workspace_members")
        .select("workspace_id, user_id, role, profiles(email, display_name)")
        .eq("workspace_id", activeWorkspace.id),
    ]);

    folders = foldersResult.data ?? [];
    files = filesResult.data ?? [];

    activeMembers = (membersResult.data ?? [])
      .map((row) => {
        const joinedProfile = Array.isArray(row.profiles)
          ? row.profiles[0]
          : row.profiles;
        return {
          workspace_id: row.workspace_id,
          user_id: row.user_id,
          role: row.role,
          email: joinedProfile?.email ?? "",
          display_name: joinedProfile?.display_name ?? null,
        };
      })
      .sort((a, b) => {
        if (a.role === "owner") return -1;
        if (b.role === "owner") return 1;
        return a.email.localeCompare(b.email);
      });
  }

  const displayName =
    profile?.display_name ?? user.email?.split("@")[0] ?? "User";

  return (
    <WorkspaceShell
      currentUserId={user.id}
      userEmail={user.email ?? ""}
      displayName={displayName}
      workspaces={workspaces}
      memberRolesByWorkspace={memberRolesByWorkspace}
      activeWorkspace={activeWorkspace}
      activeRole={activeRole}
      activeMembers={activeMembers}
      folders={folders}
      files={files}
      initialFileId={params.file ?? null}
    />
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: HomeSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-1 bg-gradient-to-br from-sky-50/60 via-white to-blue-50/70">
          <div className="hidden w-72 shrink-0 border-r border-blue-100 bg-white p-4 lg:block">
            <div className="h-9 w-36 animate-pulse rounded-xl bg-blue-50" />
            <div className="mt-6 h-14 animate-pulse rounded-xl bg-blue-50" />
            <div className="mt-6 space-y-2">
              <div className="h-8 animate-pulse rounded-lg bg-blue-50/70" />
              <div className="h-8 animate-pulse rounded-lg bg-blue-50/70" />
              <div className="h-8 animate-pulse rounded-lg bg-blue-50/70" />
            </div>
          </div>
          <div className="flex-1 p-8">
            <div className="mx-auto h-44 max-w-5xl animate-pulse rounded-2xl border border-blue-100 bg-white" />
          </div>
        </div>
      }
    >
      <WorkspaceLoader searchParams={searchParams} />
    </Suspense>
  );
}
