<template>
  <q-page>
    <div class="screen-container">
      <section class="page-header">
        <div>
          <span class="header-kicker">SUPER USER ADMIN</span>
          <h1 class="screen-title">User &amp; Subscription Management</h1>
          <p class="header-copy">
            Approve new sign-ins, assign roles, and manage subscription plans and access status.
          </p>
        </div>
      </section>

      <q-banner
        v-if="store.usersSyncError"
        rounded
        class="bg-red-10 text-red-1 q-mb-md"
      >
        <template #avatar>
          <q-icon name="error_outline" color="red-3" />
        </template>
        <div>
          <strong>Firestore users sync failed:</strong> {{ store.usersSyncError }}
          <div class="text-caption text-red-2 q-mt-xs">
            Make sure <code>firestore.rules</code> is published in Firebase Console → Firestore
            Database → Rules.
          </div>
        </div>
      </q-banner>

      <section class="kpi-grid" aria-label="User summary">
        <div class="kpi-card">
          <span class="kpi-label">Total Users</span>
          <span class="kpi-value">{{ store.users.length }}</span>
        </div>
        <div class="kpi-card kpi-pending">
          <span class="kpi-label">Pending Approval</span>
          <span class="kpi-value">{{ pendingCount }}</span>
        </div>
        <div class="kpi-card kpi-active">
          <span class="kpi-label">Active Users</span>
          <span class="kpi-value">{{ activeCount }}</span>
        </div>
        <div class="kpi-card kpi-sub">
          <span class="kpi-label">Paid / Trial Plans</span>
          <span class="kpi-value">{{ subscribedCount }}</span>
        </div>
      </section>

      <section class="filter-bar">
        <q-input
          v-model="searchQuery"
          outlined
          dense
          dark
          clearable
          placeholder="Search by name or email..."
          class="search-input"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>

        <q-select
          v-model="statusFilter"
          outlined
          dense
          dark
          emit-value
          map-options
          :options="statusFilterOptions"
          label="Status"
          class="filter-select"
        />

        <q-select
          v-model="roleFilter"
          outlined
          dense
          dark
          emit-value
          map-options
          :options="roleFilterOptions"
          label="Role"
          class="filter-select"
        />
      </section>

      <section v-if="filteredUsers.length" class="users-list">
        <article v-for="member in filteredUsers" :key="member.id" class="user-card">
          <div class="user-main">
            <q-avatar size="42px" class="user-avatar">
              <img
                v-if="member.photoURL"
                :src="member.photoURL"
                alt=""
                referrerpolicy="no-referrer"
              />
              <span v-else>{{ getInitials(member.name) }}</span>
            </q-avatar>

            <div class="user-info">
              <div class="user-title-row">
                <span class="user-name">{{ member.name }}</span>
                <q-badge
                  v-if="member.id === store.user?.id"
                  color="info"
                  text-color="dark"
                  class="text-weight-bold"
                >
                  YOU
                </q-badge>
                <q-badge :color="roleColor(member.role)" class="text-uppercase text-weight-bold">
                  {{ member.role }}
                </q-badge>
                <q-badge
                  :color="statusColor(member.status)"
                  text-color="dark"
                  class="text-uppercase text-weight-bold"
                >
                  {{ member.status }}
                </q-badge>
              </div>
              <div class="user-email">{{ member.email }}</div>
              <div class="user-meta">
                <span>
                  Plan:
                  <strong class="text-uppercase">{{ member.subscriptionPlan }}</strong>
                  ({{ member.subscriptionStatus }})
                </span>
                <span v-if="member.subscriptionExpiresAt">
                  · Expires: {{ member.subscriptionExpiresAt }}
                </span>
                <span v-if="member.lastLoginAt">
                  · Last login: {{ formatDate(member.lastLoginAt) }}
                </span>
              </div>
            </div>
          </div>

          <div class="user-actions">
            <q-btn
              v-if="member.status === 'pending'"
              color="positive"
              text-color="dark"
              icon="check_circle"
              label="Approve"
              no-caps
              dense
              unelevated
              :loading="busyUserId === member.id"
              @click="quickApprove(member)"
            />

            <q-btn
              v-if="member.status === 'active' && member.id !== store.user?.id"
              outline
              color="warning"
              icon="pause_circle"
              label="Suspend"
              no-caps
              dense
              :loading="busyUserId === member.id"
              @click="quickSetStatus(member, 'suspended')"
            />

            <q-btn
              v-if="member.status === 'suspended'"
              outline
              color="positive"
              icon="play_circle"
              label="Reactivate"
              no-caps
              dense
              :loading="busyUserId === member.id"
              @click="quickSetStatus(member, 'active')"
            />

            <q-btn
              flat
              color="primary"
              icon="edit"
              label="Manage"
              no-caps
              dense
              @click="openEditDialog(member)"
            />
          </div>
        </article>
      </section>

      <section v-else class="empty-state">
        <q-icon name="group_off" size="42px" color="grey-5" />
        <p>No users match the current filters.</p>
      </section>
    </div>

    <q-dialog v-model="editDialogOpen" persistent>
      <q-card dark class="edit-dialog">
        <q-card-section class="dialog-header">
          <div>
            <div class="text-h6">Manage User Access</div>
            <div class="text-caption text-grey-4">{{ editingUser?.email }}</div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="dialog-body">
          <q-select
            v-model="draft.role"
            outlined
            dense
            dark
            emit-value
            map-options
            :options="roleOptions"
            label="Role"
            :disable="editingUser?.id === store.user?.id"
          />

          <q-select
            v-model="draft.status"
            outlined
            dense
            dark
            emit-value
            map-options
            :options="statusOptions"
            label="Account Status"
            :disable="editingUser?.id === store.user?.id"
          />

          <q-select
            v-model="draft.subscriptionPlan"
            outlined
            dense
            dark
            emit-value
            map-options
            :options="planOptions"
            label="Subscription Plan"
          />

          <q-select
            v-model="draft.subscriptionStatus"
            outlined
            dense
            dark
            emit-value
            map-options
            :options="subscriptionStatusOptions"
            label="Subscription Status"
          />

          <q-input
            v-model="draft.subscriptionExpiresAt"
            outlined
            dense
            dark
            type="date"
            clearable
            label="Subscription Expiry Date (optional)"
          />
        </q-card-section>

        <q-separator dark />

        <q-card-actions align="between" class="q-pa-md">
          <q-btn
            v-if="editingUser && editingUser.id !== store.user?.id"
            flat
            color="negative"
            icon="delete_outline"
            label="Remove User"
            no-caps
            :loading="savingEdit"
            @click="confirmRemoveUser"
          />
          <span v-else />

          <div class="row q-gutter-sm">
            <q-btn flat label="Cancel" no-caps v-close-popup />
            <q-btn
              color="primary"
              label="Save Changes"
              no-caps
              unelevated
              :loading="savingEdit"
              @click="saveUserChanges"
            />
          </div>
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { Notify, useQuasar } from 'quasar';
import { computed, reactive, ref } from 'vue';
import type {
  SubscriptionPlan,
  SubscriptionStatus,
  User,
  UserRole,
  UserStatus,
} from '@/models/worship';
import { useWorshipStore } from '@/stores/worship';

const $q = useQuasar();
const store = useWorshipStore();

const searchQuery = ref('');
const statusFilter = ref<'all' | UserStatus>('all');
const roleFilter = ref<'all' | UserRole>('all');
const busyUserId = ref<string | null>(null);

const editDialogOpen = ref(false);
const savingEdit = ref(false);
const editingUser = ref<User | null>(null);

const draft = reactive<{
  role: UserRole;
  status: UserStatus;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: string;
}>({
  role: 'member',
  status: 'pending',
  subscriptionPlan: 'free',
  subscriptionStatus: 'none',
  subscriptionExpiresAt: '',
});

const roleOptions = [
  { label: 'Super User (SU)', value: 'su' },
  { label: 'Admin', value: 'admin' },
  { label: 'Worship Leader', value: 'leader' },
  { label: 'Member', value: 'member' },
];

const statusOptions = [
  { label: 'Pending Approval', value: 'pending' },
  { label: 'Active', value: 'active' },
  { label: 'Suspended', value: 'suspended' },
];

const planOptions = [
  { label: 'Free', value: 'free' },
  { label: 'Trial', value: 'trial' },
  { label: 'Pro', value: 'pro' },
];

const subscriptionStatusOptions = [
  { label: 'None', value: 'none' },
  { label: 'Trialing', value: 'trialing' },
  { label: 'Active', value: 'active' },
  { label: 'Expired', value: 'expired' },
  { label: 'Canceled', value: 'canceled' },
];

const statusFilterOptions = [{ label: 'All Statuses', value: 'all' }, ...statusOptions];
const roleFilterOptions = [{ label: 'All Roles', value: 'all' }, ...roleOptions];

const pendingCount = computed(
  () => store.users.filter((item) => item.status === 'pending').length,
);
const activeCount = computed(
  () => store.users.filter((item) => item.status === 'active').length,
);
const subscribedCount = computed(
  () =>
    store.users.filter(
      (item) => item.subscriptionStatus === 'active' || item.subscriptionStatus === 'trialing',
    ).length,
);

const filteredUsers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  return store.users.filter((item) => {
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) return false;
    if (roleFilter.value !== 'all' && item.role !== roleFilter.value) return false;
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) || item.email.toLowerCase().includes(query)
    );
  });
});

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function roleColor(role: UserRole): string {
  switch (role) {
    case 'su':
      return 'deep-purple-5';
    case 'admin':
      return 'primary';
    case 'leader':
      return 'teal-6';
    default:
      return 'blue-grey-7';
  }
}

function statusColor(status: UserStatus): string {
  switch (status) {
    case 'active':
      return 'positive';
    case 'pending':
      return 'warning';
    default:
      return 'negative';
  }
}

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString();
}

async function quickApprove(member: User): Promise<void> {
  busyUserId.value = member.id;
  try {
    await store.updateUserAccess(member.id, {
      status: 'active',
      ...(member.subscriptionStatus === 'none'
        ? { subscriptionPlan: 'trial', subscriptionStatus: 'trialing' }
        : {}),
    });
    Notify.create({ type: 'positive', message: `Approved ${member.name}` });
  } catch (err) {
    console.error('Failed to approve user:', err);
    Notify.create({ type: 'negative', message: 'Could not approve user. Check Firestore rules.' });
  } finally {
    busyUserId.value = null;
  }
}

async function quickSetStatus(member: User, status: UserStatus): Promise<void> {
  busyUserId.value = member.id;
  try {
    await store.updateUserAccess(member.id, { status });
    Notify.create({
      type: 'positive',
      message: `${member.name} is now ${status}.`,
    });
  } catch (err) {
    console.error('Failed to update status:', err);
    Notify.create({ type: 'negative', message: 'Could not update user status.' });
  } finally {
    busyUserId.value = null;
  }
}

function openEditDialog(member: User): void {
  editingUser.value = member;
  draft.role = member.role;
  draft.status = member.status;
  draft.subscriptionPlan = member.subscriptionPlan;
  draft.subscriptionStatus = member.subscriptionStatus;
  draft.subscriptionExpiresAt = member.subscriptionExpiresAt ?? '';
  editDialogOpen.value = true;
}

async function saveUserChanges(): Promise<void> {
  if (!editingUser.value) return;
  savingEdit.value = true;
  try {
    await store.updateUserAccess(editingUser.value.id, {
      role: draft.role,
      status: draft.status,
      subscriptionPlan: draft.subscriptionPlan,
      subscriptionStatus: draft.subscriptionStatus,
      subscriptionExpiresAt: draft.subscriptionExpiresAt || '',
    });
    Notify.create({ type: 'positive', message: `Updated ${editingUser.value.name}` });
    editDialogOpen.value = false;
  } catch (err) {
    console.error('Failed to update user:', err);
    Notify.create({ type: 'negative', message: 'Could not save user changes.' });
  } finally {
    savingEdit.value = false;
  }
}

function confirmRemoveUser(): void {
  const target = editingUser.value;
  if (!target) return;
  $q.dialog({
    title: 'Remove User Profile',
    message: `Remove ${target.name} (${target.email}) from the user directory?`,
    dark: true,
    cancel: true,
    ok: { label: 'Remove', color: 'negative', unelevated: true },
  }).onOk(() => {
    void (async () => {
      savingEdit.value = true;
      try {
        await store.removeUserProfile(target.id);
        Notify.create({ type: 'positive', message: `Removed ${target.name}` });
        editDialogOpen.value = false;
      } catch (err) {
        console.error('Failed to remove user:', err);
        Notify.create({ type: 'negative', message: 'Could not remove user.' });
      } finally {
        savingEdit.value = false;
      }
    })();
  });
}
</script>

<style scoped>
.page-header {
  margin-bottom: 18px;
}

.header-kicker {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: #82b1ff;
  margin-bottom: 4px;
}

.header-copy {
  margin: 4px 0 0;
  color: #a9bac9;
  font-size: 0.92rem;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}

.kpi-card {
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(15, 29, 45, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-label {
  font-size: 0.78rem;
  color: #9cb0c2;
}

.kpi-value {
  font-size: 1.45rem;
  font-weight: 700;
  color: #f3f7fb;
}

.kpi-pending .kpi-value {
  color: #f6c945;
}

.kpi-active .kpi-value {
  color: #69f0ae;
}

.kpi-sub .kpi-value {
  color: #82b1ff;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.search-input {
  flex: 1 1 240px;
}

.filter-select {
  min-width: 165px;
}

.users-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.user-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(13, 27, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.user-main {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.user-avatar {
  background: rgba(25, 118, 210, 0.28);
  color: #e3f2fd;
  font-weight: 700;
  flex-shrink: 0;
}

.user-info {
  min-width: 0;
}

.user-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.user-name {
  font-weight: 600;
  color: #f4f7fb;
}

.user-email {
  font-size: 0.85rem;
  color: #9db0c2;
  word-break: break-all;
}

.user-meta {
  margin-top: 3px;
  font-size: 0.78rem;
  color: #7f95aa;
}

.user-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.empty-state {
  padding: 48px 16px;
  text-align: center;
  color: #9cb0c2;
  border-radius: 14px;
  border: 1px dashed rgba(255, 255, 255, 0.15);
}

.edit-dialog {
  width: min(440px, 92vw);
  background: #0d1b2a;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dialog-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (max-width: 760px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .user-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .user-actions {
    width: 100%;
    justify-content: flex-end;
  }
}

@media (max-width: 600px) {
  .page-header,
  .kpi-grid {
    margin-bottom: 14px;
  }

  .header-copy {
    font-size: 0.88rem;
    line-height: 1.4;
  }

  .kpi-grid {
    gap: 8px;
  }

  .kpi-card {
    min-height: 72px;
    padding: 10px 12px;
  }

  .kpi-value {
    font-size: 1.3rem;
  }

  .filter-bar {
    gap: 8px;
    margin-bottom: 12px;
  }

  .search-input {
    flex-basis: 100%;
  }

  .filter-select {
    flex: 1 1 calc(50% - 4px);
    min-width: 0;
  }

  .user-card {
    gap: 12px;
    padding: 12px;
  }

  .user-main {
    width: 100%;
    align-items: flex-start;
    gap: 10px;
  }

  .user-meta {
    line-height: 1.45;
  }

  .user-actions {
    justify-content: stretch;
  }

  .user-actions :deep(.q-btn) {
    flex: 1 1 0;
    min-height: 40px;
  }
}
</style>
