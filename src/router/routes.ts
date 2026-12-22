import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  { path: '/login', component: () => import('@/pages/auth/LoginPage.vue') },
  {
    path: '/pending',
    component: () => import('@/pages/auth/PendingAccessPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/projector',
    component: () => import('@/pages/projector/ProjectorDisplayPage.vue'),
    meta: { public: true },
  },
  {
    path: '/shared-setlist/:shareId',
    component: () => import('@/pages/shared/SharedSetListPage.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', component: () => import('@/pages/dashboard/DashboardPage.vue'), meta: { requiresAuth: true } },
      { path: 'chord-sheet', component: () => import('@/pages/chord-sheet/ChordSheetPage.vue'), meta: { requiresAuth: true } },
      { path: 'songs', component: () => import('@/pages/song-database/SongDatabasePage.vue'), meta: { requiresAuth: true } },
      { path: 'setlists', component: () => import('@/pages/setlist/SetListBuilderPage.vue'), meta: { requiresAuth: true } },
      { path: 'project', component: () => import('@/pages/projector/LiveProjectorConsolePage.vue'), meta: { requiresAuth: true } },
      { path: 'history', component: () => import('@/pages/history/SetListHistoryPage.vue'), meta: { requiresAuth: true } },
      { path: 'account', component: () => import('@/pages/account/AccountPage.vue'), meta: { requiresAuth: true } },
      { path: 'users', component: () => import('@/pages/users/UserManagementPage.vue'), meta: { requiresAuth: true, requiresSu: true } },
    ],
  },

  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue'),
  },
];

export default routes;
