/**
 * Converting and dissolving timeline items, driven through the real item menu,
 * the details dialog and the add-room edge of the real Timeline with the real
 * useWorkshop state, including undo.
 */
import { useEffect, useRef, useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { DndContext } from '@dnd-kit/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { LibraryProvider } from '@/contexts/LibraryContext';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { DragDropProvider } from '@/hooks/useDragDropContext';
import { useWorkshop } from '@/hooks/useWorkshop';
import { Timeline } from '@/modules/timeline/Timeline';
import { WorkshopItem } from '@/types/workshop';
import { clearAllStorage, makeBlock, makeBreakout, makeGroup, makeWorkshop } from './test-helpers';

const undoRef: { current: () => void } = { current: () => {} };

const Planner = ({
  items,
  onItems,
}: {
  items: WorkshopItem[];
  onItems: (items: WorkshopItem[]) => void;
}) => {
  const workshop = useWorkshop();
  undoRef.current = workshop.undo;
  const [editingItem, setEditingItem] = useState<WorkshopItem | null>(null);
  const seeded = useRef(false);

  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    workshop.loadWorkshop(makeWorkshop({ items }));
  }, [workshop, items]);

  useEffect(() => {
    onItems(workshop.workshop.items);
  }, [workshop.workshop.items, onItems]);

  return (
    <Timeline
      items={workshop.workshop.items}
      blockTypes={workshop.workshop.blockTypes}
      persons={workshop.workshop.persons}
      startTime={workshop.workshop.workshop.startTime}
      onUpdateItem={workshop.updateItem}
      onDeleteItem={workshop.deleteItem}
      onRemoveBreakoutRoom={workshop.removeBreakoutRoom}
      onConvertItem={workshop.convertItem}
      onAddItem={workshop.addItem}
      onInsertItemAfter={workshop.insertItemAfter}
      onSaveToLibrary={() => {}}
      editingItem={editingItem}
      onEditingItemChange={setEditingItem}
    />
  );
};

/** Renders a plan and returns its live items. */
const renderPlan = (items: WorkshopItem[]) => {
  const current: { items: WorkshopItem[] } = { items: [] };
  render(
    <HelmetProvider>
      <MemoryRouter>
        <LocaleProvider>
          <LibraryProvider>
            <DndContext>
              <DragDropProvider
                value={{ activeId: null, activeData: undefined, activeParentId: null, dropIndicator: null }}
              >
                <Planner items={items} onItems={(next) => { current.items = next; }} />
              </DragDropProvider>
            </DndContext>
          </LibraryProvider>
        </LocaleProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
  return current;
};

/** Opens the item's own menu (the nearest one around its title). */
const openMenu = (id: string) => {
  const title = document.querySelector(`input[data-block-id="${id}"]`);
  if (!title) throw new Error(`No title input for ${id}`);

  let scope: Element | null = title;
  let trigger: Element | null = null;
  while (scope && !trigger) {
    // Accessible names are the i18n keys: no translations are loaded in tests.
    trigger = scope.querySelector('button[aria-label="actions.menu"]');
    scope = scope.parentElement;
  }
  if (!trigger) throw new Error(`No item menu for ${id}`);

  fireEvent.keyDown(trigger, { key: 'Enter' });
  return within(screen.getByRole('menu'));
};

const choose = (id: string, name: string) => {
  const menu = openMenu(id);
  act(() => {
    fireEvent.click(menu.getByRole('menuitem', { name }));
  });
};

describe('converting a timeline item from its menu', () => {
  beforeEach(() => {
    clearAllStorage();
    window.history.replaceState(null, '', '/');
  });

  it('turns a top-level block into an empty group, and undo turns it back', () => {
    const plan = renderPlan([makeBlock({ id: 'a', title: 'Intro', duration: 25 }), makeBlock({ id: 'b' })]);

    choose('a', 'actions.convert.block-to-group');

    expect(plan.items[0]).toMatchObject({ id: 'a', type: 'group', title: 'Intro', duration: 25, children: [] });

    act(() => undoRef.current());
    expect(plan.items[0]).toMatchObject({ id: 'a', type: 'block' });
    expect(plan.items[0]).not.toHaveProperty('children');
  });

  it('turns a group into a breakout with its blocks in the first room', () => {
    const plan = renderPlan([makeGroup([makeBlock({ id: 'x' })], { id: 'g' })]);

    choose('g', 'actions.convert.group-to-breakout');

    expect(plan.items[0]).toMatchObject({ id: 'g', type: 'breakout', lanes: 2 });
    expect(plan.items[0].children![0]).toMatchObject({ id: 'x', laneIndex: 0 });
  });

  it('shows the breakout of a group with a breakout inside as disabled', () => {
    renderPlan([makeGroup([makeBlock(), makeBreakout()], { id: 'g' })]);

    const item = openMenu('g').getByRole('menuitem', { name: /actions\.convert\.group-to-breakout/ });
    expect(item).toHaveAttribute('data-disabled');
    expect(item).toHaveTextContent('actions.convertBlocked.containsBreakout');
  });

  it('dissolves a breakout inside a group into the group', () => {
    const plan = renderPlan([
      makeGroup([makeBreakout([makeBlock({ id: 'x', laneIndex: 1 })], { id: 'r' })], { id: 'g' }),
    ]);

    choose('r', 'actions.convert.dissolve_breakout');

    expect(plan.items[0].children!.map((child) => child.id)).toEqual(['x']);
  });

  it('offers a block inside a group no conversion', () => {
    renderPlan([makeGroup([makeBlock({ id: 'x' })], { id: 'g' })]);

    expect(openMenu('x').queryByRole('menuitem', { name: /actions\.convert/ })).toBeNull();
  });

  describe('in the details dialog', () => {
    /** Opens the type dropdown in the title and returns its menu. */
    const openTypeMenu = (typeKey: string) => {
      fireEvent.keyDown(within(screen.getByRole('dialog')).getByRole('button', { name: typeKey }), { key: 'Enter' });
      return within(screen.getByRole('menu'));
    };

    it('converts from the type in the title, applying unsaved changes first', async () => {
      const plan = renderPlan([makeGroup([makeBlock({ id: 'x' })], { id: 'g', title: 'Old' })]);

      choose('g', 'actions.editDetails');

      await screen.findByRole('dialog');
      fireEvent.change(within(screen.getByRole('dialog')).getByLabelText('dialog.title'), { target: { value: 'New' } });
      const menu = openTypeMenu('dialog.itemType.group');
      act(() => {
        fireEvent.click(menu.getByRole('menuitem', { name: 'dialog.itemTypeOption.breakout' }));
      });

      expect(plan.items[0]).toMatchObject({ id: 'g', type: 'breakout', title: 'New', lanes: 2 });
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getByRole('button', { name: 'dialog.itemType.breakout' })).toBeInTheDocument();
      expect(dialog.getByLabelText('dialog.title')).toHaveValue('New');
    });

    it('shows a blocked conversion disabled with its reason', async () => {
      renderPlan([makeGroup([makeBlock(), makeBreakout()], { id: 'g' })]);

      choose('g', 'actions.editDetails');

      await screen.findByRole('dialog');
      const option = openTypeMenu('dialog.itemType.group')
        .getByRole('menuitem', { name: /dialog\.itemTypeOption\.breakout/ });

      expect(option).toHaveAttribute('data-disabled');
      expect(option).toHaveTextContent('actions.convertBlocked.containsBreakout');
    });

    it('shows a plain title without a conversion', async () => {
      renderPlan([makeGroup([makeBlock({ id: 'x' })], { id: 'g' })]);

      choose('x', 'actions.editDetails');

      await screen.findByRole('dialog');

      expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'dialog.itemType.block' })).toBeNull();
    });
  });

  describe('the add-room edge', () => {
    const addRoomEdges = () => [...document.querySelectorAll('[data-add-room-edge]')] as HTMLElement[];

    it('adds a room to a breakout', () => {
      const plan = renderPlan([makeBreakout([], { id: 'r', lanes: 3 })]);

      act(() => {
        fireEvent.click(addRoomEdges()[0]);
      });

      expect(plan.items[0].lanes).toBe(4);
    });

    it('is missing on groups and on a "same in all rooms" breakout', () => {
      renderPlan([
        makeGroup([makeBlock()], { id: 'g' }),
        makeBreakout([], { sameInAllBreakouts: true }),
      ]);

      expect(addRoomEdges()).toEqual([]);
    });
  });
});
