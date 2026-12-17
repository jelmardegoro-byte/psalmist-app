import { defineRouter } from '#q-app';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';

import routes from './routes';
import { useWorshipStore } from '@/stores/worship';

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter((/* { store, ssrContext } */) => {
  const createHistory = import.meta.env.QUASAR_SERVER
    ? createMemoryHistory
    : import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  });

  Router.beforeEach(async (to) => {
    if (to.path === '/projector') return true;
    const store = useWorshipStore();
    await store.initializeAuth();
    const authenticated = Boolean(store.user);
    if (to.meta.requiresAuth && !authenticated) return '/login';
    if (to.path === '/login' && authenticated) {
      return store.hasActiveAccess ? '/dashboard' : '/pending';
    }
    if (authenticated && !store.hasActiveAccess && to.path !== '/pending') {
      return '/pending';
    }
    if (authenticated && store.hasActiveAccess && to.path === '/pending') {
      return '/dashboard';
    }
    if (to.meta.requiresSu && !store.isSuperUser) return '/dashboard';
    return true;
  });

  Router.onError((error, to) => {
    const message = error instanceof Error ? error.message : String(error);
    const isChunkLoadError =
      /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(
        message,
      );
    if (!isChunkLoadError) return;

    const reloadKey = 'psalmist_chunk_reload';
    if (sessionStorage.getItem(reloadKey) === to.fullPath) return;
    sessionStorage.setItem(reloadKey, to.fullPath);
    window.location.assign(Router.resolve(to).href);
  });

  return Router;
});
