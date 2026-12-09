import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/primitives/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/primitives/alert-dialog';
import { Button } from '@/components/primitives/button';
import { Input } from '@/components/primitives/input';
import { Label } from '@/components/primitives/label';
interface PlannerDialogsProps {
  saveTemplateDialog: boolean;
  onSaveTemplateDialogChange: (open: boolean) => void;
  templateName: string;
  onTemplateNameChange: (name: string) => void;
  onSaveTemplate: () => void;
  showDisableServerDialog: boolean;
  onShowDisableServerDialogChange: (open: boolean) => void;
  onConfirmDisableServer: () => void;
  showCloseConfirmDialog: boolean;
  isOpeningMigratedSession?: boolean;
  /** Esc asked before closing; the text says the session stays saved. */
  isEscapeCloseConfirm?: boolean;
  onShowCloseConfirmDialogChange: (open: boolean) => void;
  onConfirmCloseSession: () => void;
}

export const PlannerDialogs = ({
  saveTemplateDialog,
  onSaveTemplateDialogChange,
  templateName,
  onTemplateNameChange,
  onSaveTemplate,
  showDisableServerDialog,
  onShowDisableServerDialogChange,
  onConfirmDisableServer,
  showCloseConfirmDialog,
  isOpeningMigratedSession = false,
  isEscapeCloseConfirm = false,
  onShowCloseConfirmDialogChange,
  onConfirmCloseSession,
}: PlannerDialogsProps) => {
  const { t } = useTranslation('common');
  const closeConfirmActionRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Dialog open={saveTemplateDialog} onOpenChange={onSaveTemplateDialogChange}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('dialog.saveAsTemplate')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="templateName">{t('dialog.templateName')}</Label>
              <Input
                id="templateName"
                value={templateName}
                onChange={(e) => onTemplateNameChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    onSaveTemplate();
                  }
                }}
                placeholder={t('dialog.templateNamePlaceholder')}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onSaveTemplateDialogChange(false)}>
              {t('dialog.cancel')}
            </Button>
            <Button onClick={onSaveTemplate}>
              {t('dialog.save')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDisableServerDialog} onOpenChange={onShowDisableServerDialogChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('planner.disableServerModeTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('planner.disableServerModeText')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('planner.disableServerModeCancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive-hover"
              onClick={onConfirmDisableServer}
            >
              {t('planner.disableServerModeAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showCloseConfirmDialog} onOpenChange={onShowCloseConfirmDialogChange}>
        <AlertDialogContent
          onOpenAutoFocus={(event) => {
            // After Esc, Enter confirms: the dialog itself already guards
            // against the accidental key. Otherwise Cancel keeps the focus.
            if (!isEscapeCloseConfirm) return;
            event.preventDefault();
            closeConfirmActionRef.current?.focus({ preventScroll: true });
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t(isOpeningMigratedSession ? 'planner.openMigratedConfirmTitle' : 'planner.closeSessionConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(isEscapeCloseConfirm ? 'planner.escapeCloseConfirmText' : 'planner.closeSessionConfirmText')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t('planner.closeSessionConfirmCancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              ref={closeConfirmActionRef}
              // Closing after Esc loses nothing, so it is no destructive action.
              className={isEscapeCloseConfirm
                ? undefined
                : 'bg-destructive text-destructive-foreground hover:bg-destructive-hover'}
              onClick={() => {
                onConfirmCloseSession();
              }}
            >
              {t(isOpeningMigratedSession
                ? 'planner.openMigratedConfirmAction'
                : isEscapeCloseConfirm ? 'planner.escapeCloseConfirmAction' : 'planner.closeSessionConfirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
