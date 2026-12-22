<template>
  <Transition name="page-fade">
    <WorshipLoader v-if="showLoader" />
  </Transition>
  <router-view :key="$route.path" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import WorshipLoader from '@/components/WorshipLoader.vue';
import { useWorshipStore } from '@/stores/worship';

const store = useWorshipStore();
const route = useRoute();
const router = useRouter();
const isRouting = ref(false);
const initialSplash = ref(true);

onMounted(() => {
  window.setTimeout(() => {
    initialSplash.value = false;
  }, 1400);
});

router.beforeEach(() => {
  isRouting.value = true;
});

router.afterEach(() => {
  isRouting.value = false;
});

router.onError(() => {
  isRouting.value = false;
});

const showLoader = computed(
  () => !route.meta.public && (initialSplash.value || !store.authReady || isRouting.value),
);
</script>

<style scoped>
.loader-fade-enter-active,
.loader-fade-leave-active {
  transition: opacity 0.3s ease;
}

.loader-fade-enter-from,
.loader-fade-leave-to {
  opacity: 0;
}

.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.3s ease;
}

.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
}
</style>
