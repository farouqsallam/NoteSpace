import type { Enums } from "@/lib/supabase/database.types";

export type WorkspaceRole = Enums<"workspace_role">;
export type InviteRole = Exclude<WorkspaceRole, "owner">;

export type WorkspaceMemberWithProfile = {
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  email: string;
  display_name: string | null;
};

export const INVITE_ROLE_OPTIONS: {
  value: InviteRole;
  shortCode: string;
  label: string;
  description: string;
}[] = [
  {
    value: "read",
    shortCode: "r",
    label: "Read only (r)",
    description: "Can view folders and read notes",
  },
  {
    value: "read_write",
    shortCode: "r_w",
    label: "Read & Write (r_w)",
    description: "Can view, create, and edit folders and notes",
  },
  {
    value: "read_write_delete",
    shortCode: "r_w_d",
    label: "Read, Write & Delete (r_w_d)",
    description: "Can view, create, edit, and delete folders and notes",
  },
];

export function formatRoleBadge(role: WorkspaceRole): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "read_write_delete":
      return "r_w_d";
    case "read_write":
      return "r_w";
    case "read":
      return "r";
  }
}

export function formatRoleLabel(role: WorkspaceRole): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "read_write_delete":
      return "Read, Write & Delete (r_w_d)";
    case "read_write":
      return "Read & Write (r_w)";
    case "read":
      return "Read only (r)";
  }
}

export function canWriteWorkspace(role: WorkspaceRole | null): boolean {
  return (
    role === "owner" || role === "read_write_delete" || role === "read_write"
  );
}

export function canDeleteInWorkspace(role: WorkspaceRole | null): boolean {
  return role === "owner" || role === "read_write_delete";
}

export function isWorkspaceOwner(role: WorkspaceRole | null): boolean {
  return role === "owner";
}
