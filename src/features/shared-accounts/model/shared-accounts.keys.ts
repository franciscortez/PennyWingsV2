export const sharedAccountKeys = {
  invites: (resourceType: string, resourceId: string) =>
    ['jointInvites', resourceType, resourceId] as const,
  members: (resourceType: string, resourceId: string) =>
    ['jointMembers', resourceType, resourceId] as const,
}
