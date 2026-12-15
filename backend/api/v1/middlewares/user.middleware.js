const User = require("../models/user.model");
require("../models/role.model");
const { verifyAccessToken } = require("../../../helpers/jwt.helper");
const { ALL_PERMISSIONS } = require("../../../config/permissions");

function checkSuperAdminEmail(user) {
  if (!user || user.role !== "admin") return false;
  const raw = process.env.SUPER_ADMIN_EMAIL || "trannam231223@gmail.com";
  const superEmails = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return superEmails.includes(String(user.email || "").trim().toLowerCase());
}

module.exports.requireUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        code: 401,
        message: "Không có token!",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyAccessToken(token);

    const user = await User.findOne({
      _id: decoded.id,
      deleted: false,
      status: "active",
    })
      .select("-password")
      .populate("roleId", "name slug permissions isSystem");

    if (!user) {
      return res.status(401).json({
        code: 401,
        message: "User không tồn tại hoặc đã bị khóa",
      });
    }

    if (decoded.tokenVersion !== user.tokenVersion) {
      return res.status(401).json({
        code: 401,
        message: "Token đã bị thu hồi",
      });
    }

    const isSuperAdmin = checkSuperAdminEmail(user) || user.roleId?.slug === "super_admin";

    let permissions = [];
    if (isSuperAdmin) {
      permissions = [...ALL_PERMISSIONS];
    } else if (user.roleId && Array.isArray(user.roleId.permissions)) {
      permissions = user.roleId.permissions;
    } else if (user.role === "admin") {
      // Tương thích ngược cho Admin cũ chưa gắn Role cụ thể (trừ quyền sửa ma trận)
      permissions = ALL_PERMISSIONS.filter((p) => p !== "roles.manage");
    }

    req.user = user;
    req.isSuperAdmin = isSuperAdmin;
    req.userPermissions = permissions;
    next();
  } catch (error) {
    return res.status(401).json({
      code: 401,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
  }
};

module.exports.requireAdmin = async (req, res, next) => {
  if (!req.user || (req.user.role !== "admin" && !req.user.roleId)) {
    return res.status(403).json({
      code: 403,
      message: "Bạn không có quyền truy cập trang Quản trị (Admin)!",
    });
  }
  next();
};

module.exports.requirePermission = (permission) => {
  return (req, res, next) => {
    if (req.isSuperAdmin) return next();
    if (Array.isArray(req.userPermissions) && req.userPermissions.includes(permission)) {
      return next();
    }
    return res.status(403).json({
      code: 403,
      message: `Bạn không có quyền thực hiện thao tác này (${permission})!`,
    });
  };
};
