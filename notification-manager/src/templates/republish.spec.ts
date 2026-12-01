/**
 * @jest-environment jsdom
 */
import type { StoredTemplate } from '../hooks/use-templates';
import type { NotificationTemplate } from '../shared/templates/notification-template';
import { loadMjml } from './preview';
import type { TemplatePart } from './parts';
import { republishTemplates } from './republish';

const footer: TemplatePart = {
  schemaVersion: 1,
  key: 'footer',
  name: 'Footer',
  notification: 'order-confirmation',
  mjml: '<mj-section><mj-column><mj-text>New footer</mj-text></mj-column></mj-section>',
};

const email = (key: string, mjml: string): StoredTemplate => ({
  key,
  updatedAt: '',
  template: {
    schemaVersion: 1,
    channel: 'email',
    name: 'Order confirmation',
    notification: 'order-confirmation',
    subject: 'Order {{orderNumber}}',
    mjml,
    html: '<old/>',
  },
});

describe('republishTemplates', () => {
  it('compiles each template with the current part and keeps everything else', async () => {
    const saved: Array<[string, NotificationTemplate]> = [];
    const result = await republishTemplates({
      keys: ['t-1', 't-2'],
      templates: [
        email(
          't-1',
          '<mjml><mj-body><mj-include path="footer.mjml" /></mj-body></mjml>'
        ),
        email(
          't-2',
          '<mjml><mj-body><mj-include path="gone.mjml" /></mj-body></mjml>'
        ),
      ],
      parts: [footer],
      save: async (key, template) => {
        saved.push([key, template]);
      },
      compile: await loadMjml(),
    });

    expect(result.updated).toEqual(['t-1']);
    expect(result.failed).toEqual([
      { key: 't-2', message: 'There is no part "gone".' },
    ]);
    expect(saved).toHaveLength(1);
    const [key, template] = saved[0];
    expect(key).toBe('t-1');
    expect(template).toMatchObject({
      channel: 'email',
      name: 'Order confirmation',
      subject: 'Order {{orderNumber}}',
      mjml: '<mjml><mj-body><mj-include path="footer.mjml" /></mj-body></mjml>',
    });
    expect(template.channel === 'email' && template.html).toContain(
      'New footer'
    );
  });
});
