import { describe, test, expect } from 'vitest';
import {AVATAR_MAX_FILE_SIZE,
  avatarUploadErrorFromStatus,
  validateAvatarFile,} from '@/features/common/users/avatarFile';

const fileOf = (type: string, size = 1000) => {
  const file = new File(['x'], 'photo', { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('validateAvatarFile', () => {
  test.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (type) => {
    expect(validateAvatarFile(fileOf(type))).toBeNull();
  });

  test.each(['image/svg+xml', 'image/gif', 'application/pdf', ''])('rejects %s', (type) => {
    expect(validateAvatarFile(fileOf(type))).toBe('unsupportedType');
  });

  test('accepts a file exactly at the limit', () => {
    expect(validateAvatarFile(fileOf('image/png', AVATAR_MAX_FILE_SIZE))).toBeNull();
  });

  test('rejects a file above the limit', () => {
    expect(validateAvatarFile(fileOf('image/png', AVATAR_MAX_FILE_SIZE + 1))).toBe('tooLarge');
  });
});

describe('avatarUploadErrorFromStatus', () => {
  test.each([
    [413, 'tooLarge'],
    [415, 'unsupportedType'],
    [400, 'invalidImage'],
    [500, 'uploadFailed'],
    [undefined, 'uploadFailed'],
  ])('%s → %s', (status, expected) => {
    expect(avatarUploadErrorFromStatus(status)).toBe(expected);
  });
});
