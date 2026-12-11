import { apiClient, type ApiComponents, type Readable, type Writable } from '@/services/ApiClient';

export type EmailSettingsJson = Readable<ApiComponents['schemas']['EmailSettingsJson']>;
export type EmailSettingsWritableJson = Writable<ApiComponents['schemas']['EmailSettingsJson']>;

class EmailSettingsService {

  async getEmailSettings(): Promise<EmailSettingsJson> {
    return await apiClient.get('/notification/v1/settings/issues/emails') as EmailSettingsJson;
  }

  async updateEmailSettings(settings: EmailSettingsWritableJson): Promise<EmailSettingsJson> {
    return await apiClient.patch(
      '/notification/v1/settings/issues/emails',
      settings,
    ) as EmailSettingsJson;
  }
}

export const emailSettingsService: EmailSettingsService = new EmailSettingsService();