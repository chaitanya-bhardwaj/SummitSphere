import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ReviewList from './ReviewList';
import { AuthContext } from '../context/AuthContext';

describe('ReviewList', () => {
  it('renders community reviews and sourced trail reports with external links', () => {
    render(
      <AuthContext.Provider value={{ user: null, authReady: true, dispatch: vi.fn() }}>
        <ReviewList
          reviews={[
            {
              _id: 'r1',
              trekId: 't1',
              userId: 'u1',
              userName: 'Ananya',
              rating: 5,
              comment: 'Clear ridge morning and clean camps.',
              photos: [],
              isReported: false,
              createdAt: '2026-03-10T00:00:00.000Z',
            },
          ]}
          accounts={[
            {
              sourceName: 'indiahikes.com',
              summary: 'Start early from Sankri for quieter views on the summit ridge.',
              url: 'https://indiahikes.com/kedarkantha-trek',
            },
          ]}
          setReviews={vi.fn()}
        />
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Ananya')).toBeInTheDocument();
    expect(screen.getByText('Clear ridge morning and clean camps.')).toBeInTheDocument();
    expect(screen.getByText(/Start early from Sankri/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /indiahikes\.com/i });
    expect(link).toHaveAttribute('href', 'https://indiahikes.com/kedarkantha-trek');
  });
});
