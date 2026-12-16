import { Notify } from 'quasar';
import { register } from 'register-service-worker';

// The ready(), registered(), cached(), updatefound() and updated()
// events passes a ServiceWorkerRegistration instance in their arguments.
// ServiceWorkerRegistration: https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration

register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  updated(registration) {
    Notify.create({
      message: 'A new version of Psalmist App is available.',
      color: 'primary',
      timeout: 0,
      actions: [
        {
          label: 'Refresh',
          color: 'secondary',
          handler: () => {
            if (registration.waiting) {
              registration.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            window.location.reload();
          },
        },
        { label: 'Dismiss', color: 'white' },
      ],
    });
  },
});
