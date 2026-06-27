/**
 * Utility to detect if the app is running as a Tauri desktop application.
 */
export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/**
 * Utility to detect if the app is running as a bundled Tauri desktop application in production.
 */
export const isTauriProd = isTauri && import.meta.env.PROD;
