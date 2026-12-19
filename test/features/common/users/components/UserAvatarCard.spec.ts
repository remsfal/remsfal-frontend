import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import UserAvatarCard from '@/features/common/users/components/UserAvatarCard.vue';
import { userService, type UserJson } from '@/features/common/users/services/UserService';
import { useUserSessionStore } from '@/stores/UserSession';
import { AVATAR_MAX_FILE_SIZE } from '@/features/common/users/avatarFile';

const addMock = vi.fn();
vi.mock('openvue/usetoast', () => ({ useToast: () => ({ add: addMock }) }));

const user: UserJson = {
  id: 'user-123', firstName: 'Max', lastName: 'Mustermann', email: 'max@example.com' 
};
const storedUrl = '/api/v1/user/avatar?size=512';

const imageFile = (name = 'me.png', type = 'image/png', size = 2000) => {
  const file = new File(['img'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

async function selectFile(wrapper: VueWrapper, file: File) {
  const input = wrapper.find('input[type="file"]');
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
  await flushPromises();
}

const avatarImg = (wrapper: VueWrapper) => wrapper.find('[data-testid="user-avatar-image"]');
const saveButton = (wrapper: VueWrapper) => wrapper.find('[data-testid="avatar-save"]');

describe('UserAvatarCard', () => {
  let wrapper: VueWrapper;
  let store: ReturnType<typeof useUserSessionStore>;

  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
    wrapper = mount(UserAvatarCard, { attachTo: document.body });
    store = useUserSessionStore();
    store.user = { ...user };
    store.avatarVersion = 0;
  });

  afterEach(() => {
    wrapper.unmount();
    store.user = null;
  });

  async function withStoredPhoto() {
    await flushPromises();
    await avatarImg(wrapper).trigger('load');
  }

  test('shows only title, picture, upload button and a disabled save button', async () => {
    await flushPromises();
    expect(wrapper.text()).toContain('Profilbild');
    expect(wrapper.text()).toContain('Foto hochladen');
    expect(wrapper.text()).not.toContain('No file chosen');
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
  });

  test('shows who can see the picture, the allowed files and the square crop', async () => {
    await flushPromises();
    const text = wrapper.text();
    expect(text).toContain('Sichtbar für Personen, mit denen Sie in Projekten, Chats und Timelines zusammenarbeiten');
    expect(text).toContain('E-Mail-Benachrichtigungen');
    expect(wrapper.find('#avatar-file-hint').text()).toBe(
      'JPEG, PNG oder WebP, höchstens 10 MB. Andere Formate zeigt die Dateiauswahl nicht an. '
      + 'Das Bild wird mittig quadratisch zugeschnitten.',
    );
  });

  test('links the upload button to the file hint for screen readers', async () => {
    await flushPromises();
    const chooseButton = wrapper.find('[data-testid="avatar-upload"] button');
    expect(chooseButton.attributes('aria-describedby')).toBe('avatar-file-hint');
  });

  test('falls back to the initials when there is no stored photo (404)', async () => {
    await flushPromises();
    expect(avatarImg(wrapper).attributes('src')).toBe(storedUrl);

    await avatarImg(wrapper).trigger('error');

    expect(wrapper.find('[data-testid="user-avatar-initials"]').text()).toBe('MM');
    expect(wrapper.find('[data-testid="avatar-remove"]').exists()).toBe(false);
  });

  test('selecting a photo shows it and enables save, without uploading yet', async () => {
    const upload = vi.spyOn(userService, 'uploadAvatar');

    await selectFile(wrapper, imageFile());

    expect(avatarImg(wrapper).attributes('src')).toBe('blob:preview');
    expect(saveButton(wrapper).attributes('disabled')).toBeUndefined();
    expect(upload).not.toHaveBeenCalled();
  });

  test('rejects an unsupported type and keeps save disabled', async () => {
    await selectFile(wrapper, imageFile('logo.svg', 'image/svg+xml'));

    expect(wrapper.find('[data-testid="avatar-error"]').text()).toContain('Dateiformat wird nicht unterstützt');
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
  });

  test('rejects a file above the size limit and keeps save disabled', async () => {
    await selectFile(wrapper, imageFile('big.png', 'image/png', AVATAR_MAX_FILE_SIZE + 1));

    expect(wrapper.find('[data-testid="avatar-error"]').text()).toContain('höchstens 10 MB');
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
  });

  test('save uploads the photo, updates the session user and reloads the picture', async () => {
    const updated = { ...user, firstName: 'Maxi' };
    const upload = vi.spyOn(userService, 'uploadAvatar').mockResolvedValue(updated);
    const file = imageFile();
    await selectFile(wrapper, file);

    await saveButton(wrapper).trigger('click');
    await flushPromises();

    expect(upload).toHaveBeenCalledWith(file);
    expect(store.user).toEqual(updated);
    expect(store.avatarVersion).toBeGreaterThan(0);
    expect(avatarImg(wrapper).attributes('src')).toBe(`${storedUrl}&v=${store.avatarVersion}`);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
    expect(addMock).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }));
  });

  test.each([
    [413, 'höchstens 10 MB'],
    [415, 'Dateiformat wird nicht unterstützt'],
    [400, 'nicht als Bild gelesen werden'],
    [500, 'konnte nicht gespeichert werden'],
  ])('shows a specific error when the backend answers %s', async (status, message) => {
    vi.spyOn(userService, 'uploadAvatar').mockRejectedValue({ response: { status } });
    await selectFile(wrapper, imageFile());

    await saveButton(wrapper).trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="avatar-error"]').text()).toContain(message);
    // The selection stays, so the user can retry.
    expect(avatarImg(wrapper).attributes('src')).toBe('blob:preview');
    expect(saveButton(wrapper).attributes('disabled')).toBeUndefined();
    expect(store.avatarVersion).toBe(0);
  });

  test('offers removal only when a photo is stored', async () => {
    await withStoredPhoto();
    expect(wrapper.find('[data-testid="avatar-remove"]').exists()).toBe(true);
  });

  test('remove asks for confirmation before deleting the stored photo', async () => {
    const remove = vi.spyOn(userService, 'deleteAvatar').mockResolvedValue();
    await withStoredPhoto();

    await wrapper.find('[data-testid="avatar-remove"]').trigger('click');
    await flushPromises();

    expect(document.body.textContent).toContain('Profilbild entfernen?');
    expect(document.body.textContent).toContain('Andere sehen danach wieder Ihre Initialen.');
    expect(remove).not.toHaveBeenCalled();
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
  });

  test('cancelling the confirmation keeps the stored photo', async () => {
    const remove = vi.spyOn(userService, 'deleteAvatar').mockResolvedValue();
    await withStoredPhoto();
    await wrapper.find('[data-testid="avatar-remove"]').trigger('click');
    await flushPromises();

    (document.querySelector('[data-testid="avatar-remove-cancel"]') as HTMLElement).click();
    await flushPromises();

    expect(remove).not.toHaveBeenCalled();
    expect(avatarImg(wrapper).attributes('src')).toBe(storedUrl);
    expect(wrapper.find('[data-testid="avatar-remove"]').exists()).toBe(true);
  });

  test('confirming deletes the stored photo right away', async () => {
    const remove = vi.spyOn(userService, 'deleteAvatar').mockResolvedValue();
    await withStoredPhoto();
    await wrapper.find('[data-testid="avatar-remove"]').trigger('click');
    await flushPromises();

    (document.querySelector('[data-testid="avatar-remove-confirm"]') as HTMLElement).click();
    await flushPromises();

    expect(remove).toHaveBeenCalledOnce();
    expect(store.avatarVersion).toBeGreaterThan(0);
    expect(wrapper.find('[data-testid="avatar-remove"]').exists()).toBe(false);
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
    expect(addMock).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }));
  });

  test('shows the error as plain text, like the form validation messages', async () => {
    await selectFile(wrapper, imageFile('logo.svg', 'image/svg+xml'));

    expect(wrapper.findComponent({ name: 'Message' }).props('variant')).toBe('simple');
  });

  test('offers removal right after selecting a photo, which discards the selection', async () => {
    const remove = vi.spyOn(userService, 'deleteAvatar').mockResolvedValue();
    await flushPromises();
    await avatarImg(wrapper).trigger('error');
    await selectFile(wrapper, imageFile());

    await wrapper.find('[data-testid="avatar-remove"]').trigger('click');

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    expect(wrapper.find('[data-testid="user-avatar-initials"]').text()).toBe('MM');
    expect(wrapper.find('[data-testid="avatar-remove"]').exists()).toBe(false);
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
    expect(remove).not.toHaveBeenCalled();
  });

  test('removing a new selection goes back to the stored photo, which can then be removed', async () => {
    await withStoredPhoto();
    await selectFile(wrapper, imageFile());

    await wrapper.find('[data-testid="avatar-remove"]').trigger('click');

    expect(avatarImg(wrapper).attributes('src')).toBe(storedUrl);
    expect(wrapper.find('[data-testid="avatar-remove"]').exists()).toBe(true);
    expect(saveButton(wrapper).attributes('disabled')).toBeDefined();
  });
});
