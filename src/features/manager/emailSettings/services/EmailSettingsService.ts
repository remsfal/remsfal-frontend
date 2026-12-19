import { apiClient, type ApiComponents, type Readable, type Writable } from '@/services/ApiClient';

export type EmailSettingsJson = Readable<ApiComponents['schemas']['EmailSettingsJson']>;
export type EmailSettingsWritableJson = Writable<ApiComponents['schemas']['EmailSettingsJson']>;

const EMAIL_SETTINGS_PATH = '/notification/v1/settings/issues/emails';

class EmailSettingsService {
  async getEmailSettings(): Promise<EmailSettingsJson> {
    return await apiClient.get(EMAIL_SETTINGS_PATH) as EmailSettingsJson;
  }

  async updateEmailSettings(settings: EmailSettingsWritableJson): Promise<EmailSettingsJson> {
    return await apiClient.patch(
      EMAIL_SETTINGS_PATH,
      settings,
    ) as EmailSettingsJson;
  }
}

export const emailSettingsService: EmailSettingsService = new EmailSettingsService();