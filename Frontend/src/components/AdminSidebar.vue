<template>
  <aside
    class="w-64 bg-sidebar text-white min-h-screen flex flex-col border-r border-sidebar-divider select-none shrink-0"
  >
    <!-- Logo & Tên hệ thống -->
    <div class="p-5 border-b border-sidebar-divider flex items-center gap-3">
      <div
        class="h-10 w-10 rounded-btn bg-primary p-1.5 flex items-center justify-center shrink-0"
      >
        <img
          src="../assets/images/catbook.png"
          alt="Logo"
          class="h-full w-full object-contain"
        />
      </div>
      <p class="text-xs font-bold tracking-wider">QUẢN LÝ MƯỢN SÁCH</p>
    </div>

    <!-- Thông tin tài khoản đăng nhập -->
    <div
      class="mx-3 my-3 p-3.5 rounded-btn bg-sidebar-user border border-sidebar-user-border flex items-center justify-between gap-2"
    >
      <p class="font-bold text-xs truncate">
        {{ auth.displayName || "Người dùng" }}
      </p>
      <span
        class="shrink-0 badge uppercase text-[10px]"
        :class="
          auth.isDocGia
            ? 'bg-amber-500/20 text-amber-400'
            : auth.isAdmin
              ? 'bg-primary/20 text-primary-light'
              : 'bg-blue-500/20 text-blue-400'
        "
      >
        {{ auth.isDocGia ? "Độc Giả" : auth.nhanVien?.CHUCVU || "Nhân Viên" }}
      </span>
    </div>

    <!-- Menu điều hướng -->
    <nav class="py-2 flex-1 px-3 space-y-1 overflow-y-auto">
      <!-- Menu dành riêng cho Độc Giả -->
      <template v-if="auth.isDocGia">
        <RouterLink
          to="/reader"
          class="sidebar-link"
          active-class="bg-primary text-white font-semibold"
        >
          <span>Cổng Dịch Vụ Độc Giả</span>
        </RouterLink>
      </template>

      <!-- Menu dành cho Thủ Thư và Admin -->
      <template v-else>
        <template v-if="auth.isAdmin">
          <RouterLink
            to="/admin"
            class="sidebar-link"
            active-class="bg-primary text-white font-semibold"
          >
            <span>Trang chủ</span>
          </RouterLink>
          <RouterLink
            to="/nhanvien"
            class="sidebar-link"
            active-class="bg-primary text-white font-semibold"
          >
            <span>Quản lý nhân viên</span>
          </RouterLink>
        </template>

        <RouterLink
          to="/theodoimuonsach"
          class="sidebar-link"
          active-class="bg-primary text-white font-semibold"
        >
          <span>Quản Lý Mượn Sách</span>
        </RouterLink>
        <RouterLink
          to="/sach"
          class="sidebar-link"
          active-class="bg-primary text-white font-semibold"
        >
          <span>Quản lý sách</span>
        </RouterLink>
        <RouterLink
          to="/theloai"
          class="sidebar-link"
          active-class="bg-primary text-white font-semibold"
        >
          <span>Quản lý thể loại sách</span>
        </RouterLink>
        <RouterLink
          to="/nhaxuatban"
          class="sidebar-link"
          active-class="bg-primary text-white font-semibold"
        >
          <span>Quản lý nhà xuất bản</span>
        </RouterLink>
        <RouterLink
          to="/docgia"
          class="sidebar-link"
          active-class="bg-primary text-white font-semibold"
        >
          <span>Quản lý độc giả</span>
        </RouterLink>
      </template>
    </nav>
  </aside>
</template>

<script setup>
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();
</script>
