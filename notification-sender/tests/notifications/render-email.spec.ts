import {
  htmlEscapedToPlainText,
  renderEmailHtml,
  renderSubject,
  templateDataOf,
  validateHandlebars,
} from '../../src/notifications/render-email';

describe('renderSubject', () => {
  it('replaces variables and keeps characters Handlebars would escape', () => {
    expect(renderSubject('Order {{n}} from {{brand}}', { n: '1001', brand: `Tom & Jerry's <Shop> "=" \`x\`` })).toBe(
      `Order 1001 from Tom & Jerry's <Shop> "=" \`x\``
    );
  });

  it('keeps a value that already contains an entity as typed', () => {
    expect(renderSubject('{{v}}', { v: 'a &amp; b' })).toBe('a &amp; b');
  });

  it('turns line breaks and control characters into single spaces, so a value cannot add a header line', () => {
    expect(renderSubject('Hi {{name}}', { name: 'Jane\r\nBcc: x@example.com\u0000' })).toBe('Hi Jane Bcc: x@example.com');
  });

  it('renders a missing variable as empty', () => {
    expect(renderSubject('Hi {{missing}}!', {})).toBe('Hi !');
  });
});

describe('renderEmailHtml', () => {
  it('HTML-escapes values', () => {
    expect(renderEmailHtml('<p>{{v}}</p>', { v: '<script>x</script>' })).toBe('<p>&lt;script&gt;x&lt;/script&gt;</p>');
  });
});

describe('htmlEscapedToPlainText', () => {
  it('decodes only the entities Handlebars produces', () => {
    expect(htmlEscapedToPlainText('&amp;&lt;&gt;&quot;&#x27;&#x60;&#x3D;&nbsp;')).toBe(`&<>"'\`=&nbsp;`);
  });
});

describe('templateDataOf', () => {
  it('adds the messages next to the notification values', () => {
    expect(templateDataOf({ a: 1 }, { m: 'x' })).toEqual({ messages: { m: 'x' }, a: 1 });
  });
});

describe('validateHandlebars', () => {
  it('reports a template that does not compile', () => {
    expect(validateHandlebars('{{#if x}}')).toEqual(expect.any(String));
    expect(validateHandlebars('{{x}}')).toBeUndefined();
  });
});
