<template>
  <main class="min-h-screen flex items-center justify-center bg-bg-page p-4">
    <div class="w-full max-w-md card-box p-6 sm:p-8">
      <!-- Logo & Tiêu đề -->
      <div class="flex items-center justify-center gap-3 mb-6">
        <div
          class="h-12 w-12 shrink-0 rounded-btn bg-primary p-1.5 flex items-center justify-center"
        >
          <img
            src="../assets/images/catbook.png"
            alt="Logo"
            class="h-full w-full object-contain"
          />
        </div>
        <h1 class="text-2xl font-bold text-text-main">QUẢN LÝ MƯỢN SÁCH</h1>
      </div>

      <!-- Chuyển đổi vai trò đăng nhập -->
      <div class="grid grid-cols-2 gap-1.5 p-1 bg-bg-input rounded-input mb-6">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          @click="switchTab(tab.value)"
          class="py-2 text-xs font-semibold rounded-btn transition-colors cursor-pointer"
          :class="
            activeTab === tab.value
              ? 'bg-bg-card text-primary shadow-card'
              : 'text-text-muted hover:text-text-main'
          "
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Form đăng nhập -->
      <form @submit.prevent="handleLogin" class="space-y-4">
        <div>
          <label for="login-id" class="form-label">
            {{ activeTab === "staff" ? "Mã số nhân viên" : "Mã đọc giả" }}
          </label>
          <div class="relative">
            <i
              class="fa-solid fa-user pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm"
            ></i>
            <input
              id="login-id"
              v-model.trim="username"
              type="text"
              :placeholder="
                activeTab === 'staff'
                  ? 'Nhập mã số nhân viên'
                  : 'Nhập mã đọc giả'
              "
              required
              autofocus
              class="form-input-lg pl-10"
            />
          </div>
        </div>

        <div>
          <label for="password" class="form-label">Mật khẩu</label>
          <div class="relative">
            <i
              class="fa-solid fa-lock pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm"
            ></i>
            <input
              id="password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Nhập mật khẩu"
              required
              class="form-input-lg pl-10 pr-10"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main text-sm transition-colors cursor-pointer"
            >
              <i
                class="fa-solid"
                :class="showPassword ? 'fa-eye-slash' : 'fa-eye'"
              ></i>
            </button>
          </div>
        </div>

        <div v-if="errorMessage" class="alert-danger">
          <span>{{ errorMessage }}</span>
        </div>

        <button
          type="submit"
          :disabled="isLoading"
          class="btn btn-primary w-full py-3 text-sm mt-2"
        >
          <i v-if="isLoading" class="fa-solid fa-spinner fa-spin"></i>
          <span>Đăng Nhập</span>
        </button>
      </form>

      <!-- Liên kết đăng ký cho Đọc giả -->
      <div
        v-if="activeTab === 'reader'"
        class="mt-6 pt-4 border-t border-border-subtle text-center text-xs"
      >
        <RouterLink
          to="/register"
          class="font-semibold text-primary hover:underline"
        >
          Đăng Ký
        </RouterLink>
      </div>
    </div>
  </main>
</template>

<script setup>
import { ref } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();

const tabs = [
  { label: "Admin / Nhân Viên", value: "staff" },
  { label: "Độc Giả", value: "reader" },
];

const isReaderQuery =
  route.query.tab === "docgia" || route.query.role === "reader";
const activeTab = ref(isReaderQuery ? "reader" : "staff");

const username = ref("");
const password = ref("");
const showPassword = ref(false);
const isLoading = ref(false);
const errorMessage = ref("");

const switchTab = (tab) => {
  activeTab.value = tab;
  errorMessage.value = "";
};

const handleLogin = async () => {
  if (!username.value || !password.value) {
    errorMessage.value = "Vui lòng nhập đầy đủ thông tin đăng nhập.";
    return;
  }

  try {
    isLoading.value = true;
    errorMessage.value = "";

    if (activeTab.value === "staff") {
      await authStore.login({
        MSNV: username.value,
        PASSWORD: password.value,
      });

      await router.replace({
        name: authStore.isAdmin ? "AdminDashboard" : "TheoDoiMuonSach",
      });
    } else {
      await authStore.loginDocGia({
        MADOCGIA: username.value,
        PASSWORD: password.value,
      });

      await router.replace({ name: "ReaderPortal" });
    }
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      error.message ||
      "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.";
  } finally {
    isLoading.value = false;
  }
};
</script>
