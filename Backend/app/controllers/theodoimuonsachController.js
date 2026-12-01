const TheoDoiMuonSach = require("../models/TheoDoiMuonSach");
const Sach = require("../models/Sach");
const DocGia = require("../models/DocGia");

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const TIEN_PHAT_MOI_NGAY = 5000;
const DAYS_UNTIL_LOST = 30;
const ACTIVE_STATUSES = ["Chờ Duyệt", "Đang Mượn", "Trễ Hạn"];
const STOCKED_STATUSES = ["Đang Mượn", "Trễ Hạn"];
const TRANG_THAI_MAP = {
  ChoDuyet: "Chờ Duyệt",
  DangMuon: "Đang Mượn",
  DaTra: "Đã Trả",
  TreHan: "Trễ Hạn",
  TuChoi: "Từ Chối",
};

// ==================== HELPERS ====================

const handle = (errMsg, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    res.status(500).json({ message: errMsg, error: error.message });
  }
};

const fail = (status, message) => ({ error: { status, message } });
const sendFail = (res, err) =>
  res.status(err.status).json({ message: err.message });
const getStaffCode = (req) => req.NhanVien?.MSNV || null;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const formatVND = (amount) => `${amount.toLocaleString("vi-VN")} đ`;
const exactCodeFilter = (value) => ({
  $regex: `^${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
  $options: "i",
});

const getBookDeposit = (sach, fallback) =>
  Number(sach?.TIENCOC) || Number(sach?.DONGIA) || fallback;

const calcDueDate = (startDate, days) => {
  const due = new Date(startDate);
  due.setDate(due.getDate() + Math.max(1, days));
  due.setHours(23, 59, 59, 999);
  return due;
};

const calcOverdueFine = (ngayHenTra, tienCoc = 0, now = new Date()) => {
  const diffMs = startOfDay(now) - startOfDay(new Date(ngayHenTra));
  const ngayTre = Math.max(0, Math.ceil(diffMs / MS_PER_DAY));
  const tichThuCoc = ngayTre >= DAYS_UNTIL_LOST;
  const tienPhatTre = tichThuCoc
    ? tienCoc > 0
      ? tienCoc
      : 100000
    : ngayTre * TIEN_PHAT_MOI_NGAY;
  return { ngayTre, tienPhatTre, tichThuCoc };
};

const refreshOverdueLoans = async () => {
  const today = startOfDay(new Date());
  await TheoDoiMuonSach.updateMany(
    { TRANGTHAI: "Đang Mượn", NGAYHENTRA: { $lt: today }, NGAYTRA: null },
    { $set: { TRANGTHAI: "Trễ Hạn" } },
  );

  const overdueLoans = await TheoDoiMuonSach.find({
    TRANGTHAI: "Trễ Hạn",
    NGAYTRA: null,
  });
  if (!overdueLoans.length) return;

  const books = await Sach.find({
    MASACH: { $in: [...new Set(overdueLoans.map((loan) => loan.MASACH))] },
  })
    .select("MASACH TIENCOC DONGIA")
    .lean();
  const bookMap = new Map(books.map((book) => [book.MASACH, book]));

  await Promise.all(
    overdueLoans.map(async (loan) => {
      const deposit = getBookDeposit(bookMap.get(loan.MASACH), 100000);
      const { tienPhatTre, tichThuCoc } = calcOverdueFine(
        loan.NGAYHENTRA,
        deposit,
      );
      const update = {
        TIENPHAT: tienPhatTre,
        ...(tichThuCoc && { TRANGTHAI: "Mất Sách" }),
      };
      const result = await TheoDoiMuonSach.updateOne(
        { _id: loan._id, TRANGTHAI: "Trễ Hạn", NGAYTRA: null },
        { $set: update },
      );

      if (result.modifiedCount) {
        loan.TIENPHAT = tienPhatTre;
        if (tichThuCoc) loan.TRANGTHAI = "Mất Sách";
      }
    }),
  );
};

const formatFineDetails = (tienPhatTre, tienPhatHuHai) =>
  [
    tienPhatTre > 0 && `Trễ hạn: ${formatVND(tienPhatTre)}`,
    tienPhatHuHai > 0 && `Hư hại sách: ${formatVND(tienPhatHuHai)}`,
  ]
    .filter(Boolean)
    .join(", ");

const restoreStock = (masach) =>
  Sach.updateOne({ MASACH: masach }, { $inc: { SOQUYEN: 1 } });

const deductStock = (masach) =>
  Sach.findOneAndUpdate(
    { MASACH: masach, SOQUYEN: { $gt: 0 } },
    { $inc: { SOQUYEN: -1 } },
    { new: true },
  );

// Trừ kho và tự động hoàn kho nếu thao tác DB thất bại hoặc trả về null
const withDeductedStock = async (masach, task) => {
  const sach = await deductStock(masach);
  if (!sach) return null;
  try {
    const result = await task(sach);
    if (!result) await restoreStock(masach);
    return { sach, result };
  } catch (error) {
    await restoreStock(masach);
    throw error;
  }
};

const attachRelatedInfo = async (
  records,
  bookFields,
  includeMissing = true,
) => {
  if (!records.length) return [];

  const selectBookFields = [
    "MASACH",
    ...bookFields.flatMap((f) =>
      f === "HINHANH" ? ["HINHAH", "HINHANH"] : [f],
    ),
  ];

  const [docGiaList, sachList] = await Promise.all([
    DocGia.find({
      MADOCGIA: { $in: [...new Set(records.map((r) => r.MADOCGIA))] },
    })
      .select("MADOCGIA HOLOT TEN DIENTHOAI")
      .lean(),
    Sach.find({ MASACH: { $in: [...new Set(records.map((r) => r.MASACH))] } })
      .select(selectBookFields.join(" "))
      .lean(),
  ]);

  const docGiaMap = new Map(
    docGiaList.map((dg) => [
      dg.MADOCGIA,
      {
        HOTEN: `${dg.HOLOT || ""} ${dg.TEN || ""}`.trim(),
        DIENTHOAI: dg.DIENTHOAI,
      },
    ]),
  );
  const sachMap = new Map(sachList.map((s) => [s.MASACH, s]));

  return records.map((item) => {
    const obj = typeof item.toObject === "function" ? item.toObject() : { ...item };
    const docGiaInfo = docGiaMap.get(obj.MADOCGIA) || null;
    const sach = sachMap.get(obj.MASACH);

    if (docGiaInfo || includeMissing) obj.DOCGIA_INFO = docGiaInfo;
    if (sach || includeMissing) {
      obj.SACH_INFO = sach
        ? Object.fromEntries(
            bookFields.map((f) => [
              f,
              f === "HINHANH" ? sach.HINHAH || sach.HINHANH : sach[f],
            ]),
          )
        : null;
    }
    return obj;
  });
};

const validateBorrowRequest = async (rawDocGiaId, rawSachId, rawSoNgayMuon) => {
  const MADOCGIA = (rawDocGiaId || "").trim().toUpperCase();
  const MASACH = (rawSachId || "").trim().toUpperCase();
  const soNgayMuon = rawSoNgayMuon === undefined ? 14 : Number(rawSoNgayMuon);

  if (!MADOCGIA || !MASACH)
    return fail(400, "Vui lòng cung cấp Mã độc giả và Mã sách.");
  if (!Number.isInteger(soNgayMuon) || soNgayMuon <= 0)
    return fail(400, "Thời hạn mượn không hợp lệ.");

  const docGia = await DocGia.exists({ MADOCGIA });
  if (!docGia) return fail(404, "Không tìm thấy thông tin độc giả.");

  const existing = await TheoDoiMuonSach.findOne({
    MADOCGIA,
    MASACH: exactCodeFilter(MASACH),
    TRANGTHAI: { $in: ACTIVE_STATUSES },
  })
    .select("TRANGTHAI")
    .lean();
  if (existing) {
    return fail(
      400,
      existing.TRANGTHAI === "Chờ Duyệt"
        ? "Độc giả đã gửi yêu cầu mượn cuốn sách này và đang chờ duyệt."
        : "Độc giả đang mượn cuốn sách này và chưa hoàn trả.",
    );
  }

  const sach = await Sach.findOne({ MASACH: exactCodeFilter(MASACH) })
    .select("MASACH TENSACH SOQUYEN")
    .lean();
  if (!sach) return fail(404, "Không tìm thấy sách trong kho.");
  if (sach.SOQUYEN <= 0)
    return fail(400, `Sách '${sach.TENSACH}' hiện đã hết trong kho.`);

  return { MADOCGIA, sach, soNgayMuon };
};

// ==================== CONTROLLERS ====================

const getAllTheoDoiMuonSach = handle(
  "Lỗi không thể lấy danh sách mượn sách.",
  async (req, res) => {
    await refreshOverdueLoans();
    const { trangthai, madocgia, masach, search } = req.query || {};
    const filter = {};

    if (trangthai) filter.TRANGTHAI = TRANG_THAI_MAP[trangthai] || trangthai;
    if (madocgia) filter.MADOCGIA = { $regex: madocgia, $options: "i" };
    if (masach) filter.MASACH = { $regex: masach, $options: "i" };
    if (search) {
      filter.$or = [
        { MADOCGIA: { $regex: search, $options: "i" } },
        { MASACH: { $regex: search, $options: "i" } },
      ];
    }

    const records = await TheoDoiMuonSach.find(filter).sort({ createdAt: -1 });
    res
      .status(200)
      .json(
        await attachRelatedInfo(records, [
          "TENSACH",
          "DONGIA",
          "HINHANH",
          "MATL",
        ]),
      );
  },
);

const getMyLoans = handle(
  "Lỗi không thể lấy lịch sử mượn sách.",
  async (req, res) => {
    await refreshOverdueLoans();
    const madocgia = req.DocGia?.MADOCGIA || req.query?.madocgia;
    if (!madocgia) {
      return res
        .status(400)
        .json({ message: "Không xác định được mã độc giả." });
    }

    const loans = await TheoDoiMuonSach.find({ MADOCGIA: madocgia }).sort({
      createdAt: -1,
    });
    res
      .status(200)
      .json(
        await attachRelatedInfo(loans, [
          "TENSACH",
          "DONGIA",
          "HINHANH",
          "NGUONGOC/TACGIA",
          "MATL",
        ]),
      );
  },
);

const getTheoDoiMuonSachById = handle(
  "Lỗi không thể lấy thông tin phiếu mượn.",
  async (req, res) => {
    await refreshOverdueLoans();
    const phieu = await TheoDoiMuonSach.findById(req.params.id);
    if (!phieu)
      return res.status(404).json({ message: "Không tìm thấy phiếu mượn." });

    const [result] = await attachRelatedInfo(
      [phieu],
      ["TENSACH", "DONGIA", "MATL"],
      false,
    );
    res.status(200).json(result);
  },
);

const yeuCauMuonSach = handle(
  "Không thể gửi yêu cầu mượn sách.",
  async (req, res) => {
    const body = req.body || {};
    const check = await validateBorrowRequest(
      req.DocGia?.MADOCGIA || body.MADOCGIA,
      body.MASACH,
      body.SONGAYMUON,
    );
    if (check.error) return sendFail(res, check.error);

    const { MADOCGIA, sach, soNgayMuon } = check;
    const ngayMuon = new Date();
    const phieu = await TheoDoiMuonSach.create({
      MADOCGIA,
      MASACH: sach.MASACH,
      MSNV: null,
      NGAYMUON: ngayMuon,
      NGAYHENTRA: calcDueDate(ngayMuon, soNgayMuon),
      TRANGTHAI: "Chờ Duyệt",
      TIENPHAT: 0,
    });

    res.status(201).json({
      message:
        "Gửi yêu cầu mượn sách thành công. Số lượng sách sẽ được trừ khi nhân viên phê duyệt.",
      phieu,
    });
  },
);

const duyetMuonSach = handle(
  "Không thể duyệt yêu cầu mượn sách.",
  async (req, res) => {
    const phieu = await TheoDoiMuonSach.findOne({
      _id: req.params.id,
      TRANGTHAI: "Chờ Duyệt",
    });
    if (!phieu) {
      return res.status(404).json({
        message:
          "Không tìm thấy yêu cầu mượn hoặc yêu cầu đã được xử lý trước đó.",
      });
    }

    const ngayMuon = new Date();
    const diffDays =
      Math.round(
        (new Date(phieu.NGAYHENTRA) - new Date(phieu.NGAYMUON)) / MS_PER_DAY,
      ) || 14;

    const outcome = await withDeductedStock(phieu.MASACH, () =>
      TheoDoiMuonSach.findOneAndUpdate(
        { _id: phieu._id, TRANGTHAI: "Chờ Duyệt" },
        {
          $set: {
            TRANGTHAI: "Đang Mượn",
            MSNV: getStaffCode(req),
            NGAYMUON: ngayMuon,
            NGAYHENTRA: calcDueDate(ngayMuon, diffDays),
          },
        },
        { new: true, runValidators: true },
      ),
    );

    if (!outcome) {
      return res.status(400).json({
        message: "Sách đã hết số lượng khả dụng, không thể duyệt yêu cầu.",
      });
    }
    if (!outcome.result) {
      return res.status(404).json({
        message:
          "Không tìm thấy yêu cầu mượn hoặc yêu cầu đã được xử lý trước đó.",
      });
    }

    res.status(200).json({
      message: "Duyệt yêu cầu mượn sách thành công. Đã trừ 1 quyển tồn kho.",
      phieu: outcome.result,
    });
  },
);

const tuChoiMuonSach = handle(
  "Không thể từ chối yêu cầu mượn.",
  async (req, res) => {
    const phieu = await TheoDoiMuonSach.findOneAndUpdate(
      { _id: req.params.id, TRANGTHAI: "Chờ Duyệt" },
      { $set: { TRANGTHAI: "Từ Chối", MSNV: getStaffCode(req) } },
      { new: true, runValidators: true },
    );
    if (!phieu) {
      return res.status(404).json({
        message: "Không tìm thấy yêu cầu mượn hoặc yêu cầu đã được xử lý.",
      });
    }

    res.status(200).json({ message: "Đã từ chối yêu cầu mượn sách.", phieu });
  },
);

const muonSach = handle("Không thể tạo phiếu mượn.", async (req, res) => {
  const body = req.body || {};
  const check = await validateBorrowRequest(
    body.MADOCGIA,
    body.MASACH,
    body.SONGAYMUON,
  );
  if (check.error) return sendFail(res, check.error);

  const { MADOCGIA, sach, soNgayMuon } = check;
  const ngayMuon = new Date();

  const outcome = await withDeductedStock(sach.MASACH, () =>
    TheoDoiMuonSach.create({
      MADOCGIA,
      MASACH: sach.MASACH,
      MSNV: getStaffCode(req),
      NGAYMUON: ngayMuon,
      NGAYHENTRA: calcDueDate(ngayMuon, soNgayMuon),
      TRANGTHAI: "Đang Mượn",
      TIENPHAT: 0,
    }),
  );

  if (!outcome)
    return res
      .status(400)
      .json({ message: "Sách không tồn tại hoặc vừa hết." });

  res.status(201).json({
    message: "Lập phiếu mượn sách thành công (Đã trừ 1 quyển tồn kho).",
    phieu: outcome.result,
    soQuyenConLai: outcome.sach.SOQUYEN,
  });
});

const traSach = handle("Không thể trả sách.", async (req, res) => {
  await refreshOverdueLoans();
  const activeQuery = {
    _id: req.params.id,
    TRANGTHAI: { $in: STOCKED_STATUSES },
    NGAYTRA: null,
  };
  const phieu = await TheoDoiMuonSach.findOne(activeQuery);

  if (!phieu) {
    const existing = await TheoDoiMuonSach.findById(req.params.id)
      .select("TRANGTHAI")
      .lean();
    if (!existing)
      return res.status(404).json({ message: "Không tìm thấy phiếu mượn." });
    return res.status(409).json({
      message:
        existing.TRANGTHAI === "Mất Sách"
          ? "Phiếu đã chuyển sang trạng thái Mất Sách do quá hạn hơn 30 ngày."
          : "Phiếu này đã được trả trước đó.",
    });
  }

  if (
    (req.userRole === "DocGia" || req.DocGia) &&
    req.DocGia?.MADOCGIA !== phieu.MADOCGIA
  ) {
    return res
      .status(403)
      .json({ message: "Bạn không có quyền trả phiếu mượn của độc giả khác." });
  }

  const ngayTra = new Date();
  const sach = await Sach.findOne({ MASACH: phieu.MASACH })
    .select("TIENCOC DONGIA")
    .lean();
  const tienCoc = getBookDeposit(sach, 50000);
  const { tienPhatTre, tichThuCoc } = calcOverdueFine(
    phieu.NGAYHENTRA,
    tienCoc,
    ngayTra,
  );
  const tienPhatHuHai = Math.max(0, Number(req.body?.TIENPHATHUHAI) || 0);
  const tongTienPhat = tienPhatTre + tienPhatHuHai;

  const phieuDaTra = await TheoDoiMuonSach.findOneAndUpdate(
    activeQuery,
    { $set: { NGAYTRA: ngayTra, TRANGTHAI: "Đã Trả", TIENPHAT: tongTienPhat } },
    { new: true, runValidators: true },
  );
  if (!phieuDaTra)
    return res.status(409).json({ message: "Phiếu đang được xử lý trả." });

  await restoreStock(phieu.MASACH);

  let message =
    "Trả sách nguyên vẹn đúng hạn thành công. Hoàn trả toàn bộ tiền cọc cho độc giả.";
  if (tichThuCoc) {
    message = `Trả sách thành công (Quá 30 ngày trễ - Đã tịch thu toàn bộ tiền cọc: ${formatVND(tienCoc)}).`;
    if (tienPhatHuHai > 0)
      message += ` Đã cộng thêm phạt hư hại sách: ${formatVND(tienPhatHuHai)}.`;
  } else if (tongTienPhat > 0) {
    message = `Trả sách thành công. Tổng tiền phạt: ${formatVND(tongTienPhat)} (${formatFineDetails(tienPhatTre, tienPhatHuHai)}).`;
  }

  res.json({ message, TIENPHAT: tongTienPhat, phieu: phieuDaTra });
});

const getSachTreHan = handle(
  "Không thể lấy danh sách sách trễ hạn.",
  async (req, res) => {
    await refreshOverdueLoans();

    const danhSach = await TheoDoiMuonSach.find({
      TRANGTHAI: "Trễ Hạn",
      NGAYTRA: null,
    }).sort({
      NGAYHENTRA: 1,
    });

    res.json(await attachRelatedInfo(danhSach, ["TENSACH"]));
  },
);

const createTheoDoiMuonSach = handle(
  "Lỗi không thể tạo phiếu mượn.",
  async (req, res) => {
    const body = req.body || {};
    const { MADOCGIA, MASACH } = body;
    const existing = await TheoDoiMuonSach.exists({
      MADOCGIA,
      MASACH,
      TRANGTHAI: { $in: ACTIVE_STATUSES },
    });
    if (existing) {
      return res
        .status(400)
        .json({ message: "Độc giả đang mượn hoặc chờ duyệt cuốn sách này." });
    }

    const newTDMS = new TheoDoiMuonSach(body);
    if (STOCKED_STATUSES.includes(newTDMS.TRANGTHAI)) {
      const outcome = await withDeductedStock(MASACH, () => newTDMS.save());
      if (!outcome)
        return res
          .status(400)
          .json({ message: "Sách đã hết số lượng khả dụng." });
    } else {
      await newTDMS.save();
    }

    res.status(201).json({ message: "Tạo phiếu mượn thành công.", newTDMS });
  },
);

const updateTheoDoiMuonSach = handle(
  "Lỗi không thể cập nhật phiếu mượn.",
  async (req, res) => {
    const existing = await TheoDoiMuonSach.findById(req.params.id);
    if (!existing)
      return res.status(404).json({ message: "Không tìm thấy phiếu mượn." });

    const body = req.body || {};
    const nextStatus = body.TRANGTHAI || existing.TRANGTHAI;
    const wasStocked = STOCKED_STATUSES.includes(existing.TRANGTHAI);
    const nextIsStocked = STOCKED_STATUSES.includes(nextStatus);
    const updateTask = () =>
      TheoDoiMuonSach.findByIdAndUpdate(req.params.id, body, {
        new: true,
        runValidators: true,
      });

    let TDMS;
    if (!wasStocked && nextIsStocked) {
      const outcome = await withDeductedStock(existing.MASACH, updateTask);
      if (!outcome)
        return res
          .status(400)
          .json({ message: "Sách đã hết số lượng khả dụng." });
      TDMS = outcome.result;
    } else {
      TDMS = await updateTask();
    }

    if (!TDMS)
      return res.status(404).json({ message: "Không tìm thấy phiếu mượn." });
    if (wasStocked && !nextIsStocked) await restoreStock(existing.MASACH);

    res.status(200).json({ message: "Cập nhật phiếu mượn thành công.", TDMS });
  },
);

const deleteTheoDoiMuonSach = handle(
  "Lỗi không thể xóa phiếu mượn.",
  async (req, res) => {
    const phieu = await TheoDoiMuonSach.findById(req.params.id);
    if (!phieu)
      return res.status(404).json({ message: "Không tìm thấy phiếu mượn." });

    const canHoanKho = STOCKED_STATUSES.includes(phieu.TRANGTHAI);
    if (canHoanKho) await restoreStock(phieu.MASACH);
    await TheoDoiMuonSach.findByIdAndDelete(req.params.id);

    res.status(200).json({
      message: canHoanKho
        ? "Xóa thành công phiếu mượn và hoàn trả tồn kho."
        : "Xóa thành công phiếu mượn.",
    });
  },
);

const deleteAllTheoDoiMuonSach = handle(
  "Lỗi không thể xóa tất cả phiếu mượn.",
  async (req, res) => {
    const activeLoans = await TheoDoiMuonSach.find({
      TRANGTHAI: { $in: STOCKED_STATUSES },
    })
      .select("MASACH")
      .lean();

    if (activeLoans.length) {
      const stockCounts = activeLoans.reduce((acc, { MASACH }) => {
        acc[MASACH] = (acc[MASACH] || 0) + 1;
        return acc;
      }, {});

      await Sach.bulkWrite(
        Object.entries(stockCounts).map(([MASACH, count]) => ({
          updateOne: {
            filter: { MASACH },
            update: { $inc: { SOQUYEN: count } },
          },
        })),
      );
    }

    const result = await TheoDoiMuonSach.deleteMany({});
    res
      .status(200)
      .json({ message: `Đã xóa ${result.deletedCount} phiếu mượn.` });
  },
);

module.exports = {
  getAllTheoDoiMuonSach,
  getMyLoans,
  getTheoDoiMuonSachById,
  yeuCauMuonSach,
  duyetMuonSach,
  tuChoiMuonSach,
  createTheoDoiMuonSach,
  updateTheoDoiMuonSach,
  deleteTheoDoiMuonSach,
  deleteAllTheoDoiMuonSach,
  muonSach,
  traSach,
  getSachTreHan,
};
