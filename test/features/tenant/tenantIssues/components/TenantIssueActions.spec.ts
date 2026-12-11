import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import Button from 'primevue/button';
import Select from 'primevue/select';
import BaseDialog from '@/components/BaseDialog.vue';
import TenantIssueActions from '@/features/tenant/tenantIssues/components/TenantIssueActions.vue';
import type { TenantIssueJson } from '@/features/tenant/tenantIssues/services/TenantIssueService';
import { tenantTimelineService } from '@/features/tenant/tenantIssues/services/TenantTimelineService';

const setup = (type: TenantIssueJson['type'] = 'DEFECT', status: TenantIssueJson['status'] = 'OPEN') => {
  const dialogTemplate = '<div v-if="visible"><slot /><slot name="footer" /></div>';
  const wrapper = mount(TenantIssueActions, {
    props: {
      issueId: 'case-1', issue: {
        title: 'Fall', type, status, agreementId: 'lease-1', description: ''
      }
    },
    global: {stubs: {BaseDialog: { props: ['visible'], template: dialogTemplate },},},
  });
  const button = (label: string) => wrapper.findAllComponents(Button).find((item) => item.props('label') === label)!;
  const choose = (value: string) => wrapper.getComponent(Select).vm.$emit('update:modelValue', value);
  const files = async (...selected: File[]) => {
    const input = wrapper.get<HTMLInputElement>('#tenant-action-files');
    Object.defineProperty(input.element, 'files', { configurable: true, value: selected });
    await input.trigger('change');
  };
  return {
    wrapper, button, files, choose
  };
};

describe('TenantIssueActions', () => {
  it.each([
    ['DEFECT', 'REJECTED', []],
    ['DEFECT', 'CLOSED', ['followUp']],
    ['INQUIRY', 'CLOSED', []],
    ['TERMINATION', 'OPEN', ['document']],
    ['INQUIRY', 'OPEN', ['document']],
  ] as const)('shows the available actions for %s / %s', (type, status, labels) => {
    const dropdown = setup(type, status).wrapper.findComponent(Select);
    expect(dropdown.exists() ? dropdown.props('options') : []).toEqual(labels);
  });

  it('rejects invalid photo selections and sends the selected photo with the tenant note', async () => {
    const send = vi.spyOn(tenantTimelineService, 'createTimelineEntryWithAttachments').mockResolvedValue();
    const { wrapper, button, files, choose } = setup();
    const label = wrapper.getComponent(Select).props('optionLabel');
    expect(typeof label === 'function' && label('photos')).toBe('Weitere Fotos hochladen');
    await choose('photos');
    expect(wrapper.get('#tenant-action-files').attributes('accept')).toBe('image/*');
    await button('Nachricht senden').vm.$emit('click');
    expect(send).not.toHaveBeenCalled();
    await files(new File(['pdf'], 'a.pdf', { type: 'application/pdf' }));
    expect(wrapper.text()).toContain('höchstens 10 MB');
    const photo = new File(['image'], 'photo.jpg', { type: 'image/jpeg' });
    const largePhoto = new File([new Uint8Array(10485761)], 'large.jpg', { type: 'image/jpeg' });
    await files(largePhoto);
    expect(button('Nachricht senden').attributes('disabled')).toBeDefined();
    await files(...Array.from({ length: 11 }, () => photo));
    expect(button('Nachricht senden').attributes('disabled')).toBeDefined();
    await files(photo);
    await wrapper.get('textarea').setValue('  Neuer Wasserfleck  ');
    await button('Nachricht senden').trigger('click');
    await flushPromises();
    expect(send).toHaveBeenCalledWith(
      'case-1', { purpose: 'MESSAGE_SENT', message: 'Weitere Fotos hochladen\n\nNeuer Wasserfleck' }, [photo],
    );
    expect(wrapper.emitted('sent')).toHaveLength(1);
    expect(wrapper.find('textarea').exists()).toBe(false);
  });

  it('keeps a failed PDF submission open and allows cancellation', async () => {
    vi.spyOn(tenantTimelineService, 'createTimelineEntryWithAttachments').mockRejectedValue(new Error('offline'));
    const { wrapper, button, files, choose } = setup();
    await choose('document');
    expect(wrapper.get('#tenant-action-files').attributes('accept')).toBe('application/pdf');
    await files(new File(['pdf'], 'a.pdf', { type: 'application/pdf' }));
    await button('Nachricht senden').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Nachricht konnte nicht gesendet werden');
    expect(wrapper.find('textarea').exists()).toBe(true);
    await button('Abbrechen').trigger('click');
    expect(wrapper.find('textarea').exists()).toBe(false);
  });

  it('updates visibility when the dialog is dismissed', async () => {
    const { wrapper, choose } = setup();
    await choose('document');
    await wrapper.getComponent(BaseDialog).vm.$emit('update:visible', false);
    expect(wrapper.find('textarea').exists()).toBe(false);
  });
});
