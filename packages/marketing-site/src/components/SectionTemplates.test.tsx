// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SectionTemplates } from './SectionTemplates';

const Card = ({ template, href }: { template: { kind: string }; href: string }) => (
  <a href={href}>{`${template.kind} card`}</a>
);
const href = (t: { kind: string }) => `/new?template=${t.kind}&via=Feature.Templates`;

describe('SectionTemplates', () => {
  it('lays out the category’s templates under its label and lead', () => {
    render(
      <SectionTemplates
        label="Flowcharts"
        lead="Pick one."
        templates={[{ kind: 'a' }, { kind: 'b' }]}
        Card={Card}
        href={href}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Start from a template' })).toBeTruthy();
    expect(screen.getByText('Flowcharts')).toBeTruthy();
    expect(screen.getByText('Pick one.')).toBeTruthy();
    expect(screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual(
      [
        ['a card', '/new?template=a&via=Feature.Templates'],
        ['b card', '/new?template=b&via=Feature.Templates'],
      ],
    );
  });

  it('shows no band for a category with no templates', () => {
    const { container } = render(
      <SectionTemplates label="Empty" lead="None." templates={[]} Card={Card} href={href} />,
    );
    expect(container.innerHTML).toBe('');
  });
});
