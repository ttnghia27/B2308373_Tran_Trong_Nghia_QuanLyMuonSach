<template>
  <main class="min-h-screen flex items-center justify-center bg-bg-page p-4">
    <div class="w-full max-w-lg card-box p-6 sm:p-8">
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
        <h1 class="text-2xl font-bold text-text-main">ĐĂNG KÝ THẺ ĐỘC GIẢ</h1>
      </div>

      <!-- Thông báo đăng ký thành công -->
      <div v-if="successMessage" class="space-y-4">
        <div class="alert-success flex-col items-start">
          <p class="font-bold">{{ successMessage }}</p>
          <p v-if="registeredId">
            Mã đọc giả của bạn: <strong>{{ registeredId }}</strong
            >. Bạn có thể dùng mã này hoặc số điện thoại để đăng nhập.
          </p>
        </div>
        <RouterLink
          to="/login?tab=docgia"
          class="btn btn-primary w-full py-3 text-sm"
        >
          Đăng Nhập Ngay
        </RouterLink>
      </div>

      <!-- Form đăng ký -->
      <form v-else @submit.prevent="handleRegister" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="sm:col-span-2">
            <label for="holot" class="form-label">Họ và tên đệm</label>
            <input
              id="holot"
              v-model.trim="form.HOLOT"
              type="text"
              required
              autofocus
              class="form-input-lg"
            />
          </div>

          <div>
            <label for="ten" class="form-label">Tên</label>
            <input
              id="ten"
              v-model.trim="form.TEN"
              type="text"
              required
              class="form-input-lg"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="ngaysinh" class="form-label">Ngày sinh</label>
            <input
              id="ngaysinh"
              v-model="form.NGAYSINH"
              type="date"
              required
              class="form-input-lg"
            />
          </div>

          <div>
            <label for="phai" class="form-label">Giới tính</label>
            <select id="phai" v-model="form.PHAI" class="form-input-lg">
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
            </select>
          </div>
        </div>

        <div>
          <label for="dienthoai" class="form-label">Số điện thoại</label>
          <div class="relative">
            <i
              class="fa-solid fa-phone pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm"
            ></i>
            <input
              id="dienthoai"
              v-model.trim="form.DIENTHOAI"
              type="tel"
              maxlength="10"
              placeholder="Nhập số điện thoại"
              required
              class="form-input-lg pl-10"
            />
          </div>
        </div>

        <div>
          <label for="diachi" class="form-label">Địa chỉ liên hệ</label>
          <div class="relative">
            <i
              class="fa-solid fa-location-dot pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm"
            ></i>
            <input
              id="diachi"
              v-model.trim="form.DIACHI"
              type="text"
              placeholder="Nhập địa chỉ liên hệ"
              required
              class="form-input-lg pl-10"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="password" class="form-label">Mật khẩu</label>
            <div class="relative">
              <i
                class="fa-solid fa-lock pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm"
              ></i>
              <input
                id="password"
                v-model="form.PASSWORD"
                :type="showPassword ? 'text' : 'password'"
                placeholder="Tối thiểu 3 ký tự"
                required
                minlength="3"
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

          <div>
            <label for="confirm-password" class="form-label"
              >Nhập lại mật khẩu</label
            >
            <div class="relative">
              <i
                class="fa-solid fa-lock pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted text-sm"
              ></i>
              <input
                id="confirm-password"
                v-model="confirmPassword"
                :type="showPassword ? 'text' : 'password'"
                placeholder="Nhập lại mật khẩu"
                required
                class="form-input-lg pl-10"
              />
            </div>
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
          <span>{{ isLoading ? "Đang tạo tài khoản..." : "Đăng Ký" }}</span>
        </button>
      </form>

      <!-- Liên kết quay lại đăng nhập -->
      <div
        class="mt-6 pt-4 border-t border-border-subtle text-center text-xs"
      >
        <RouterLink
          to="/login?tab=docgia"
          class="font-semibold text-primary hover:underline"
        >
          Đăng Nhập
        </RouterLink>
      </div>
    </div>
  </main>
</template>

<script setup>
import { ref } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const authStore = useAuthStore();

const form = ref({
  HOLOT: "",
  TEN: "",
  NGAYSINH: "",
  PHAI: "",
  DIACHI: "",
  DIENTHOAI: "",
  PASSWORD: "",
});

const confirmPassword = ref("");
const showPassword = ref(false);
const isLoading = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const registeredId = ref("");

const handleRegister = async () => {
  if (form.value.PASSWORD !== confirmPassword.value) {
    errorMessage.value = "Mật khẩu xác nhận không khớp.";
    return;
  }
  if (form.value.DIENTHOAI.length < 9) {
    errorMessage.value = "Số điện thoại không hợp lệ.";
    return;
  }

  try {
    isLoading.value = true;
    errorMessage.value = "";
    successMessage.value = "";

    const res = await authStore.registerDocGia(form.value);
    successMessage.value = res.message || "Đăng ký thành công!";
    registeredId.value = res.data?.MADOCGIA || "";
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message ||
      error.message ||
      "Đăng ký thất bại. Vui lòng kiểm tra lại thông tin.";
  } finally {
    isLoading.value = false;
  }
};
</script>
