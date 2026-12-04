export {
  createRole,
  deleteRole,
  duplicateRole,
  fetchPermissions,
  fetchRoles,
  normalizeRole,
  updateRole,
} from "./api/role-api";
export { frenchList, summarizeRole } from "./model/summary";
export type { NewRoleInput, PermissionOption, Role, RoleDto, RoleSummary, RoleUpdateInput } from "./model/types";
