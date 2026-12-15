const express = require("express");
const router = express.Router();
const controller = require("../controllers/admin.controller");
const roleController = require("../controllers/role.controller");
const userMiddleware = require("../middlewares/user.middleware");

const { requirePermission } = userMiddleware;

// Require user authentication & admin role
router.use(userMiddleware.requireUser);
router.use(userMiddleware.requireAdmin);

// 0. Current Admin Permissions
router.get("/my-permissions", roleController.getMyPermissions);

// 1. Overview Stats & Analytics
router.get("/stats", requirePermission("dashboard.view"), controller.getOverviewStats);
router.get("/analytics/interactions", requirePermission("analytics.view"), controller.getInteractionAnalytics);

// 2. Users Management
router.get("/users", requirePermission("users.view"), controller.getUsers);
router.get("/users/:id", requirePermission("users.view"), controller.getUserDetail);
router.patch("/users/:id/status", requirePermission("users.lock"), controller.updateUserStatus);
router.patch("/users/:id/role", requirePermission("users.role"), controller.updateUserRole);
router.patch("/users/:id/assign-role", requirePermission("roles.manage"), roleController.assignUserRole);
router.delete("/users/:id", requirePermission("users.delete"), controller.softDeleteUser);

// 3. Posts Management
router.get("/posts", requirePermission("posts.view"), controller.getPosts);
router.get("/posts/:id/comments", requirePermission("posts.view"), controller.getPostCommentsForAdmin);
router.get("/posts/:id/likes", requirePermission("posts.view"), controller.getPostLikesForAdmin);
router.patch("/posts/:id/status", requirePermission("posts.hide"), controller.updatePostStatus);
router.delete("/posts/:id", requirePermission("posts.delete"), controller.softDeletePost);

// 4. Comments Management
router.get("/comments", requirePermission("comments.view"), controller.getComments);
router.patch("/comments/:id/status", requirePermission("comments.hide"), controller.updateCommentStatus);
router.delete("/comments/:id", requirePermission("comments.delete"), controller.deleteComment);

// 5. Reports & AI Moderation
router.get("/reports", requirePermission("moderation.view"), controller.getReports);
router.post("/reports/:id/analyze-ai", requirePermission("moderation.resolve"), controller.analyzeReportWithAI);
router.patch("/reports/:id/resolve", requirePermission("moderation.resolve"), controller.resolveReport);

// 6. Group Chat Management & Room Reports
router.get("/room-reports", requirePermission("room_reports.view"), controller.getRoomReports);
router.patch("/room-reports/:id/resolve", requirePermission("room_reports.resolve"), controller.resolveRoomReport);
router.get("/rooms", requirePermission("room_reports.view"), controller.getGroupRooms);
router.patch("/rooms/:id/status", requirePermission("room_reports.resolve"), controller.updateRoomStatus);

// 7. Hashtags & Blacklist
router.get("/hashtags", requirePermission("hashtags.view"), controller.getHashtags);
router.get("/hashtags/:tag/posts", requirePermission("hashtags.view"), controller.getHashtagPosts);
router.post("/hashtags/blacklist", requirePermission("hashtags.manage"), controller.addBlacklistHashtag);
router.delete("/hashtags/blacklist/:id", requirePermission("hashtags.manage"), controller.deleteBlacklistHashtag);

// 8. System Activity Logs
router.get("/activity-logs", requirePermission("logs.view"), controller.getActivityLogs);

// 9. RBAC Roles & Permission Matrix
router.get("/roles", requirePermission("roles.view"), roleController.getRoles);
router.post("/roles", requirePermission("roles.manage"), roleController.createRole);
router.patch("/roles/:id", requirePermission("roles.manage"), roleController.updateRole);
router.delete("/roles/:id", requirePermission("roles.manage"), roleController.deleteRole);

module.exports = router;
