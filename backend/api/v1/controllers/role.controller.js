const mongoose = require("mongoose");
const Role = require("../models/role.model");
const User = require("../models/user.model");
const ActivityLog = require("../models/activityLog.model");
const {
  PERMISSION_MODULES,
  MATRIX_COLUMNS,
  ALL_PERMISSIONS,
  DEFAULT_ROLES,
} = require("../../../config/permissions");

async function ensureDefaultRolesSeeded() {
  const count = await Role.countDocuments();
  if (count > 0) return;

  for (const roleData of DEFAULT_ROLES) {
    await Role.findOneAndUpdate(
      { slug: roleData.slug },
      { $setOnInsert: roleData },
      { upsert: true, new: true }
    );
  }
}

// [GET] /api/v1/admin/my-permissions
module.exports.getMyPermissions = async (req, res) => {
  try {
    await ensureDefaultRolesSeeded();
    return res.status(200).json({
      code: 200,
      data: {
        isSuperAdmin: Boolean(req.isSuperAdmin),
        permissions: req.userPermissions || [],
        roleInfo: req.user.roleId
          ? {
              _id: req.user.roleId._id,
              name: req.user.roleId.name,
              slug: req.user.roleId.slug,
            }
          : null,
      },
    });
  } catch (error) {
    console.error("getMyPermissions error:", error);
    return res.status(500).json({ code: 500, message: "Không thể lấy thông tin phân quyền" });
  }
};

// [GET] /api/v1/admin/roles
module.exports.getRoles = async (req, res) => {
  try {
    await ensureDefaultRolesSeeded();
    const roles = await Role.find().sort({ isSystem: -1, createdAt: 1 }).lean();

    const rawSuperEmails = process.env.SUPER_ADMIN_EMAIL || "trannam231223@gmail.com";
    const superEmails = rawSuperEmails
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const rolesWithCounts = await Promise.all(
      roles.map(async (r) => {
        const query =
          r.slug === "super_admin" && superEmails.length > 0
            ? {
                deleted: false,
                $or: [
                  { roleId: r._id },
                  { role: "admin", email: { $in: superEmails } },
                ],
              }
            : { roleId: r._id, deleted: false };
        const userCount = await User.countDocuments(query);
        return { ...r, userCount };
      })
    );

    return res.status(200).json({
      code: 200,
      data: {
        roles: rolesWithCounts,
        matrix: {
          modules: PERMISSION_MODULES,
          columns: MATRIX_COLUMNS,
          allPermissions: ALL_PERMISSIONS,
        },
      },
    });
  } catch (error) {
    console.error("getRoles error:", error);
    return res.status(500).json({ code: 500, message: "Không thể lấy danh sách vai trò" });
  }
};

// [POST] /api/v1/admin/roles
module.exports.createRole = async (req, res) => {
  try {
    const { name, description = "", permissions = [] } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ code: 400, message: "Tên vai trò không được để trống" });
    }

    const baseSlug = name
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    const slug = `${baseSlug || "role"}_${Date.now().toString(36).slice(-4)}`;
    const validPerms = Array.isArray(permissions)
      ? [...new Set(permissions.filter((p) => ALL_PERMISSIONS.includes(p)))]
      : [];

    const role = await Role.create({
      name: name.trim(),
      slug,
      description: description.trim(),
      permissions: validPerms,
      isSystem: false,
    });

    await ActivityLog.create({
      admin_id: req.user._id,
      action: "create_role",
      target_type: "system",
      target_id: String(role._id),
      details: `Tạo vai trò mới "${role.name}" với ${validPerms.length} quyền`,
    }).catch(() => {});

    return res.status(201).json({
      code: 201,
      message: "Tạo vai trò mới thành công",
      data: { ...role.toObject(), userCount: 0 },
    });
  } catch (error) {
    console.error("createRole error:", error);
    return res.status(500).json({ code: 500, message: "Không thể tạo vai trò mới" });
  }
};

// [PATCH] /api/v1/admin/roles/:id
module.exports.updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissions } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ code: 400, message: "Role ID không hợp lệ" });
    }

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy vai trò" });
    }

    if (role.isSystem) {
      return res.status(403).json({ code: 403, message: "Không thể chỉnh sửa vai trò hệ thống mặc định (Super Admin)" });
    }

    if (name !== undefined && name.trim()) role.name = name.trim();
    if (description !== undefined) role.description = description.trim();
    if (Array.isArray(permissions)) {
      role.permissions = [...new Set(permissions.filter((p) => ALL_PERMISSIONS.includes(p)))];
    }

    await role.save();

    await ActivityLog.create({
      admin_id: req.user._id,
      action: "update_role",
      target_type: "system",
      target_id: String(role._id),
      details: `Cập nhật ma trận quyền vai trò "${role.name}" (${role.permissions.length} quyền)`,
    }).catch(() => {});

    return res.status(200).json({
      code: 200,
      message: "Cập nhật vai trò thành công",
      data: role,
    });
  } catch (error) {
    console.error("updateRole error:", error);
    return res.status(500).json({ code: 500, message: "Cập nhật vai trò thất bại" });
  }
};

// [DELETE] /api/v1/admin/roles/:id
module.exports.deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ code: 400, message: "Role ID không hợp lệ" });
    }

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy vai trò" });
    }
    if (role.isSystem) {
      return res.status(403).json({ code: 403, message: "Không thể xóa vai trò hệ thống" });
    }

    const rawSuperEmails = process.env.SUPER_ADMIN_EMAIL || "trannam231223@gmail.com";
    const superEmails = rawSuperEmails
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    // Thu hồi quyền admin (trả về user) cho các tài khoản không phải Super Admin đang giữ vai trò bị xóa
    await User.updateMany(
      { roleId: role._id, email: { $nin: superEmails } },
      { $set: { roleId: null, role: "user" } }
    );
    await User.updateMany({ roleId: role._id }, { $set: { roleId: null } });
    await Role.deleteOne({ _id: role._id });

    await ActivityLog.create({
      admin_id: req.user._id,
      action: "delete_role",
      target_type: "system",
      target_id: String(role._id),
      details: `Xóa vai trò "${role.name}"`,
    }).catch(() => {});

    return res.status(200).json({ code: 200, message: "Đã xóa vai trò thành công" });
  } catch (error) {
    console.error("deleteRole error:", error);
    return res.status(500).json({ code: 500, message: "Xóa vai trò thất bại" });
  }
};

// [PATCH] /api/v1/admin/users/:id/assign-role
module.exports.assignUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { roleId } = req.body; // null or valid Role ObjectId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ code: 400, message: "User ID không hợp lệ" });
    }

    const targetUser = await User.findOne({ _id: id, deleted: false });
    if (!targetUser) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy người dùng" });
    }

    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(403).json({ code: 403, message: "Không thể tự thay đổi vai trò của chính mình" });
    }

    let roleDoc = null;
    if (roleId) {
      if (!mongoose.Types.ObjectId.isValid(roleId)) {
        return res.status(400).json({ code: 400, message: "Role ID không hợp lệ" });
      }
      roleDoc = await Role.findById(roleId);
      if (!roleDoc) {
        return res.status(404).json({ code: 404, message: "Không tìm thấy vai trò" });
      }
      targetUser.roleId = roleDoc._id;
      targetUser.role = "admin";
    } else {
      targetUser.roleId = null;
      targetUser.role = "user";
    }

    await targetUser.save();

    await ActivityLog.create({
      admin_id: req.user._id,
      action: "assign_user_role",
      target_type: "user",
      target_id: String(targetUser._id),
      details: roleDoc
        ? `Gán vai trò "${roleDoc.name}" cho @${targetUser.username}`
        : `Gỡ vai trò quản trị của @${targetUser.username}`,
    }).catch(() => {});

    return res.status(200).json({
      code: 200,
      message: roleDoc ? `Đã gán vai trò "${roleDoc.name}"` : "Đã chuyển tài khoản về Member",
      data: {
        _id: targetUser._id,
        role: targetUser.role,
        roleId: roleDoc ? { _id: roleDoc._id, name: roleDoc.name, slug: roleDoc.slug } : null,
      },
    });
  } catch (error) {
    console.error("assignUserRole error:", error);
    return res.status(500).json({ code: 500, message: "Gán vai trò thất bại" });
  }
};
