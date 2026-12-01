const TheoDoiMuonSach = require("../models/TheoDoiMuonSach");
const Sach = require("../models/Sach");

const VALID_PERIODS = ["day", "month", "year"];
const DEPOSIT_STATUSES = new Set(["Đang Mượn", "Trễ Hạn", "Đã Trả"]);
const FINE_STATUSES = new Set(["Đã Trả", "Mất Sách"]);

// ==================== HELPERS ====================

const resolvePeriodConfig = (rawPeriod, query) => {
  const period = VALID_PERIODS.includes(rawPeriod) ? rawPeriod : "month";
  const now = new Date();

  if (period === "day") {
    const dateValue = query.date ? new Date(`${query.date}T00:00:00`) : now;
    const start = new Date(
      dateValue.getFullYear(),
      dateValue.getMonth(),
      dateValue.getDate(),
    );
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return {
      period,
      start,
      end,
      bucketCount: 24,
      getBucketIndex: (date) => new Date(date).getHours(),
      getLabel: (index) => `${index}h`,
    };
  }

  if (period === "month") {
    const match = /^(\d{4})-(\d{2})$/.exec(query.month || "");
    const year = match ? Number(match[1]) : now.getFullYear();
    const month = match ? Number(match[2]) - 1 : now.getMonth();
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 1);
    return {
      period,
      start,
      end,
      bucketCount: new Date(year, month + 1, 0).getDate(),
      getBucketIndex: (date) => new Date(date).getDate() - 1,
      getLabel: (index) => `${index + 1}`,
    };
  }

  const year = Number(query.year) || now.getFullYear();
  return {
    period,
    start: new Date(year, 0, 1),
    end: new Date(year + 1, 0, 1),
    bucketCount: 12,
    getBucketIndex: (date) => new Date(date).getMonth(),
    getLabel: (index) => `T${index + 1}`,
  };
};

const isInRange = (dateValue, start, end) => {
  if (!dateValue) return false;
  const time = new Date(dateValue).getTime();
  return time >= start.getTime() && time < end.getTime();
};

// ==================== CONTROLLERS ====================

const getThuTheoThoiGian = async (req, res) => {
  try {
    const query = req.query || {};
    const { period, start, end, bucketCount, getBucketIndex, getLabel } =
      resolvePeriodConfig(query.period, query);

    const records = await TheoDoiMuonSach.find({
      $or: [
        { NGAYMUON: { $gte: start, $lt: end } },
        { NGAYTRA: { $gte: start, $lt: end } },
        {
          TRANGTHAI: "Mất Sách",
          updatedAt: { $gte: start, $lt: end },
        },
      ],
    })
      .select("MASACH TRANGTHAI NGAYMUON NGAYTRA TIENPHAT updatedAt")
      .lean();

    const maSachList = [
      ...new Set(records.map((record) => record.MASACH).filter(Boolean)),
    ];
    const books = maSachList.length
      ? await Sach.find({ MASACH: { $in: maSachList } })
          .select("MASACH DONGIA")
          .lean()
      : [];
    const donGiaMap = new Map(
      books.map((book) => [book.MASACH, Number(book.DONGIA) || 0]),
    );

    const chart = Array.from({ length: bucketCount }, (_, index) => ({
      label: getLabel(index),
      deposit: 0,
      fine: 0,
      total: 0,
    }));

    for (const record of records) {
      if (
        DEPOSIT_STATUSES.has(record.TRANGTHAI) &&
        isInRange(record.NGAYMUON, start, end)
      ) {
        const bucket = chart[getBucketIndex(record.NGAYMUON)];
        if (bucket) bucket.deposit += donGiaMap.get(record.MASACH) || 0;
      }

      const ngayThuTien =
        record.TRANGTHAI === "Mất Sách" ? record.updatedAt : record.NGAYTRA;
      if (
        FINE_STATUSES.has(record.TRANGTHAI) &&
        isInRange(ngayThuTien, start, end)
      ) {
        const bucket = chart[getBucketIndex(ngayThuTien)];
        if (bucket) bucket.fine += Number(record.TIENPHAT) || 0;
      }
    }

    let depositTotal = 0;
    let fineTotal = 0;
    let grandTotal = 0;
    for (const bucket of chart) {
      bucket.total = bucket.deposit + bucket.fine;
      depositTotal += bucket.deposit;
      fineTotal += bucket.fine;
      grandTotal += bucket.total;
    }

    res.status(200).json({
      period,
      start,
      end,
      chart,
      depositTotal,
      fineTotal,
      grandTotal,
    });
  } catch (error) {
    res.status(500).json({
      message: "Không thể thống kê tiền thu theo thời gian.",
      error: error.message,
    });
  }
};

module.exports = {
  getThuTheoThoiGian,
};
