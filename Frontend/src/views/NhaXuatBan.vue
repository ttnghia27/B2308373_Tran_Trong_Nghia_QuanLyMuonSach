<template>
  <div class="page-container">
    <!-- Tiêu đề & Nút thêm -->
    <div class="page-header">
      <h1 class="page-title">Nhà Xuất Bản</h1>
      <button type="button" @click="openModal()" class="btn btn-primary">
        <i class="fa-solid fa-plus"></i>
        <span>Thêm nhà xuất bản</span>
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
          placeholder="Tìm kiếm NXB theo mã, tên hoặc địa chỉ..."
          class="form-input pl-9"
        />
      </div>
      <button type="submit" class="btn btn-primary">
        <i class="fa-solid fa-magnifying-glass"></i>
        <span>Tìm kiếm</span>
      </button>
    </form>

    <!-- Bảng danh sách nhà xuất bản -->
    <div class="card-box overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã NXB</th>
              <th>Tên Nhà Xuất Bản</th>
              <th>Địa Chỉ</th>
              <th class="text-right">Tùy Chỉnh</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="nxb in filteredList" :key="nxb._id">
              <td>{{ nxb.MANXB }}</td>
              <td>{{ nxb.TENNXB }}</td>
              <td :title="nxb.DIACHI">
                {{ nxb.DIACHI || "Chưa cập nhật địa chỉ" }}
              </td>
              <td class="text-right space-x-1.5 whitespace-nowrap">
                <button
                  type="button"
                  @click="openModal(nxb)"
                  class="btn-icon-edit"
                  title="Sửa"
                >
                  <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button
                  v-if="auth.isAdmin"
                  type="button"
                  @click="handleDelete(nxb._id)"
                  class="btn-icon-delete"
                  title="Xóa NXB (Chỉ Admin)"
                >
                  <i class="fa-solid fa-trash"></i>
                </button>
              </td>
            </tr>

            <tr v-if="!filteredList.length">
              <td colspan="4" class="text-center py-10 text-text-muted">
                {{
                  isLoading
                    ? "Đang tải dữ liệu..."
                    : "Không tìm thấy nhà xuất bản nào."
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal thêm / sửa NXB -->
    <BaseModal
      :show="showModal"
      :title="isEdit ? 'Cập Nhật Nhà Xuất Bản' : 'Thêm Nhà Xuất Bản Mới'"
      @close="showModal = false"
    >
      <form @submit.prevent="handleSubmit" class="space-y-3 text-xs">
        <div>
          <label class="form-label">Mã nhà xuất bản</label>
          <input
            v-model.trim="form.MANXB"
            :disabled="isEdit"
            required
            class="form-input uppercase"
          />
        </div>

        <div>
          <label class="form-label">Tên nhà xuất bản</label>
          <input v-model.trim="form.TENNXB" required class="form-input" />
        </div>

        <div>
          <label class="form-label">Địa chỉ</label>
          <textarea
            v-model.trim="form.DIACHI"
            rows="3"
            class="form-input"
          ></textarea>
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
            <span>{{ isEdit ? "Lưu Thay Đổi" : "Thêm NXB" }}</span>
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
import nhaxuatbanService from "@/services/nhaxuatbanService";

const auth = useAuthStore();
const nxbList = ref([]);
const searchKeyword = ref("");
const isLoading = ref(false);
const isSubmitting = ref(false);

const showModal = ref(false);
const editingId = ref(null);
const isEdit = computed(() => Boolean(editingId.value));

const emptyForm = () => ({ MANXB: "", TENNXB: "", DIACHI: "" });
const form = ref(emptyForm());

const filteredList = computed(() => {
  const kw = searchKeyword.value.toLowerCase();
  if (!kw) return nxbList.value;
  return nxbList.value.filter((n) =>
    `${n.MANXB} ${n.TENNXB} ${n.DIACHI}`.toLowerCase().includes(kw),
  );
});

const openModal = (nxb = null) => {
  editingId.value = nxb?._id || null;
  form.value = nxb
    ? {
        MANXB: nxb.MANXB || "",
        TENNXB: nxb.TENNXB || "",
        DIACHI: nxb.DIACHI || "",
      }
    : emptyForm();
  showModal.value = true;
};

const fetchData = async () => {
  isLoading.value = true;
  try {
    nxbList.value = (await nhaxuatbanService.getAllNhaXuatBan()) || [];
  } catch (err) {
    console.error("Lỗi khi tải NXB:", err);
  } finally {
    isLoading.value = false;
  }
};

const handleSubmit = async () => {
  isSubmitting.value = true;
  try {
    if (isEdit.value) {
      await nhaxuatbanService.updateNhaXuatBan(editingId.value, form.value);
    } else {
      await nhaxuatbanService.createNhaXuatBan(form.value);
    }
    alert(
      isEdit.value ? "Cập nhật NXB thành công!" : "Thêm NXB mới thành công!",
    );
    showModal.value = false;
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || err.message || "Lỗi khi lưu NXB");
  } finally {
    isSubmitting.value = false;
  }
};

const handleDelete = async (id) => {
  if (!confirm("Bạn có chắc chắn muốn xóa nhà xuất bản này?")) return;
  try {
    await nhaxuatbanService.deleteNhaXuatBan(id);
    alert("Xóa thành công!");
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || "Lỗi khi xóa NXB");
  }
};

onMounted(fetchData);
</script>
