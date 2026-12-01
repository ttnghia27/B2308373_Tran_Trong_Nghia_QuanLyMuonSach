<template>
  <div class="page-container">
    <!-- Tiêu đề & Nút lập phiếu tại quầy -->
    <div class="page-header">
      <div>
        <h1 class="page-title">Theo Dõi Mượn Sách</h1>
        <p class="text-xs text-text-muted mt-0.5">
          Quản lý duyệt mượn trực tuyến, mượn tại quầy, trả sách và thu tiền
          phạt
        </p>
      </div>

      <button type="button" @click="openBorrowModal" class="btn btn-primary">
        <i class="fa-solid fa-plus"></i>
        <span>Lập phiếu mượn tại quầy</span>
      </button>
    </div>

    <!-- Thông báo thành công -->
    <p v-if="borrowMessage.text && borrowMessage.type === 'success'" role="status" class="alert-success">
      <span class="flex items-center gap-2">
        <i class="fa-solid fa-circle-check"></i>
        {{ borrowMessage.text }}
      </span>
      <button type="button" @click="borrowMessage.text = ''" class="text-success hover:opacity-75 cursor-pointer">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </p>

    <!-- Bộ lọc Tabs & Tìm kiếm -->
    <div class="space-y-3">
      <div class="flex flex-wrap gap-2 pb-3 border-b border-border-subtle">
        <button v-for="tab in statusTabs" :key="tab.value" type="button" @click="activeTab = tab.value" class="tab-btn"
          :class="activeTab === tab.value ? 'tab-btn-active' : 'tab-btn-idle'">
          <span>{{ tab.label }}</span>
          <span class="px-1.5 rounded-full text-[10px]" :class="activeTab === tab.value
            ? 'bg-white/25 text-btn-text'
            : 'bg-border-base text-text-label'
            ">
            {{ tab.count }}
          </span>
        </button>
      </div>

      <form @submit.prevent class="flex flex-col sm:flex-row gap-2" role="search">
        <div class="relative flex-1">
          <i
            class="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted text-xs"></i>
          <input v-model.trim="searchKeyword" type="search"
            placeholder="Tìm theo Mã độc giả, Họ tên, Mã sách, Tên sách..." class="form-input pl-9" />
        </div>
        <button type="submit" class="btn btn-primary">
          <i class="fa-solid fa-magnifying-glass"></i>
          <span>Tìm kiếm</span>
        </button>
      </form>
    </div>

    <!-- Bảng dữ liệu phiếu mượn -->
    <div class="card-box overflow-hidden">
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th v-for="header in TABLE_HEADERS" :key="header">
                {{ header }}
              </th>
            </tr>
          </thead>

          <tbody>
            <tr v-if="isLoading">
              <td :colspan="TABLE_HEADERS.length" class="py-10 text-center text-text-muted">
                <i class="fa-solid fa-spinner fa-spin mr-2"></i> Đang tải dữ
                liệu...
              </td>
            </tr>

            <tr v-else-if="!filteredList.length">
              <td :colspan="TABLE_HEADERS.length" class="py-10 text-center text-text-muted">
                Không có phiếu mượn nào phù hợp với bộ lọc.
              </td>
            </tr>

            <tr v-else v-for="item in filteredList" :key="item._id">
              <!-- Sách -->
              <td>
                <span class="font-bold block">
                  {{ item.SACH_INFO?.TENSACH || item.MASACH }}
                </span>
                <span class="text-[11px] text-text-muted">
                  Mã: {{ item.MASACH }}
                </span>
              </td>

              <!-- Độc giả -->
              <td>
                <span class="block font-bold">
                  {{ item.DOCGIA_INFO?.HOTEN || item.MADOCGIA }}
                </span>
                <span class="text-[11px] text-text-muted block">
                  Mã: {{ item.MADOCGIA }}
                  <template v-if="item.DOCGIA_INFO?.DIENTHOAI">
                    - {{ item.DOCGIA_INFO.DIENTHOAI }}
                  </template>
                </span>
              </td>

              <!-- Ngày mượn, Hạn trả, Ngày trả -->
              <td>{{ formatDate(item.NGAYMUON) }}</td>
              <td>
                <span :class="{ 'text-danger font-bold': isOverdue(item) }">
                  {{ formatDate(item.NGAYHENTRA) }}
                </span>
              </td>
              <td>
                {{ item.NGAYTRA ? formatDate(item.NGAYTRA) : "Chưa trả" }}
              </td>

              <!-- Tiền phạt -->
              <td>
                <div v-if="item.TIENPHAT > 0">
                  <div class="font-bold text-danger">
                    {{ formatCurrency(item.TIENPHAT) }}
                  </div>
                  <div v-if="getLateDays(item) > 0" class="text-[11px] text-text-muted">
                    Lý do: Trễ {{ getLateDays(item) }} ngày + hư sách nếu có
                  </div>
                  <div v-else class="text-[11px] text-warning">
                    Lý do: Phạt hư sách
                  </div>
                </div>
                <span v-else class="text-text-muted">-</span>
              </td>

              <!-- Trạng thái -->
              <td>
                <span class="badge text-nowrap" :class="getStatusClass(item)">
                  {{ item.TRANGTHAI }}
                </span>
              </td>

              <!-- Thao tác -->
              <td class="text-right space-x-1.5 whitespace-nowrap">
                <!-- Duyệt & Từ chối khi ở trạng thái Chờ Duyệt -->
                <template v-if="item.TRANGTHAI === 'Chờ Duyệt'">
                  <button type="button" @click="handleApprove(item)" :disabled="isProcessingId === item._id"
                    class="btn btn-primary px-2.5 py-1.5" title="Duyệt yêu cầu mượn sách này">
                    <i v-if="isProcessingId === item._id" class="fa-solid fa-spinner fa-spin"></i>
                    <i v-else class="fa-solid fa-check"></i>
                    <span>Duyệt</span>
                  </button>

                  <button type="button" @click="openRejectModal(item)" :disabled="isProcessingId === item._id"
                    class="btn btn-danger-soft px-2.5 py-1.5" title="Từ chối yêu cầu">
                    <i class="fa-solid fa-ban"></i>
                    <span>Từ chối</span>
                  </button>
                </template>

                <!-- Trả sách khi Đang Mượn hoặc Trễ Hạn -->
                <button v-else-if="
                  item.TRANGTHAI === 'Đang Mượn' ||
                  item.TRANGTHAI === 'Trễ Hạn'
                " type="button" @click="openReturnModal(item)" class="btn btn-primary px-2.5 py-1.5"
                  title="Xác nhận trả sách & tính phạt">
                  <i class="fa-solid fa-arrow-rotate-left"></i>
                  <span>Trả sách</span>
                </button>

                <!-- Xóa (Chỉ Admin) -->
                <button v-if="auth.isAdmin" type="button" @click="handleDelete(item._id)" class="btn-icon-delete"
                  title="Xóa phiếu mượn (Chỉ Admin)">
                  <i class="fa-solid fa-trash"></i>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal lập phiếu mượn tại quầy -->
    <BaseModal :show="isBorrowModalOpen" max-width="max-w-lg" :disable-close="isSubmittingBorrow"
      @close="closeBorrowModal">
      <template #title>
        <i class="fa-solid fa-book-bookmark text-primary"></i>
        <span>Lập phiếu mượn trực tiếp tại quầy</span>
      </template>

      <p v-if="borrowMessage.type === 'error'" role="status" class="alert-danger">
        {{ borrowMessage.text }}
      </p>

      <form @submit.prevent="handleBorrowBook" class="space-y-3.5 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="borrow-reader-id" class="form-label">Mã độc giả</label>
            <input id="borrow-reader-id" v-model.trim="borrowForm.MADOCGIA" type="text" required
              class="form-input uppercase" />
          </div>

          <div>
            <label for="borrow-book-id" class="form-label">Mã sách</label>
            <input id="borrow-book-id" v-model.trim="borrowForm.MASACH" type="text" required
              class="form-input uppercase" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label for="borrow-duration" class="form-label">Thời hạn</label>
            <select id="borrow-duration" v-model.number="borrowForm.SONGAYMUON" class="form-input">
              <option v-for="days in DURATION_OPTIONS" :key="days" :value="days">
                {{ days }} ngày
              </option>
            </select>
          </div>

          <div>
            <label class="form-label">Ngày mượn</label>
            <input :value="todayDate" type="date" readonly class="form-input text-text-muted" />
          </div>

          <div>
            <label class="form-label">Hạn trả</label>
            <input :value="dueDate" type="date" readonly class="form-input text-text-muted" />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button type="button" @click="closeBorrowModal" :disabled="isSubmittingBorrow" class="btn btn-secondary">
            Hủy
          </button>
          <button type="submit" :disabled="isSubmittingBorrow" class="btn btn-primary">
            <i v-if="isSubmittingBorrow" class="fa-solid fa-spinner fa-spin"></i>
            <i v-else class="fa-solid fa-check"></i>
            <span>Xác nhận cho mượn</span>
          </button>
        </div>
      </form>
    </BaseModal>

    <!-- Modal từ chối yêu cầu mượn sách -->
    <BaseModal :show="Boolean(rejectingItem)" @close="rejectingItem = null">
      <template #title>
        <span class="text-danger">Từ Chối Yêu Cầu Mượn Sách</span>
      </template>

      <div v-if="rejectingItem" class="space-y-4 text-xs">
        <div class="space-y-1.5 bg-bg-page p-3 rounded-card border border-border-subtle">
          <p>
            Sách:
            <strong>{{
              rejectingItem.SACH_INFO?.TENSACH || rejectingItem.MASACH
            }}</strong>
          </p>
          <p>
            Độc giả:
            <strong>{{
              rejectingItem.DOCGIA_INFO?.HOTEN || rejectingItem.MADOCGIA
            }}</strong>
          </p>
        </div>

        <div>
          <label class="form-label">Lý do từ chối</label>
          <textarea v-model.trim="rejectReason" rows="3"
            placeholder="Nhập lý do (ví dụ: Sách tạm thời hư hao cần bảo quản, độc giả đang nợ tiền phạt...)"
            class="form-input"></textarea>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button type="button" @click="rejectingItem = null" class="btn btn-secondary">
            Hủy
          </button>
          <button type="button" @click="confirmReject" :disabled="isProcessingId === rejectingItem._id"
            class="btn btn-danger">
            <i v-if="isProcessingId === rejectingItem._id" class="fa-solid fa-spinner fa-spin"></i>
            <span>Xác nhận</span>
          </button>
        </div>
      </div>
    </BaseModal>

    <!-- Modal xác nhận trả sách & phạt hư hại -->
    <BaseModal :show="Boolean(returningItem)" max-width="max-w-lg" @close="returningItem = null">
      <template #title>
        <i class="fa-solid fa-receipt text-primary"></i>
        <span>Xác Nhận Trả Sách & Tính Phạt</span>
      </template>

      <div v-if="returningItem" class="space-y-3 text-xs">
        <!-- Thông tin cơ bản -->
        <div class="p-3 rounded-card bg-bg-page border border-border-subtle space-y-1">
          <p>
            Sách:
            <strong>{{
              returningItem.SACH_INFO?.TENSACH || returningItem.MASACH
            }}</strong>
            <span class="text-text-muted ml-1">({{ returningItem.MASACH }})</span>
          </p>
          <p>
            Độc giả:
            <strong>{{
              returningItem.DOCGIA_INFO?.HOTEN || returningItem.MADOCGIA
            }}</strong>
            <span class="text-text-muted ml-1">({{ returningItem.MADOCGIA }})</span>
          </p>
          <p>
            Hạn trả:
            <span class="font-semibold">{{
              formatDate(returningItem.NGAYHENTRA)
            }}</span>
          </p>
        </div>

        <!-- Tình trạng trễ hạn -->
        <div v-if="returnSummary.lateDays > 0" class="alert-warning space-y-1">
          <p class="font-bold flex items-center gap-1.5">
            <i class="fa-solid fa-circle-exclamation"></i>
            Trễ hạn {{ returnSummary.lateDays }} ngày
          </p>
          <p>
            Tiền phạt trễ ({{ FINE_PER_DAY.toLocaleString("vi-VN") }}đ/ngày):
            <strong class="text-danger ml-1">{{
              formatCurrency(returnSummary.lateFine)
            }}</strong>
          </p>
        </div>

        <div v-else class="alert-success justify-start">
          <i class="fa-solid fa-circle-check"></i>
          <span>Trả sách đúng hạn. Không phát sinh phạt trễ hạn.</span>
        </div>

        <!-- Kiểm tra hư hại sách -->
        <div class="p-3.5 rounded-card border border-border-base space-y-3">
          <div class="flex items-center justify-between gap-2">
            <label class="flex items-center gap-2 font-bold cursor-pointer">
              <input type="checkbox" v-model="hasBookDamage"
                class="rounded border-border-input h-4 w-4 accent-primary" />
              <span :class="hasBookDamage ? 'text-warning' : 'text-text-main'">
                Sách bị hư hại / rách bìa / mất trang / hỏng sách
              </span>
            </label>
            <span v-if="hasBookDamage" class="badge bg-warning-bg text-warning text-[10px]">
              Có phạt hư hại
            </span>
          </div>

          <div v-if="hasBookDamage" class="space-y-2.5 pt-2.5 border-t border-border-subtle">
            <div>
              <label class="form-label">
                Số tiền phạt hư hại (VNĐ) <span class="text-danger">*</span>
              </label>
              <div class="relative">
                <input type="number" v-model.number="damageFineInput" min="0" step="5000" placeholder="VD: 30000"
                  class="form-input pr-8 font-bold" />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted">
                  đ
                </span>
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                <button type="button" @click="damageFineInput = 20000"
                  class="tab-btn tab-btn-idle py-1 px-2 text-[11px]">
                  Rách nhẹ (20.000đ)
                </button>
                <button type="button" @click="damageFineInput = 50000"
                  class="tab-btn tab-btn-idle py-1 px-2 text-[11px]">
                  Rách nặng/mất trang (50.000đ)
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Tổng kết thu - chi -->
        <div class="p-3.5 rounded-card bg-bg-page border border-border-subtle space-y-2">
          <p class="font-bold uppercase tracking-wider text-text-label border-b border-border-subtle pb-1.5">
            Tổng kết thu - chi quyết toán
          </p>
          <div class="flex justify-between items-center">
            <span class="text-text-muted">Phạt trễ hạn:</span>
            <span class="font-semibold text-danger">{{
              formatCurrency(returnSummary.lateFine)
            }}</span>
          </div>
          <div v-if="hasBookDamage" class="flex justify-between items-center">
            <span class="text-text-muted">Phạt làm hư hại sách:</span>
            <span class="font-semibold text-warning">{{
              formatCurrency(damageFineInput)
            }}</span>
          </div>
          <div class="flex justify-between items-center font-bold border-t border-border-subtle pt-1.5">
            <span>Tổng tiền phạt:</span>
            <span class="text-danger text-sm">{{
              formatCurrency(finalTotalFine)
            }}</span>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-3 border-t border-border-subtle">
          <button type="button" @click="returningItem = null" class="btn btn-secondary">
            Hủy
          </button>
          <button type="button" @click="confirmReturn" :disabled="isReturning" class="btn btn-primary">
            <i v-if="isReturning" class="fa-solid fa-spinner fa-spin"></i>
            <i v-else class="fa-solid fa-check"></i>
            <span>Xác Nhận Trả Sách</span>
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
import theodoimuonsachService from "@/services/theodoimuonsachService";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const FINE_PER_DAY = 5000;
const DURATION_OPTIONS = [7, 14, 21, 30];
const TABLE_HEADERS = [
  "Tên Sách",
  "Độc Giả",
  "Ngày Mượn",
  "Hạn Trả",
  "Ngày Trả",
  "Phạt",
  "Trạng Thái",
  "Thao Tác",
];

const auth = useAuthStore();
const isLoading = ref(false);
const isSubmittingBorrow = ref(false);
const isReturning = ref(false);
const isProcessingId = ref(null);

const fullList = ref([]);
const searchKeyword = ref("");
const activeTab = ref("ALL");
const isBorrowModalOpen = ref(false);

const borrowMessage = ref({ type: "", text: "" });
const borrowForm = ref({ MADOCGIA: "", MASACH: "", SONGAYMUON: 14 });

// Trả sách & Phạt hư hại
const returningItem = ref(null);
const hasBookDamage = ref(false);
const damageFineInput = ref(0);

// Từ chối yêu cầu
const rejectingItem = ref(null);
const rejectReason = ref("");

// --- Helpers ---
const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const toDateInput = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatCurrency = (val) =>
  val ? `${Number(val).toLocaleString("vi-VN")} đ` : "0 đ";

const formatDate = (dateStr) =>
  dateStr ? new Date(dateStr).toLocaleDateString("vi-VN") : "-";

const getErrorMessage = (err, fallback) =>
  err.response?.data?.message || err.message || fallback;

const isOverdue = (item) =>
  !item.NGAYTRA &&
  item.TRANGTHAI !== "Chờ Duyệt" &&
  item.TRANGTHAI !== "Từ Chối" &&
  Boolean(item.NGAYHENTRA) &&
  startOfDay(item.NGAYHENTRA) < startOfDay(new Date());

const getLateDays = (item) => {
  if (
    !item?.NGAYHENTRA ||
    item.TRANGTHAI === "Chờ Duyệt" ||
    item.TRANGTHAI === "Từ Chối"
  ) {
    return 0;
  }

  const endDate = item.NGAYTRA ? new Date(item.NGAYTRA) : new Date();
  const diffMs = startOfDay(endDate) - startOfDay(item.NGAYHENTRA);
  return Math.max(0, Math.ceil(diffMs / MS_PER_DAY));
};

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

// --- Computed ---
const todayDate = toDateInput(new Date());

const dueDate = computed(() => {
  const date = new Date();
  date.setDate(date.getDate() + Number(borrowForm.value.SONGAYMUON));
  return toDateInput(date);
});

const TAB_FILTERS = {
  ALL: () => true,
  ChoDuyet: (i) => i.TRANGTHAI === "Chờ Duyệt",
  DangMuon: (i) => i.TRANGTHAI === "Đang Mượn" && !isOverdue(i),
  TreHan: (i) =>
    (i.TRANGTHAI === "Trễ Hạn" || isOverdue(i)) && i.TRANGTHAI !== "Đã Trả",
  DaTra: (i) => i.TRANGTHAI === "Đã Trả",
  TuChoi: (i) => i.TRANGTHAI === "Từ Chối",
  MatSach: (i) => i.TRANGTHAI === "Mất Sách",
};

const statusTabs = computed(() => [
  { label: "Tất cả phiếu", value: "ALL", count: fullList.value.length },
  {
    label: "Chờ duyệt",
    value: "ChoDuyet",
    count: fullList.value.filter(TAB_FILTERS.ChoDuyet).length,
  },
  {
    label: "Đang mượn",
    value: "DangMuon",
    count: fullList.value.filter(TAB_FILTERS.DangMuon).length,
  },
  {
    label: "Trễ hạn",
    value: "TreHan",
    count: fullList.value.filter(TAB_FILTERS.TreHan).length,
  },
  {
    label: "Đã trả",
    value: "DaTra",
    count: fullList.value.filter(TAB_FILTERS.DaTra).length,
  },
  {
    label: "Từ chối",
    value: "TuChoi",
    count: fullList.value.filter(TAB_FILTERS.TuChoi).length,
  },
  {
    label: "Mất sách",
    value: "MatSach",
    count: fullList.value.filter(TAB_FILTERS.MatSach).length,
  },
]);

const filteredList = computed(() => {
  const kw = searchKeyword.value.toLowerCase();
  const tabFilter = TAB_FILTERS[activeTab.value] || TAB_FILTERS.ALL;

  return fullList.value.filter((item) => {
    if (!tabFilter(item)) return false;
    if (!kw) return true;

    return [
      item.MASACH,
      item.MADOCGIA,
      item.SACH_INFO?.TENSACH,
      item.DOCGIA_INFO?.HOTEN,
    ].some((field) => field?.toLowerCase().includes(kw));
  });
});

const returnSummary = computed(() => {
  const item = returningItem.value;
  if (!item) {
    return {
      lateDays: 0,
      lateFine: 0,
    };
  }

  const lateDays = getLateDays({ ...item, NGAYTRA: null });
  const lateFine = lateDays * FINE_PER_DAY;

  return {
    lateDays,
    lateFine,
  };
});

const finalTotalFine = computed(() => {
  const lateFine = returnSummary.value.lateFine;
  const damageFine = hasBookDamage.value
    ? Number(damageFineInput.value) || 0
    : 0;
  return lateFine + damageFine;
});

// --- Actions ---
const openBorrowModal = () => {
  borrowMessage.value = { type: "", text: "" };
  isBorrowModalOpen.value = true;
};

const closeBorrowModal = () => {
  if (!isSubmittingBorrow.value) isBorrowModalOpen.value = false;
};

const openReturnModal = (item) => {
  returningItem.value = item;
  hasBookDamage.value = false;
  damageFineInput.value = 0;
};

const openRejectModal = (item) => {
  rejectingItem.value = item;
  rejectReason.value = "";
};

const fetchData = async () => {
  try {
    isLoading.value = true;
    fullList.value =
      (await theodoimuonsachService.getAllTheoDoiMuonSach()) || [];
  } catch (err) {
    console.error("Lỗi khi tải sổ mượn sách:", err);
  } finally {
    isLoading.value = false;
  }
};

// Duyệt yêu cầu mượn
const handleApprove = async (item) => {
  if (
    !confirm(
      `Xác nhận duyệt yêu cầu mượn sách "${item.SACH_INFO?.TENSACH || item.MASACH}" cho bạn đọc ${item.DOCGIA_INFO?.HOTEN || item.MADOCGIA}?`,
    )
  ) {
    return;
  }
  try {
    isProcessingId.value = item._id;
    const res = await theodoimuonsachService.duyetMuon(item._id);
    borrowMessage.value = {
      type: "success",
      text: res.message || "Duyệt yêu cầu mượn thành công!",
    };
    await fetchData();
  } catch (err) {
    alert(getErrorMessage(err, "Không thể duyệt yêu cầu mượn sách"));
  } finally {
    isProcessingId.value = null;
  }
};

// Từ chối yêu cầu mượn
const confirmReject = async () => {
  if (!rejectingItem.value) return;
  try {
    isProcessingId.value = rejectingItem.value._id;
    const res = await theodoimuonsachService.tuChoiMuon(
      rejectingItem.value._id,
      {
        LYDOTUCHOI: rejectReason.value,
      },
    );
    alert(res.message || "Đã từ chối yêu cầu mượn sách.");
    rejectingItem.value = null;
    await fetchData();
  } catch (err) {
    alert(getErrorMessage(err, "Không thể từ chối yêu cầu"));
  } finally {
    isProcessingId.value = null;
  }
};

// Lập phiếu mượn tại quầy
const handleBorrowBook = async () => {
  try {
    isSubmittingBorrow.value = true;
    borrowMessage.value = { type: "", text: "" };

    const result = await theodoimuonsachService.muonSach({
      MADOCGIA: borrowForm.value.MADOCGIA.toUpperCase(),
      MASACH: borrowForm.value.MASACH,
      SONGAYMUON: borrowForm.value.SONGAYMUON,
    });

    const stockMessage = Number.isFinite(result.soQuyenConLai)
      ? ` Số lượng sách còn lại: ${result.soQuyenConLai}.`
      : "";

    borrowMessage.value = {
      type: "success",
      text: `${result.message || "Lập phiếu mượn sách thành công!"}${stockMessage}`,
    };
    borrowForm.value.MADOCGIA = "";
    borrowForm.value.MASACH = "";
    isBorrowModalOpen.value = false;
    await fetchData();
  } catch (err) {
    borrowMessage.value = {
      type: "error",
      text: getErrorMessage(err, "Lỗi khi lập phiếu mượn"),
    };
  } finally {
    isSubmittingBorrow.value = false;
  }
};

// Xác nhận trả sách
const confirmReturn = async () => {
  if (!returningItem.value) return;
  try {
    isReturning.value = true;
    const res = await theodoimuonsachService.traSach(returningItem.value._id, {
      TIENPHATHUHAI: hasBookDamage.value
        ? Number(damageFineInput.value) || 0
        : 0,
    });
    alert(res.message || "Trả sách thành công!");
    returningItem.value = null;
    await fetchData();
  } catch (err) {
    alert(getErrorMessage(err, "Lỗi khi trả sách"));
  } finally {
    isReturning.value = false;
  }
};

const handleDelete = async (id) => {
  if (!confirm("Bạn có chắc chắn muốn xóa bản ghi phiếu mượn này?")) return;
  try {
    await theodoimuonsachService.deleteTheoDoiMuonSach(id);
    alert("Xóa thành công!");
    await fetchData();
  } catch (err) {
    alert(getErrorMessage(err, "Lỗi khi xóa"));
  }
};

onMounted(fetchData);
</script>
