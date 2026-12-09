import { Upload } from 'lucide-react';

interface FileDropOverlayProps {
  label: string;
}

/** Full-page hint shown while a file is dragged over the page. Purely visual. */
export const FileDropOverlay = ({ label }: FileDropOverlayProps) => (
  <div
    role="status"
    aria-live="polite"
    className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm print:hidden"
  >
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-primary text-center">
      <Upload className="h-8 w-8 text-primary" aria-hidden="true" />
      <p className="text-base font-semibold text-foreground">{label}</p>
    </div>
  </div>
);
