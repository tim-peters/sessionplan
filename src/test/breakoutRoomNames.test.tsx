/**
 * Breakout room names — renaming a room inline in its title.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { DndContext } from '@dnd-kit/core';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { LibraryProvider } from '@/contexts/LibraryContext';
import { DragDropProvider } from '@/hooks/useDragDropContext';
import { BreakoutCard } from '@/modules/timeline/BreakoutCard';
import { WorkshopItem } from '@/types/workshop';

const makeBreakout = (overrides: Partial<WorkshopItem> = {}): WorkshopItem => ({
  id: 'B1',
  type: 'breakout',
  blockTypeId: null,
  title: 'Test Breakout',
  duration: 30,
  notes: '',
  material: '',
  children: [],
  parallel: true,
  lanes: 2,
  sameInAllBreakouts: false,
  ...overrides,
});

const makeBlock = (id: string, laneIndex: number): WorkshopItem => ({
  id,
  type: 'block',
  blockTypeId: null,
  title: `Block ${id}`,
  duration: 10,
  notes: '',
  material: '',
  laneIndex,
});

function wrap(node: React.ReactNode) {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <LocaleProvider>
          <LibraryProvider>
            <DndContext>
              <DragDropProvider
                value={{
                  activeId: null,
                  activeData: undefined,
                  activeParentId: null,
                  dropIndicator: null,
                }}
              >
                {node}
              </DragDropProvider>
            </DndContext>
          </LibraryProvider>
        </LocaleProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

const baseHandlers = {
  onUpdate: () => {},
  onDelete: () => {},
  onDuplicate: () => {},
  onSaveToLibrary: () => {},
  onEditDetails: () => {},
};

const renderBreakout = (item: WorkshopItem, onUpdateChild = vi.fn(), onAddChild = vi.fn()) => {
  wrap(
    <BreakoutCard
      item={item}
      blockTypes={[]}
      persons={[]}
      timeDisplay={null}
      onAddChild={onAddChild}
      onUpdateChild={onUpdateChild}
      {...baseHandlers}
    />,
  );
  return { onUpdateChild, onAddChild };
};

const roomTitles = () => Array.from(document.querySelectorAll('button.editable-field')).map((b) => b.textContent);

describe('Breakout room names', () => {
  it('shows numbered default names for plans without names, custom names otherwise', () => {
    renderBreakout(makeBreakout({ lanes: 3, laneNames: { 1: 'Team B' } }));
    expect(roomTitles()).toEqual([expect.stringMatching(/ 1$/), 'Team B', expect.stringMatching(/ 3$/)]);
  });

  it('renames a room with Enter without adding a block to the empty room', () => {
    const { onUpdateChild, onAddChild } = renderBreakout(makeBreakout());
    fireEvent.click(document.querySelectorAll('button.editable-field')[1]);
    const input = document.activeElement as HTMLInputElement;
    expect(input.tagName).toBe('INPUT');
    fireEvent.change(input, { target: { value: ' Team B ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.blur(input);
    expect(onUpdateChild).toHaveBeenCalledTimes(1);
    expect(onUpdateChild).toHaveBeenCalledWith('B1', { laneNames: { 1: 'Team B' } });
    expect(onAddChild).not.toHaveBeenCalled();
  });

  it('returns a room to its default name when the name is emptied', () => {
    const { onUpdateChild } = renderBreakout(makeBreakout({ laneNames: { 0: 'Team A' } }));
    fireEvent.click(screen.getByText('Team A'));
    const input = document.activeElement as HTMLInputElement;
    expect(input.value).toBe('Team A');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onUpdateChild).toHaveBeenCalledWith('B1', { laneNames: {} });
  });

  it('discards the typed name on Escape', () => {
    const { onUpdateChild } = renderBreakout(makeBreakout());
    fireEvent.click(document.querySelectorAll('button.editable-field')[0]);
    const input = document.activeElement as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Team A' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.blur(input);
    expect(onUpdateChild).not.toHaveBeenCalled();
    expect(roomTitles()).toHaveLength(2);
  });
});
