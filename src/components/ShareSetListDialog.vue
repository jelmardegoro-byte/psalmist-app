<template>
  <q-dialog v-model="isOpen" @hide="resetState">
    <q-card class="dark-dialog-card share-card" dark>
      <q-card-section class="row items-center justify-between q-pb-sm">
        <div>
          <div class="text-h6">Share Set List</div>
          <div class="text-caption text-grey-4">
            <template v-if="setList">
              {{ setList.title }} · {{ setList.songs.length }}
              {{ setList.songs.length === 1 ? 'song' : 'songs' }}
            </template>
          </div>
        </div>
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close dialog" />
      </q-card-section>

      <q-separator dark />

      <q-card-section class="column items-center q-pt-md q-pb-md">
        <template v-if="shareError">
          <q-icon name="error_outline" size="34px" color="amber-4" />
          <p class="share-error">{{ shareError }}</p>
        </template>

        <template v-else-if="publishing">
          <q-spinner-dots color="primary" size="40px" />
          <p class="text-caption text-grey-4 q-mt-sm q-mb-none">Publishing link…</p>
        </template>

        <template v-else-if="published">
          <div class="qr-frame">
            <svg
              v-if="qrSvgData"
              :viewBox="qrSvgData.viewBox"
              class="qr-image"
              shape-rendering="crispEdges"
              role="img"
              aria-label="QR code for shared set list"
            >
              <path :d="qrSvgData.path" fill="#071d30" />
            </svg>
            <span v-else class="text-caption text-negative">Could not generate QR code.</span>
          </div>

          <div class="qr-url-box q-mt-md">
            {{ shareUrl }}
          </div>

          <div class="text-caption text-grey-5 text-center q-mt-sm">
            Anyone with this link can view the lineup, keys, and lyrics.
            Re-share after edits to refresh the live page.
          </div>
        </template>
      </q-card-section>

      <q-card-actions align="right" class="q-px-md q-pb-md">
        <q-btn
          v-if="published"
          flat
          no-caps
          color="negative"
          icon="link_off"
          label="Stop Sharing"
          :loading="stopping"
          @click="stopSharing"
        />
        <q-btn flat no-caps color="grey-4" label="Close" v-close-popup />
        <q-btn
          v-if="published"
          unelevated
          no-caps
          color="primary"
          icon="content_copy"
          label="Copy Link"
          @click="copyLink"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { create as createQrCode } from 'qrcode';
import { Notify } from 'quasar';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { SetList } from '@/models/worship';
import { isFirebaseConfigured } from '@/services/firebaseAuth';
import { publishSharedSetList, unpublishSharedSetList } from '@/services/firestoreRepository';
import { useWorshipStore } from '@/stores/worship';
import { buildSharedSetListSnapshot } from '@/utils/setListShare';

const props = defineProps<{
  modelValue: boolean;
  setList: SetList | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const router = useRouter();
const store = useWorshipStore();

const publishing = ref(false);
const stopping = ref(false);
const published = ref(false);
const shareError = ref('');

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

const shareUrl = computed(() => {
  if (!props.setList) return '';
  const resolved = router.resolve({
    path: `/shared-setlist/${encodeURIComponent(props.setList.id)}`,
  });
  return typeof window === 'undefined'
    ? resolved.href
    : new URL(resolved.href, window.location.origin).toString();
});

const qrSvgData = computed(() => {
  try {
    if (!shareUrl.value) return null;
    const qr = createQrCode(shareUrl.value, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const margin = 2;
    let path = '';
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (qr.modules.data[y * size + x]) {
          path += `M${x + margin},${y + margin}h1v1h-1z`;
        }
      }
    }
    return {
      viewBox: `0 0 ${size + margin * 2} ${size + margin * 2}`,
      path,
    };
  } catch {
    return null;
  }
});

async function publishShare(): Promise<void> {
  shareError.value = '';
  published.value = false;
  const setList = props.setList;
  if (!setList) return;

  if (!isFirebaseConfigured) {
    shareError.value = 'Sharing is unavailable because Firebase is not configured.';
    return;
  }
  if (!store.hasActiveAccess) {
    shareError.value = store.user
      ? 'Your account does not have active access to share a set list.'
      : 'Sign in with an active account to share a set list.';
    return;
  }

  publishing.value = true;
  try {
    await publishSharedSetList(setList.id, buildSharedSetListSnapshot(setList, store.songs));
    published.value = true;
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    shareError.value = /permission/i.test(message)
      ? 'Firestore permission denied — deploy the updated firestore.rules.'
      : 'Could not publish the shared link. Check your connection and try again.';
  } finally {
    publishing.value = false;
  }
}

async function stopSharing(): Promise<void> {
  const setList = props.setList;
  if (!setList) return;
  stopping.value = true;
  try {
    await unpublishSharedSetList(setList.id);
    published.value = false;
    Notify.create({
      type: 'info',
      message: 'Sharing stopped — the link no longer works.',
      timeout: 2200,
    });
    isOpen.value = false;
  } catch {
    Notify.create({ type: 'warning', message: 'Could not stop sharing. Try again.' });
  } finally {
    stopping.value = false;
  }
}

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    Notify.create({ type: 'positive', message: 'Share link copied', timeout: 1800 });
  } catch {
    Notify.create({ type: 'warning', message: 'Could not copy link automatically.' });
  }
}

function resetState(): void {
  publishing.value = false;
  stopping.value = false;
  published.value = false;
  shareError.value = '';
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) void publishShare();
  },
);
</script>

<style scoped>
.share-card {
  width: min(400px, 92vw);
}

.share-error {
  margin: 8px 0 0;
  color: #f0d995;
  font-size: 0.86rem;
  text-align: center;
}

.qr-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 228px;
  height: 228px;
  padding: 10px;
  border-radius: 14px;
  background: #ffffff;
}

.qr-image {
  display: block;
  width: 100%;
  height: 100%;
}

.qr-url-box {
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(7, 29, 48, 0.7);
  border: 1px solid #214561;
  color: #b8c8d4;
  font-size: 0.74rem;
  word-break: break-all;
  text-align: center;
}
</style>
