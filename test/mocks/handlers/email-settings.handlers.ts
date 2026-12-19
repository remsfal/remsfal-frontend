import { http, HttpResponse } from 'msw';
import type { EmailSettingsWritableJson } from '@/features/manager/emailSettings/services/EmailSettingsService';

const defaultEmailSettings = {
  userId: '11111111-1111-1111-1111-111111111111',
  issueCreated: true,
  issueUpdated: true,
  issueAssigned: true,
  issueMessageCreated: true,
};

let emailSettings = { ...defaultEmailSettings };

export function resetEmailSettings() {
  emailSettings = { ...defaultEmailSettings };
}

export const emailSettingsHandlers = [
  // GET email settings
  http.get('/notification/v1/settings/issues/emails', () => {
    return HttpResponse.json(emailSettings);
  }),

  // PATCH email settings: only the sent flags are changed
  http.patch('/notification/v1/settings/issues/emails', async ({ request }) => {
    const changes = await request.json() as EmailSettingsWritableJson;
    emailSettings = { ...emailSettings, ...changes };
    return HttpResponse.json(emailSettings);
  }),
];