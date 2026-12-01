<template>
  <header
    class="h-16 bg-bg-card border-b border-border-base px-6 flex items-center justify-between sticky top-0 z-30 font-sans"
  >
    <h2 class="text-lg font-bold text-text-main">
      {{ currentTitle }}
    </h2>

    <div class="flex items-center gap-3">
      <span class="text-xs text-text-muted hidden sm:inline-block">
        Xin chào, <strong>{{ auth.displayName || "Bạn" }}</strong>
      </span>
      <button
        type="button"
        @click="handleLogout"
        class="btn btn-danger-soft"
      >
        <i class="fa-solid fa-right-from-bracket"></i>
        <span>Đăng xuất</span>
      </button>
    </div>
  </header>
</template>

<script setup>
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const handleLogout = () => {
  auth.logout();
  router.replace({ name: "Login" });
};

const TITLE_MAP = {
  AdminDashboard: "Trang Chủ Thống Kê",
  Sach: "Quản Lý Sách",
  DocGia: "Quản Lý Độc Giả",
  NhanVien: "Quản Lý Nhân Viên",
  NhaXuatBan: "Quản Lý Nhà Xuất Bản",
  TheLoai: "Quản Lý Thể Loại Sách",
  TheoDoiMuonSach: "Quản Lý Mượn Sách & Duyệt Yêu Cầu",
  ReaderPortal: "Cổng Dịch Vụ Độc Giả",
};

const currentTitle = computed(
  () => TITLE_MAP[route.name] || "Hệ Thống Quản Lý Thư Viện",
);
</script>
