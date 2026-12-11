import { describe, it, expect, beforeEach } from 'vitest';import { http, HttpResponse } from 'msw';
import { server } from '../../../../mocks/server';
import { emailSettingsService } from '@/features/manager/emailSettings/services/EmailSettingsService';
import { resetEmailSettings } from '../../../../mocks/handlers/email-settings.handlers';

describe('EmailSettingsService', () => {
  beforeEach(() => {
    resetEmailSettings();
  });

  it('should fetch the email settings from the API', async () => {
    const data = await emailSettingsService.getEmailSettings();

    expect(data.issueCreated).toBe(true);
    expect(data.issueUpdated).toBe(true);
    expect(data.issueAssigned).toBe(true);
  });

  it('should send only the provided flag when updating', async () => {
    let receivedBody: unknown = null;
    server.use(
      http.patch('/notification/v1/settings/issues/emails', async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({
          issueCreated: true, issueUpdated: true, issueAssigned: false 
        });
      }),
    );

    const data = await emailSettingsService.updateEmailSettings({ issueAssigned: false });

    expect(receivedBody).toEqual({ issueAssigned: false });
    expect(data.issueAssigned).toBe(false);
    expect(data.issueCreated).toBe(true);
  });

  it('should merge only the sent flags in the default mock handler', async () => {
    const data = await emailSettingsService.updateEmailSettings({ issueUpdated: false });

    expect(data.issueUpdated).toBe(false);
    expect(data.issueCreated).toBe(true);
    expect(data.issueAssigned).toBe(true);
  });

  it('should preserve previous changes across multiple updates', async () => {
    await emailSettingsService.updateEmailSettings({ issueCreated: false });

    const data = await emailSettingsService.updateEmailSettings({issueAssigned: false,});

    expect(data.issueCreated).toBe(false);
    expect(data.issueAssigned).toBe(false);
    expect(data.issueUpdated).toBe(true);

    const stored = await emailSettingsService.getEmailSettings();

    expect(stored.issueCreated).toBe(false);
    expect(stored.issueAssigned).toBe(false);
    expect(stored.issueUpdated).toBe(true);
  });
});