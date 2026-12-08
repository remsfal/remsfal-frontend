import { describe, test, expect, vi, afterEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import UserService from '@/features/common/users/services/UserService';
import { apiClient } from '@/services/ApiClient';
import { server } from '../../../../mocks/server';

describe('UserService with MSW', () => {
  const userService = new UserService();

  test('getUser returns user data', async () => {
    const user = await userService.getUser();
    expect(user).toEqual({
      id: 'user-123',
      name: 'John Doe',
      email: 'john@example.com',
    });
  });
  
  test('updateUser returns updated user', async () => {
    const updatedUser = await userService.updateUser({...( { name: 'Jane' } as Parameters<typeof userService.updateUser>[0] )});
    expect(updatedUser).toMatchObject({
      id: 'user-123',
      name: 'Jane',
    });
  });
  

  test('deleteUser succeeds', async () => {
    await expect(userService.deleteUser()).resolves.toBeUndefined();
  });

});

describe('UserService avatar', () => {
  const userService = new UserService();

  test('getOwnAvatarUrl builds the own image URL for the given size, without a user id', () => {
    expect(userService.getOwnAvatarUrl(128)).toBe('/api/v1/user/avatar?size=128');
  });

  test('getOwnAvatarUrl appends the version to bust the browser cache', () => {
    expect(userService.getOwnAvatarUrl(64, 42)).toBe('/api/v1/user/avatar?size=64&v=42');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('uploadAvatar sends the file as multipart field "file" without the generic error toast', async () => {
    const put = vi.spyOn(apiClient, 'put');
    const file = new File(['img'], 'me.png', { type: 'image/png' });

    await expect(userService.uploadAvatar(file)).resolves.toMatchObject({ id: 'user-123' });

    const [path, body, options] = put.mock.calls[0]!;
    expect(path).toBe('/api/v1/user/avatar');
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get('file')).toBe(file);
    expect(options).toEqual({ config: { suppressErrorToast: true } });
  });

  test('uploadAvatar rejects with the response status on 413', async () => {
    server.use(http.put('/api/v1/user/avatar', () => new HttpResponse(null, { status: 413 })));
    const file = new File(['img'], 'big.png', { type: 'image/png' });

    await expect(userService.uploadAvatar(file)).rejects.toMatchObject({ response: { status: 413 } });
  });

  test('deleteAvatar succeeds', async () => {
    await expect(userService.deleteAvatar()).resolves.toBeUndefined();
  });
});
