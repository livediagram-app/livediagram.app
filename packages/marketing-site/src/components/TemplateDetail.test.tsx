// @vitest-environment jsdom
// The template pages: the hub's chips and sections, and one template's page with its links, words and related tiles.
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { templateGroups, type TemplatePage } from '../lib/template-pages';
import { TemplateDetail } from './TemplateDetail';
import { TemplatesHub } from './TemplatesHub';

const page = (kind: string, cat: string, title = kind): TemplatePage => ({
  kind,
  title,
  line: `The ${kind} line.`,
  categories: [{ id: cat, label: cat.toUpperCase() }],
  copy: { useFor: `For ${kind}.`, usedBy: `People doing ${kind}.` },
});
const PAGES = [
  page('retro', 'meet', 'Retrospective'),
  page('agenda', 'meet'),
  page('swot', 'plan'),
];
const Preview = ({ kind }: { kind: string }) => <svg data-testid="preview" data-kind={kind} />;

const renderDetail = (comparison?: { href: string; name: string } | null) =>
  render(
    <TemplateDetail
      page={PAGES[0]!}
      related={PAGES.slice(1)}
      product="livething"
      total={3}
      useHref="/new?template=retro&via=Template.Use"
      closingHref="/new?template=retro&via=Template.Closing"
      Preview={Preview}
      steps={['Open it.', 'Change it.', 'Share it.']}
      closingLead="It opens ready to change."
      comparison={comparison}
    />,
  );

describe('TemplatesHub', () => {
  it('jumps to each category from a chip and lists each template once, as a link to its page', () => {
    render(
      <TemplatesHub groups={templateGroups(PAGES)} title="3 free templates" lede="All of them." />,
    );
    expect(screen.getByRole('heading', { level: 1, name: '3 free templates' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Template categories' });
    const chips = within(nav).getAllByRole('link');
    expect(chips.map((a) => a.getAttribute('href'))).toEqual(['#category-meet', '#category-plan']);
    expect(chips[0]!.textContent).toBe('MEET2');
    const meet = screen.getByRole('region', { name: 'MEET' });
    expect(meet.id).toBe('category-meet');
    expect(within(meet).getByText('2 templates')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'PLAN' })).getByText('1 template'),
    ).toBeTruthy();
    const retro = screen.getByRole('link', { name: /Retrospective/ });
    expect(retro.getAttribute('href')).toBe('/templates/retro');
    expect(retro.querySelector('img')?.getAttribute('src')).toBe('/templates/retro/preview.svg');
    expect(retro.querySelector('img')?.getAttribute('loading')).toBe('lazy');
  });
});

describe('TemplateDetail', () => {
  it('opens with its category, its name, its line, its picture and Use this template', () => {
    renderDetail();
    expect(screen.getByRole('heading', { level: 1, name: 'Retrospective template' })).toBeTruthy();
    expect(screen.getByText('The retro line.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'MEET' }).getAttribute('href')).toBe(
      '/templates#category-meet',
    );
    expect(screen.getByTestId('preview').getAttribute('data-kind')).toBe('retro');
    const uses = screen.getAllByRole('link', { name: 'Use this template' });
    expect(uses.map((a) => a.getAttribute('href'))).toEqual([
      '/new?template=retro&via=Template.Use',
      '/new?template=retro&via=Template.Closing',
    ]);
    expect(screen.getByRole('link', { name: 'All templates' }).getAttribute('href')).toBe(
      '/templates',
    );
  });

  it('says what it is for, who uses it and how it works', () => {
    renderDetail();
    expect(screen.getByRole('heading', { name: 'What it is for' }).nextSibling?.textContent).toBe(
      'For retro.',
    );
    expect(screen.getByRole('heading', { name: 'Who uses it' }).nextSibling?.textContent).toBe(
      'People doing retro.',
    );
    const steps = screen.getByRole('heading', { name: 'How it works' }).nextElementSibling!;
    expect(
      within(steps as HTMLElement)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['1Open it.', '2Change it.', '3Share it.']);
  });

  it('relates other templates as links to their pages, with the hub one press away', () => {
    renderDetail();
    const related = screen.getByRole('region', { name: 'Related templates' });
    expect(
      within(related)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/templates', '/templates/agenda', '/templates/swot']);
    expect(within(related).getByRole('link', { name: 'All 3 templates' })).toBeTruthy();
  });

  it('links the comparison that fits, and shows none where none does', () => {
    renderDetail({ href: '/alternatives/miro', name: 'Miro' });
    expect(screen.getByRole('link', { name: /Coming from Miro\?/ }).getAttribute('href')).toBe(
      '/alternatives/miro',
    );
    renderDetail(null);
    expect(screen.getAllByRole('link', { name: /Coming from/ })).toHaveLength(1);
  });

  it('shows no related band when there is nothing to relate', () => {
    render(
      <TemplateDetail
        page={{ ...PAGES[0]!, categories: [] }}
        related={[]}
        product="livething"
        total={1}
        useHref="/new"
        closingHref="/new"
        Preview={Preview}
        steps={['a.', 'b.', 'c.']}
        closingLead="Go."
      />,
    );
    expect(screen.queryByRole('region', { name: 'Related templates' })).toBeNull();
    expect(screen.getByText('Template')).toBeTruthy();
  });
});
