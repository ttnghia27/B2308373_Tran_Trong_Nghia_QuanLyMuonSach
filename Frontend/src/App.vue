<template>
  <div v-if="isAuthPage" class="min-h-screen bg-bg-page">
    <RouterView />
  </div>

  <div v-else class="flex h-screen bg-bg-page overflow-hidden font-sans">
    <!-- Sidebar trái (ẩn với Đọc giả) -->
    <AdminSidebar v-if="!auth.isDocGia" />

    <!-- Khu vực nội dung chính -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <Header />

      <main class="flex-1 overflow-y-auto p-6 bg-bg-page">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useRoute } from "vue-router";
import AdminSidebar from "@/components/AdminSidebar.vue";
import Header from "@/components/Header.vue";
import { useAuthStore } from "@/stores/auth";

const route = useRoute();
const auth = useAuthStore();

const isAuthPage = computed(() =>
  ["Login", "Register", "NotFound"].includes(route.name),
);
</script>
