<template>
  <div class="page-container">
    <!-- Tiêu đề & Nút thêm -->
    <div class="page-header">
      <h1 class="page-title">Sách</h1>
      <button type="button" @click="openModal()" class="btn btn-primary">
        <i class="fa-solid fa-plus"></i>
        <span>Thêm sách</span>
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
          placeholder="Tìm theo tên sách, tác giả, mã sách..."
          class="form-input pl-9"
        />
      </div>
      <button type="submit" class="btn btn-primary">
        <i class="fa-solid fa-magnifying-glass"></i>
        <span>Tìm kiếm</span>
      </button>
    </form>

    <!-- Bảng danh sách sách -->
    <div class="card-box overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã Sách</th>
              <th>Bìa Sách</th>
              <th>Tên Sách</th>
              <th>Tác Giả / Nguồn Gốc</th>
              <th>Đơn Giá</th>
              <th>Tiền Cọc</th>
              <th>Số Quyển</th>
              <th class="text-right">Tùy Chỉnh</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="book in filteredBooks" :key="book._id">
              <td>{{ book.MASACH }}</td>
              <td>
                <div
                  class="h-12 w-9 rounded-md bg-bg-input border border-border-base overflow-hidden flex items-center justify-center"
                >
                  <img
                    v-if="book.HINHAH || book.HINHANH"
                    :src="book.HINHAH || book.HINHANH"
                    class="h-full w-full object-cover"
                    alt="cover"
                  />
                  <i v-else class="fa-solid fa-book text-text-muted"></i>
                </div>
              </td>
              <td>
                <div class="font-bold">{{ book.TENSACH }}</div>
                <div class="text-text-muted">
                  Năm xuất bản: {{ book.NAMXUATBAN }}
                </div>
              </td>
              <td>{{ book["NGUONGOC/TACGIA"] || book.TACGIA }}</td>
              <td>{{ formatCurrency(book.DONGIA) }}</td>
              <td>{{ formatCurrency(book.TIENCOC || book.DONGIA) }}</td>
              <td>{{ book.SOQUYEN > 0 ? book.SOQUYEN : "Hết sách" }}</td>
              <td class="text-right space-x-1.5 whitespace-nowrap">
                <button
                  type="button"
                  @click="openModal(book)"
                  class="btn-icon-edit"
                  title="Sửa sách"
                >
                  <i class="fa-solid fa-pen-to-square"></i>
                </button>
                <button
                  v-if="auth.isAdmin"
                  type="button"
                  @click="handleDelete(book._id)"
                  class="btn-icon-delete"
                  title="Xóa sách (Chỉ Admin)"
                >
                  <i class="fa-solid fa-trash"></i>
                </button>
              </td>
            </tr>

            <tr v-if="!filteredBooks.length">
              <td colspan="8" class="text-center py-10 text-text-muted">
                {{
                  isLoading
                    ? "Đang tải dữ liệu..."
                    : "Không tìm thấy cuốn sách nào phù hợp."
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal thêm / sửa sách -->
    <BaseModal
      :show="showModal"
      :title="isEdit ? 'Cập Nhật Thông Tin Sách' : 'Thêm Sách Mới'"
      max-width="max-w-lg"
      @close="closeModal"
    >
      <form @submit.prevent="handleSubmit" class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="form-label">Mã sách</label>
            <input
              v-model.trim="form.MASACH"
              :disabled="isEdit"
              required
              class="form-input font-mono uppercase"
            />
          </div>
          <div>
            <label class="form-label">Tên sách</label>
            <input v-model.trim="form.TENSACH" required class="form-input" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="form-label">Thể loại</label>
            <select v-model="form.MATL" required class="form-input">
              <option
                v-for="tl in theLoaiList"
                :key="tl.MATL || tl.MATHELOAI"
                :value="tl.MATL || tl.MATHELOAI"
              >
                {{ tl.TENTL || tl.TENTHELOAI }}
              </option>
            </select>
          </div>
          <div>
            <label class="form-label">Nhà xuất bản</label>
            <select v-model="form.MANXB" required class="form-input">
              <option
                v-for="nxb in nxbList"
                :key="nxb.MANXB"
                :value="nxb.MANXB"
              >
                {{ nxb.TENNXB }}
              </option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="form-label">Tác giả / Nguồn gốc</label>
            <input
              v-model.trim="form['NGUONGOC/TACGIA']"
              required
              class="form-input"
            />
          </div>
          <div>
            <label class="form-label">Năm xuất bản</label>
            <input
              v-model.number="form.NAMXUATBAN"
              type="number"
              required
              class="form-input"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="form-label">Đơn giá (VNĐ)</label>
            <input
              v-model.number="form.DONGIA"
              type="number"
              min="0"
              required
              class="form-input"
            />
          </div>
          <div>
            <label class="form-label">Tiền cọc (VNĐ)</label>
            <input
              v-model.number="form.TIENCOC"
              type="number"
              min="0"
              required
              class="form-input"
            />
          </div>
          <div>
            <label class="form-label">Số quyển tồn</label>
            <input
              v-model.number="form.SOQUYEN"
              type="number"
              min="0"
              required
              class="form-input"
            />
          </div>
        </div>

        <div>
          <label for="book-cover" class="form-label">Ảnh bìa sách</label>
          <input
            id="book-cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            @change="handleImageChange"
            class="form-input"
          />
          <p class="mt-1 text-[11px] text-text-muted">
            JPG, PNG hoặc WEBP, tối đa 5 MB.
          </p>
          <img
            v-if="imagePreview"
            :src="imagePreview"
            alt="Xem trước ảnh bìa"
            class="mt-3 h-32 w-24 rounded-input border border-border-base object-cover"
          />
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button
            type="button"
            @click="closeModal"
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
            <span>{{ isEdit ? "Lưu Thay Đổi" : "Thêm Vào Kho" }}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref, computed, onBeforeUnmount, onMounted } from "vue";
import { useAuthStore } from "@/stores/auth";
import BaseModal from "@/components/BaseModal.vue";
import sachService from "@/services/sachService";
import theloaiService from "@/services/theloaiService";
import nhaxuatbanService from "@/services/nhaxuatbanService";

const auth = useAuthStore();
const bookList = ref([]);
const theLoaiList = ref([]);
const nxbList = ref([]);
const searchKeyword = ref("");
const isLoading = ref(false);
const isSubmitting = ref(false);

const showModal = ref(false);
const editingId = ref(null);
const isEdit = computed(() => Boolean(editingId.value));

const emptyForm = () => ({
  MASACH: "",
  TENSACH: "",
  MATL: theLoaiList.value[0]?.MATL || theLoaiList.value[0]?.MATHELOAI || "",
  DONGIA: 0,
  TIENCOC: 0,
  SOQUYEN: 0,
  NAMXUATBAN: new Date().getFullYear(),
  MANXB: nxbList.value[0]?.MANXB || "",
  "NGUONGOC/TACGIA": "",
  HINHAH: "",
});

const form = ref(emptyForm());

// Xử lý ảnh bìa xem trước
const selectedImage = ref(null);
const selectedImagePreview = ref("");
const imagePreview = computed(
  () => selectedImagePreview.value || form.value.HINHAH,
);

const clearSelectedImage = () => {
  if (selectedImagePreview.value)
    URL.revokeObjectURL(selectedImagePreview.value);
  selectedImage.value = null;
  selectedImagePreview.value = "";
};

const handleImageChange = (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    e.target.value = "";
    return alert("Ảnh bìa chỉ hỗ trợ định dạng JPG, PNG hoặc WEBP.");
  }
  if (file.size > 5 * 1024 * 1024) {
    e.target.value = "";
    return alert("Ảnh bìa không được vượt quá 5 MB.");
  }

  clearSelectedImage();
  selectedImage.value = file;
  selectedImagePreview.value = URL.createObjectURL(file);
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString("vi-VN")} đ`;

const filteredBooks = computed(() => {
  const kw = searchKeyword.value.toLowerCase();
  if (!kw) return bookList.value;
  return bookList.value.filter((b) =>
    `${b.MASACH} ${b.TENSACH} ${b["NGUONGOC/TACGIA"] || b.TACGIA || ""}`
      .toLowerCase()
      .includes(kw),
  );
});

const openModal = (book = null) => {
  clearSelectedImage();
  editingId.value = book?._id || null;
  form.value = book
    ? {
        MASACH: book.MASACH || "",
        TENSACH: book.TENSACH || "",
        MATL: book.MATL || "",
        DONGIA: book.DONGIA ?? 0,
        TIENCOC: book.TIENCOC ?? book.DONGIA ?? 0,
        SOQUYEN: book.SOQUYEN ?? 0,
        NAMXUATBAN: book.NAMXUATBAN || new Date().getFullYear(),
        MANXB: book.MANXB || "",
        "NGUONGOC/TACGIA": book["NGUONGOC/TACGIA"] || book.TACGIA || "",
        HINHAH: book.HINHAH || book.HINHANH || "",
      }
    : emptyForm();
  showModal.value = true;
};

const closeModal = () => {
  showModal.value = false;
  clearSelectedImage();
};

const fetchData = async () => {
  isLoading.value = true;
  try {
    const [books, tls, nxbs] = await Promise.all([
      sachService.getAllSach(),
      theloaiService.getAllTheLoai(),
      nhaxuatbanService.getAllNhaXuatBan(),
    ]);
    bookList.value = books || [];
    theLoaiList.value = tls || [];
    nxbList.value = nxbs || [];
  } catch (err) {
    console.error("Lỗi khi tải dữ liệu sách:", err);
  } finally {
    isLoading.value = false;
  }
};

const handleSubmit = async () => {
  isSubmitting.value = true;
  try {
    const payload = new FormData();
    Object.entries(form.value).forEach(([k, v]) => payload.append(k, v ?? ""));
    if (selectedImage.value) payload.append("cover", selectedImage.value);

    if (isEdit.value) {
      await sachService.updateSach(editingId.value, payload);
    } else {
      await sachService.createSach(payload);
    }
    alert(
      isEdit.value ? "Cập nhật sách thành công!" : "Thêm sách mới thành công!",
    );
    closeModal();
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || err.message || "Lỗi lưu sách");
  } finally {
    isSubmitting.value = false;
  }
};

const handleDelete = async (id) => {
  if (!confirm("Bạn có chắc chắn muốn xóa cuốn sách này khỏi kho?")) return;
  try {
    await sachService.deleteSach(id);
    alert("Xóa sách thành công!");
    await fetchData();
  } catch (err) {
    alert(err.response?.data?.message || "Lỗi khi xóa sách");
  }
};

onMounted(fetchData);
onBeforeUnmount(clearSelectedImage);
</script>
