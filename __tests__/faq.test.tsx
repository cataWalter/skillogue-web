import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import FAQPage from '../src/app/faq/page';
import { staticPageCopy } from '../src/lib/app-copy';

describe('FAQPage', () => {
  it('renders the clearer FAQ overview and support CTA', () => {
    render(<FAQPage />);

    expect(screen.getByRole('heading', { level: 1, name: /Frequently Asked Questions/i })).toBeInTheDocument();
    expect(screen.getByText(/Everything you need to know about meeting people/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /How does Skillogue decide who I see\?/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Is Skillogue a dating app\?/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Contact support/i })).toHaveAttribute('href', '/contact');
  });

  it('surfaces the quick-start summary cards', () => {
    render(<FAQPage />);

    expect(screen.getByText('Find people through passions')).toBeInTheDocument();
    expect(screen.getByText('Choose what you share')).toBeInTheDocument();
    expect(screen.getByText('Set your boundaries')).toBeInTheDocument();
  });

  it('keeps structured FAQ answers in sync with the visible questions', () => {
    const { container } = render(<FAQPage />);
    const script = container.querySelector('script[type="application/ld+json"]');
    const schema = JSON.parse(script?.textContent ?? 'null');

    expect(schema['@type']).toBe('FAQPage');
    expect(schema.mainEntity).toHaveLength(staticPageCopy.faq.items.length);
    staticPageCopy.faq.items.forEach((item: (typeof staticPageCopy.faq.items)[number]) => {
      expect(screen.getByRole('heading', { name: item.question })).toBeInTheDocument();
      expect(schema.mainEntity).toContainEqual({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      });
    });
  });
});
