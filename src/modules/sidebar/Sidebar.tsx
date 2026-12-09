import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { BlockType, WorkshopItem, Person } from '@/types/workshop';
import {
  deleteBlockFromLibrary,
  deleteTemplate,
  restoreBlockToLibrary,
  restoreTemplate,
  WorkshopTemplate,
  BlockTemplate,
} from '@/lib/workshopStorage';
import { showUndoToast } from '@/hooks/useUndoToast';
import { useLibrary } from '@/contexts/LibraryContext';
import { useSidebarSections } from '@/hooks/useSidebarSections';
import { useLanguageSwitcher } from '@/hooks/useLanguageSwitcher';
import { useIsLg } from '@/hooks/use-lg';
import { cn } from '@/lib/utils';
import { DEFAULT_TYPE_COLOR, DEFAULT_PERSON_COLOR } from '@/lib/workshopDefaults';
import { BlockTypesPanel } from './BlockTypesPanel';
import { PersonsPanel } from './PersonsPanel';
import { LibraryPanel, TemplatesPanel } from './LibraryAndTemplatesPanel';
import { CollapsedView } from './CollapsedView';
import { SettingsPanel } from './SettingsPanel';
import { SidebarBottomBar, SidebarLogo, MobileCloseButton } from './SidebarBottomBar';
import { SidebarDialogs } from './SidebarDialogs';
import { createModuleLoader, useLoadedModule } from '@/lib/lazy-module';

// The AI import help (three import paths plus Radix Tabs) loads when first opened.
const aiImportHelpDialogLoader = createModuleLoader(() => import('./AiImportHelpDialog'));

interface SidebarProps {
  blockTypes: BlockType[];
  persons: Person[];
  onAddBlock: (blockTypeId: string) => void;
  onAddGroup: () => void;
  onAddBreakout: () => void;
  onAddFromLibrary: (item: WorkshopItem) => void;
  onLoadTemplate: (template: WorkshopTemplate) => void;
  onAddBlockType: (blockType: Omit<BlockType, 'id'>) => void;
  onUpdateBlockType: (id: string, updates: Partial<Omit<BlockType, 'id'>>) => void;
  onDeleteBlockType: (id: string) => void;
  onAddPerson: (person: Omit<Person, 'id'>) => void;
  onUpdatePerson: (id: string, updates: Partial<Omit<Person, 'id'>>) => void;
  onDeletePerson: (id: string) => void;
  showFullPreviewText?: boolean;
  onSetShowFullPreviewText?: (value: boolean) => void;
  playModeSounds?: boolean;
  onSetPlayModeSounds?: (value: boolean) => void;
  timeVisualizationStrip?: boolean;
  onSetTimeVisualizationStrip?: (value: boolean) => void;
  onExport?: () => void;
  onExportCsv?: () => void;
  onImport?: (file: File) => Promise<void>;
  onImportText?: (text: string) => Promise<void>;
  onReset?: () => void;
  onClearAll?: () => void;
  onSaveAsTemplate?: () => void;
  itemsCount?: number;
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  /** Open the optional feedback dialog from the settings menu. */
  onOpenFeedback?: () => void;
  onOpenKeyboardShortcuts?: () => void;
}

export const Sidebar = ({
  blockTypes,
  persons,
  onAddBlock,
  onAddGroup,
  onAddBreakout,
  onAddFromLibrary,
  onLoadTemplate,
  onAddBlockType,
  onUpdateBlockType,
  onDeleteBlockType,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
  showFullPreviewText,
  onSetShowFullPreviewText,
  playModeSounds,
  onSetPlayModeSounds,
  timeVisualizationStrip,
  onSetTimeVisualizationStrip,
  onExport,
  onExportCsv,
  onImport,
  onImportText,
  onReset: _onReset,
  onClearAll,
  onSaveAsTemplate,
  itemsCount: _itemsCount = 0,
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
  onOpenFeedback,
  onOpenKeyboardShortcuts,
}: SidebarProps) => {
  const {
    blocks: library,
    templates,
    isLoadingBlocks,
    isLoadingTemplates,
    refreshBlocks,
    refreshTemplates,
  } = useLibrary();

  const { expandedSections, toggleSection, openSection, closeSection } = useSidebarSections({
    onLibraryOpen: refreshBlocks,
    onTemplatesOpen: refreshTemplates,
  });

  const { locale, getTargetUrl } = useLanguageSwitcher();
  const { t } = useTranslation('common');

  const isLg = useIsLg();
  const collapsed = isCollapsed && isLg;

  const [newTypeColor, setNewTypeColor] = useState(DEFAULT_TYPE_COLOR);
  const [showNewTypeForm, setShowNewTypeForm] = useState(false);
  const [newPersonColor, setNewPersonColor] = useState(DEFAULT_PERSON_COLOR);
  const [showNewPersonForm, setShowNewPersonForm] = useState(false);
  const [showClearAllDialog, setShowClearAllDialog] = useState(false);
  const [editingBlockTypeId, setEditingBlockTypeId] = useState<string | null>(null);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<WorkshopTemplate | null>(null);
  const [showAiHelp, setShowAiHelp] = useState(false);
  const AiImportHelpDialog = useLoadedModule(aiImportHelpDialogLoader, showAiHelp)?.AiImportHelpDialog;

  const settingsRef = useRef<HTMLDivElement>(null);

  const handleSectionClick = useCallback(
    (section: keyof typeof expandedSections) => {
      if (isCollapsed) {
        onToggleCollapse();
        openSection(section);
      } else {
        toggleSection(section);
      }
    },
    [isCollapsed, onToggleCollapse, toggleSection, openSection],
  );

  const handleAddNewType = useCallback(
    (name: string, color: string) => {
      onAddBlockType({ name, color });
      setShowNewTypeForm(false);
    },
    [onAddBlockType],
  );

  const handleAddNewPerson = useCallback(
    (name: string, color: string) => {
      onAddPerson({ name, color });
      setShowNewPersonForm(false);
    },
    [onAddPerson],
  );

  const handleSaveBlockType = useCallback(
    (id: string, name: string, color: string) => {
      onUpdateBlockType(id, { name, color });
      setEditingBlockTypeId(null);
    },
    [onUpdateBlockType],
  );

  const handleSavePerson = useCallback(
    (id: string, name: string, color: string) => {
      onUpdatePerson(id, { name, color });
      setEditingPersonId(null);
    },
    [onUpdatePerson],
  );

  // Deleting asks no confirmation: the planner offers Undo instead.
  const handleDeleteBlockType = useCallback(
    (id: string) => {
      onDeleteBlockType(id);
      setEditingBlockTypeId(null);
    },
    [onDeleteBlockType],
  );

  const handleDeletePerson = useCallback(
    (id: string) => {
      onDeletePerson(id);
      setEditingPersonId(null);
    },
    [onDeletePerson],
  );

  // Library and templates live outside the plan's history: their Undo puts the entry back itself.
  const handleDeleteLibraryItem = useCallback(
    async (id: string) => {
      const deleted = await deleteBlockFromLibrary(id);
      refreshBlocks();
      if (!deleted) return;
      showUndoToast(t('actions.deleted.libraryBlock'), t('actions.undo'), async () => {
        await restoreBlockToLibrary(deleted);
        refreshBlocks();
      });
    },
    [refreshBlocks, t],
  );

  const handleDeleteTemplate = useCallback(
    async (id: string) => {
      const deleted = await deleteTemplate(id);
      refreshTemplates();
      if (!deleted) return;
      showUndoToast(t('actions.deleted.template'), t('actions.undo'), async () => {
        await restoreTemplate(deleted);
        refreshTemplates();
      });
    },
    [refreshTemplates, t],
  );

  const handleConfirmLoadTemplate = useCallback(() => {
    if (!pendingTemplate) return;
    onLoadTemplate(pendingTemplate);
    setPendingTemplate(null);
  }, [pendingTemplate, onLoadTemplate]);

  useEffect(() => {
    if (!expandedSections.settings) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        closeSection('settings');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [expandedSections.settings, closeSection]);

  const sidebarRef = useRef<HTMLElement>(null);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 lg:hidden print:hidden"
          onClick={onClose}
        />
      )}

      <aside
        ref={sidebarRef}
        className={cn(
          'fixed left-0 p-0 z-50',
          'bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/70 border-r lg:border lg:rounded-r-2xl shadow-sm',
          'transform transition-all duration-200 ease-out',
          'flex flex-col overflow-hidden',
          'print:hidden',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          collapsed
            ? 'top-[50dvh] -translate-y-1/2 h-auto max-h-[calc(100dvh-1.5rem)] w-16'
            : 'top-0 h-dvh w-72 lg:top-3 lg:h-[calc(100dvh-1.5rem)]',
        )}
      >
        {!collapsed && <SidebarLogo onCollapse={onToggleCollapse} />}
        {!collapsed && (
          <MobileCloseButton onClose={onClose} />
        )}

        <div
          className={cn(
            collapsed ? 'min-h-0 overflow-y-auto scrollbar-thin flex flex-col' : 'flex-1 overflow-y-auto scrollbar-thin flex flex-col pt-3 pb-2',
            'relative',
          )}
          data-nosnippet="true"
        >
          {expandedSections.settings && !collapsed && (
            <div className="absolute inset-0 bg-background/60 backdrop-blur-[1px] z-10" />
          )}

          {collapsed ? (
            <CollapsedView
              blockTypes={blockTypes}
              onAddBlock={onAddBlock}
              onAddGroup={onAddGroup}
              onAddBreakout={onAddBreakout}
              onExpand={onToggleCollapse}
            />
          ) : (
            <>
              <BlockTypesPanel
                blockTypes={blockTypes}
                isOpen={expandedSections.blockTypes}
                onToggle={() => handleSectionClick('blockTypes')}
                onAddBlock={onAddBlock}
                onAddGroup={onAddGroup}
                onAddBreakout={onAddBreakout}
                onAddBlockType={handleAddNewType}
                editingBlockTypeId={editingBlockTypeId}
                onStartEditBlockType={(id) =>
                  setEditingBlockTypeId((curr) => (curr === id ? null : id))
                }
                onUpdateBlockType={handleSaveBlockType}
                onDeleteBlockType={handleDeleteBlockType}
                showNewTypeForm={showNewTypeForm}
                newTypeColor={newTypeColor}
                onShowNewTypeForm={() => setShowNewTypeForm(true)}
                onHideNewTypeForm={() => {
                  setShowNewTypeForm(false);
                  setNewTypeColor(DEFAULT_TYPE_COLOR);
                }}
              />

              <PersonsPanel
                persons={persons}
                isOpen={expandedSections.persons}
                onToggle={() => handleSectionClick('persons')}
                onAddPerson={handleAddNewPerson}
                editingPersonId={editingPersonId}
                onStartEditPerson={(id) =>
                  setEditingPersonId((curr) => (curr === id ? null : id))
                }
                onUpdatePerson={handleSavePerson}
                onDeletePerson={handleDeletePerson}
                showNewPersonForm={showNewPersonForm}
                newPersonColor={newPersonColor}
                onShowNewPersonForm={() => setShowNewPersonForm(true)}
                onHideNewPersonForm={() => {
                  setShowNewPersonForm(false);
                  setNewPersonColor(DEFAULT_PERSON_COLOR);
                }}
              />

              <LibraryPanel
                library={library as BlockTemplate[]}
                isLoading={isLoadingBlocks}
                isOpen={expandedSections.library}
                onToggle={() => handleSectionClick('library')}
                onAddFromLibrary={onAddFromLibrary}
                onDeleteLibraryItem={handleDeleteLibraryItem}
              />

              <TemplatesPanel
                templates={templates}
                isLoading={isLoadingTemplates}
                isOpen={expandedSections.templates}
                onToggle={() => handleSectionClick('templates')}
                onLoadTemplate={(template) => setPendingTemplate(template)}
                onDeleteTemplate={handleDeleteTemplate}
                onSaveAsTemplate={onSaveAsTemplate}
              />
            </>
          )}
        </div>

        <div
          ref={settingsRef}
          className={cn(
            'flex-shrink-0 relative pb-[env(safe-area-inset-bottom)]',
            !collapsed ? 'border-t bg-muted/40' : 'border-t',
          )}
        >
          {expandedSections.settings && !collapsed && (
            <SettingsPanel
              showFullPreviewText={showFullPreviewText}
              onSetShowFullPreviewText={onSetShowFullPreviewText}
              playModeSounds={playModeSounds}
              onSetPlayModeSounds={onSetPlayModeSounds}
              timeVisualizationStrip={timeVisualizationStrip}
              onSetTimeVisualizationStrip={onSetTimeVisualizationStrip}
              onExport={onExport}
              onExportCsv={onExportCsv}
              onImport={onImport}
              onOpenFeedback={onOpenFeedback}
              onOpenKeyboardShortcuts={onOpenKeyboardShortcuts}
              onOpenAiHelp={() => setShowAiHelp(true)}
              onClearAll={() => setShowClearAllDialog(true)}
            />
          )}
          <SidebarBottomBar
            isCollapsed={collapsed}
            locale={locale}
            isSettingsOpen={expandedSections.settings}
            getTargetUrl={(target) => getTargetUrl(target)}
            onToggleSettings={() => handleSectionClick('settings')}
          />
        </div>
      </aside>

      <SidebarDialogs
        showClearAllDialog={showClearAllDialog}
        onShowClearAllDialogChange={setShowClearAllDialog}
        onClearAll={() => {
          onClearAll?.();
          setShowClearAllDialog(false);
        }}
        pendingTemplate={pendingTemplate}
        onClearPendingTemplate={() => setPendingTemplate(null)}
        onConfirmLoadTemplate={handleConfirmLoadTemplate}
      />
      {AiImportHelpDialog && (
        <AiImportHelpDialog
          open={showAiHelp}
          onOpenChange={setShowAiHelp}
          onImportText={onImportText}
          onImportFile={onImport}
        />
      )}
    </>
  );
};
