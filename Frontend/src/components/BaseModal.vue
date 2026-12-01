<template>
  <div
    v-if="show"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
    @click.self="$emit('close')"
  >
    <div
      :class="[
        'w-full card-box p-6 shadow-lg space-y-4 max-h-[90vh] overflow-y-auto',
        maxWidth,
      ]"
    >
      <!-- Tiêu đề modal -->
      <div
        class="flex items-center justify-between pb-3 border-b border-border-subtle"
      >
        <h3 class="font-bold text-base text-text-main flex items-center gap-2">
          <slot name="title">{{ title }}</slot>
        </h3>
        <button
          type="button"
          @click="$emit('close')"
          :disabled="disableClose"
          class="text-text-muted hover:text-text-main transition-colors cursor-pointer disabled:opacity-50"
          aria-label="Đóng"
        >
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Nội dung modal -->
      <slot />
    </div>
  </div>
</template>

<script setup>
defineProps({
  show: { type: Boolean, default: false },
  title: { type: String, default: "" },
  maxWidth: { type: String, default: "max-w-md" },
  disableClose: { type: Boolean, default: false },
});

defineEmits(["close"]);
</script>
