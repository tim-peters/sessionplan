/**
 * Success toasts with an Undo link, for changes that are easy to regret
 * (deleting, converting). Workshop changes undo through the planner's history
 * and only while they are the latest change; the toast disappears as soon as
 * another change, Cmd+Z or a newer toast makes its Undo point elsewhere.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

const UNDO_TOAST_DURATION_MS = 8000;

/** A success toast whose action runs `onUndo`. Returns the toast's ID. */
export const showUndoToast = (message: string, undoLabel: string, onUndo: () => void) =>
  toast.success(message, {
    // Longer than the default: there is time to see the result before undoing it.
    duration: UNDO_TOAST_DURATION_MS,
    // An open details dialog disables pointer events on the page; Undo must stay clickable.
    style: { pointerEvents: 'auto' },
    action: { label: undoLabel, onClick: onUndo },
  });

/**
 * Shows the toast for one workshop change, addressed by its history key.
 * `latestUndoKey` and `undoStep` come from `useWorkshop()`.
 */
export const useUndoToast = (
  latestUndoKey: string | null,
  undoStep: (stepKey: string) => boolean,
) => {
  const { t } = useTranslation('common');
  const activeRef = useRef<{ toastId: string | number; stepKey: string } | null>(null);

  useEffect(() => {
    const active = activeRef.current;
    if (active && active.stepKey !== latestUndoKey) {
      toast.dismiss(active.toastId);
      activeRef.current = null;
    }
  }, [latestUndoKey]);

  return useCallback(
    (message: string, stepKey: string, onUndone?: () => void) => {
      if (activeRef.current) toast.dismiss(activeRef.current.toastId);
      const toastId = showUndoToast(message, t('actions.undo'), () => {
        if (undoStep(stepKey)) onUndone?.();
      });
      activeRef.current = { toastId, stepKey };
    },
    [t, undoStep],
  );
};
