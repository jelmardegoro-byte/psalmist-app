import type { QDialogOptions } from 'quasar';

/**
 * Returns dialog options pre-styled for the app's dark theme so
 * `$q.dialog(...)` cards don't render as white boxes over dark pages.
 */
export function darkDialog(options: QDialogOptions): QDialogOptions {
  return {
    dark: true,
    ...options,
    ...(options.ok !== true && typeof options.ok === 'object'
      ? { ok: { color: 'primary', unelevated: true, ...options.ok } }
      : {}),
    ...(options.cancel !== true && typeof options.cancel === 'object'
      ? { cancel: { flat: true, color: 'grey-5', ...options.cancel } }
      : {}),
  };
}
