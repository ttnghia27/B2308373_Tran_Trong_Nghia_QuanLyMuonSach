<template>
  <div class="page-container">
    <!-- Tiêu đề & Nút thêm -->
    <div class="page-header">
      <h1 class="page-title">Đọc giả</h1>
      <button type="button" @click="openModal()" class="btn btn-primary">
        <i class="fa-solid fa-plus"></i>
        <span>Thêm đọc giả</span>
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
          placeholder="Tìm theo Mã đọc giả, Họ tên, SĐT..."
          class="form-input pl-9"
        />
      </div>
      <button type="submit" class="btn btn-primary">
        <i class="fa-solid fa-magnifying-glass"></i>
        <span>Tìm kiếm</span>
      </button>
    </form>

    <!-- Bảng danh sách đọc giả -->
    <div class="card-box overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã Độc Giả</th>
              <th>Họ và Tên</th>
              <th>Phái</th>
              <th>Ngày Sinh</th>
              <th>Địa Chỉ</th>
              <th class="text-right">Tùy chỉnh</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="dg in filteredList" :key="dg._id">
              <td>{{ dg.MADOCGIA }}</td>
              <td>
                <div class="font-bold">{{ dg.HOLOT }} {{ dg.TEN }}</div>
                <div class="text-text-muted">SĐT: {{ dg.DIENTHOAI }}</div>
              </td>
              <td>{{ genderLabel(dg.PHAI) }}</td>
              <td>{{ formatDate(dg.NGAYSINH) }}</td>
              <td :title="dg.DIACHI">{{ dg.DIACHI }}</td>
              <td class="text-right space-x-1.5 whitespace-nowrap">
                <button
                  type="button"
                  @click="openModal(dg)"
                  class="btn-icon-edit"
                  title="Sửa thông tin"
                >
                  <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button
                  v-if="auth.isAdmin"
                  type="button"
                  @click="handleDelete(dg._id)"
                  class="btn-icon-delete"
                  title="Xóa đọc giả (Chỉ Admin)"
                >
                  <i class="fa-solid fa-trash"></i>
                </button>
              </td>
            </tr>

            <tr v-if="!filteredList.length">
              <td colspan="6" class="text-center py-10 text-text-muted">
                {{
                  isLoading
                    ? "Đang tải dữ liệu..."
                    : "Không tìm thấy hồ sơ đọc giả nào."
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal thêm / sửa đọc giả -->
    <BaseModal
      :show="showModal"
      :title="isEdit ? 'Cập Nhật Hồ Sơ Độc Giả' : 'Cấp Thẻ Độc Giả Mới'"
      @close="showModal = false"
    >
      <form @submit.prevent="handleSubmit" class="space-y-3 text-xs">
        <div>
          <label class="form-label">Mã đọc giả</label>
          <input
            v-model.trim="form.MADOCGIA"
            :disabled="isEdit"
            required
            class="form-input uppercase"
          />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="form-label">Họ lót</label>
            <input v-model.trim="form.HOLOT" required class="form-input" />
          </div>
          <div>
            <label class="form-label">Tên</label>
            <input v-model.trim="form.TEN" required class="form-input" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="form-label">Phái</label>
            <select v-model="form.PHAI" class="form-input" required>
              <option disabled value="">Chọn giới tính</option>
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
            </select>
          </div>
          <div>
            <label class="form-label">Ngày sinh</label>
            <input
              v-model="form.NGAYSINH"
              type="date"
              required
              class="form-input"
            />
          </div>
        </div>

        <div>
          <label class="form-label">Số điện thoại</label>
          <input
            v-model.trim="form.DIENTHOAI"
            type="tel"
            required
            class="form-input"
          />
        </div>

        <div>
          <label class="form-label">Địa chỉ</label>
          <input v-model.trim="form.DIACHI" required class="form-input" />
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button
            type="button"
            @click="showModal = false"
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
            <span>{{ isEdit ? "Lưu Thay Đổi" : "Cấp Thẻ Mới" }}</span>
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
import docgiaService from "@/services/docgiaService";

const auth = useAuthStore();
const docGiaList = ref([]);
const searchKeyword = ref("");
const isLoading = ref(false);
const isSubmitting = ref(false);

const showModal = ref(false);
const editingId = ref(null);
const isEdit = computed(() => Boolean(editingId.value));

const emptyForm = () => ({
  MADOCGIA: "",
  HOLOT: "",
  TEN: "",
  PHAI: "Nam",
  NGAYSINH: "",
  DIENTHOAI: "",
  DIACHI: "",
});

const form = ref(emptyForm());

const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString("vi-VN") : "-";

const genderLabel = (value) =>
  value === "Nữ"
    ? "Nữ"
    : value === "Nam" || !value
      ? "Nam"
      : "Chưa cập nhật";

const filteredList = computed(() => {
  const kw = searchKeyword.value.toLowerCase();
  if (!kw) return docGiaList.value;
  return docGiaList.value.filter((dg) =>
    `${dg.MADOCGIA} ${dg.HOLOT} ${dg.TEN} ${dg.DIENTHOAI}`
      .toLowerCase()
      .includes(kw),
  );
});

const openModal = (dg = null) => {
  editingId.value = dg?._id || null;
  form.value = dg
    ? {
        MADOCGIA: dg.MADOCGIA || "",
        HOLOT: dg.HOLOT || "",
        TEN: dg.TEN || "",
        PHAI: dg.PHAI === "Nam" || dg.PHAI === "Nữ" ? dg.PHAI : "",
        NGAYSINH: dg.NGAYSINH?.slice(0, 10) || "",
        DIENTHOAI: dg.DIENTHOAI || "",
        DIACHI: dg.DIACHI || "",
      }
    : emptyForm();
  showModal.value = true;
};

const fetchData = async () => {
  isLoading.value = true;
  try {
    docGiaList.value = (await docgiaService.getAllDocGia()) || [];
  } catch (err) {
    console.error("Lỗi khi tải đọc giả:", err);
  } finally {
    isLoading.value = false;
  }
};

const handleSubmit = async () => {
  isSubmitting.value = true;
  try {
    if (isEdit.value) {
      await docgiaService.updateDocGia(editingId.value, form.value);
    } else {
      await docgiaService.createDocGia(form.value);
    }
    alert(
      isEdit.value
        ? "Cập nhật đọc giả thành công!"
        : "Cấp thẻ đọc giả mới thành công!",
    );
    showModal.value = false;
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || err.message || "Lỗi lưu đọc giả");
  } finally {
    isSubmitting.value = false;
  }
};

const handleDelete = async (id) => {
  if (!confirm("Bạn có chắc chắn muốn xóa hồ sơ đọc giả này?")) return;
  try {
    await docgiaService.deleteDocGia(id);
    alert("Xóa thành công!");
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || "Lỗi khi xóa đọc giả");
  }
};

onMounted(fetchData);
</script>
