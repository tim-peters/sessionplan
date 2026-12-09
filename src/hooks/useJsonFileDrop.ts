/**
 * useJsonFileDrop — Imports a JSON file dropped anywhere on the page.
 *
 * Role: Listens for native file drags on `window` and hands a dropped JSON
 *       file to `onDropFile`. Only drags that carry files are touched, so
 *       dnd-kit (pointer events), text and link drags keep working. Files that
 *       are recognisably not JSON keep the browser's default behaviour.
 *       Stays inactive while a dialog or popover is open and over file inputs,
 *       which handle drops themselves.
 * Used by: WorkshopPlanner
 */
import { useEffect, useRef, useState } from 'react';

const JSON_MIME = 'application/json';

type DragKind = 'json' | 'unknown' | 'other';

interface UseJsonFileDropOptions {
  enabled: boolean;
  onDropFile: (file: File) => unknown;
}

const carriesFiles = (event: DragEvent): boolean =>
  Array.from(event.dataTransfer?.types ?? []).includes('Files');

/** Browsers only expose MIME types while dragging, file names only on drop. */
const classifyDrag = (event: DragEvent): DragKind => {
  const fileItems = Array.from(event.dataTransfer?.items ?? []).filter((item) => item.kind === 'file');
  if (fileItems.length === 0) return 'unknown';
  if (fileItems.length > 1) return 'other';
  const { type } = fileItems[0];
  if (type === JSON_MIME) return 'json';
  return type === '' ? 'unknown' : 'other';
};

export const isJsonFile = (file: File): boolean =>
  file.type === JSON_MIME || file.name.toLowerCase().endsWith('.json');

const hasOpenDialog = (): boolean =>
  document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;

const isFileInput = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement && target.type === 'file';

const shouldIgnore = (event: DragEvent): boolean =>
  !carriesFiles(event) || hasOpenDialog() || isFileInput(event.target);

export const useJsonFileDrop = ({ enabled, onDropFile }: UseJsonFileDropOptions): { isDraggingJson: boolean } => {
  const [isDraggingJson, setIsDraggingJson] = useState(false);
  const onDropFileRef = useRef(onDropFile);
  onDropFileRef.current = onDropFile;

  useEffect(() => {
    if (!enabled) return;

    // dragenter/dragleave fire for every element crossed; count them so the
    // overlay only hides once the drag has really left the window.
    let depth = 0;
    const reset = () => {
      depth = 0;
      setIsDraggingJson(false);
    };

    const handleDragEnter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth += 1;
      setIsDraggingJson(!shouldIgnore(event) && classifyDrag(event) === 'json');
    };

    const handleDragLeave = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setIsDraggingJson(false);
    };

    const handleDragOver = (event: DragEvent) => {
      if (shouldIgnore(event)) return;
      const kind = classifyDrag(event);
      if (kind === 'other') return;
      // Allows the drop and stops the browser from opening the file.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };

    const handleDrop = (event: DragEvent) => {
      if (shouldIgnore(event)) {
        reset();
        return;
      }
      const kind = classifyDrag(event);
      if (kind === 'other') {
        reset();
        return;
      }
      event.preventDefault();
      reset();
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length !== 1 || !isJsonFile(files[0])) return;
      void onDropFileRef.current(files[0]);
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragend', reset);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('dragend', reset);
      window.removeEventListener('blur', reset);
      reset();
    };
  }, [enabled]);

  return { isDraggingJson };
};
