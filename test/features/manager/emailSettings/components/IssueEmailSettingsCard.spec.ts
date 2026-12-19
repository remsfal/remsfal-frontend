import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { delay, http, HttpResponse } from 'msw';
import { server } from '../../../../mocks/server';
import IssueEmailSettingsCard from '@/features/manager/emailSettings/components/IssueEmailSettingsCard.vue';
import { useProjectStore } from '@/features/common/projects/stores/ProjectStore';
import { resetEmailSettings } from '../../../../mocks/handlers/email-settings.handlers';

const EMAILS_PATH = '/notification/v1/settings/issues/emails';
const ids = ['issueCreated', 'issueUpdated', 'issueAssigned'];

const useProjects = (projects: { id: string; name: string }[]) => {
  server.use(
    http.get('/api/v1/projects', () => {
      return HttpResponse.json({
        first: 0,
        size: projects.length,
        total: projects.length,
        projects,
      });
    }),
  );
};

// Waits until the card has finished loading (toggles or the "no project" hint are rendered).
const mountCard = async () => {
  const wrapper = mount(IssueEmailSettingsCard);
  await vi.waitFor(() => {
    expect(wrapper.text()).toMatch(/Legen Sie fest|E-Mail-Einstellungen sind verfügbar/);
  });
  return wrapper;
};

type CardWrapper = Awaited<ReturnType<typeof mountCard>>;

const toggle = (wrapper: CardWrapper, key: string) => wrapper.find(`#email-setting-${key}`);

const isChecked = (wrapper: CardWrapper, key: string) => {
  return (toggle(wrapper, key).element as HTMLInputElement).checked;
};

const createDeferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
};

describe('IssueEmailSettingsCard.vue', () => {
  beforeEach(() => {
    resetEmailSettings();
    useProjectStore().$reset();
    useProjects([{ id: 'proj-1', name: 'Musterhaus' }]);
  });

  it('associates each toggle with its description', async () => {
    const wrapper = await mountCard();

    ids.forEach((key) => {
      const descriptionId = `email-setting-${key}-description`;

      expect(toggle(wrapper, key).attributes('aria-describedby'))
        .toBe(descriptionId);
      expect(wrapper.get(`#${descriptionId}`).text()).not.toBe('');
    });

    wrapper.unmount();
  });

  it('renders the three toggles with the loaded values', async () => {
    server.use(
      http.get(EMAILS_PATH, () => {
        return HttpResponse.json({
          issueCreated: true,
          issueUpdated: false,
          issueAssigned: true,
        });
      }),
    );

    const wrapper = await mountCard();

    expect(wrapper.text()).toContain('E-Mail-Benachrichtigungen');
    expect(isChecked(wrapper, 'issueCreated')).toBe(true);
    expect(isChecked(wrapper, 'issueUpdated')).toBe(false);
    expect(isChecked(wrapper, 'issueAssigned')).toBe(true);
  });

  it('handles a rejected project list refresh', async () => {
    const refreshSpy = vi.spyOn(useProjectStore(), 'refreshProjectList')
      .mockRejectedValueOnce(new Error('Failed to load projects'));

    const errorSpy = vi.spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const wrapper = mount(IssueEmailSettingsCard);

    try {
      await vi.waitFor(() => {
        expect(wrapper.text()).toContain(
          'Die E-Mail-Einstellungen konnten nicht geladen werden.',
        );
      });
    } finally {
      wrapper.unmount();
      refreshSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it('does not show default settings when loading fails', async () => {
    const errorSpy = vi.spyOn(console, 'error')
      .mockImplementation(() => undefined);

    server.use(
      http.get(EMAILS_PATH, () => {
        return HttpResponse.json({}, { status: 500 });
      }),
    );

    const wrapper = mount(IssueEmailSettingsCard);

    try {
      await vi.waitFor(() => {
        expect(errorSpy).toHaveBeenCalledWith(
          'Failed to load email settings:',
          expect.anything(),
        );
      });

      expect(wrapper.text()).toContain(
        'Die E-Mail-Einstellungen konnten nicht geladen werden.',
      );
      ids.forEach((key) => {
        expect(toggle(wrapper, key).exists()).toBe(false);
      });
    } finally {
      wrapper.unmount();
      errorSpy.mockRestore();
    }
  });
  it('treats missing flags as enabled', async () => {
    server.use(http.get(EMAILS_PATH, () => HttpResponse.json({})));

    const wrapper = await mountCard();

    ids.forEach((key) => {
      expect(isChecked(wrapper, key)).toBe(true);
    });
  });

  it('sends a PATCH with only the changed flag', async () => {
    let receivedBody: unknown = null;
    server.use(
      http.patch(EMAILS_PATH, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json({
          issueCreated: true,
          issueUpdated: true,
          issueAssigned: false,
        });
      }),
    );

    const wrapper = await mountCard();
    await toggle(wrapper, 'issueAssigned').trigger('change');

    await vi.waitFor(() => {
      expect(receivedBody).toEqual({ issueAssigned: false });
    });
    await vi.waitFor(() => {
      expect(isChecked(wrapper, 'issueAssigned')).toBe(false);
    });
    expect(isChecked(wrapper, 'issueCreated')).toBe(true);
  });

  it('disables the toggle while saving', async () => {
    server.use(
      http.patch(EMAILS_PATH, async () => {
        await delay(200);
        return HttpResponse.json({
          issueCreated: true,
          issueUpdated: true,
          issueAssigned: false,
        });
      }),
    );

    const wrapper = await mountCard();
    await toggle(wrapper, 'issueAssigned').trigger('change');

    expect(toggle(wrapper, 'issueAssigned').attributes('disabled')).toBeDefined();
    expect(toggle(wrapper, 'issueCreated').attributes('disabled')).toBeUndefined();

    await vi.waitFor(() => {
      expect(toggle(wrapper, 'issueAssigned').attributes('disabled')).toBeUndefined();
    });
  });

  it('preserves both settings when PATCH responses arrive out of order', async () => {
    server.use(
      http.patch(EMAILS_PATH, async ({ request }) => {
        const body = await request.json();

        if (body && typeof body === 'object' && 'issueCreated' in body) {
          await delay(300);

          return HttpResponse.json({
            issueCreated: false,
            issueUpdated: true,
            issueAssigned: true,
          });
        }

        return HttpResponse.json({
          issueCreated: false,
          issueUpdated: true,
          issueAssigned: false,
        });
      }),
    );

    const wrapper = await mountCard();

    await toggle(wrapper, 'issueCreated').trigger('change');
    await toggle(wrapper, 'issueAssigned').trigger('change');

    await vi.waitFor(() => {
      expect(toggle(wrapper, 'issueCreated').attributes('disabled')).toBeUndefined();
      expect(toggle(wrapper, 'issueAssigned').attributes('disabled')).toBeUndefined();
    });

    expect(isChecked(wrapper, 'issueCreated')).toBe(false);
    expect(isChecked(wrapper, 'issueAssigned')).toBe(false);
    expect(isChecked(wrapper, 'issueUpdated')).toBe(true);
  });

  it('preserves optimistic values while another toggle is saving', async () => {
    server.use(
      http.patch(EMAILS_PATH, async ({ request }) => {
        const body = await request.json();

        if (body && typeof body === 'object' && 'issueCreated' in body) {
          await delay(500);

          return HttpResponse.json({
            issueCreated: false,
            issueUpdated: true,
            issueAssigned: false,
          });
        }

        return HttpResponse.json({
          issueCreated: true,
          issueUpdated: true,
          issueAssigned: false,
        });
      }),
    );

    const wrapper = await mountCard();

    await toggle(wrapper, 'issueCreated').trigger('change');
    await toggle(wrapper, 'issueAssigned').trigger('change');

    await vi.waitFor(() => {
      expect(toggle(wrapper, 'issueAssigned').attributes('disabled')).toBeUndefined();
    });

    expect(toggle(wrapper, 'issueCreated').attributes('disabled')).toBeDefined();
    expect(isChecked(wrapper, 'issueCreated')).toBe(false);
    expect(isChecked(wrapper, 'issueAssigned')).toBe(false);

    await vi.waitFor(() => {
      expect(toggle(wrapper, 'issueCreated').attributes('disabled')).toBeUndefined();
    });
  });
  
  it('preserves completed updates when a stale PATCH response arrives', async () => {
    const firstResponse = createDeferred();
    const secondResponse = createDeferred();
    let secondRequestReceived = false;

    server.use(
      http.patch(EMAILS_PATH, async ({ request }) => {
        const body = await request.json();

        if (body && typeof body === 'object' && 'issueCreated' in body) {
          await firstResponse.promise;
          return HttpResponse.json({
            issueCreated: false,
            issueUpdated: true,
            issueAssigned: false,
          });
        }

        secondRequestReceived = true;
        await secondResponse.promise;
        return HttpResponse.json({
          issueCreated: true,
          issueUpdated: true,
          issueAssigned: false,
        });
      }),
    );

    const wrapper = await mountCard();

    try {
      await toggle(wrapper, 'issueCreated').trigger('change');
      await toggle(wrapper, 'issueAssigned').trigger('change');

      await vi.waitFor(() => {
        expect(secondRequestReceived).toBe(true);
      });

      firstResponse.resolve();

      await vi.waitFor(() => {
        expect(toggle(wrapper, 'issueCreated').attributes('disabled'))
          .toBeUndefined();
      });

      secondResponse.resolve();

      await vi.waitFor(() => {
        expect(toggle(wrapper, 'issueAssigned').attributes('disabled'))
          .toBeUndefined();
      });

      expect(isChecked(wrapper, 'issueCreated')).toBe(false);
      expect(isChecked(wrapper, 'issueAssigned')).toBe(false);
      expect(isChecked(wrapper, 'issueUpdated')).toBe(true);
    } finally {
      firstResponse.resolve();
      secondResponse.resolve();
      wrapper.unmount();
    }
  });

  it('switches the toggle back when saving fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      server.use(
        http.patch(EMAILS_PATH, async () => {
          await delay(200);
          return HttpResponse.json({}, { status: 500 });
        }),
      );

      const wrapper = await mountCard();

      expect(isChecked(wrapper, 'issueAssigned')).toBe(true);

      await toggle(wrapper, 'issueAssigned').trigger('change');

      expect(isChecked(wrapper, 'issueAssigned')).toBe(false);
      expect(toggle(wrapper, 'issueAssigned').attributes('disabled')).toBeDefined();

      await vi.waitFor(() => {
        expect(isChecked(wrapper, 'issueAssigned')).toBe(true);
        expect(toggle(wrapper, 'issueAssigned').attributes('disabled')).toBeUndefined();
      });
    } finally {
      errorSpy.mockRestore();
    }
  });



  it('shows a hint and sends no request when the user has no project', async () => {
    useProjects([]);
    let emailRequests = 0;
    server.use(
      http.get(EMAILS_PATH, () => {
        emailRequests += 1;
        return HttpResponse.json({});
      }),
    );

    const wrapper = await mountCard();

    expect(wrapper.text()).toContain('E-Mail-Einstellungen sind verfügbar');
    expect(toggle(wrapper, 'issueCreated').exists()).toBe(false);
    expect(emailRequests).toBe(0);
  });
});