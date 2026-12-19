import { apiClient, type ApiComponents, type Readable, type Writable } from '@/services/ApiClient';

export type UserJson = Readable<ApiComponents['schemas']['UserJson']>;
export type AddressJson = Readable<ApiComponents['schemas']['AddressJson']>;
export type UserUpdateRequest = Writable<ApiComponents['schemas']['UserJson']>;

// in px
export type AvatarSize = 64 | 128 | 512;

export default class UserService {

  getOwnAvatarUrl(size: AvatarSize, version?: number): string {
    const url = `/api/v1/user/avatar?size=${size}`;
    return version ? `${url}&v=${version}` : url;
  }

  // Upload or replace the own avatar; returns the updated user
  async uploadAvatar(file: File): Promise<UserJson> {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.put('/api/v1/user/avatar', formData, { config: { suppressErrorToast: true } });
  }

  // Remove the own avatar
  async deleteAvatar(): Promise<void> {
    await apiClient.delete('/api/v1/user/avatar');
  }

  // Get current user data
  async getUser(): Promise<UserJson> {
    return apiClient.get('/api/v1/user');
  }

  // Update user
  async updateUser(updatedUser: UserUpdateRequest): Promise<UserJson> {
    return apiClient.patch('/api/v1/user', updatedUser);
  }

  // Update address
  async updateAddress(updatedAddress: AddressJson): Promise<UserJson> {
    return apiClient.patch('/api/v1/user', { address: updatedAddress });
  }

  // Delete user
  async deleteUser(): Promise<void> {
    await apiClient.delete('/api/v1/user');
  }
}

export const userService = new UserService();
