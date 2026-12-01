<template>
  <div class="page-container">
    <!-- Tiêu đề & Nút thêm -->
    <div class="page-header">
      <h1 class="page-title">Nhân Viên</h1>
      <button type="button" @click="openModal()" class="btn btn-primary">
        <i class="fa-solid fa-plus"></i>
        <span>Thêm nhân viên</span>
      </button>
    </div>

    <!-- Thanh tìm kiếm -->
    <form
      @submit.prevent
      class="flex flex-col sm:flex-row gap-2"
      role="search"
    >
      <div class="relative flex-1">
        <i
          class="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-xs"
        ></i>
        <input
          v-model.trim="searchKeyword"
          type="search"
          placeholder="Tìm theo Mã nhân viên (MSNV), Họ tên, Chức vụ, SĐT..."
          class="form-input pl-9"
        />
      </div>
      <button type="submit" class="btn btn-primary">
        <i class="fa-solid fa-magnifying-glass"></i>
        <span>Tìm kiếm</span>
      </button>
    </form>

    <!-- Bảng danh sách nhân viên -->
    <div class="card-box overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã Số Nhân Viên</th>
              <th>Họ và Tên</th>
              <th>Chức Vụ</th>
              <th>Địa Chỉ</th>
              <th class="text-right">Tùy Chỉnh</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="nv in filteredList" :key="nv._id">
              <td>{{ nv.MSNV }}</td>
              <td>
                <div class="font-bold">{{ nv.HOTENNV }}</div>
                <div class="text-text-muted">SĐT: {{ nv.SODIENTHOAI }}</div>
              </td>
              <td>{{ nv.CHUCVU || "Nhân Viên" }}</td>
              <td :title="nv.DIACHI">
                {{ nv.DIACHI || "Chưa cập nhật địa chỉ" }}
              </td>
              <td class="text-right space-x-1.5 whitespace-nowrap">
                <button
                  type="button"
                  @click="openModal(nv)"
                  class="btn-icon-edit"
                  title="Sửa thông tin"
                >
                  <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button
                  v-if="nv.MSNV !== auth.nhanVien?.MSNV"
                  type="button"
                  @click="handleDelete(nv._id)"
                  class="btn-icon-delete"
                  title="Xóa nhân viên"
                >
                  <i class="fa-solid fa-trash"></i>
                </button>
              </td>
            </tr>

            <tr v-if="!filteredList.length">
              <td colspan="5" class="text-center py-10 text-text-muted">
                {{
                  isLoading
                    ? "Đang tải dữ liệu..."
                    : "Không tìm thấy nhân viên nào."
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal thêm / sửa nhân viên -->
    <BaseModal
      :show="modal.show"
      :title="modal.isEdit ? 'Cập Nhật Nhân Viên' : 'Thêm Nhân Viên Mới'"
      @close="modal.show = false"
    >
      <form @submit.prevent="handleSubmit" class="space-y-3 text-xs">
        <div>
          <label class="form-label">Mã số nhân viên</label>
          <input
            v-model.trim="form.MSNV"
            :disabled="modal.isEdit"
            type="text"
            required
            class="form-input font-mono uppercase"
          />
        </div>

        <div>
          <label class="form-label">Họ và tên</label>
          <input
            v-model.trim="form.HOTENNV"
            type="text"
            required
            class="form-input"
          />
        </div>

        <div>
          <label class="form-label">
            {{
              modal.isEdit
                ? "Mật khẩu mới (Để trống nếu không đổi)"
                : "Mật khẩu khởi tạo"
            }}
          </label>
          <input
            v-model="form.PASSWORD"
            type="password"
            :required="!modal.isEdit"
            class="form-input"
          />
        </div>

        <div>
          <label class="form-label">Chức vụ</label>
          <select v-model="form.CHUCVU" required class="form-input">
            <option value="Nhân Viên">Nhân Viên</option>
            <option value="Admin">Admin</option>
          </select>
        </div>

        <div>
          <label class="form-label">Số điện thoại</label>
          <input
            v-model.trim="form.SODIENTHOAI"
            type="tel"
            required
            class="form-input"
          />
        </div>

        <div>
          <label class="form-label">Địa chỉ</label>
          <input
            v-model.trim="form.DIACHI"
            type="text"
            required
            class="form-input"
          />
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button
            type="button"
            @click="modal.show = false"
            class="btn btn-secondary"
          >
            Hủy
          </button>
          <button
            type="submit"
            :disabled="isSubmitting"
            class="btn btn-primary"
          >
            <i v-if="isSubmitting" class="fa-solid fa-spinner fa-spin"></i>
            <span>{{ modal.isEdit ? "Lưu Thay Đổi" : "Tạo Tài Khoản" }}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useAuthStore } from "@/stores/auth";
import BaseModal from "@/components/BaseModal.vue";
import nhanvienService from "@/services/nhanvienService";

const auth = useAuthStore();
const nhanVienList = ref([]);
const searchKeyword = ref("");
const isLoading = ref(false);
const isSubmitting = ref(false);

const defaultForm = {
  MSNV: "",
  HOTENNV: "",
  PASSWORD: "",
  CHUCVU: "Nhân Viên",
  SODIENTHOAI: "",
  DIACHI: "",
};

const form = ref({ ...defaultForm });
const modal = ref({ show: false, isEdit: false, targetId: null });

const filteredList = computed(() => {
  const kw = searchKeyword.value.toLowerCase();
  if (!kw) return nhanVienList.value;

  return nhanVienList.value.filter((nv) =>
    [nv.MSNV, nv.HOTENNV, nv.CHUCVU, nv.SODIENTHOAI]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(kw)),
  );
});

const openModal = (nv = null) => {
  modal.value = {
    show: true,
    isEdit: Boolean(nv),
    targetId: nv?._id || null,
  };

  form.value = nv
    ? {
        MSNV: nv.MSNV || "",
        HOTENNV: nv.HOTENNV || "",
        PASSWORD: "",
        CHUCVU: nv.CHUCVU || "Nhân Viên",
        SODIENTHOAI: nv.SODIENTHOAI || "",
        DIACHI: nv.DIACHI || "",
      }
    : { ...defaultForm };
};

const handleSubmit = async () => {
  try {
    isSubmitting.value = true;
    const payload = { ...form.value };

    if (modal.value.isEdit && !payload.PASSWORD) {
      delete payload.PASSWORD;
    }

    if (modal.value.isEdit) {
      await nhanvienService.updateNhanVien(modal.value.targetId, payload);
      alert("Cập nhật thông tin nhân viên thành công!");
    } else {
      await nhanvienService.createNhanVien(payload);
      alert("Tạo nhân viên mới thành công!");
    }

    modal.value.show = false;
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || err.message || "Lỗi lưu nhân viên");
  } finally {
    isSubmitting.value = false;
  }
};

const handleDelete = async (id) => {
  if (!confirm("Bạn có chắc chắn muốn xóa nhân viên này khỏi hệ thống?")) {
    return;
  }

  try {
    await nhanvienService.deleteNhanVien(id);
    alert("Xóa thành công!");
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || "Lỗi khi xóa nhân viên");
  }
};

const fetchData = async () => {
  try {
    isLoading.value = true;
    nhanVienList.value = (await nhanvienService.getAllNhanVien()) || [];
  } catch (err) {
    console.error("Lỗi khi tải nhân viên:", err);
  } finally {
    isLoading.value = false;
  }
};

onMounted(fetchData);
</script>
