<template>
  <div class="page-container">
    <!-- Tiêu đề & Nút thêm -->
    <div class="page-header">
      <h1 class="page-title">Thể Loại Sách</h1>
      <button type="button" @click="openModal()" class="btn btn-primary">
        <i class="fa-solid fa-plus"></i>
        <span>Thêm thể loại</span>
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
          placeholder="Tìm kiếm thể loại theo mã, tên..."
          class="form-input pl-9"
        />
      </div>
      <button type="submit" class="btn btn-primary">
        <i class="fa-solid fa-magnifying-glass"></i>
        <span>Tìm kiếm</span>
      </button>
    </form>

    <!-- Bảng danh sách thể loại -->
    <div class="card-box overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã Thể Loại</th>
              <th>Tên Thể Loại</th>
              <th class="text-right">Tùy Chỉnh</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="tl in filteredList" :key="tl._id">
              <td>{{ tl.MATHELOAI || tl.MATL }}</td>
              <td>{{ tl.TENTHELOAI || tl.TENTL }}</td>
              <td class="text-right space-x-1.5 whitespace-nowrap">
                <button
                  type="button"
                  @click="openModal(tl)"
                  class="btn-icon-edit"
                  title="Sửa"
                >
                  <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button
                  v-if="auth.isAdmin"
                  type="button"
                  @click="handleDelete(tl._id)"
                  class="btn-icon-delete"
                  title="Xóa thể loại (Chỉ Admin)"
                >
                  <i class="fa-solid fa-trash"></i>
                </button>
              </td>
            </tr>

            <tr v-if="!filteredList.length">
              <td colspan="3" class="text-center py-10 text-text-muted">
                {{
                  isLoading
                    ? "Đang tải dữ liệu..."
                    : "Không tìm thấy thể loại nào."
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal thêm / sửa thể loại -->
    <BaseModal
      :show="showModal"
      :title="isEdit ? 'Cập Nhật Thể Loại' : 'Thêm Thể Loại Sách Mới'"
      @close="showModal = false"
    >
      <form @submit.prevent="handleSubmit" class="space-y-3 text-xs">
        <div>
          <label class="form-label">Mã thể loại</label>
          <input
            v-model.trim="form.MATHELOAI"
            :disabled="isEdit"
            required
            class="form-input font-mono uppercase"
          />
        </div>

        <div>
          <label class="form-label">Tên thể loại</label>
          <input v-model.trim="form.TENTHELOAI" required class="form-input" />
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
            <span>{{ isEdit ? "Lưu Thay Đổi" : "Thêm Thể Loại" }}</span>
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
import theloaiService from "@/services/theloaiService";

const auth = useAuthStore();
const theLoaiList = ref([]);
const searchKeyword = ref("");
const isLoading = ref(false);
const isSubmitting = ref(false);

const showModal = ref(false);
const editingId = ref(null);
const isEdit = computed(() => Boolean(editingId.value));

const emptyForm = () => ({ MATHELOAI: "", TENTHELOAI: "" });
const form = ref(emptyForm());

const filteredList = computed(() => {
  const kw = searchKeyword.value.toLowerCase();
  if (!kw) return theLoaiList.value;
  return theLoaiList.value.filter((tl) =>
    `${tl.MATHELOAI || tl.MATL || ""} ${tl.TENTHELOAI || tl.TENTL || ""}`
      .toLowerCase()
      .includes(kw),
  );
});

const openModal = (tl = null) => {
  editingId.value = tl?._id || null;
  form.value = tl
    ? {
        MATHELOAI: tl.MATHELOAI || tl.MATL || "",
        TENTHELOAI: tl.TENTHELOAI || tl.TENTL || "",
      }
    : emptyForm();
  showModal.value = true;
};

const fetchData = async () => {
  isLoading.value = true;
  try {
    theLoaiList.value = (await theloaiService.getAllTheLoai()) || [];
  } catch (err) {
    console.error("Lỗi khi tải thể loại:", err);
  } finally {
    isLoading.value = false;
  }
};

const handleSubmit = async () => {
  isSubmitting.value = true;
  try {
    const { MATHELOAI, TENTHELOAI } = form.value;
    const payload = {
      MATHELOAI,
      MATL: MATHELOAI,
      TENTHELOAI,
      TENTL: TENTHELOAI,
    };

    if (isEdit.value) {
      await theloaiService.updateTheLoai(editingId.value, payload);
    } else {
      await theloaiService.createTheLoai(payload);
    }
    alert(
      isEdit.value
        ? "Cập nhật thể loại thành công!"
        : "Thêm thể loại mới thành công!",
    );
    showModal.value = false;
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || err.message || "Lỗi khi lưu thể loại");
  } finally {
    isSubmitting.value = false;
  }
};

const handleDelete = async (id) => {
  if (!confirm("Bạn có chắc chắn muốn xóa thể loại này?")) return;
  try {
    await theloaiService.deleteTheLoai(id);
    alert("Xóa thành công!");
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || "Lỗi khi xóa thể loại");
  }
};

onMounted(fetchData);
</script>
