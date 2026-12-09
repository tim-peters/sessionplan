import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isJsonFile, useJsonFileDrop } from '@/hooks/useJsonFileDrop';

interface DragStub {
  types: string[];
  items: { kind: string; type: string }[];
  files: File[];
  dropEffect?: string;
}

const fileDrag = (...files: File[]): DragStub => ({
  types: ['Files'],
  items: files.map((file) => ({ kind: 'file', type: file.type })),
  files,
});

const textDrag = (): DragStub => ({ types: ['text/plain'], items: [{ kind: 'string', type: 'text/plain' }], files: [] });

const fire = (type: string, dataTransfer: DragStub, target: EventTarget = document.body) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
};

const jsonFile = () => new File(['{}'], 'plan.json', { type: 'application/json' });
const pngFile = () => new File(['x'], 'bild.png', { type: 'image/png' });

const setup = (enabled = true) => {
  const onDropFile = vi.fn();
  const hook = renderHook(({ on }) => useJsonFileDrop({ enabled: on, onDropFile }), { initialProps: { on: enabled } });
  return { onDropFile, hook };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('useJsonFileDrop', () => {
  it('imports a dropped JSON file and shows the overlay while dragging', () => {
    const { onDropFile, hook } = setup();
    const file = jsonFile();
    const drag = fileDrag(file);

    fire('dragenter', drag);
    expect(hook.result.current.isDraggingJson).toBe(true);
    expect(fire('dragover', drag).defaultPrevented).toBe(true);

    const drop = fire('drop', drag);
    expect(drop.defaultPrevented).toBe(true);
    expect(onDropFile).toHaveBeenCalledWith(file);
    expect(hook.result.current.isDraggingJson).toBe(false);
  });

  it('accepts a .json file whose type is only known on drop', () => {
    const { onDropFile, hook } = setup();
    const file = new File(['{}'], 'Plan.JSON', { type: '' });
    const drag = fileDrag(file);

    fire('dragenter', drag);
    expect(hook.result.current.isDraggingJson).toBe(false);
    expect(fire('dragover', drag).defaultPrevented).toBe(true);
    fire('drop', drag);
    expect(onDropFile).toHaveBeenCalledWith(file);
  });

  it('leaves other file types to the browser', () => {
    const { onDropFile, hook } = setup();
    const drag = fileDrag(pngFile());

    fire('dragenter', drag);
    expect(hook.result.current.isDraggingJson).toBe(false);
    expect(fire('dragover', drag).defaultPrevented).toBe(false);
    expect(fire('drop', drag).defaultPrevented).toBe(false);
    expect(onDropFile).not.toHaveBeenCalled();
  });

  it('ignores several files at once', () => {
    const { onDropFile } = setup();
    const drag = fileDrag(jsonFile(), jsonFile());

    expect(fire('dragover', drag).defaultPrevented).toBe(false);
    fire('drop', drag);
    expect(onDropFile).not.toHaveBeenCalled();
  });

  it('ignores drags without files', () => {
    const { onDropFile, hook } = setup();
    const drag = textDrag();

    fire('dragenter', drag);
    expect(hook.result.current.isDraggingJson).toBe(false);
    expect(fire('dragover', drag).defaultPrevented).toBe(false);
    expect(fire('drop', drag).defaultPrevented).toBe(false);
    expect(onDropFile).not.toHaveBeenCalled();
  });

  it('stays out of the way while a dialog is open', () => {
    const { onDropFile, hook } = setup();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    const drag = fileDrag(jsonFile());

    fire('dragenter', drag);
    expect(hook.result.current.isDraggingJson).toBe(false);
    expect(fire('dragover', drag).defaultPrevented).toBe(false);
    fire('drop', drag);
    expect(onDropFile).not.toHaveBeenCalled();
  });

  it('lets file inputs handle their own drops', () => {
    const { onDropFile } = setup();
    const input = document.createElement('input');
    input.type = 'file';
    document.body.appendChild(input);
    const drag = fileDrag(jsonFile());

    expect(fire('dragover', drag, input).defaultPrevented).toBe(false);
    expect(fire('drop', drag, input).defaultPrevented).toBe(false);
    expect(onDropFile).not.toHaveBeenCalled();
  });

  it('hides the overlay once the drag leaves the window', () => {
    const { hook } = setup();
    const drag = fileDrag(jsonFile());
    const child = document.createElement('div');
    document.body.appendChild(child);

    fire('dragenter', drag);
    fire('dragenter', drag, child);
    fire('dragleave', drag);
    expect(hook.result.current.isDraggingJson).toBe(true);
    fire('dragleave', drag, child);
    expect(hook.result.current.isDraggingJson).toBe(false);
  });

  it('does nothing when disabled', () => {
    const { onDropFile, hook } = setup(false);
    const drag = fileDrag(jsonFile());

    fire('dragenter', drag);
    expect(hook.result.current.isDraggingJson).toBe(false);
    expect(fire('dragover', drag).defaultPrevented).toBe(false);
    fire('drop', drag);
    expect(onDropFile).not.toHaveBeenCalled();
  });
});

describe('isJsonFile', () => {
  it('recognises JSON by type or extension', () => {
    expect(isJsonFile(jsonFile())).toBe(true);
    expect(isJsonFile(new File([''], 'export.json'))).toBe(true);
    expect(isJsonFile(pngFile())).toBe(false);
  });
});
