import * as React from "react";
import type * as DrawerImpl from "./drawer-impl";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { createModuleLoader, prefetchWhenIdle, useLoadedModule } from "@/lib/lazy-module";

// Loading facade for the vaul drawer (`drawer-impl.tsx`). Every drawer in the
// app is the mobile variant of a desktop dialog, so vaul is fetched only on
// mobile (in idle time) or when a drawer actually opens. A closed `Drawer`
// renders nothing until then; its parts only ever render inside a loaded
// `Drawer`, so they can resolve the module synchronously.
const drawerLoader = createModuleLoader(() => import("./drawer-impl"));

const Drawer = (props: React.ComponentProps<typeof DrawerImpl.Drawer>) => {
  const isMobile = useIsMobile();
  const drawer = useLoadedModule(drawerLoader, !!props.open);

  React.useEffect(() => {
    if (isMobile) return prefetchWhenIdle(drawerLoader.load);
  }, [isMobile]);

  return drawer ? <drawer.Drawer {...props} /> : null;
};
Drawer.displayName = "Drawer";

type DrawerPart =
  | "DrawerPortal"
  | "DrawerOverlay"
  | "DrawerTrigger"
  | "DrawerClose"
  | "DrawerContent"
  | "DrawerTitle"
  | "DrawerDescription";

function deferredPart<K extends DrawerPart>(key: K) {
  type Part = (typeof DrawerImpl)[K];
  const Deferred = React.forwardRef<React.ElementRef<Part>, React.ComponentPropsWithoutRef<Part>>((props, ref) => {
    const Component = drawerLoader.get()?.[key] as React.ElementType | undefined;
    return Component ? <Component ref={ref} {...props} /> : null;
  });
  Deferred.displayName = key;
  return Deferred;
}

const DrawerPortal = deferredPart("DrawerPortal");
const DrawerOverlay = deferredPart("DrawerOverlay");
const DrawerTrigger = deferredPart("DrawerTrigger");
const DrawerClose = deferredPart("DrawerClose");
const DrawerContent = deferredPart("DrawerContent");
const DrawerTitle = deferredPart("DrawerTitle");
const DrawerDescription = deferredPart("DrawerDescription");

// Plain layout wrappers without vaul — no need to defer them.
const DrawerHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("grid gap-1.5 p-4 text-center sm:text-left", className)} {...props} />
);
DrawerHeader.displayName = "DrawerHeader";

const DrawerFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("mt-auto flex flex-col gap-2 p-4", className)} {...props} />
);
DrawerFooter.displayName = "DrawerFooter";

export {
  DrawerHeader,
  DrawerFooter,
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
};
