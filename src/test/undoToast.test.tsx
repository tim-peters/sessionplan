/**
 * Undo of a single change, as the toasts after deleting, removing a room and
 * converting offer it: each change is its own step, its Undo only works while
 * it is the latest change, and the toast disappears once it no longer would.
 */
import { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { beforeEach, describe, expect, it } from 'vitest';
import { useWorkshop } from '@/hooks/useWorkshop';
import { useUndoToast } from '@/hooks/useUndoToast';
import type { WorkshopData } from '@/types/workshop';
import { clearAllStorage, makeBlock, makeBreakout, makeWorkshop } from './test-helpers';

type Workshop = ReturnType<typeof useWorkshop>;
interface Probe {
  workshop: Workshop;
  showUndoToast: ReturnType<typeof useUndoToast>;
}

function Harness({ seed, onReady }: { seed: WorkshopData; onReady: (probe: Probe) => void }) {
  const workshop = useWorkshop();
  const showUndoToast = useUndoToast(workshop.latestUndoKey, workshop.undoStep);

  useEffect(() => {
    workshop.loadWorkshop(seed);
    // Seed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onReady({ workshop, showUndoToast });
  }, [workshop, showUndoToast, onReady]);

  return null;
}

const renderHarness = (seed: WorkshopData) => {
  const probe: { current: Probe } = { current: null as unknown as Probe };
  render(
    <MemoryRouter initialEntries={['/']}>
      <Toaster />
      <Harness seed={seed} onReady={(next) => { probe.current = next; }} />
    </MemoryRouter>,
  );
  return probe;
};

const titles = (probe: { current: Probe }) => probe.current.workshop.workshop.items.map((item) => item.title);

describe('undo of a single change', () => {
  beforeEach(() => {
    clearAllStorage();
    window.history.replaceState(null, '', '/');
  });

  it('keeps quick deletions apart and undoes each only while it is the latest change', () => {
    const probe = renderHarness(makeWorkshop({ items: [makeBlock({ title: 'A' }), makeBlock({ title: 'B' })] }));
    const [a, b] = probe.current.workshop.workshop.items;

    let keyA = '';
    let keyB = '';
    act(() => { keyA = probe.current.workshop.deleteItem(a.id); });
    act(() => { keyB = probe.current.workshop.deleteItem(b.id); });
    expect(titles(probe)).toEqual([]);

    // B's deletion came later: A's Undo must not take it back.
    act(() => { expect(probe.current.workshop.undoStep(keyA)).toBe(false); });
    expect(titles(probe)).toEqual([]);

    act(() => { expect(probe.current.workshop.undoStep(keyB)).toBe(true); });
    expect(titles(probe)).toEqual(['B']);
    act(() => { expect(probe.current.workshop.undoStep(keyA)).toBe(true); });
    expect(titles(probe)).toEqual(['A', 'B']);
  });

  it('removes a breakout room with its blocks as one step', () => {
    const breakout = makeBreakout(
      [makeBlock({ title: 'Room 1', laneIndex: 0 }), makeBlock({ title: 'Room 2', laneIndex: 1 })],
      { lanes: 3, lanePersons: { 1: ['p'] } },
    );
    const probe = renderHarness(makeWorkshop({ items: [breakout] }));

    let key: string | null = null;
    act(() => { key = probe.current.workshop.removeBreakoutRoom(breakout.id, 0); });
    const [afterRemoval] = probe.current.workshop.workshop.items;
    expect(afterRemoval.lanes).toBe(2);
    expect(afterRemoval.children?.map((child) => [child.title, child.laneIndex])).toEqual([['Room 2', 0]]);
    expect(afterRemoval.lanePersons).toEqual({ 0: ['p'] });

    act(() => { expect(probe.current.workshop.undoStep(key!)).toBe(true); });
    expect(probe.current.workshop.workshop.items[0]).toEqual(breakout);
  });

  it('deletes a category or a person as its own step, and Undo restores it with its assignments', () => {
    const person = { id: 'p1', name: 'Ada', color: '#123456' };
    const blockType = { id: 't1', name: 'Input', color: '#654321' };
    const block = makeBlock({ title: 'A', blockTypeId: 't1', personIds: ['p1'] });
    const probe = renderHarness(makeWorkshop({ items: [block], persons: [person], blockTypes: [blockType] }));

    let typeKey = '';
    let personKey = '';
    act(() => { typeKey = probe.current.workshop.deleteBlockType('t1'); });
    act(() => { personKey = probe.current.workshop.deletePerson('p1'); });
    expect(probe.current.workshop.workshop.blockTypes).toEqual([]);
    expect(probe.current.workshop.workshop.persons).toEqual([]);

    // The person's deletion came later: the category's Undo must not take it back.
    act(() => { expect(probe.current.workshop.undoStep(typeKey)).toBe(false); });

    act(() => { expect(probe.current.workshop.undoStep(personKey)).toBe(true); });
    expect(probe.current.workshop.workshop.persons).toEqual([person]);
    act(() => { expect(probe.current.workshop.undoStep(typeKey)).toBe(true); });
    expect(probe.current.workshop.workshop.blockTypes).toEqual([blockType]);
    expect(probe.current.workshop.workshop.items[0]).toEqual(block);
  });

  it('undoes from the toast, and drops the toast once another change follows', async () => {
    const probe = renderHarness(makeWorkshop({ items: [makeBlock({ title: 'A' }), makeBlock({ title: 'B' })] }));
    const [a, b] = probe.current.workshop.workshop.items;

    act(() => {
      const key = probe.current.workshop.deleteItem(a.id);
      probe.current.showUndoToast('A deleted', key);
    });
    fireEvent.click(await screen.findByRole('button', { name: /rückgängig|undo/i }));
    expect(titles(probe)).toEqual(['A', 'B']);

    act(() => {
      const key = probe.current.workshop.deleteItem(b.id);
      probe.current.showUndoToast('B deleted', key);
    });
    expect(await screen.findByText('B deleted')).toBeTruthy();

    act(() => probe.current.workshop.updateMetadata({ title: 'Later change' }));
    await waitFor(() => expect(screen.queryByText('B deleted')).toBeNull());
    expect(titles(probe)).toEqual(['A']);
  });
});
