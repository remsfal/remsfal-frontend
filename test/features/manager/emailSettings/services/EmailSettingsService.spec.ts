import { describe, it, expect, beforeEach } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../../../mocks/server';
import { emailSettingsService } from '@/features/manager/emailSettings/services/EmailSettingsService';
import { resetEmailSettings } from '../../../../mocks/handlers/email-settings.handlers';

const EMAILS_PATH = '/notification/v1/settings/issues/emails';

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
      http.patch(EMAILS_PATH, async ({ request }) => {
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


  it('should merge sent flags and preserve previous changes', async () => {
    const first = await emailSettingsService.updateEmailSettings({issueUpdated: false,});

    expect(first.issueUpdated).toBe(false);
    expect(first.issueCreated).toBe(true);
    expect(first.issueAssigned).toBe(true);

    const second = await emailSettingsService.updateEmailSettings({issueCreated: false,});

    expect(second.issueCreated).toBe(false);
    expect(second.issueUpdated).toBe(false);
    expect(second.issueAssigned).toBe(true);

    const third = await emailSettingsService.updateEmailSettings({issueAssigned: false,});

    expect(third.issueCreated).toBe(false);
    expect(third.issueUpdated).toBe(false);
    expect(third.issueAssigned).toBe(false);

    const stored = await emailSettingsService.getEmailSettings();

    expect(stored.issueCreated).toBe(false);
    expect(stored.issueUpdated).toBe(false);
    expect(stored.issueAssigned).toBe(false);
  });

  it('should propagate a failed GET request', async () => {
    server.use(
      http.get(EMAILS_PATH, () => {
        return HttpResponse.json({}, { status: 500 });
      }),
    );

    await expect(emailSettingsService.getEmailSettings())
      .rejects.toBeDefined();
  });

  it('should propagate a failed PATCH request', async () => {
    server.use(
      http.patch(EMAILS_PATH, () => {
        return HttpResponse.json({}, { status: 500 });
      }),
    );

    await expect(emailSettingsService.updateEmailSettings({issueAssigned: false,})).rejects.toBeDefined();
  });
});