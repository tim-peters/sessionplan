import { fireEvent, render, screen } from '@testing-library/react';
import { type SetStateAction, useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BlockEditDialog } from '@/modules/timeline/BlockEditDialog';
import type { WorkshopItem } from '@/types/workshop';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));

// React may run a setState updater more than once (StrictMode, and when it
// rebases queued updates during render). Replaying every updater here makes
// any side effect inside one visible. Production had exactly that: the mobile
// auto-save ran inside an updater and looped into React error #185.
vi.mock('@/hooks/useBlockFormState', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useBlockFormState')>();
  return {
    useBlockFormState: (...args: Parameters<typeof actual.useBlockFormState>) => {
      const state = actual.useBlockFormState(...args);
      const setFormData = (action: SetStateAction<Partial<WorkshopItem>>) => {
        if (typeof action === 'function') action(state.formData);
        state.setFormData(action);
      };
      return { ...state, setFormData };
    },
  };
});

const block = { id: 'b1', type: 'block', title: 'Start', duration: 10 } as WorkshopItem;

/** Mirrors Timeline: auto-saves update the items and flow back into the dialog. */
const Harness = ({ onUpdate }: { onUpdate: (updates: Partial<WorkshopItem>) => void }) => {
  const [items, setItems] = useState<WorkshopItem[]>([block]);
  const [editingItem, setEditingItem] = useState<WorkshopItem | null>(block);
  useEffect(() => {
    if (editingItem) setEditingItem(items.find((item) => item.id === editingItem.id) ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  return (
    <BlockEditDialog
      item={editingItem}
      blockTypes={[]}
      persons={[]}
      onClose={() => setEditingItem(null)}
      onSave={() => {}}
      onDelete={() => {}}
      onAutoSave={(updates) => {
        onUpdate(updates);
        setItems((prev) => prev.map((item) => (item.id === 'b1' ? { ...item, ...updates } : item)));
      }}
    />
  );
};

describe('BlockEditDialog mobile auto-save', () => {
  it('saves each change exactly once, even when React replays state updaters', async () => {
    const onUpdate = vi.fn();
    render(<Harness onUpdate={onUpdate} />);

    // The mobile drawer loads on demand, so the field appears asynchronously.
    const title = (await screen.findByLabelText('dialog.title')) as HTMLInputElement;
    for (const value of ['S', 'Se', 'Ses']) {
      fireEvent.change(title, { target: { value } });
    }

    expect(onUpdate.mock.calls.map(([updates]) => updates.title)).toEqual(['S', 'Se', 'Ses']);
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Ses', duration: 10 }));
    expect(title.value).toBe('Ses');
  });
});
