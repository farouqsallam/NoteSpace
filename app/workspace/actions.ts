"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Tables, TablesUpdate } from "@/lib/supabase/database.types";
import type { InviteRole } from "@/lib/workspace-permissions";

type ActionResult<T = null> = {
  data?: T;
  error?: string;
};

/* ============================
 * WORKSPACES
 * ============================ */

export async function createWorkspace(
  name: string
): Promise<ActionResult<Tables<"workspaces">>> {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return { error: "Please enter a workspace name." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to create a workspace." };
  }

  const { data, error } = await supabase
    .from("workspaces")
    .insert({
      name: trimmedName,
      owner_id: user.id,
    })
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return { data };
}

export async function updateWorkspace(input: {
  workspaceId: string;
  name: string;
}): Promise<ActionResult<Tables<"workspaces">>> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { error: "Please enter a workspace name." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to update a workspace." };
  }

  const { data, error } = await supabase
    .from("workspaces")
    .update({ name: trimmedName })
    .eq("id", input.workspaceId)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return { data };
}

export async function deleteWorkspace(
  workspaceId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to delete a workspace." };
  }

  const { error } = await supabase
    .from("workspaces")
    .delete()
    .eq("id", workspaceId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return {};
}

/* ============================
 * FOLDERS (Create, Update, Delete)
 * ============================ */

export async function createFolder(input: {
  workspaceId: string;
  name: string;
  parentFolderId?: string | null;
}): Promise<ActionResult<Tables<"folders">>> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { error: "Please enter a folder name." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to create a folder." };
  }

  const { data, error } = await supabase
    .from("folders")
    .insert({
      workspace_id: input.workspaceId,
      name: trimmedName,
      parent_folder_id: input.parentFolderId ?? null,
    })
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return { data };
}

export async function updateFolder(input: {
  folderId: string;
  name: string;
  parentFolderId?: string | null;
}): Promise<ActionResult<Tables<"folders">>> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { error: "Please enter a folder name." };
  }

  if (input.parentFolderId === input.folderId) {
    return { error: "A folder cannot be moved inside itself." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to update a folder." };
  }

  // Prevent moving a folder inside one of its own descendants (cycle check)
  if (input.parentFolderId) {
    let cursor: string | null = input.parentFolderId;
    const visited = new Set<string>();
    while (cursor) {
      if (cursor === input.folderId) {
        return {
          error: "A folder cannot be moved inside one of its subfolders.",
        };
      }
      if (visited.has(cursor)) break;
      visited.add(cursor);

      const {
        data: parentRow,
      }: { data: { parent_folder_id: string | null } | null } = await supabase
        .from("folders")
        .select("parent_folder_id")
        .eq("id", cursor)
        .maybeSingle();

      cursor = parentRow?.parent_folder_id ?? null;
    }
  }

  const updates: TablesUpdate<"folders"> = {
    name: trimmedName,
  };

  if (input.parentFolderId !== undefined) {
    updates.parent_folder_id = input.parentFolderId;
  }

  const { data, error } = await supabase
    .from("folders")
    .update(updates)
    .eq("id", input.folderId)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return { data };
}

export async function deleteFolder(folderId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to delete a folder." };
  }

  const { error } = await supabase.from("folders").delete().eq("id", folderId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return {};
}

/* ============================
 * FILES (Create, Update, Delete)
 * ============================ */

export async function createFile(input: {
  workspaceId: string;
  title: string;
  folderId?: string | null;
}): Promise<ActionResult<Tables<"files">>> {
  const trimmedTitle = input.title.trim() || "Untitled";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to create a file." };
  }

  const { data, error } = await supabase
    .from("files")
    .insert({
      workspace_id: input.workspaceId,
      title: trimmedTitle,
      folder_id: input.folderId ?? null,
      content: { text: "" },
    })
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return { data };
}

export async function updateFile(input: {
  fileId: string;
  title?: string;
  text?: string;
  folderId?: string | null;
}): Promise<ActionResult<Tables<"files">>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to update a file." };
  }

  const updates: TablesUpdate<"files"> = {
    updated_at: new Date().toISOString(),
  };

  if (input.title !== undefined) {
    updates.title = input.title.trim() || "Untitled";
  }

  if (input.text !== undefined) {
    updates.content = { text: input.text };
  }

  if (input.folderId !== undefined) {
    updates.folder_id = input.folderId;
  }

  const { data, error } = await supabase
    .from("files")
    .update(updates)
    .eq("id", input.fileId)
    .select()
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return { data };
}

export async function deleteFile(fileId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to delete a file." };
  }

  const { error } = await supabase.from("files").delete().eq("id", fileId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return {};
}

/* ============================
 * WORKSPACE SHARING / MEMBERS
 * ============================ */

export async function inviteWorkspaceMember(input: {
  workspaceId: string;
  email: string;
  role: InviteRole;
}): Promise<ActionResult> {
  const trimmedEmail = input.email.trim();
  if (!trimmedEmail) {
    return { error: "Please enter an email address." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to invite members." };
  }

  const { error } = await supabase.rpc("invite_workspace_member", {
    p_workspace_id: input.workspaceId,
    p_email: trimmedEmail,
    p_role: input.role,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return {};
}

export async function updateWorkspaceMemberRole(input: {
  workspaceId: string;
  userId: string;
  role: InviteRole;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to update permissions." };
  }

  const { error } = await supabase
    .from("workspace_members")
    .update({ role: input.role })
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return {};
}

export async function removeWorkspaceMember(input: {
  workspaceId: string;
  userId: string;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You must be signed in to remove members." };
  }

  const { error } = await supabase
    .from("workspace_members")
    .delete()
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/");
  return {};
}
