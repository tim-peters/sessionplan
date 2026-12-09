/**
 * Breakout lane person picker — on touch devices the avatars stay small until
 * the first tap enlarges them; only then do taps toggle a person. A tap
 * anywhere else shrinks them again. Mouse users toggle directly.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanePersonPicker } from '@/modules/timeline/atoms/LanePersonPicker';
import type { Person } from '@/types/workshop';

const persons: Person[] = [
  { id: 'a', name: 'Anna Berg', color: '#ff0000' },
  { id: 'b', name: 'Ben Cho', color: '#00ff00' },
];

const stubPointer = (coarse: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: coarse && query === '(pointer: coarse)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

const picker = () => document.querySelector<HTMLElement>('.lane-person-picker')!;

afterEach(() => vi.unstubAllGlobals());

describe('lane person picker', () => {
  it('toggles directly with a fine pointer', () => {
    stubPointer(false);
    const onToggle = vi.fn();
    render(<LanePersonPicker persons={persons} selectedIds={[]} onToggle={onToggle} />);

    fireEvent.click(screen.getByTitle('Ben Cho'));

    expect(onToggle).toHaveBeenCalledWith('b');
  });

  it('on touch, the first tap only enlarges, the next one toggles', () => {
    stubPointer(true);
    const onToggle = vi.fn();
    render(<LanePersonPicker persons={persons} selectedIds={[]} onToggle={onToggle} />);
    expect(picker().className).not.toContain('is-expanded');

    fireEvent.click(screen.getByTitle('Anna Berg'));
    expect(onToggle).not.toHaveBeenCalled();
    expect(picker().className).toContain('is-expanded');

    fireEvent.click(screen.getByTitle('Anna Berg'));
    expect(onToggle).toHaveBeenCalledWith('a');
    expect(picker().className).toContain('is-expanded');
  });

  it('on touch, a tap elsewhere shrinks the avatars again', () => {
    stubPointer(true);
    render(<LanePersonPicker persons={persons} selectedIds={[]} onToggle={vi.fn()} />);

    fireEvent.click(screen.getByTitle('Anna Berg'));
    fireEvent.pointerDown(screen.getByTitle('Ben Cho'));
    expect(picker().className).toContain('is-expanded');

    fireEvent.pointerDown(document.body);
    expect(picker().className).not.toContain('is-expanded');
  });
});
