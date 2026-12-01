const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const NhanVien = require("../models/NhanVien");
const DocGia = require("../models/DocGia");

// ==================== HELPERS ====================

const sanitizeUser = (doc) => {
  const data = doc.toObject();
  delete data.PASSWORD;
  return data;
};

const generateUniqueDocGiaCode = async () => {
  while (true) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    const code = `DG${rand}`;
    const exists = await DocGia.exists({ MADOCGIA: code });
    if (!exists) return code;
  }
};

const requireStaffRoles = (allowedRoles, errorMessage) => (req, res, next) => {
  if (!req.NhanVien || !allowedRoles.includes(req.NhanVien.CHUCVU)) {
    return res.status(403).json({ message: errorMessage });
  }
  next();
};

// ==================== MIDDLEWARES & CONTROLLERS ====================

const authenticate = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({
        message: "Không tìm thấy token xác thực",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role === "DocGia") {
      const docGia = await DocGia.findById(decoded.id).select("-PASSWORD");
      if (!docGia) {
        return res.status(401).json({
          message: "Tài khoản độc giả không tồn tại hoặc token không hợp lệ",
        });
      }
      req.DocGia = docGia;
      req.userRole = "DocGia";
      return next();
    }

    const nhanVien = await NhanVien.findById(decoded.id).select("-PASSWORD");
    if (!nhanVien) {
      return res.status(401).json({
        message: "Token không hợp lệ",
      });
    }

    req.NhanVien = nhanVien;
    req.userRole = nhanVien.CHUCVU;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
  }
};

const getUser = async (req, res) => {
  try {
    if (req.DocGia) {
      return res.status(200).json({
        message: "Lấy thông tin thành công",
        data: req.DocGia,
        role: "DocGia",
      });
    }

    const nhanVien = req.NhanVien;
    if (!nhanVien) {
      return res.status(404).json({
        message: "Không tìm thấy thông tin tài khoản",
      });
    }

    return res.status(200).json({
      message: "Lấy thông tin thành công",
      data: nhanVien,
      role: nhanVien.CHUCVU,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Lỗi server",
      error: error.message,
    });
  }
};

const authorizeAdmin = requireStaffRoles(["Admin"], "Không có quyền Admin");

const authorizeAdminOrStaff = requireStaffRoles(
  ["Admin", "Nhân Viên"],
  "Không có quyền nhân viên",
);

const authorizeDocGia = (req, res, next) => {
  if (!req.DocGia) {
    return res.status(403).json({
      message: "Yêu cầu quyền Độc giả",
    });
  }
  next();
};

const registerDocGia = async (req, res) => {
  try {
    const body = req.body || {};
    const { HOLOT, TEN, NGAYSINH, PHAI, DIACHI, DIENTHOAI, PASSWORD } = body;
    let { MADOCGIA } = body;

    if (!HOLOT || !TEN || !NGAYSINH || !DIACHI || !DIENTHOAI || !PASSWORD) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ các trường thông tin bắt buộc.",
      });
    }

    const phone = String(DIENTHOAI).trim();
    const existingPhone = await DocGia.exists({ DIENTHOAI: phone });
    if (existingPhone) {
      return res.status(400).json({
        message: "Số điện thoại này đã được đăng ký cho độc giả khác.",
      });
    }

    if (!MADOCGIA || !String(MADOCGIA).trim()) {
      MADOCGIA = await generateUniqueDocGiaCode();
    } else {
      MADOCGIA = String(MADOCGIA).trim().toUpperCase();
      const existingDG = await DocGia.exists({ MADOCGIA });
      if (existingDG) {
        return res.status(400).json({ message: "Mã độc giả đã tồn tại." });
      }
    }

    const newDocGia = new DocGia({
      MADOCGIA,
      HOLOT: String(HOLOT).trim(),
      TEN: String(TEN).trim(),
      NGAYSINH,
      PHAI: PHAI || "Nam",
      DIACHI: String(DIACHI).trim(),
      DIENTHOAI: phone,
      PASSWORD: String(PASSWORD).trim(),
    });

    await newDocGia.save();

    return res.status(201).json({
      message: "Đăng ký tài khoản độc giả thành công.",
      data: sanitizeUser(newDocGia),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Lỗi đăng ký độc giả.",
      error: error.message,
    });
  }
};

const loginDocGia = async (req, res) => {
  try {
    const body = req.body || {};
    const rawUsername = body.MADOCGIA || body.DIENTHOAI || "";
    const username = String(rawUsername).trim();
    const password = body.PASSWORD;

    if (!username || !password) {
      return res.status(400).json({
        message: "Vui lòng nhập Mã độc giả (hoặc Số điện thoại) và Mật khẩu.",
      });
    }

    const docGia = await DocGia.findOne({
      $or: [{ MADOCGIA: username.toUpperCase() }, { DIENTHOAI: username }],
    });

    if (!docGia) {
      return res.status(401).json({
        message: "Tài khoản độc giả không tồn tại.",
      });
    }

    const isMatch =
      docGia.PASSWORD === password ||
      (Boolean(docGia.PASSWORD) &&
        docGia.PASSWORD.startsWith("$2") &&
        (await bcrypt.compare(String(password), docGia.PASSWORD)));

    if (!isMatch) {
      return res.status(401).json({
        message: "Mật khẩu không chính xác.",
      });
    }

    const token = jwt.sign(
      { id: docGia._id, MADOCGIA: docGia.MADOCGIA, role: "DocGia" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    return res.status(200).json({
      message: "Đăng nhập độc giả thành công.",
      token,
      data: sanitizeUser(docGia),
      role: "DocGia",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Lỗi không thể đăng nhập độc giả.",
      error: error.message,
    });
  }
};

module.exports = {
  authenticate,
  authorizeAdmin,
  authorizeAdminOrStaff,
  authorizeDocGia,
  getUser,
  registerDocGia,
  loginDocGia,
};
