// Định nghĩa Ma trận Phân quyền chuẩn (RBAC Matrix) cho StudyConnect Admin

const PERMISSION_MODULES = [
  {
    key: "dashboard",
    label: "Tổng quan hệ thống",
    actions: [
      { key: "dashboard.view", column: "view", label: "Xem" },
    ],
  },
  {
    key: "analytics",
    label: "Phân tích & Thống kê",
    actions: [
      { key: "analytics.view", column: "view", label: "Xem" },
    ],
  },
  {
    key: "users",
    label: "Quản lý Người dùng",
    actions: [
      { key: "users.view", column: "view", label: "Xem" },
      { key: "users.lock", column: "moderate", label: "Khóa / Mở khóa" },
      { key: "users.role", column: "manage", label: "Đổi quyền" },
      { key: "users.delete", column: "delete", label: "Xóa mềm" },
    ],
  },
  {
    key: "posts",
    label: "Quản lý Bài viết",
    actions: [
      { key: "posts.view", column: "view", label: "Xem" },
      { key: "posts.hide", column: "moderate", label: "Ẩn / Hiện" },
      { key: "posts.delete", column: "delete", label: "Xóa" },
    ],
  },
  {
    key: "comments",
    label: "Quản lý Bình luận",
    actions: [
      { key: "comments.view", column: "view", label: "Xem" },
      { key: "comments.hide", column: "moderate", label: "Ẩn / Hiện" },
      { key: "comments.delete", column: "delete", label: "Xóa" },
    ],
  },
  {
    key: "hashtags",
    label: "Quản lý Hashtag & Blacklist",
    actions: [
      { key: "hashtags.view", column: "view", label: "Xem" },
      { key: "hashtags.manage", column: "manage", label: "Thêm / Xóa cấm" },
    ],
  },
  {
    key: "moderation",
    label: "Trung tâm Kiểm duyệt & Báo cáo",
    actions: [
      { key: "moderation.view", column: "view", label: "Xem" },
      { key: "moderation.resolve", column: "manage", label: "Duyệt / Xử lý" },
    ],
  },
  {
    key: "room_reports",
    label: "Báo cáo & Quản lý Nhóm chat",
    actions: [
      { key: "room_reports.view", column: "view", label: "Xem" },
      { key: "room_reports.resolve", column: "manage", label: "Khóa / Xử lý" },
    ],
  },
  {
    key: "logs",
    label: "Nhật ký Hệ thống",
    actions: [
      { key: "logs.view", column: "view", label: "Xem" },
    ],
  },
  {
    key: "roles",
    label: "Phân quyền & Ma trận Vai trò",
    actions: [
      { key: "roles.view", column: "view", label: "Xem" },
      { key: "roles.manage", column: "manage", label: "Tạo / Sửa / Gán" },
    ],
  },
];

const ALL_PERMISSIONS = PERMISSION_MODULES.flatMap((m) => m.actions.map((a) => a.key));

const MATRIX_COLUMNS = [
  { key: "view", label: "Xem" },
  { key: "moderate", label: "Ẩn / Khóa" },
  { key: "manage", label: "Quản lý / Xử lý" },
  { key: "delete", label: "Xóa" },
];

const DEFAULT_ROLES = [
  {
    name: "Super Admin",
    slug: "super_admin",
    description: "Toàn quyền quản trị hệ thống, quản lý ma trận phân quyền và tất cả tài khoản Admin.",
    permissions: ALL_PERMISSIONS,
    isSystem: true,
  },
  {
    name: "Kiểm duyệt viên",
    slug: "moderator",
    description: "Chuyên trách kiểm duyệt bài viết AI, xử lý báo cáo cộng đồng và báo cáo nhóm chat.",
    permissions: [
      "dashboard.view",
      "posts.view",
      "posts.hide",
      "comments.view",
      "comments.hide",
      "hashtags.view",
      "moderation.view",
      "moderation.resolve",
      "room_reports.view",
      "room_reports.resolve",
    ],
    isSystem: false,
  },
  {
    name: "Quản lý Cộng đồng",
    slug: "community_manager",
    description: "Quản lý người dùng, bài viết, bình luận và hashtag (không xóa tài khoản hoặc phân quyền).",
    permissions: [
      "dashboard.view",
      "analytics.view",
      "users.view",
      "users.lock",
      "posts.view",
      "posts.hide",
      "posts.delete",
      "comments.view",
      "comments.hide",
      "comments.delete",
      "hashtags.view",
      "hashtags.manage",
    ],
    isSystem: false,
  },
  {
    name: "Chuyên viên Thống kê",
    slug: "analyst",
    description: "Chỉ có quyền xem Tổng quan, Phân tích & Thống kê và Nhật ký hệ thống.",
    permissions: ["dashboard.view", "analytics.view", "logs.view"],
    isSystem: false,
  },
];

module.exports = {
  PERMISSION_MODULES,
  MATRIX_COLUMNS,
  ALL_PERMISSIONS,
  DEFAULT_ROLES,
};
