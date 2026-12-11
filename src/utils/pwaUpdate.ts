import {registerSW} from 'virtual:pwa-register';

type UpdateListener = (available: boolean) => void;

let updateAvailable = false;
let triggerUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;
const listeners = new Set<UpdateListener>();

function emit(): void {
  for (const fn of listeners) {
    fn(updateAvailable);
  }
}

/**
 * Registers the PWA service worker in prompt mode (no silent reload on controllerchange).
 * Updates are only activated when the user explicitly clicks the update banner.
 */
export function initPwaUpdateRegistration(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  triggerUpdateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateAvailable = true;
      emit();
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void registration.update().catch(() => {
            // Ignore offline SW update check errors
          });
        }
      });
    },
  });
}

export function getPwaUpdateAvailable(): boolean {
  return updateAvailable;
}

export function subscribePwaUpdate(listener: UpdateListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function applyPwaUpdate(): Promise<void> {
  if (!triggerUpdateFn) return;
  updateAvailable = false;
  emit();
  await triggerUpdateFn(true);
}

/**
 * Test helper to simulate waiting service worker update state without touching real SW APIs.
 */
export function setPwaUpdateStateForTest(
  available: boolean,
  applyFn: ((reloadPage?: boolean) => Promise<void>) | null = null
): void {
  updateAvailable = available;
  triggerUpdateFn = applyFn;
  emit();
}
