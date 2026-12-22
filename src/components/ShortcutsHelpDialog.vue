<template>
  <q-dialog :model-value="modelValue" @update:model-value="(v: boolean) => emit('update:modelValue', v)">
    <q-card class="dark-dialog-card shortcuts-card" dark>
      <q-card-section class="row items-center justify-between q-pb-sm">
        <div>
          <div class="text-h6">Keyboard Shortcuts</div>
          <div class="text-caption text-grey-4">
            Press <span class="inline-kbd">?</span> anytime to reopen this
          </div>
        </div>
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close shortcuts" />
      </q-card-section>

      <q-separator dark />

      <q-card-section class="scroll shortcuts-body">
        <section v-for="group in groups" :key="group.title" class="shortcut-group">
          <h3 class="shortcut-group-title">{{ group.title }}</h3>
          <div v-for="item in group.items" :key="`${group.title}-${item.label}`" class="shortcut-row">
            <span class="shortcut-keys">
              <kbd v-for="key in item.keys" :key="key" class="kbd">{{ key }}</kbd>
            </span>
            <span class="shortcut-label">{{ item.label }}</span>
          </div>
        </section>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const groups = [
  {
    title: 'Anywhere',
    items: [
      { keys: ['?'], label: 'Open this shortcuts dialog' },
      { keys: ['Esc'], label: 'Close dialogs and menus' },
    ],
  },
  {
    title: 'Song Library',
    items: [{ keys: ['/'], label: 'Focus the search box' }],
  },
  {
    title: 'Projector Console',
    items: [
      { keys: ['/'], label: 'Focus the song search' },
      { keys: ['→', '↓', 'PageDown'], label: 'Next slide' },
      { keys: ['←', '↑', 'PageUp'], label: 'Previous slide' },
      { keys: ['C'], label: 'Clear or restore lyrics' },
      { keys: ['B'], label: 'Toggle blackout screen' },
    ],
  },
  {
    title: 'Projector Display',
    items: [
      { keys: ['F'], label: 'Toggle fullscreen' },
      { keys: ['Double-click'], label: 'Toggle fullscreen' },
    ],
  },
];
</script>

<style scoped>
.shortcuts-card {
  width: min(440px, 92vw);
}

.shortcuts-body {
  max-height: 68vh;
  padding-top: 8px;
}

.shortcut-group {
  padding: 10px 0;
  border-bottom: 1px solid #214561;
}

.shortcut-group:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.shortcut-group-title {
  margin: 0 0 10px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #dfc37d;
}

.shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
}

.shortcut-keys {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  flex: none;
}

.kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-bottom-width: 2px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.76rem;
  font-weight: 700;
  color: #e8f1f8;
  line-height: 1.4;
}

.inline-kbd {
  display: inline-block;
  padding: 0 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.7rem;
  font-weight: 700;
  color: #e8f1f8;
}

.shortcut-label {
  font-size: 0.86rem;
  color: #dce7ef;
  text-align: right;
}
</style>
