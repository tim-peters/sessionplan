import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="top-right"
      offset="60px"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background/95 group-[.toaster]:backdrop-blur group-[.toaster]:supports-[backdrop-filter]:bg-background/70 group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          // A bold text link, e.g. "Undo" after a deletion or conversion.
          actionButton: "!bg-transparent !text-foreground !font-bold !px-1 !-mr-1 underline underline-offset-2 hover:!text-muted-foreground",
          cancelButton: "!bg-muted !text-muted-foreground",
          closeButton: "!bg-muted !text-foreground !border-border hover:!bg-accent",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
