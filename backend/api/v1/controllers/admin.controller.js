const User = require("../models/user.model");
const Post = require("../models/post.model");
const RoomChat = require("../models/roomChat.model");
const Chat = require("../models/chat.model");
const PostLike = require("../models/postLike.model");
const PostComment = require("../models/postComment.model");
const PostSave = require("../models/postsave.model");
const Report = require("../models/report.model");
const ActivityLog = require("../models/activityLog.model");
const HashtagBlacklist = require("../models/hashtagBlacklist.model");
const { analyzeContentWithAI } = require("../services/aiModeration.service");
const mongoose = require("mongoose");

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function getVNDateParts(date = new Date()) {
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: vn.getUTCFullYear(),
    month: vn.getUTCMonth(),
    day: vn.getUTCDate(),
  };
}

function makeVNDate(year, month, day, hour = 0, minute = 0, second = 0, ms = 0) {
  return new Date(Date.UTC(year, month, day, hour, minute, second, ms) - VN_OFFSET_MS);
}

function isSuperAdminUser(user) {
  if (!user || user.role !== "admin") return false;
  const raw = process.env.SUPER_ADMIN_EMAIL || "trannam231223@gmail.com";
  const superEmails = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return superEmails.includes(String(user.email || "").trim().toLowerCase());
}

// Helper to record admin audit log
async function logAdminActivity(adminId, action, targetType, targetId = "", details = "") {
  try {
    await ActivityLog.create({
      admin_id: adminId,
      action,
      target_type: targetType,
      target_id: String(targetId),
      details,
    });
  } catch (err) {
    console.error("logAdminActivity error:", err);
  }
}

// 1. [GET] /api/v1/admin/stats - Overview Dashboard
module.exports.getOverviewStats = async (req, res) => {
  try {
    const { year, month, day } = getVNDateParts();
    const startOfToday = makeVNDate(year, month, day, 0, 0, 0, 0);

    const [
      totalUsers,
      activeUsers,
      blockedUsers,
      usersToday,
      totalPosts,
      postsToday,
      totalRooms,
      totalLikes,
      totalComments,
      totalSaves,
      likesToday,
      commentsToday,
    ] = await Promise.all([
      User.countDocuments({ deleted: false }),
      User.countDocuments({ deleted: false, status: "active" }),
      User.countDocuments({ deleted: false, status: "blocked" }),
      User.countDocuments({ deleted: false, createdAt: { $gte: startOfToday } }),
      Post.countDocuments({ status: { $ne: "deleted" } }),
      Post.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: startOfToday } }),
      RoomChat.countDocuments({ deleted: false }),
      PostLike.countDocuments({}),
      PostComment.countDocuments({ status: { $ne: "deleted" } }),
      PostSave.countDocuments({}),
      PostLike.countDocuments({ createdAt: { $gte: startOfToday } }),
      PostComment.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: startOfToday } }),
    ]);

    // Weekly Growth Data (Last 7 Days in VN Time)
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = makeVNDate(year, month, day - i, 0, 0, 0, 0);
      const nextD = makeVNDate(year, month, day - i + 1, 0, 0, 0, 0);

      const [userCount, postCount] = await Promise.all([
        User.countDocuments({ deleted: false, createdAt: { $gte: d, $lt: nextD } }),
        Post.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: d, $lt: nextD } }),
      ]);

      const label = d.toLocaleDateString("vi-VN", { weekday: "short", day: "numeric", month: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
      last7Days.push({ label, users: userCount, posts: postCount });
    }

    // Top Hashtags Extraction
    const allPosts = await Post.find({ status: { $ne: "deleted" } }).select("caption title hashtags").lean();
    const hashtagMap = {};
    allPosts.forEach((p) => {
      const tags = p.hashtags || [];
      const text = (p.title || "") + " " + (p.caption || "");
      const matches = text.match(/#[^\s#]+/g) || [];
      [...tags, ...matches].forEach((rawTag) => {
        const tag = rawTag.replace(/^#/, "").toLowerCase().trim();
        if (tag) hashtagMap[tag] = (hashtagMap[tag] || 0) + 1;
      });
    });

    const trendingHashtags = Object.entries(hashtagMap)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Recent feeds
    const recentUsers = await User.find({ deleted: false })
      .select("_id fullName username avatar role status createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const recentPostsRaw = await Post.find({ status: { $ne: "deleted" } })
      .select("_id title caption media author postType status createdAt likesCount commentsCount")
      .populate("author", "_id fullName username avatar")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const recentPosts = recentPostsRaw.map((p) => ({
      ...p,
      user_id: p.author,
      content: p.caption,
      images: p.media || [],
    }));

    return res.status(200).json({
      code: 200,
      data: {
        stats: {
          totalUsers,
          activeUsers,
          blockedUsers,
          usersToday,
          totalPosts,
          postsToday,
          totalRooms,
          totalInteractions: totalLikes + totalComments + totalSaves,
          interactionsToday: likesToday + commentsToday,
          likesToday,
          commentsToday,
          totalLikes,
          totalComments,
          totalSaves,
        },
        weeklyTrend: last7Days,
        trendingHashtags,
        recentUsers,
        recentPosts,
      },
    });

  } catch (error) {
    console.error("getOverviewStats error:", error);
    return res.status(500).json({ code: 500, message: "Không thể lấy thống kê tổng quan" });
  }
};

// 2. [GET] /api/v1/admin/users - User Management
module.exports.getUsers = async (req, res) => {
  try {
    const { keyword, status, role, page = 1, limit = 10 } = req.query;
    const find = { deleted: false };

    if (status && status !== "all") find.status = status;
    if (role && role !== "all") find.role = role;

    if (keyword && keyword.trim()) {
      const regex = new RegExp(keyword.trim(), "i");
      find.$or = [{ fullName: regex }, { username: regex }, { email: regex }];
    }

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const total = await User.countDocuments(find);
    const users = await User.find(find)
      .select("_id fullName username email avatar role roleId status following followers createdAt")
      .populate("roleId", "_id name slug")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Populate post count per user
    const usersWithStats = await Promise.all(
      users.map(async (u) => {
        const postCount = await Post.countDocuments({ author: u._id, status: { $ne: "deleted" } });
        return { ...u, postCount, isSuperAdmin: isSuperAdminUser(u) };
      })
    );

    return res.status(200).json({
      code: 200,
      data: {
        users: usersWithStats,
        currentUserIsSuperAdmin: isSuperAdminUser(req.user),
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    console.error("getUsers error:", error);
    return res.status(500).json({ code: 500, message: "Không thể lấy danh sách người dùng" });
  }
};

// [GET] /api/v1/admin/users/:id - Detailed User 360 View
module.exports.getUserDetail = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ code: 400, message: "User ID không hợp lệ" });
    }

    const user = await User.findOne({ _id: id, deleted: false })
      .select("-password -tokenVersion")
      .populate("roleId", "_id name slug")
      .lean();

    if (!user) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy người dùng" });
    }

    const userPostIds = await Post.find({ author: user._id, status: { $ne: "deleted" } }).distinct("_id");

    const [
      postCount,
      activePosts,
      hiddenPosts,
      commentsWritten,
      engagementAgg,
      totalReports,
      pendingReports,
      recentPostsRaw,
    ] = await Promise.all([
      Post.countDocuments({ author: user._id, status: { $ne: "deleted" } }),
      Post.countDocuments({ author: user._id, status: "active" }),
      Post.countDocuments({ author: user._id, status: { $in: ["hidden", "pending_admin"] } }),
      PostComment.countDocuments({ user: user._id, status: { $ne: "deleted" } }),
      Post.aggregate([
        { $match: { author: user._id, status: { $ne: "deleted" } } },
        { $group: { _id: null, likesReceived: { $sum: "$likesCount" } } },
      ]),
      Report.countDocuments({
        $or: [
          { target_type: "user", target_id: user._id },
          { target_type: "post", target_id: { $in: userPostIds } },
        ],
      }),
      Report.countDocuments({
        status: "pending",
        $or: [
          { target_type: "user", target_id: user._id },
          { target_type: "post", target_id: { $in: userPostIds } },
        ],
      }),
      Post.find({ author: user._id, status: { $ne: "deleted" } })
        .select("_id title caption media postType status likesCount commentsCount createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const likesReceived = engagementAgg?.[0]?.likesReceived || 0;

    return res.status(200).json({
      code: 200,
      data: {
        user: { ...user, isSuperAdmin: isSuperAdminUser(user) },
        currentUserIsSuperAdmin: isSuperAdminUser(req.user),
        stats: {
          postCount,
          activePosts,
          hiddenPosts,
          commentsWritten,
          likesReceived,
          totalReports,
          pendingReports,
        },
        recentPosts: recentPostsRaw.map((p) => ({
          ...p,
          content: p.caption || p.title || "",
          images: p.media || [],
        })),
      },
    });
  } catch (error) {
    console.error("getUserDetail error:", error);
    return res.status(500).json({ code: 500, message: "Không thể lấy chi tiết người dùng" });
  }
};

// [PATCH] /api/v1/admin/users/:id/status
module.exports.updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "User ID không hợp lệ" });
    if (!["active", "blocked"].includes(status)) return res.status(400).json({ message: "Trạng thái không hợp lệ" });

    const targetUser = await User.findOne({ _id: id, deleted: false });
    if (!targetUser) return res.status(404).json({ message: "Không tìm thấy người dùng" });

    if (String(targetUser._id) === String(adminId)) {
      return res.status(403).json({ message: "Không thể tự thay đổi trạng thái tài khoản của chính mình" });
    }
    if (isSuperAdminUser(targetUser)) {
      return res.status(403).json({ message: "Không thể thay đổi trạng thái tài khoản Super Admin" });
    }
    if (targetUser.role === "admin" && !isSuperAdminUser(req.user)) {
      return res.status(403).json({ message: "Chỉ Super Admin mới có quyền khóa/mở khóa tài khoản Admin khác" });
    }

    targetUser.status = status;
    if (status === "blocked") {
      targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
    }
    await targetUser.save();
    const user = targetUser;

    await logAdminActivity(
      adminId,
      status === "blocked" ? "ban_user" : "unban_user",
      "user",
      user._id,
      `Đã chuyển trạng thái tài khoản @${user.username} thành ${status}`
    );

    return res.status(200).json({ code: 200, message: `Đã ${status === "blocked" ? "khóa" : "mở khóa"} tài khoản`, data: user });
  } catch (error) {
    console.error("updateUserStatus error:", error);
    return res.status(500).json({ message: "Cập nhật trạng thái thất bại" });
  }
};

// [PATCH] /api/v1/admin/users/:id/role
module.exports.updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "User ID không hợp lệ" });
    if (!["user", "admin"].includes(role)) return res.status(400).json({ message: "Vai trò không hợp lệ" });

    const targetUser = await User.findOne({ _id: id, deleted: false });
    if (!targetUser) return res.status(404).json({ message: "Không tìm thấy người dùng" });

    if (String(targetUser._id) === String(adminId)) {
      return res.status(403).json({ message: "Không thể tự thay đổi vai trò tài khoản của chính mình" });
    }
    if (isSuperAdminUser(targetUser)) {
      return res.status(403).json({ message: "Không thể hạ quyền tài khoản Super Admin" });
    }
    if (targetUser.role === "admin" && !isSuperAdminUser(req.user)) {
      return res.status(403).json({ message: "Chỉ Super Admin mới có quyền hạ quyền tài khoản Admin khác" });
    }

    targetUser.role = role;
    if (role !== "admin") {
      targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
    }
    await targetUser.save();
    const user = targetUser;

    await logAdminActivity(adminId, "change_user_role", "user", user._id, `Đổi vai trò người dùng @${user.username} thành ${role}`);

    return res.status(200).json({ code: 200, message: `Đã cập nhật vai trò thành ${role}`, data: user });
  } catch (error) {
    console.error("updateUserRole error:", error);
    return res.status(500).json({ message: "Cập nhật vai trò thất bại" });
  }
};

// [DELETE] /api/v1/admin/users/:id
module.exports.softDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "User ID không hợp lệ" });

    const targetUser = await User.findOne({ _id: id, deleted: false });
    if (!targetUser) return res.status(404).json({ message: "Không tìm thấy người dùng" });

    if (String(targetUser._id) === String(adminId)) {
      return res.status(403).json({ message: "Không thể tự xóa tài khoản của chính mình" });
    }
    if (isSuperAdminUser(targetUser)) {
      return res.status(403).json({ message: "Không thể xóa tài khoản Super Admin" });
    }
    if (targetUser.role === "admin" && !isSuperAdminUser(req.user)) {
      return res.status(403).json({ message: "Chỉ Super Admin mới có quyền xóa tài khoản Admin khác" });
    }

    targetUser.deleted = true;
    targetUser.deletedAt = new Date();
    targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
    await targetUser.save();
    const user = targetUser;

    await logAdminActivity(adminId, "soft_delete_user", "user", user._id, `Xóa mềm tài khoản @${user.username}`);

    return res.status(200).json({ code: 200, message: "Đã xóa mềm tài khoản người dùng", data: { id: user._id } });
  } catch (error) {
    console.error("softDeleteUser error:", error);
    return res.status(500).json({ message: "Xóa tài khoản thất bại" });
  }
};

// 3. [GET] /api/v1/admin/posts - Post Management
module.exports.getPosts = async (req, res) => {
  try {
    const { keyword, postType, status, mediaFilter, timeRange, sortBy, page = 1, limit = 9 } = req.query;
    const find = { status: { $ne: "deleted" } };
    const andConditions = [];

    if (postType && postType !== "all") find.postType = postType;
    if (status && status !== "all") find.status = status;

    if (mediaFilter && mediaFilter !== "all") {
      const hasMedia = { "media.0": { $exists: true } };
      const noMedia = { $or: [{ media: { $size: 0 } }, { media: { $exists: false } }] };
      const hasText = { $or: [{ caption: { $regex: /\S/ } }, { title: { $regex: /\S/ } }] };
      const noText = {
        $and: [
          { $or: [{ caption: { $exists: false } }, { caption: "" }, { caption: null }, { caption: { $regex: /^\s*$/ } }] },
          { $or: [{ title: { $exists: false } }, { title: "" }, { title: null }, { title: { $regex: /^\s*$/ } }] },
        ],
      };

      if (mediaFilter === "text_only") {
        andConditions.push(noMedia, hasText);
      } else if (mediaFilter === "media_only") {
        andConditions.push(hasMedia, noText);
      } else if (mediaFilter === "both") {
        andConditions.push(hasMedia, hasText);
      }
    }

    if (keyword && keyword.trim()) {
      const regex = new RegExp(keyword.trim(), "i");
      find.$or = [{ title: regex }, { caption: regex }];
    }

    if (andConditions.length > 0) {
      find.$and = andConditions;
    }

    // Time range filter
    if (timeRange && timeRange !== "all") {
      const now = new Date();
      let startDate;
      switch (timeRange) {
        case "today":
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case "week":
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "month":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        default:
          break;
      }
      if (startDate) find.createdAt = { $gte: startDate };
    }

    // Sort order
    let sortOption = { createdAt: -1 }; // default: newest first
    if (sortBy === "oldest") sortOption = { createdAt: 1 };
    else if (sortBy === "popular") sortOption = { likesCount: -1, commentsCount: -1, createdAt: -1 };

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const total = await Post.countDocuments(find);
    const postsRaw = await Post.find(find)
      .populate("author", "_id fullName username avatar")
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const posts = postsRaw.map((p) => ({
      ...p,
      user_id: p.author,
      content: p.caption,
      images: p.media || [],
    }));

    return res.status(200).json({
      code: 200,
      data: {
        posts,
        pagination: { total, page: currentPage, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
      },
    });
  } catch (error) {
    console.error("getPosts admin error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách bài viết" });
  }
};



// [PATCH] /api/v1/admin/posts/:id/status
module.exports.updatePostStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // "active" or "hidden"
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "Post ID không hợp lệ" });

    const post = await Post.findOneAndUpdate({ _id: id }, { $set: { status } }, { new: true });
    if (!post) return res.status(404).json({ message: "Không tìm thấy bài viết" });

    await logAdminActivity(adminId, status === "hidden" ? "hide_post" : "approve_post", "post", post._id, `Chuyển trạng thái bài viết thành ${status}`);

    return res.status(200).json({ code: 200, message: `Đã ${status === "hidden" ? "ẩn" : "hiện"} bài viết`, data: post });
  } catch (error) {
    console.error("updatePostStatus error:", error);
    return res.status(500).json({ message: "Cập nhật bài viết thất bại" });
  }
};

// [DELETE] /api/v1/admin/posts/:id
module.exports.softDeletePost = async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "Post ID không hợp lệ" });

    const post = await Post.findOneAndUpdate({ _id: id }, { $set: { status: "deleted" } }, { new: true });
    if (!post) return res.status(404).json({ message: "Không tìm thấy bài viết" });

    await logAdminActivity(adminId, "delete_post", "post", post._id, `Xóa vĩnh viễn bài viết khỏi hệ thống`);

    return res.status(200).json({ code: 200, message: "Đã xóa bài viết khỏi hệ thống", data: { id: post._id } });
  } catch (error) {
    console.error("softDeletePost error:", error);
    return res.status(500).json({ message: "Xóa bài viết thất bại" });
  }
};

// [GET] /api/v1/admin/posts/:id/comments
module.exports.getPostCommentsForAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    // Fetch root comments for the post
    const find = { post: id, parentComment: null, status: { $ne: "deleted" } };

    const total = await PostComment.countDocuments(find);
    const parentComments = await PostComment.find(find)
      .populate("user", "_id fullName username avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Fetch replies for these parent comments
    const parentIds = parentComments.map((c) => c._id);
    let repliesMap = {};
    if (parentIds.length > 0) {
      const replies = await PostComment.find({
        parentComment: { $in: parentIds },
        status: { $ne: "deleted" },
      })
        .populate("user", "_id fullName username avatar")
        .populate("replyToUser", "_id fullName username")
        .sort({ createdAt: 1 })
        .lean();

      replies.forEach((r) => {
        const pId = String(r.parentComment);
        if (!repliesMap[pId]) repliesMap[pId] = [];
        repliesMap[pId].push(r);
      });
    }

    const comments = parentComments.map((p) => ({
      ...p,
      replies: repliesMap[String(p._id)] || [],
    }));

    return res.status(200).json({
      code: 200,
      data: {
        comments,
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
          hasMore: currentPage * limitNum < total,
        },
      },
    });
  } catch (error) {
    console.error("getPostCommentsForAdmin error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách bình luận của bài viết" });
  }
};


// [GET] /api/v1/admin/posts/:id/likes
module.exports.getPostLikesForAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 15 } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const find = { post: id };

    const total = await PostLike.countDocuments(find);
    const likesRaw = await PostLike.find(find)
      .populate("user", "_id fullName username avatar email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.status(200).json({
      code: 200,
      data: {
        likes: likesRaw,
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
          hasMore: currentPage * limitNum < total,
        },
      },
    });
  } catch (error) {
    console.error("getPostLikesForAdmin error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách lượt thích của bài viết" });
  }
};


// 4. [GET] /api/v1/admin/comments - Comment Management
module.exports.getComments = async (req, res) => {
  try {
    const { keyword, type, status, timeRange, sortBy, page = 1, limit = 10 } = req.query;
    const find = { status: { $ne: "deleted" } };

    // Status filter
    if (status && status !== "all") find.status = status;

    // Type filter: root comments vs replies
    if (type === "root") find.parentComment = null;
    else if (type === "reply") find.parentComment = { $ne: null };

    // Keyword search
    if (keyword && keyword.trim()) {
      find.content = new RegExp(keyword.trim(), "i");
    }

    // Time range filter
    if (timeRange && timeRange !== "all") {
      const now = new Date();
      let startDate;
      switch (timeRange) {
        case "today":
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case "week":
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case "month":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        default:
          break;
      }
      if (startDate) find.createdAt = { $gte: startDate };
    }

    // Sort order
    let sortOption = { createdAt: -1 };
    if (sortBy === "oldest") sortOption = { createdAt: 1 };
    else if (sortBy === "popular") sortOption = { likesCount: -1, repliesCount: -1, createdAt: -1 };

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const total = await PostComment.countDocuments(find);
    const commentsRaw = await PostComment.find(find)
      .populate("user", "_id fullName username avatar")
      .populate({
        path: "post",
        populate: { path: "author", select: "_id fullName username avatar" },
      })

      .populate("replyToUser", "_id fullName username")
      .populate({
        path: "parentComment",
        select: "_id content user createdAt",
        populate: { path: "user", select: "_id fullName username avatar" },
      })
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const commentIds = commentsRaw.map((c) => c._id);
    let childRepliesMap = {};
    if (commentIds.length > 0) {
      const childReplies = await PostComment.find({
        parentComment: { $in: commentIds },
        status: { $ne: "deleted" },
      })
        .populate("user", "_id fullName username avatar")
        .populate("replyToUser", "_id fullName username")
        .sort({ createdAt: 1 })
        .lean();

      childReplies.forEach((r) => {
        const pId = String(r.parentComment);
        if (!childRepliesMap[pId]) childRepliesMap[pId] = [];
        childRepliesMap[pId].push(r);
      });
    }

    const comments = commentsRaw.map((c) => {
      const postObj = c.post
        ? {
          ...c.post,
          user_id: c.post.author || c.post.user_id,
          author: c.post.author || c.post.user_id,
          content: c.post.caption || c.post.content || "",
          images: c.post.media || c.post.images || [],
        }
        : null;

      const isToxicFallback = c.status === "hidden";
      const modMeta = c.moderation && c.moderation.evaluatedAt
        ? { ...(c.moderation.toObject ? c.moderation.toObject() : c.moderation) }
        : {
          isToxic: isToxicFallback,
          toxicScore: isToxicFallback ? 85 : 0,
          label: isToxicFallback ? "OFFENSIVE" : "CLEAN",
          engine: "regex",
          reason: isToxicFallback ? "Bình luận bị ẩn do vi phạm tiêu chuẩn" : "",
          evaluatedAt: c.createdAt,
        };

      if (!modMeta.details) {
        modMeta.details = {
          rawLabel: modMeta.isToxic ? "VIOLATION" : "CLEAN",
          rawConfidence: 0,
          matchedKeywords: [],
          detectedBehavior: modMeta.isToxic ? "Nội dung vi phạm tiêu chuẩn" : "Nội dung hợp lệ",
          explanation: modMeta.isToxic
            ? (modMeta.reason || "Hệ thống phát hiện nội dung có tính chất tiêu cực / vi phạm.")
            : "Bình luận hợp lệ, an toàn và tuân thủ tiêu chuẩn cộng đồng.",
        };
      }

      return {
        ...c,
        moderation: modMeta,
        user_id: c.user,
        post_id: postObj,
        replies: childRepliesMap[String(c._id)] || [],
      };
    });




    return res.status(200).json({
      code: 200,
      data: {
        comments,
        pagination: { total, page: currentPage, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
      },
    });
  } catch (error) {
    console.error("getComments error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách bình luận" });
  }
};

// [PATCH] /api/v1/admin/comments/:id/status
module.exports.updateCommentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "Comment ID không hợp lệ" });
    if (!["active", "hidden"].includes(status)) return res.status(400).json({ message: "Trạng thái không hợp lệ" });

    const comment = await PostComment.findOneAndUpdate({ _id: id }, { $set: { status } }, { new: true });
    if (!comment) return res.status(404).json({ message: "Không tìm thấy bình luận" });

    await logAdminActivity(adminId, status === "hidden" ? "hide_comment" : "unhide_comment", "comment", comment._id, `Chuyển trạng thái bình luận thành ${status}`);

    return res.status(200).json({ code: 200, message: `Đã ${status === "hidden" ? "ẩn" : "hiện"} bình luận`, data: comment });
  } catch (error) {
    console.error("updateCommentStatus error:", error);
    return res.status(500).json({ message: "Cập nhật bình luận thất bại" });
  }
};

// [DELETE] /api/v1/admin/comments/:id
module.exports.deleteComment = async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ message: "Comment ID không hợp lệ" });

    const comment = await PostComment.findOneAndUpdate({ _id: id }, { $set: { status: "deleted" } }, { new: true });
    if (!comment) return res.status(404).json({ message: "Không tìm thấy bình luận" });

    await logAdminActivity(adminId, "delete_comment", "comment", comment._id, `Xóa bình luận vi phạm: "${comment.content?.slice(0, 30)}"`);

    return res.status(200).json({ code: 200, message: "Đã xóa bình luận vi phạm", data: { id: comment._id } });
  } catch (error) {
    console.error("deleteComment error:", error);
    return res.status(500).json({ message: "Xóa bình luận thất bại" });
  }
};



// 5. [GET] /api/v1/admin/reports & [POST] AI Analysis & [PATCH] Resolve


module.exports.getReports = async (req, res) => {
  try {
    const { status = "all", page = 1, limit = 10 } = req.query;
    const find = { deleted: false, target_type: { $ne: "room" } };
    if (status !== "all") find.status = status;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const total = await Report.countDocuments(find);
    const reports = await Report.find(find)
      .populate("reporter_id", "_id fullName username avatar")
      .populate("resolvedBy", "_id fullName username")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    // Populate target content details (post or comment or user)
    const enrichedReports = await Promise.all(
      reports.map(async (r) => {
        let targetDetails = null;
        if (r.target_type === "post") {
          targetDetails = await Post.findById(r.target_id).populate("author", "_id fullName username avatar").lean();
        } else if (r.target_type === "comment") {
          targetDetails = await PostComment.findById(r.target_id).populate("user", "_id fullName username avatar").lean();
        } else if (r.target_type === "user") {
          targetDetails = await User.findById(r.target_id).select("_id fullName username avatar email status").lean();
        }
        return { ...r, targetDetails };
      })
    );

    return res.status(200).json({
      code: 200,
      data: {
        reports: enrichedReports,
        pagination: { total, page: currentPage, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
      },
    });
  } catch (error) {
    console.error("getReports error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách báo cáo" });
  }
};

// [POST] /api/v1/admin/reports/:id/analyze-ai
module.exports.analyzeReportWithAI = async (req, res) => {
  try {
    const { id } = req.params;

    const report = await Report.findById(id);
    if (!report) return res.status(404).json({ message: "Không tìm thấy báo cáo" });

    let textToAnalyze = "";
    let imageUrls = [];

    if (report.target_type === "post") {
      const post = await Post.findById(report.target_id);
      if (post) {
        textToAnalyze = [post.caption, post.question?.title, post.question?.detail, post.title, post.content]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (Array.isArray(post.media)) {
          imageUrls = post.media
            .filter((m) => m && (m.type === "image" || !m.type) && m.url)
            .map((m) => m.url);
        }
      }
    } else if (report.target_type === "comment") {
      const comment = await PostComment.findById(report.target_id);
      textToAnalyze = comment ? comment.content : "";
      if (comment && comment.image) {
        imageUrls = [comment.image];
      }
    } else if (report.target_type === "user") {
      const u = await User.findById(report.target_id);
      textToAnalyze = u ? `${u.fullName || ""} ${u.bio || ""}` : "";
    } else if (report.target_type === "room") {
      const evidenceMsgs = Array.isArray(report.evidenceMessages) ? report.evidenceMessages : [];
      const evidenceText = evidenceMsgs
        .map((m) => `${m.senderName || "User"}: ${m.content || ""}`)
        .join(" | ");
      const room = await RoomChat.findById(report.target_id).select("title").lean();
      textToAnalyze = `${room?.title || ""} ${evidenceText}`.trim();
      // Lấy ảnh từ các tin nhắn bằng chứng (tối đa 3 ảnh đầu tiên)
      imageUrls = evidenceMsgs
        .flatMap((m) => (Array.isArray(m.images) ? m.images : []))
        .filter(Boolean)
        .slice(0, 3);
    }

    const aiResult = await analyzeContentWithAI(textToAnalyze, report.reason, report.reasonCategory, imageUrls);

    report.aiAnalysis = {
      ...aiResult,
      analyzedAt: new Date(),
    };
    await report.save();

    return res.status(200).json({
      code: 200,
      message: "Đã phân tích báo cáo bằng Gemini AI thành công",
      data: report.aiAnalysis,
    });
  } catch (error) {
    console.error("analyzeReportWithAI error:", error);
    return res.status(500).json({ message: "Phân tích AI thất bại" });
  }
};

// [PATCH] /api/v1/admin/reports/:id/resolve
module.exports.resolveReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // "dismiss", "hide_post", "delete_post", "ban_user"
    const adminId = req.user._id;

    const report = await Report.findById(id);
    if (!report) return res.status(404).json({ message: "Không tìm thấy báo cáo" });

    if (action === "hide_post" && report.target_type === "post") {
      await Post.findByIdAndUpdate(report.target_id, { status: "hidden" });
    } else if (action === "delete_post" && report.target_type === "post") {
      await Post.findByIdAndUpdate(report.target_id, { deleted: true });
    } else if (action === "ban_user") {
      const userIdToBan = report.target_type === "user" ? report.target_id : undefined;
      if (userIdToBan) await User.findByIdAndUpdate(userIdToBan, { status: "blocked" });
    }

    report.status = action === "dismiss" ? "dismissed" : "resolved";
    report.resolvedBy = adminId;
    report.resolvedAction = action;
    await report.save();

    await logAdminActivity(adminId, "resolve_report", "report", report._id, `Xử lý báo cáo với quyết định: ${action}`);

    return res.status(200).json({ code: 200, message: "Đã xử lý báo cáo thành công", data: report });
  } catch (error) {
    console.error("resolveReport error:", error);
    return res.status(500).json({ message: "Xử lý báo cáo thất bại" });
  }
};

// 7. [GET] /api/v1/admin/hashtags & Blacklist
module.exports.getHashtags = async (req, res) => {
  try {
    const { keyword, tab = "all", sortBy = "count", page = 1, limit = 10 } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    // 1. Fetch Blacklist
    const blacklistRaw = await HashtagBlacklist.find()
      .populate("createdBy", "fullName username avatar")
      .sort({ createdAt: -1 })
      .lean();

    const blacklistMap = {};
    blacklistRaw.forEach((item) => {
      blacklistMap[item.tag.toLowerCase()] = item;
    });

    // 2. Aggregate Hashtags from Posts
    const allPosts = await Post.find({ status: { $ne: "deleted" } })
      .select("content caption title hashtags likesCount commentsCount createdAt")
      .lean();

    const hashtagMap = {};
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    allPosts.forEach((p) => {
      const tags = new Set();

      // From hashtags array
      if (Array.isArray(p.hashtags)) {
        p.hashtags.forEach((t) => {
          if (t) tags.add(t.replace(/^#/, "").toLowerCase().trim());
        });
      }

      // From text caption/content/title
      const text = `${p.title || ""} ${p.caption || ""} ${p.content || ""}`;
      const matches = text.match(/#[^\s#]+/g) || [];
      matches.forEach((rawTag) => {
        const clean = rawTag.replace(/^#/, "").toLowerCase().trim();
        if (clean) tags.add(clean);
      });

      tags.forEach((tag) => {
        if (!tag) return;
        if (!hashtagMap[tag]) {
          hashtagMap[tag] = {
            tag,
            count: 0,
            likesCount: 0,
            commentsCount: 0,
            recentCount: 0,
            firstUsed: p.createdAt,
            lastUsed: p.createdAt,
          };
        }

        hashtagMap[tag].count += 1;
        hashtagMap[tag].likesCount += p.likesCount || 0;
        hashtagMap[tag].commentsCount += p.commentsCount || 0;

        if (new Date(p.createdAt) >= sevenDaysAgo) {
          hashtagMap[tag].recentCount += 1;
        }

        if (new Date(p.createdAt) < new Date(hashtagMap[tag].firstUsed)) {
          hashtagMap[tag].firstUsed = p.createdAt;
        }
        if (new Date(p.createdAt) > new Date(hashtagMap[tag].lastUsed)) {
          hashtagMap[tag].lastUsed = p.createdAt;
        }
      });
    });

    // Also include blacklisted tags that have 0 posts currently
    blacklistRaw.forEach((bl) => {
      const tag = bl.tag.toLowerCase();
      if (!hashtagMap[tag]) {
        hashtagMap[tag] = {
          tag,
          count: 0,
          likesCount: 0,
          commentsCount: 0,
          recentCount: 0,
          firstUsed: bl.createdAt,
          lastUsed: bl.createdAt,
        };
      }
    });

    let combinedList = Object.values(hashtagMap).map((item) => {
      const blInfo = blacklistMap[item.tag];
      return {
        ...item,
        isBlacklisted: !!blInfo,
        blacklistId: blInfo ? blInfo._id : null,
        blacklistedAt: blInfo ? blInfo.createdAt : null,
        blacklistedBy: blInfo ? blInfo.createdBy : null,
        reason: blInfo ? blInfo.reason : null,
      };
    });

    // Filter by keyword
    if (keyword && keyword.trim()) {
      const kw = keyword.trim().toLowerCase().replace(/^#/, "");
      combinedList = combinedList.filter((item) => item.tag.includes(kw));
    }

    // Filter by Tab
    if (tab === "trending") {
      combinedList = combinedList.filter((item) => item.recentCount > 0 || item.count >= 2);
    } else if (tab === "blacklist") {
      combinedList = combinedList.filter((item) => item.isBlacklisted);
    }

    // Sort
    if (sortBy === "count") {
      combinedList.sort((a, b) => b.count - a.count);
    } else if (sortBy === "interactions") {
      combinedList.sort((a, b) => (b.likesCount + b.commentsCount) - (a.likesCount + a.commentsCount));
    } else if (sortBy === "newest") {
      combinedList.sort((a, b) => new Date(b.lastUsed) - new Date(a.lastUsed));
    } else if (sortBy === "alphabetical") {
      combinedList.sort((a, b) => a.tag.localeCompare(b.tag));
    }

    const total = combinedList.length;
    const paginatedHashtags = combinedList.slice(skip, skip + limitNum);

    // Stats
    const stats = {
      totalHashtagsCount: Object.keys(hashtagMap).length,
      blacklistCount: blacklistRaw.length,
      trendingCount: Object.values(hashtagMap).filter((h) => h.recentCount > 0).length,
    };

    return res.status(200).json({
      code: 200,
      data: {
        hashtags: paginatedHashtags,
        stats,
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    console.error("getHashtags error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách hashtag" });
  }
};

// [GET] /api/v1/admin/hashtags/:tag/posts
module.exports.getHashtagPosts = async (req, res) => {
  try {
    const { tag } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const cleanTag = tag.replace(/^#/, "").toLowerCase().trim();
    const regex = new RegExp(`#${cleanTag}\\b`, "i");

    const find = {
      status: { $ne: "deleted" },
      $or: [
        { hashtags: cleanTag },
        { caption: { $regex: regex } },
        { content: { $regex: regex } },
      ],
    };

    const total = await Post.countDocuments(find);
    const postsRaw = await Post.find(find)
      .populate("author", "_id fullName username avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const posts = postsRaw.map((p) => ({
      ...p,
      user_id: p.author,
      content: p.caption || p.content || "",
      images: p.media || p.images || [],
    }));

    return res.status(200).json({
      code: 200,
      data: {
        posts,
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    console.error("getHashtagPosts error:", error);
    return res.status(500).json({ message: "Không thể lấy bài viết theo hashtag" });
  }
};

module.exports.addBlacklistHashtag = async (req, res) => {
  try {
    const { tag, reason } = req.body;
    const adminId = req.user._id;

    if (!tag || !tag.trim()) return res.status(400).json({ message: "Hashtag không được để trống" });
    const cleanTag = tag.replace(/^#/, "").toLowerCase().trim();

    const existing = await HashtagBlacklist.findOne({ tag: cleanTag });
    if (existing) return res.status(400).json({ message: "Hashtag này đã nằm trong Blacklist" });

    const item = await HashtagBlacklist.create({
      tag: cleanTag,
      createdBy: adminId,
      reason: reason || "Từ khóa vi phạm tiêu chuẩn cộng đồng",
    });

    await logAdminActivity(adminId, "blacklist_hashtag", "hashtag", cleanTag, `Thêm hashtag #${cleanTag} vào danh sách cấm`);

    return res.status(200).json({ code: 200, message: `Đã thêm #${cleanTag} vào Blacklist`, data: item });
  } catch (error) {
    console.error("addBlacklistHashtag error:", error);
    return res.status(500).json({ message: "Thêm blacklist thất bại" });
  }
};

module.exports.deleteBlacklistHashtag = async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user._id;

    const item = await HashtagBlacklist.findByIdAndDelete(id);
    if (!item) return res.status(404).json({ message: "Không tìm thấy hashtag" });

    await logAdminActivity(adminId, "remove_blacklist_hashtag", "hashtag", item.tag, `Bỏ hashtag #${item.tag} khỏi danh sách cấm`);

    return res.status(200).json({ code: 200, message: "Đã xóa hashtag khỏi Blacklist", data: { id } });
  } catch (error) {
    console.error("deleteBlacklistHashtag error:", error);
    return res.status(500).json({ message: "Xóa blacklist thất bại" });
  }
};


// 8. [GET] /api/v1/admin/analytics/interactions
module.exports.getInteractionAnalytics = async (req, res) => {
  try {
    const { range = "7d", startDate: customStart, endDate: customEnd } = req.query;

    const { year, month, day } = getVNDateParts();
    let start = makeVNDate(year, month, day, 0, 0, 0, 0);
    let end = new Date();
    let prevStart = null;
    let prevEnd = null;

    if (range === "all") {
      const [firstPost, firstLike, firstUser] = await Promise.all([
        Post.findOne({ status: { $ne: "deleted" } }).sort({ createdAt: 1 }).select("createdAt").lean(),
        PostLike.findOne().sort({ createdAt: 1 }).select("createdAt").lean(),
        User.findOne({ deleted: false }).sort({ createdAt: 1 }).select("createdAt").lean(),
      ]);

      const dates = [firstPost?.createdAt, firstLike?.createdAt, firstUser?.createdAt]
        .filter(Boolean)
        .map((d) => new Date(d).getTime());

      if (dates.length > 0) {
        const firstParts = getVNDateParts(new Date(Math.min(...dates)));
        start = makeVNDate(firstParts.year, firstParts.month, firstParts.day, 0, 0, 0, 0);
      } else {
        start = makeVNDate(year, month, day - 89, 0, 0, 0, 0);
      }
      prevStart = null;
      prevEnd = null;
    } else if (range === "today") {
      start = makeVNDate(year, month, day, 0, 0, 0, 0);
      end = makeVNDate(year, month, day, 23, 59, 59, 999);

      prevStart = makeVNDate(year, month, day - 1, 0, 0, 0, 0);
      prevEnd = makeVNDate(year, month, day - 1, 23, 59, 59, 999);
    } else if (range === "30d") {
      start = makeVNDate(year, month, day - 29, 0, 0, 0, 0);
      prevStart = makeVNDate(year, month, day - 59, 0, 0, 0, 0);
      prevEnd = makeVNDate(year, month, day - 30, 23, 59, 59, 999);
    } else if (range === "90d") {
      start = makeVNDate(year, month, day - 89, 0, 0, 0, 0);
      prevStart = makeVNDate(year, month, day - 179, 0, 0, 0, 0);
      prevEnd = makeVNDate(year, month, day - 90, 23, 59, 59, 999);
    } else if (range === "custom" && customStart && customEnd) {
      const sParts = String(customStart).split("-").map(Number);
      const eParts = String(customEnd).split("-").map(Number);
      if (sParts.length === 3 && eParts.length === 3) {
        start = makeVNDate(sParts[0], sParts[1] - 1, sParts[2], 0, 0, 0, 0);
        end = makeVNDate(eParts[0], eParts[1] - 1, eParts[2], 23, 59, 59, 999);
      } else {
        const sp = getVNDateParts(new Date(customStart));
        const ep = getVNDateParts(new Date(customEnd));
        start = makeVNDate(sp.year, sp.month, sp.day, 0, 0, 0, 0);
        end = makeVNDate(ep.year, ep.month, ep.day, 23, 59, 59, 999);
      }

      const diffMs = Math.max(86400000, end.getTime() - start.getTime());
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - diffMs);
    } else {
      // Default: 7d
      start = makeVNDate(year, month, day - 6, 0, 0, 0, 0);
      prevStart = makeVNDate(year, month, day - 13, 0, 0, 0, 0);
      prevEnd = makeVNDate(year, month, day - 7, 23, 59, 59, 999);
    }

    // 1. Current & Previous Period Metrics
    const [
      totalLikes,
      totalComments,
      totalPosts,
      totalNewUsers,
      totalNewRooms,
      totalUsersAll,
      totalPostsAll,
      totalRoomsAll,
      prevLikes,
      prevComments,
      prevPosts,
      prevNewUsers,
      prevNewRooms,
    ] = await Promise.all([
      PostLike.countDocuments({ createdAt: { $gte: start, $lte: end } }),
      PostComment.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: start, $lte: end } }),
      Post.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: start, $lte: end } }),
      User.countDocuments({ deleted: false, createdAt: { $gte: start, $lte: end } }),
      RoomChat.countDocuments({ deleted: false, createdAt: { $gte: start, $lte: end } }),
      User.countDocuments({ deleted: false }),
      Post.countDocuments({ status: { $ne: "deleted" } }),
      RoomChat.countDocuments({ deleted: false }),
      prevStart ? PostLike.countDocuments({ createdAt: { $gte: prevStart, $lte: prevEnd } }) : Promise.resolve(0),
      prevStart ? PostComment.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: prevStart, $lte: prevEnd } }) : Promise.resolve(0),
      prevStart ? Post.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: prevStart, $lte: prevEnd } }) : Promise.resolve(0),
      prevStart ? User.countDocuments({ deleted: false, createdAt: { $gte: prevStart, $lte: prevEnd } }) : Promise.resolve(0),
      prevStart ? RoomChat.countDocuments({ deleted: false, createdAt: { $gte: prevStart, $lte: prevEnd } }) : Promise.resolve(0),
    ]);

    const totalInteractions = totalLikes + totalComments;
    const prevInteractions = prevLikes + prevComments;

    const calcGrowth = (curr, prev) => {
      if (!prevStart) return null;
      if (prev === 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };

    const overview = {
      totalInteractions,
      interactionsGrowth: calcGrowth(totalInteractions, prevInteractions),
      totalLikes,
      likesGrowth: calcGrowth(totalLikes, prevLikes),
      totalComments,
      commentsGrowth: calcGrowth(totalComments, prevComments),
      totalPosts,
      postsGrowth: calcGrowth(totalPosts, prevPosts),
      totalNewUsers,
      usersGrowth: calcGrowth(totalNewUsers, prevNewUsers),
      totalNewRooms,
      roomsGrowth: calcGrowth(totalNewRooms, prevNewRooms),
      totalUsersAll,
      totalPostsAll,
      totalRoomsAll,
      avgInteractionsPerPost: totalPosts > 0 ? +(totalInteractions / totalPosts).toFixed(1) : 0,
      avgCommentsPerPost: totalPosts > 0 ? +(totalComments / totalPosts).toFixed(1) : 0,
    };

    // 2. Timeline Breakdown (Trend Graph in VN Time UTC+7)
    const timeline = [];
    if (range === "today") {
      for (let h = 0; h < 24; h += 2) {
        const hStart = makeVNDate(year, month, day, h, 0, 0, 0);
        const hEnd = makeVNDate(year, month, day, h + 1, 59, 59, 999);

        const [likes, comments, posts, users] = await Promise.all([
          PostLike.countDocuments({ createdAt: { $gte: hStart, $lte: hEnd } }),
          PostComment.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: hStart, $lte: hEnd } }),
          Post.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: hStart, $lte: hEnd } }),
          User.countDocuments({ deleted: false, createdAt: { $gte: hStart, $lte: hEnd } }),
        ]);

        timeline.push({
          label: `${h}h-${h + 2}h`,
          likes,
          comments,
          posts,
          users,
          interactions: likes + comments,
        });
      }
    } else {
      const startParts = getVNDateParts(start);
      const dayDiff = Math.max(1, Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)));
      const step = dayDiff > 35 ? Math.ceil(dayDiff / 14) : 1;

      for (let i = 0; i < dayDiff; i += step) {
        const dStart = makeVNDate(startParts.year, startParts.month, startParts.day + i, 0, 0, 0, 0);
        const dEndRaw = makeVNDate(startParts.year, startParts.month, startParts.day + i + step, 0, 0, 0, 0);
        const dEnd = new Date(dEndRaw.getTime() - 1);
        if (dEnd > end) dEnd.setTime(end.getTime());

        const [likes, comments, posts, users] = await Promise.all([
          PostLike.countDocuments({ createdAt: { $gte: dStart, $lte: dEnd } }),
          PostComment.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: dStart, $lte: dEnd } }),
          Post.countDocuments({ status: { $ne: "deleted" }, createdAt: { $gte: dStart, $lte: dEnd } }),
          User.countDocuments({ deleted: false, createdAt: { $gte: dStart, $lte: dEnd } }),
        ]);

        const label = dStart.toLocaleDateString("vi-VN", {
          day: "2-digit",
          month: "2-digit",
          timeZone: "Asia/Ho_Chi_Minh",
        });

        timeline.push({
          label,
          likes,
          comments,
          posts,
          users,
          interactions: likes + comments,
        });
      }
    }

    // 3. Hourly Activity Heatmap / Peak hours (0 - 23h)
    const hourlyDistribution = Array.from({ length: 24 }, (_, i) => ({
      hour: `${i}h`,
      rawHour: i,
      count: 0,
    }));

    try {
      const [likeHours, commentHours] = await Promise.all([
        PostLike.aggregate([
          { $match: { createdAt: { $gte: start, $lte: end } } },
          { $project: { hour: { $hour: { date: "$createdAt", timezone: "+07:00" } } } },
          { $group: { _id: "$hour", count: { $sum: 1 } } },
        ]),
        PostComment.aggregate([
          { $match: { status: { $ne: "deleted" }, createdAt: { $gte: start, $lte: end } } },
          { $project: { hour: { $hour: { date: "$createdAt", timezone: "+07:00" } } } },
          { $group: { _id: "$hour", count: { $sum: 1 } } },
        ]),
      ]);

      [...likeHours, ...commentHours].forEach((item) => {
        if (item._id >= 0 && item._id < 24) {
          hourlyDistribution[item._id].count += item.count;
        }
      });
    } catch (aggErr) {
      console.warn("Hourly aggregation warning:", aggErr.message);
    }

    // 4. Content breakdown
    const [postsWithImage, postsTextOnly, activePostsCount, hiddenPostsCount] = await Promise.all([
      Post.countDocuments({
        status: { $ne: "deleted" },
        createdAt: { $gte: start, $lte: end },
        "media.0": { $exists: true },
      }),
      Post.countDocuments({
        status: { $ne: "deleted" },
        createdAt: { $gte: start, $lte: end },
        $or: [{ media: { $size: 0 } }, { media: { $exists: false } }],
      }),
      Post.countDocuments({
        status: "active",
        createdAt: { $gte: start, $lte: end },
      }),
      Post.countDocuments({
        status: { $in: ["hidden", "pending_admin"] },
        createdAt: { $gte: start, $lte: end },
      }),
    ]);

    const contentStats = {
      postsWithImage,
      postsTextOnly,
      activePostsCount,
      hiddenPostsCount,
    };

    // 5. Top Liked Posts
    let rawTopLikedPosts = await Post.find({
      status: { $ne: "deleted" },
      createdAt: { $gte: start, $lte: end },
    })
      .populate("author", "_id fullName username avatar")
      .sort({ likesCount: -1, commentsCount: -1 })
      .limit(6)
      .lean();

    if (rawTopLikedPosts.length === 0) {
      rawTopLikedPosts = await Post.find({ status: { $ne: "deleted" } })
        .populate("author", "_id fullName username avatar")
        .sort({ likesCount: -1 })
        .limit(6)
        .lean();
    }

    const topLikedPosts = rawTopLikedPosts.map((p) => ({
      ...p,
      author: p.author,
      user_id: p.author,
      content: p.caption || p.title || "",
      images: p.media || [],
    }));

    // 6. Top Active Users
    const topActiveUsers = await User.find({ deleted: false })
      .select("_id fullName username avatar following followers status role createdAt")
      .sort({ followersCount: -1, createdAt: -1 })
      .limit(6)
      .lean();

    await Promise.all(
      topActiveUsers.map(async (u) => {
        u.postsCount = await Post.countDocuments({ author: u._id, status: { $ne: "deleted" } });
      })
    );

    // 7. Top Hashtags
    const periodPosts = await Post.find({
      status: { $ne: "deleted" },
      createdAt: { $gte: start, $lte: end },
    })
      .select("hashtags likesCount commentsCount")
      .lean();

    const hashtagMap = {};
    const postsForTags = periodPosts.length > 0 ? periodPosts : await Post.find({ status: { $ne: "deleted" } }).limit(100).select("hashtags likesCount commentsCount").lean();
    postsForTags.forEach((p) => {
      if (Array.isArray(p.hashtags)) {
        p.hashtags.forEach((tag) => {
          const clean = String(tag).replace("#", "").trim().toLowerCase();
          if (clean) {
            if (!hashtagMap[clean]) {
              hashtagMap[clean] = { tag: clean, count: 0, interactions: 0 };
            }
            hashtagMap[clean].count += 1;
            hashtagMap[clean].interactions += (p.likesCount || 0) + (p.commentsCount || 0);
          }
        });
      }
    });

    const topHashtags = Object.values(hashtagMap)
      .sort((a, b) => b.interactions - a.interactions || b.count - a.count)
      .slice(0, 6);

    return res.status(200).json({
      code: 200,
      data: {
        range,
        startDate: start,
        endDate: end,
        overview,
        timeline,
        hourlyDistribution,
        contentStats,
        topLikedPosts,
        topActiveUsers,
        topHashtags,
      },
    });
  } catch (error) {
    console.error("getInteractionAnalytics error:", error);
    return res.status(500).json({ message: "Không thể lấy phân tích tương tác" });
  }
};

// 9. Group Chat Management & Room Reports
module.exports.getRoomReports = async (req, res) => {
  try {
    const { status = "all", page = 1, limit = 10 } = req.query;
    const find = { deleted: false, target_type: "room" };
    if (status !== "all") find.status = status;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const [total, pendingCount, reports] = await Promise.all([
      Report.countDocuments(find),
      Report.countDocuments({ deleted: false, target_type: "room", status: "pending" }),
      Report.find(find)
        .populate("reporter_id", "_id fullName username avatar")
        .populate("resolvedBy", "_id fullName username")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    const enrichedReports = await Promise.all(
      reports.map(async (r) => {
        const room = await RoomChat.findById(r.target_id)
          .select("_id title avatar typeRoom status createdBy users createdAt")
          .populate("createdBy", "_id fullName username avatar")
          .lean();
        return {
          ...r,
          roomDetails: room
            ? {
              ...room,
              memberCount: Array.isArray(room.users) ? room.users.length : 0,
            }
            : null,
        };
      })
    );

    return res.status(200).json({
      code: 200,
      data: {
        reports: enrichedReports,
        pendingCount,
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    console.error("getRoomReports error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách báo cáo nhóm chat" });
  }
};

module.exports.resolveRoomReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body; // 'block_room' | 'unblock_room' | 'dismiss'
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Report ID không hợp lệ" });
    }
    if (!["block_room", "unblock_room", "dismiss"].includes(action)) {
      return res.status(400).json({ message: "Hành động xử lý không hợp lệ" });
    }

    const report = await Report.findOne({ _id: id, target_type: "room", deleted: false });
    if (!report) {
      return res.status(404).json({ message: "Không tìm thấy báo cáo nhóm chat" });
    }

    if (action === "block_room") {
      await RoomChat.findByIdAndUpdate(report.target_id, { $set: { status: "blocked" } });
      report.status = "resolved";
      report.resolvedAction = "block_room";
      report.resolvedBy = adminId;
      await report.save();
      await logAdminActivity(adminId, "block_room", "room", report.target_id, `Đã khóa nhóm chat từ báo cáo #${report._id}`);
    } else if (action === "unblock_room") {
      await RoomChat.findByIdAndUpdate(report.target_id, { $set: { status: "active" } });
      report.status = "resolved";
      report.resolvedAction = "unblock_room";
      report.resolvedBy = adminId;
      await report.save();
      await logAdminActivity(adminId, "unblock_room", "room", report.target_id, `Đã mở khóa nhóm chat từ báo cáo #${report._id}`);
    } else {
      report.status = "dismissed";
      report.resolvedAction = "dismiss";
      report.resolvedBy = adminId;
      await report.save();
      await logAdminActivity(adminId, "dismiss_room_report", "room", report.target_id, `Đã bỏ qua báo cáo nhóm chat #${report._id}`);
    }

    return res.status(200).json({
      code: 200,
      message:
        action === "block_room"
          ? "Đã khóa nhóm chat vi phạm"
          : action === "unblock_room"
            ? "Đã mở khóa nhóm chat"
            : "Đã bỏ qua báo cáo",
      data: report,
    });
  } catch (error) {
    console.error("resolveRoomReport error:", error);
    return res.status(500).json({ message: "Xử lý báo cáo nhóm chat thất bại" });
  }
};

module.exports.getGroupRooms = async (req, res) => {
  try {
    const { keyword = "", status = "all", page = 1, limit = 10 } = req.query;
    const find = { typeRoom: "group", deleted: false };
    if (status && status !== "all") find.status = status;
    if (keyword && keyword.trim()) {
      find.title = new RegExp(keyword.trim(), "i");
    }

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const [total, rooms] = await Promise.all([
      RoomChat.countDocuments(find),
      RoomChat.find(find)
        .select("_id title avatar typeRoom status createdBy users createdAt updatedAt")
        .populate("createdBy", "_id fullName username avatar")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    const enrichedRooms = await Promise.all(
      rooms.map(async (room) => {
        const [messageCount, pendingReportCount] = await Promise.all([
          Chat.countDocuments({ room_chat_id: room._id, deleted: false }),
          Report.countDocuments({ target_type: "room", target_id: room._id, status: "pending", deleted: false }),
        ]);
        return {
          ...room,
          memberCount: Array.isArray(room.users) ? room.users.filter(u => u.isActive).length : 0,
          messageCount,
          pendingReportCount,
        };
      })
    );

    return res.status(200).json({
      code: 200,
      data: {
        rooms: enrichedRooms,
        pagination: {
          total,
          page: currentPage,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    console.error("getGroupRooms error:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách nhóm chat" });
  }
};

module.exports.updateRoomStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const adminId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Room ID không hợp lệ" });
    }
    if (!["active", "blocked"].includes(status)) {
      return res.status(400).json({ message: "Trạng thái phòng không hợp lệ" });
    }

    const room = await RoomChat.findOneAndUpdate(
      { _id: id, typeRoom: "group", deleted: false },
      { $set: { status } },
      { new: true }
    );
    if (!room) {
      return res.status(404).json({ message: "Không tìm thấy nhóm chat" });
    }

    await logAdminActivity(
      adminId,
      status === "blocked" ? "block_room" : "unblock_room",
      "room",
      room._id,
      `Đã ${status === "blocked" ? "khóa" : "mở khóa"} nhóm chat "${room.title || room._id}"`
    );

    return res.status(200).json({
      code: 200,
      message: `Đã ${status === "blocked" ? "khóa" : "mở khóa"} nhóm chat`,
      data: room,
    });
  } catch (error) {
    console.error("updateRoomStatus error:", error);
    return res.status(500).json({ message: "Cập nhật trạng thái nhóm chat thất bại" });
  }
};

// 10. [GET] /api/v1/admin/activity-logs
module.exports.getActivityLogs = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;

    const currentPage = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (currentPage - 1) * limitNum;

    const total = await ActivityLog.countDocuments();
    const logs = await ActivityLog.find()
      .populate("admin_id", "_id fullName username avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.status(200).json({
      code: 200,
      data: {
        logs,
        pagination: { total, page: currentPage, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
      },
    });
  } catch (error) {
    console.error("getActivityLogs error:", error);
    return res.status(500).json({ message: "Không thể lấy nhật ký hệ thống" });
  }
};
