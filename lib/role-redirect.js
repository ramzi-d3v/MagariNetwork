/**
 * Returns the default landing route for an authenticated user based on their role.
 */
export function getRoleHomePath(profile) {
  if (profile?.isAdmin || profile?.role === "admin" || profile?.role === "super_admin") {
    return "/admin"
  }
  if (
    profile &&
    profile.isActive !== false &&
    profile.status !== "suspended" &&
    profile.status !== "blocked" &&
    (profile.role === "partner" || profile.roles?.includes("partner"))
  ) {
    return "/partner"
  }
  return "/account"
}
