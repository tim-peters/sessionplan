/**
 * A breakout inside a group: the blocks in its rooms start at the breakout's
 * own start time. Before the fix, GroupCard passed the group's time
 * calculation down, so a breakout after a 20-minute block showed its rooms
 * at the group's start (09:25 instead of 09:45).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { DndContext } from '@dnd-kit/core';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { LibraryProvider } from '@/contexts/LibraryContext';
import { DragDropProvider } from '@/hooks/useDragDropContext';
import { GroupCard } from '@/modules/timeline/GroupCard';
import { calculateNestedBlockTime } from '@/lib/workshopUtils';
import { WorkshopItem } from '@/types/workshop';

const block = (id: string, duration: number, laneIndex?: number): WorkshopItem => ({
  id,
  type: 'block',
  blockTypeId: null,
  title: `Block ${id}`,
  duration,
  notes: '',
  material: '',
  ...(laneIndex !== undefined && { laneIndex }),
});

const group: WorkshopItem = {
  id: 'G',
  type: 'group',
  blockTypeId: null,
  title: 'Review',
  duration: 40,
  notes: '',
  material: '',
  children: [
    block('first', 20),
    {
      id: 'B',
      type: 'breakout',
      blockTypeId: null,
      title: 'Small groups',
      duration: 20,
      notes: '',
      material: '',
      parallel: true,
      lanes: 2,
      children: [block('room1', 20, 0), block('room2', 15, 1)],
    },
  ],
};

const noop = () => {};

describe('GroupCard: breakout inside a group', () => {
  beforeEach(() => localStorage.clear());

  it('times the blocks in the rooms from the breakout start', () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <LocaleProvider>
            <LibraryProvider>
              <DndContext>
                <DragDropProvider value={{ activeId: null, activeData: undefined, activeParentId: null, dropIndicator: null }}>
                  <GroupCard
                    item={group}
                    blockTypes={[]}
                    persons={[]}
                    showFullPreviewText={false}
                    timeDisplay="09:25"
                    onUpdate={noop}
                    onDelete={noop}
                    onDuplicate={noop}
                    onSaveToLibrary={noop}
                    onEditDetails={noop}
                    onConvert={noop}
                    onCreateBelow={noop}
                    onCreateInside={noop}
                    onDeleteAndFocusPrev={noop}
                    onAddChild={noop}
                    onAddToChild={noop}
                    onCalculateChildTime={(parent, index) => calculateNestedBlockTime('09:25', parent, index)}
                  />
                </DragDropProvider>
              </DndContext>
            </LibraryProvider>
          </LocaleProvider>
        </MemoryRouter>
      </HelmetProvider>,
    );

    // Each room's first block starts with the breakout at 09:45, not at the group start.
    for (const id of ['room1', 'room2']) {
      const card = document.querySelector(`input[data-block-id="${id}"]`)?.closest('[data-item-id]') as HTMLElement | null;
      expect(card, id).toBeTruthy();
      expect(within(card!).queryAllByText('09:45').length, id).toBeGreaterThan(0);
      expect(within(card!).queryAllByText('09:25'), id).toHaveLength(0);
    }
  });
});
