import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CommunityAuthorBadge } from './CommunityAuthorBadge';

// The Team mark (liveworkspace/docs/specs/007-community/community.md "The Team mark"): after the name of a team
// account's post, described for a screen reader, and on no one else's.

const ADA = { name: 'Ada', color: '#f97316', picture: null };

describe('CommunityAuthorBadge', () => {
  it('marks a team post after the name, with what the mark means', () => {
    render(<CommunityAuthorBadge author={{ ...ADA, team: true }} />);
    const mark = screen.getByText('Team');
    expect(mark.closest('[aria-describedby]')).not.toBeNull();
    expect(document.body.textContent).toContain('Builds the apps.');
  });

  it('marks no one else, and not when the name is left out', () => {
    const { rerender } = render(<CommunityAuthorBadge author={ADA} />);
    expect(screen.queryByText('Team')).toBeNull();
    rerender(<CommunityAuthorBadge author={{ ...ADA, team: true }} showName={false} />);
    expect(screen.queryByText('Team')).toBeNull();
  });
});
