/**
 * GR Studios AI Music Portal — Authoritative Account Ownership & Permission System
 * Enforces ownership checks strictly using authenticated user UID vs authoritative record ownerUid.
 */

export interface AuthenticatedUser {
  uid: string;
  email?: string | null;
  isAdmin?: boolean;
  isFounder?: boolean;
}

export interface ContentRecord {
  id?: string;
  ownerUid?: string;
  userId?: string;
  artistId?: string;
  [key: string]: any;
}

/**
 * Shared Authoritative Ownership Check:
 * isOwner = authenticatedUser != null && authenticatedUser.uid === content.ownerUid
 * Supports fallback to content.userId when legacy schema stored uploader UID in userId.
 * Administrator / Founder privilege allows override for moderation.
 */
export function isContentOwner(
  user: AuthenticatedUser | null | undefined,
  content: ContentRecord | null | undefined,
  isAdminOrFounder: boolean = false
): boolean {
  if (!user || !user.uid) return false;
  if (!content) return false;

  const contentOwnerUid = content.ownerUid || content.userId;

  // Direct authoritative user ownership check
  if (contentOwnerUid && contentOwnerUid === user.uid) {
    return true;
  }

  // If artistId matches user's UID (unless legacy generic artistId 'zphris')
  if (content.artistId && content.artistId === user.uid) {
    return true;
  }

  // Administrative or Founder privilege override
  if (isAdminOrFounder || user.isAdmin || user.isFounder) {
    return true;
  }

  return false;
}

/**
 * Profile Account Ownership Check:
 * Validates whether the currently logged-in user is the account holder of the profile.
 */
export function isProfileOwner(
  currentUser: AuthenticatedUser | null | undefined,
  profileUserId: string | null | undefined,
  isAdminOrFounder: boolean = false
): boolean {
  if (!currentUser || !currentUser.uid || !profileUserId) return false;
  if (currentUser.uid === profileUserId) return true;
  if (isAdminOrFounder || currentUser.isAdmin || currentUser.isFounder) return true;
  return false;
}
