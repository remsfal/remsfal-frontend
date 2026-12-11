/** Image types the backend accepts for avatars. */
export const AVATAR_ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/**
 * Size limit: 10 MB (decimal).
 */
export const AVATAR_MAX_FILE_SIZE = 10_000_000;

/** Size shown in the hint and error texts, matching AVATAR_MAX_FILE_SIZE. */
export const AVATAR_MAX_FILE_SIZE_MB = 10;

export type AvatarFileError = 'unsupportedType' | 'tooLarge' | 'invalidImage' | 'uploadFailed';

/** Pre-checks a selected file before upload; returns the error or null if it may be uploaded. */
export function validateAvatarFile(file: File): AvatarFileError | null {
  if (!(AVATAR_ACCEPTED_TYPES as readonly string[]).includes(file.type)) return 'unsupportedType';
  if (file.size > AVATAR_MAX_FILE_SIZE) return 'tooLarge';
  return null;
}

/** Maps a failed upload response to the hint shown to the user. */
export function avatarUploadErrorFromStatus(status?: number): AvatarFileError {
  switch (status) {
    case 413:
      return 'tooLarge';
    case 415:
      return 'unsupportedType';
    case 400:
      return 'invalidImage';
    default:
      return 'uploadFailed';
  }
}
