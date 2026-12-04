<template>
  <div class="page-container">
    <!-- Banner chào mừng & Chuyển tab chính -->
    <div class="card-box p-5 page-header">
      <div>
        <h1 class="page-title">
          Xin chào, {{ auth.displayName || "Bạn đọc" }}!
        </h1>
        <p class="text-xs text-text-muted mt-1">
          Mã thẻ đọc giả:
          <strong class="text-primary">{{
            auth.user?.MADOCGIA || "DG..."
          }}</strong>
          | Tra cứu kho sách và theo dõi lịch sử mượn trả
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button type="button" @click="activeMainTab = 'books'" class="btn"
          :class="activeMainTab === 'books' ? 'btn-primary' : 'btn-secondary'">
          <i class="fa-solid fa-book-open"></i>
          <span>Kho Sách Thư Viện</span>
        </button>

        <button type="button" @click="activeMainTab = 'loans'" class="btn"
          :class="activeMainTab === 'loans' ? 'btn-primary' : 'btn-secondary'">
          <i class="fa-solid fa-clock-rotate-left"></i>
          <span>Phiếu Mượn Của Tôi</span>
          <span v-if="pendingCount > 0" class="px-1.5 rounded-full bg-amber-500 text-white text-[10px]"
            title="Số yêu cầu đang chờ duyệt">
            {{ pendingCount }}
          </span>
        </button>
      </div>
    </div>

    <!-- Thông báo trạng thái -->
    <p v-if="alertMessage.text" role="status"
      :class="alertMessage.type === 'success' ? 'alert-success' : 'alert-danger'">
      <span class="flex items-center gap-2">
        <i :class="alertMessage.type === 'success'
          ? 'fa-solid fa-circle-check'
          : 'fa-solid fa-circle-exclamation'
          "></i>
        {{ alertMessage.text }}
      </span>
      <button type="button" @click="alertMessage.text = ''" class="hover:opacity-75 cursor-pointer">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </p>

    <!-- TAB 1: KHO SÁCH & GỬI YÊU CẦU MƯỢN -->
    <section v-if="activeMainTab === 'books'" class="space-y-4">
      <!-- Thanh tìm kiếm & Lọc thể loại -->
      <div class="flex flex-col sm:flex-row gap-2.5">
        <div class="relative flex-1">
          <i
            class="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-xs"></i>
          <input v-model.trim="bookSearch" type="search" placeholder="Tìm theo tên sách, tác giả, mã sách..."
            class="form-input bg-bg-card pl-9" />
        </div>

        <select v-model="selectedCategory" class="form-input bg-bg-card sm:w-52">
          <option value="">Tất cả thể loại ({{ categories.length }})</option>
          <option v-for="tl in categories" :key="tl.MATL || tl.MATHELOAI" :value="tl.MATL || tl.MATHELOAI">
            {{ tl.TENTL || tl.TENTHELOAI }}
          </option>
        </select>
      </div>

      <!-- Danh sách sách -->
      <div v-if="isBooksLoading" class="py-12 text-center text-text-muted text-xs">
        <i class="fa-solid fa-spinner fa-spin text-lg mb-2 block"></i>
        Đang tải danh mục sách...
      </div>

      <div v-else-if="!filteredBooks.length" class="card-box py-12 text-center text-text-muted text-xs">
        Không tìm thấy cuốn sách nào phù hợp với bộ lọc thể loại hoặc từ khóa
        tìm kiếm.
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <div v-for="book in filteredBooks" :key="book._id" class="card-box p-4 flex flex-col justify-between">
          <div>
            <!-- Ảnh bìa & Tình trạng -->
            <div
              class="h-52 w-full bg-bg-input rounded-input h-100 overflow-hidden flex items-center justify-center relative mb-3 border border-border-subtle">
              <img v-if="book.HINHAH || book.HINHANH" :src="book.HINHAH || book.HINHANH"
                class="h-full w-full object-cover" alt="cover" />
              <i v-else class="fa-solid fa-book text-4xl text-text-muted"></i>

              <span class="badge absolute top-2 right-2 text-[10px]" :class="book.SOQUYEN > 0
                ? 'bg-primary text-btn-text'
                : 'bg-danger text-btn-text'
                ">
                {{ book.SOQUYEN > 0 ? `Còn ${book.SOQUYEN} quyển` : "Tạm hết" }}
              </span>
            </div>

            <!-- Thể loại -->
            <span v-if="categoryMap.get(book.MATL || book.MATHELOAI)"
              class="badge bg-primary/10 text-primary text-[10px] mb-1.5">
              {{ categoryMap.get(book.MATL || book.MATHELOAI) }}
            </span>

            <!-- Thông tin sách -->
            <h3 class="font-bold text-sm line-clamp-2 leading-snug">
              {{ book.TENSACH }}
            </h3>
            <p class="text-xs text-text-muted mt-1 flex items-center gap-1.5">
              <i class="fa-solid fa-user-pen text-[10px]"></i>
              <span>{{
                book["NGUONGOC/TACGIA"] || book.TACGIA || "Đang cập nhật"
              }}</span>
            </p>
            <p class="text-[11px] text-text-muted mt-0.5">
              Năm XB: {{ book.NAMXUATBAN || "-" }} | Mã: {{ book.MASACH }}
            </p>
          </div>

          <!-- Giá & Nút mượn sách -->
          <div class="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <span class="block text-[10px] uppercase tracking-wider text-text-muted">
                  Đơn giá
                </span>
                <span class="text-xs font-bold text-primary">
                  {{ formatCurrency(book.DONGIA) }}
                </span>
              </div>
              <div>
                <span class="block text-[10px] uppercase tracking-wider text-text-muted">
                  Tiền cọc
                </span>
                <span class="text-xs font-bold text-primary">
                  {{ formatCurrency(book.TIENCOC) }}
                </span>
              </div>
            </div>

            <button type="button" @click="openRequestModal(book)" :disabled="book.SOQUYEN <= 0" class="btn shrink-0"
              :class="book.SOQUYEN > 0
                ? 'btn-primary'
                : 'bg-bg-input text-text-muted'
                ">
              <span>{{ book.SOQUYEN > 0 ? "Mượn sách" : "Hết sách" }}</span>
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- TAB 2: PHIẾU MƯỢN CỦA TÔI -->
    <section v-else class="space-y-4">
      <!-- Bộ lọc trạng thái phiếu mượn -->
      <div class="flex flex-wrap gap-2 border-b border-border-subtle pb-3">
        <button v-for="subTab in myLoanTabs" :key="subTab.value" type="button" @click="activeLoanSubTab = subTab.value"
          class="tab-btn" :class="activeLoanSubTab === subTab.value ? 'tab-btn-active' : 'tab-btn-idle'
            ">
          <span>{{ subTab.label }}</span>
          <span class="px-1.5 rounded-full text-[10px]" :class="activeLoanSubTab === subTab.value
            ? 'bg-white/25 text-btn-text'
            : 'bg-border-base text-text-label'
            ">
            {{ subTab.count }}
          </span>
        </button>
      </div>

      <div v-if="isLoansLoading" class="py-12 text-center text-text-muted text-xs">
        <i class="fa-solid fa-spinner fa-spin text-lg mb-2 block"></i>
        Đang tải lịch sử mượn sách...
      </div>

      <div v-else-if="!filteredMyLoans.length" class="card-box py-12 text-center text-text-muted text-xs">
        Không có phiếu mượn nào trong mục này.
      </div>

      <!-- Bảng danh sách phiếu mượn -->
      <div v-else class="card-box overflow-hidden">
        <div class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tên Sách</th>
                <th>Ngày Mượn</th>
                <th>Hạn Trả</th>
                <th>Ngày Trả</th>
                <th>Tiền Phạt</th>
                <th>Trạng Thái</th>
                <th class="text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in filteredMyLoans" :key="item._id">
                <td>
                  <span class="font-bold block">
                    {{ item.SACH_INFO?.TENSACH || item.MASACH }}
                  </span>
                  <span class="text-[11px] text-text-muted">
                    Mã: {{ item.MASACH }}
                  </span>
                </td>

                <td>{{ formatDate(item.NGAYMUON) }}</td>
                <td>
                  <span :class="{ 'text-danger font-bold': isOverdue(item) }">
                    {{ formatDate(item.NGAYHENTRA) }}
                  </span>
                </td>
                <td>
                  {{ item.NGAYTRA ? formatDate(item.NGAYTRA) : "Chưa trả" }}
                </td>

                <td>
                  <span v-if="item.TIENPHAT > 0" class="text-danger font-bold">
                    {{ formatCurrency(item.TIENPHAT) }}
                  </span>
                  <span v-else class="text-text-muted">0 đ</span>
                </td>

                <td>
                  <span class="badge" :class="getStatusClass(item)">
                    {{ item.TRANGTHAI }}
                  </span>
                </td>

                <td class="text-right whitespace-nowrap">
                  <button v-if="
                    item.TRANGTHAI === 'Đang Mượn' ||
                    item.TRANGTHAI === 'Trễ Hạn'
                  " type="button" @click="openReturnModal(item)" class="btn btn-primary px-3 py-1.5"
                    title="Trả sách này">
                    <i class="fa-solid fa-arrow-rotate-left"></i>
                    <span>Trả sách</span>
                  </button>
                  <span v-else class="text-text-muted text-[11px]">-</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Modal đọc giả trả sách -->
    <BaseModal :show="Boolean(returningItem)" @close="returningItem = null">
      <template #title>
        <i class="fa-solid fa-arrow-rotate-left text-primary"></i>
        <span>Trả Sách Thư Viện</span>
      </template>

      <div v-if="returningItem" class="space-y-4 text-xs">
        <div class="space-y-1.5 bg-bg-page p-3 rounded-card border border-border-subtle">
          <p>
            Tên sách:
            <strong>{{
              returningItem.SACH_INFO?.TENSACH || returningItem.MASACH
            }}</strong>
          </p>
          <p>
            Hạn trả:
            <span class="font-semibold">{{
              formatDate(returningItem.NGAYHENTRA)
            }}</span>
          </p>
        </div>

        <div v-if="readerReturnLateDays > 0" class="alert-warning space-y-1">
          <p class="font-bold flex items-center gap-1.5">
            <i class="fa-solid fa-circle-exclamation"></i>
            Trễ hạn {{ readerReturnLateDays }} ngày
          </p>
          <p>
            Tiền phạt (5.000đ/ngày):
            <strong class="text-danger">{{
              formatCurrency(readerReturnLateFine)
            }}</strong>
          </p>
        </div>

        <div v-else class="alert-success justify-start">
          <i class="fa-solid fa-circle-check"></i>
          <span>Bạn đang trả sách đúng hạn. Không phát sinh phạt trễ hạn.</span>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button type="button" @click="returningItem = null" class="btn btn-secondary">
            Hủy
          </button>
          <button type="button" @click="confirmReaderReturn" :disabled="isReturning" class="btn btn-primary">
            <i v-if="isReturning" class="fa-solid fa-spinner fa-spin"></i>
            <i v-else class="fa-solid fa-check"></i>
            <span>Xác nhận trả sách</span>
          </button>
        </div>
      </div>
    </BaseModal>

    <!-- Modal gửi yêu cầu mượn sách -->
    <BaseModal :show="Boolean(requestingBook)" @close="requestingBook = null">
      <template #title>
        <i class="fa-solid fa-hand-holding-hand text-primary"></i>
        <span>Đăng Ký Mượn Sách</span>
      </template>

      <div v-if="requestingBook" class="space-y-4 text-xs">
        <div class="space-y-1.5 bg-bg-page p-3 rounded-card border border-border-subtle">
          <p>
            Tên sách: <strong>{{ requestingBook.TENSACH }}</strong>
          </p>
          <p>
            Mã sách:
            <span class="text-primary font-bold">{{
              requestingBook.MASACH
            }}</span>
          </p>
          <p>
            Tác giả:
            <strong>{{
              requestingBook["NGUONGOC/TACGIA"] || requestingBook.TACGIA || "-"
            }}</strong>
          </p>
          <p>
            Đơn giá quy định:
            <strong class="text-primary">{{
              formatCurrency(requestingBook.DONGIA)
            }}</strong>
          </p>
          <p>
            Tiền cọc quy định:
            <strong class="text-primary">{{
              formatCurrency(requestingBook.TIENCOC)
            }}</strong>
          </p>
          <p>
            Số quyển khả dụng:
            <span class="text-success font-bold">{{ requestingBook.SOQUYEN }} quyển</span>
          </p>
        </div>

        <div>
          <label class="form-label">Thời hạn mượn</label>
          <select v-model.number="borrowDuration" class="form-input">
            <option :value="7">7 ngày</option>
            <option :value="14">14 ngày (Mặc định)</option>
            <option :value="21">21 ngày</option>
            <option :value="30">30 ngày</option>
          </select>
          <p class="text-[11px] text-text-muted mt-1.5 italic">
            * Lưu ý: Khi gửi yêu cầu, số lượng sách sẽ được trừ trực tiếp và
            phiếu mượn ở trạng thái <strong>"Chờ duyệt"</strong>. Vui lòng đợi
            thủ thư phê duyệt để nhận sách.
          </p>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button type="button" @click="requestingBook = null" class="btn btn-secondary">
            Hủy
          </button>
          <button type="button" @click="confirmBorrowRequest" :disabled="isSubmittingRequest" class="btn btn-primary">
            <i v-if="isSubmittingRequest" class="fa-solid fa-spinner fa-spin"></i>
            <i v-else class="fa-solid fa-paper-plane"></i>
            <span>Xác nhận gửi yêu cầu</span>
          </button>
        </div>
      </div>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useAuthStore } from "@/stores/auth";
import BaseModal from "@/components/BaseModal.vue";
import sachService from "@/services/sachService";
import theloaiService from "@/services/theloaiService";
import theodoimuonsachService from "@/services/theodoimuonsachService";

const auth = useAuthStore();
const activeMainTab = ref("books"); // 'books' | 'loans'
const activeLoanSubTab = ref("ALL");

const books = ref([]);
const categories = ref([]);
const myLoans = ref([]);

const isBooksLoading = ref(false);
const isLoansLoading = ref(false);
const isSubmittingRequest = ref(false);
const isReturning = ref(false);

const bookSearch = ref("");
const selectedCategory = ref("");
const requestingBook = ref(null);
const returningItem = ref(null);
const borrowDuration = ref(14);
const alertMessage = ref({ type: "", text: "" });

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// --- Helpers ---
const formatCurrency = (val) =>
  val ? `${Number(val).toLocaleString("vi-VN")} đ` : "0 đ";

const formatDate = (dateStr) =>
  dateStr ? new Date(dateStr).toLocaleDateString("vi-VN") : "-";

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const isOverdue = (item) =>
  !item.NGAYTRA &&
  item.TRANGTHAI !== "Chờ Duyệt" &&
  item.TRANGTHAI !== "Từ Chối" &&
  Boolean(item.NGAYHENTRA) &&
  startOfDay(item.NGAYHENTRA) < startOfDay(new Date());

const getStatusClass = (item) => {
  switch (item.TRANGTHAI) {
    case "Chờ Duyệt":
      return "bg-warning-bg text-warning border border-warning-border";
    case "Đang Mượn":
      return isOverdue(item)
        ? "bg-danger-bg text-danger border border-danger-border"
        : "bg-info-bg text-info border border-info-border";
    case "Trễ Hạn":
    case "Mất Sách":
      return "bg-danger-bg text-danger border border-danger-border";
    case "Đã Trả":
      return "bg-success-bg text-success border border-success-border";
    case "Từ Chối":
      return "bg-bg-input text-text-muted border border-border-base";
    default:
      return "bg-bg-input text-text-label";
  }
};

// --- Computed: Map Thể loại ---
const categoryMap = computed(() => {
  const map = new Map();
  categories.value.forEach((c) => {
    const code = c.MATL || c.MATHELOAI;
    const name = c.TENTL || c.TENTHELOAI;
    if (code) map.set(code, name);
  });
  return map;
});

// --- Computed: Lọc sách kết hợp Thể loại (MATL) & Tìm kiếm từ khóa ---
const filteredBooks = computed(() => {
  const keyword = bookSearch.value.toLowerCase();
  const category = selectedCategory.value;

  return books.value.filter((b) => {
    const matchesCategory = !category || (b.MATL || b.MATHELOAI) === category;

    return (
      matchesCategory &&
      (!keyword ||
        [b.TENSACH, b.MASACH, b["NGUONGOC/TACGIA"], b.TACGIA].some((value) =>
          value?.toLowerCase().includes(keyword),
        ))
    );
  });
});

const pendingCount = computed(() => {
  return myLoans.value.filter((i) => i.TRANGTHAI === "Chờ Duyệt").length;
});

const LOAN_FILTERS = {
  ALL: () => true,
  ChoDuyet: (i) => i.TRANGTHAI === "Chờ Duyệt",
  DangMuon: (i) => i.TRANGTHAI === "Đang Mượn" && !isOverdue(i),
  TreHan: (i) =>
    (i.TRANGTHAI === "Trễ Hạn" || isOverdue(i)) && i.TRANGTHAI !== "Đã Trả",
  DaTra: (i) => i.TRANGTHAI === "Đã Trả",
  MatSach: (i) => i.TRANGTHAI === "Mất Sách",
  TuChoi: (i) => i.TRANGTHAI === "Từ Chối",
};

const myLoanTabs = computed(() => [
  { label: "Tất cả phiếu", value: "ALL", count: myLoans.value.length },
  {
    label: "Chờ duyệt",
    value: "ChoDuyet",
    count: myLoans.value.filter(LOAN_FILTERS.ChoDuyet).length,
  },
  {
    label: "Đang mượn",
    value: "DangMuon",
    count: myLoans.value.filter(LOAN_FILTERS.DangMuon).length,
  },
  {
    label: "Trễ hạn",
    value: "TreHan",
    count: myLoans.value.filter(LOAN_FILTERS.TreHan).length,
  },
  {
    label: "Đã trả",
    value: "DaTra",
    count: myLoans.value.filter(LOAN_FILTERS.DaTra).length,
  },
  {
    label: "Mất sách",
    value: "MatSach",
    count: myLoans.value.filter(LOAN_FILTERS.MatSach).length,
  },
]);

const filteredMyLoans = computed(() => {
  const filterFn = LOAN_FILTERS[activeLoanSubTab.value] || LOAN_FILTERS.ALL;
  return myLoans.value.filter(filterFn);
});

// Tính số ngày trễ hạn và phạt trễ của đọc giả khi trả sách
const readerReturnLateDays = computed(() => {
  if (!returningItem.value?.NGAYHENTRA) return 0;
  const diffMs =
    startOfDay(new Date()) -
    startOfDay(new Date(returningItem.value.NGAYHENTRA));
  return Math.max(0, Math.ceil(diffMs / MS_PER_DAY));
});

const readerReturnLateFine = computed(() => {
  return readerReturnLateDays.value * 5000;
});

// --- Actions ---
const fetchBooks = async () => {
  try {
    isBooksLoading.value = true;
    books.value = (await sachService.getAllSach()) || [];
  } catch (err) {
    console.error("Lỗi tải sách:", err);
  } finally {
    isBooksLoading.value = false;
  }
};

const fetchCategories = async () => {
  try {
    categories.value = (await theloaiService.getAllTheLoai()) || [];
  } catch (err) {
    console.error("Lỗi tải thể loại:", err);
  }
};

const fetchMyLoans = async () => {
  try {
    isLoansLoading.value = true;
    myLoans.value = (await theodoimuonsachService.getMyLoans()) || [];
  } catch (err) {
    console.error("Lỗi tải phiếu mượn cá nhân:", err);
  } finally {
    isLoansLoading.value = false;
  }
};

const openRequestModal = (book) => {
  requestingBook.value = book;
  borrowDuration.value = 14;
};

const openReturnModal = (item) => {
  returningItem.value = item;
};

// Đọc giả gửi yêu cầu mượn
const confirmBorrowRequest = async () => {
  if (!requestingBook.value) return;
  try {
    isSubmittingRequest.value = true;
    alertMessage.value = { type: "", text: "" };

    const res = await theodoimuonsachService.yeuCauMuon({
      MASACH: requestingBook.value.MASACH,
      SONGAYMUON: borrowDuration.value,
    });

    alertMessage.value = {
      type: "success",
      text:
        res.message ||
        "Đã gửi yêu cầu mượn sách thành công! Đã trừ 1 quyển tồn kho.",
    };
    requestingBook.value = null;

    // Cập nhật lại số lượng sách và danh sách phiếu mượn
    await Promise.all([fetchBooks(), fetchMyLoans()]);
    // Chuyển sang tab phiếu mượn để bạn đọc theo dõi
    activeMainTab.value = "loans";
    activeLoanSubTab.value = "ChoDuyet";
  } catch (err) {
    alert(
      err.response?.data?.message ||
      err.message ||
      "Lỗi khi gửi yêu cầu mượn sách",
    );
  } finally {
    isSubmittingRequest.value = false;
  }
};

// Đọc giả tự xác nhận trả sách
const confirmReaderReturn = async () => {
  if (!returningItem.value) return;
  try {
    isReturning.value = true;
    const res = await theodoimuonsachService.traSach(returningItem.value._id);
    alertMessage.value = {
      type: "success",
      text: res.message || "Trả sách thành công!",
    };
    returningItem.value = null;
    await Promise.all([fetchBooks(), fetchMyLoans()]);
  } catch (err) {
    alert(err.response?.data?.message || err.message || "Lỗi khi trả sách");
  } finally {
    isReturning.value = false;
  }
};

onMounted(async () => {
  await Promise.all([fetchBooks(), fetchCategories(), fetchMyLoans()]);
});
</script>
