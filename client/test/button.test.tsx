import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../src/components/ui/button';
import { cn } from '../src/lib/cn';

describe('Button', () => {
  it('does not submit a form unless asked to', () => {
    render(<Button>Add shot</Button>);
    expect(screen.getByRole('button', { name: 'Add shot' })).toHaveAttribute('type', 'button');
  });

  it('keeps text size and text colour together', () => {
    render(<Button variant="primary">Print call sheet</Button>);
    expect(screen.getByRole('button')).toHaveClass('text-button', 'text-on-accent', 'bg-accent');
  });

  it('lets a class name replace the own style', () => {
    render(<Button className="px-2">Cut</Button>);
    expect(screen.getByRole('button')).toHaveClass('px-2');
    expect(screen.getByRole('button')).not.toHaveClass('px-4');
  });
});

describe('cn', () => {
  it('knows the token names', () => {
    expect(cn('text-body text-text', 'text-label')).toBe('text-text text-label');
    expect(cn('rounded-sm shadow-card', 'rounded-pill shadow-dialog')).toBe(
      'rounded-pill shadow-dialog',
    );
  });
});
