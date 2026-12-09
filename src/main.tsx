import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { ThemeProvider } from "next-themes";
import App from "./App.tsx";
import "./index.css";
import "./lib/i18n"; // Initialise i18next before anything renders
import { isPrerendering } from "./lib/prerender";
import { cacheLoadedContentForOffline } from "./lib/offline-content";
import { migrateStorageKeys, KEYS } from "./lib/workshopLocalStorage";

// Migrate legacy localStorage keys to the `sp:` namespace before rendering.
migrateStorageKeys();


// Registered after the window `load` event (`immediate: false`): installing
// the service worker downloads the whole precache, which must not compete
// with the page's own first-load requests. Once it is ready, the content JSON
// this first page load fetched is cached too, so the planner reloads offline.
if (!isPrerendering()) {
	registerSW({ immediate: false, onOfflineReady: () => void cacheLoadedContentForOffline() });
}

const rootElement = document.getElementById("root")!;
const app = (
	<ThemeProvider
		attribute="class"
		defaultTheme="system" // Can later be set to "system" to respect the user's OS preference
		enableSystem
		storageKey={KEYS.theme}
		disableTransitionOnChange
	>
		<App />
	</ThemeProvider>
);

// Static prerendered pages contain resolved route content, but the browser may
// still be loading the corresponding lazy route when startup begins. Hydrating
// would then compare that content with Suspense's loading fallback. The static
// HTML remains available for SEO; createRoot safely replaces it once the app is
// ready without triggering hydration mismatches.
createRoot(rootElement).render(app);
