const mongoose = require("mongoose");
const Story = require("../models/story.model");
const Post = require("../models/post.model");
const User = require("../models/user.model");
const RoomChat = require("../models/roomChat.model");
const Chat = require("../models/chat.model");
const Notification = require("../models/notification.model");
const StoryHighlight = require("../models/storyHighlight.model");
const { createNotification } = require("../services/notification.service");

const uploadStreamToCloudinary = require("../../../helpers/cloudinary.helper");

const { canViewStory } = require("../../../helpers/storyVisibility.helper");
const {
  parseAllowedUsers,
  normalizeVisibility,
} = require("../../../helpers/postUtils.helper");

const STORY_EXPIRE_MS = 24 * 60 * 60 * 1000;

function getExpiresAt() {
  return new Date(Date.now() + STORY_EXPIRE_MS);
}

function parseJsonArray(value) {
  if (!value) return [];

  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

function parseJsonObject(value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

// [POST] /api/v1/story/create
exports.createStory = async (req, res) => {
  try {
    const userId = req.user._id;

    let {
      caption = "",
      mentions = [],
      visibility = "followers",
      allowedUsers = [],
      allowReply = true,
      allowShare = true,
      bgType = "media",
      bgColor = "#1877F2",
      textOverlays = [],
      music = null,
    } = req.body;

    // Support req.file or req.files fields
    const mediaFile = req.files?.media?.[0] || req.file;
    const audioFile = req.files?.audio?.[0];

    if (bgType === "media" && !mediaFile) {
      return res.status(400).json({
        code: 400,
        message: "Vui lòng chọn ảnh/video hoặc chuyển sang nền màu",
      });
    }

    caption = typeof caption === "string" ? caption.trim() : "";
    mentions = parseJsonArray(mentions);
    textOverlays = parseJsonArray(textOverlays);
    music = parseJsonObject(music) || {};

    visibility = normalizeVisibility(visibility);
    allowedUsers = parseAllowedUsers(allowedUsers);

    if (visibility !== "custom") {
      allowedUsers = [];
    }

    let mediaData = {
      url: "",
      public_id: "",
      type: bgType === "color" ? "" : "image",
      thumbnail: "",
      width: 0,
      height: 0,
    };

    let storyType = bgType === "color" ? "image" : "image";

    if (mediaFile) {
      const isVideo = mediaFile.mimetype.startsWith("video/");
      const result = await uploadStreamToCloudinary(
        mediaFile.buffer,
        "/stories",
        { resource_type: isVideo ? "video" : "image" }
      );

      mediaType = isVideo ? "video" : "image";
      storyType = mediaType;
      mediaData = {
        url: result.url,
        public_id: result.public_id,
        type: mediaType,
        thumbnail: "",
        width: result.width || 0,
        height: result.height || 0,
      };
    }

    // Nếu có file audio tải lên thủ công
    let musicData = {
      url: music.url || "",
      title: music.title || "",
      artist: music.artist || "",
      source: music.source || "none",
      startTime: Number(music.startTime) || 0,
      duration: Number(music.duration) || 15,
    };

    if (audioFile) {
      const audioResult = await uploadStreamToCloudinary(
        audioFile.buffer,
        "/stories/audio",
        { resource_type: "video" }
      );
      musicData.url = audioResult.url;
      musicData.source = "upload";
      if (!musicData.title) musicData.title = audioFile.originalname || "Bài hát đã tải lên";
    }

    const story = await Story.create({
      author: userId,
      type: storyType,
      media: mediaData,
      background: {
        type: bgType === "color" ? "color" : "media",
        color: bgColor || "#1877F2",
      },
      textOverlays,
      music: musicData,
      caption,
      mentions,
      visibility,
      allowedUsers,
      allowReply: String(allowReply) === "false" ? false : true,
      allowShare: String(allowShare) === "false" ? false : true,
      expiresAt: getExpiresAt(),
    });

    const storyDetail = await Story.findById(story._id)
      .populate("author", "fullName username avatar isVerified")
      .populate("mentions", "fullName username avatar isVerified")
      .populate("allowedUsers", "fullName username avatar isVerified");

    return res.status(201).json({
      code: 201,
      message: "Tạo story thành công",
      data: storyDetail,
    });
  } catch (error) {
    console.error("createStory error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [POST] /api/v1/story/share-post/:postId
exports.sharePostToStory = async (req, res) => {
  try {
    const userId = req.user._id;
    const { postId } = req.params;

    let {
      caption = "",
      visibility = "followers",
      allowedUsers = [],
      allowReply = true,
      allowShare = true,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({
        code: 400,
        message: "ID bài viết không hợp lệ",
      });
    }

    const post = await Post.findOne({
      _id: postId,
      status: "active",
    }).populate("author", "followers following");

    if (!post) {
      return res.status(404).json({
        code: 404,
        message: "Bài viết không tồn tại",
      });
    }

    visibility = normalizeVisibility(visibility);
    allowedUsers = parseAllowedUsers(allowedUsers);

    if (visibility !== "custom") {
      allowedUsers = [];
    }

    const story = await Story.create({
      author: userId,
      type: "post",
      post: postId,
      caption: typeof caption === "string" ? caption.trim() : "",
      visibility,
      allowedUsers,
      allowReply: String(allowReply) === "false" ? false : true,
      allowShare: String(allowShare) === "false" ? false : true,
      expiresAt: getExpiresAt(),
    });

    await Post.findByIdAndUpdate(postId, {
      $inc: { sharesCount: 1 },
    });

    const storyDetail = await Story.findById(story._id)
      .populate("author", "fullName username avatar isVerified")
      .populate({
        path: "post",
        populate: {
          path: "author",
          select: "fullName username avatar isVerified",
        },
      })
      .populate("allowedUsers", "fullName username avatar isVerified");

    return res.status(201).json({
      code: 201,
      message: "Chia sẻ bài viết lên story thành công",
      data: storyDetail,
    });
  } catch (error) {
    console.error("sharePostToStory error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [GET] /api/v1/story/feed
exports.getStoryFeed = async (req, res) => {
  try {
    const viewerId = req.user._id;

    const currentUser = await User.findById(viewerId).select(
      "following",
    );

    const followingIds = currentUser?.following || [];

    const authorIds = [...followingIds, viewerId];

    const stories = await Story.find({
      author: { $in: authorIds },
      status: "active",
      expiresAt: { $gt: new Date() },
    })
      .populate(
        "author",
        "fullName username avatar isVerified followers following",
      )
      .populate("mentions", "fullName username avatar isVerified")
      .populate({
        path: "post",
        populate: {
          path: "author",
          select: "fullName username avatar isVerified",
        },
      })
      .sort({ createdAt: 1 });

    const visibleStories = stories.filter((story) =>
      canViewStory(story, viewerId, story.author),
    );

    const groupedMap = new Map();

    visibleStories.forEach((story) => {
      const authorId = story.author._id.toString();

      if (!groupedMap.has(authorId)) {
        groupedMap.set(authorId, {
          author: story.author,
          stories: [],
          hasUnviewed: false,
        });
      }

      const storyObj = story.toObject();

      const isViewed = (story.viewers || []).some(
        (item) => item.user.toString() === viewerId.toString(),
      );

      storyObj.isViewed = isViewed;

      if (!isViewed) {
        groupedMap.get(authorId).hasUnviewed = true;
      }

      groupedMap.get(authorId).stories.push(storyObj);
    });

    return res.status(200).json({
      code: 200,
      message: "Lấy story feed thành công",
      data: Array.from(groupedMap.values()),
    });
  } catch (error) {
    console.error("getStoryFeed error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [GET] /api/v1/story/me
exports.getMyStories = async (req, res) => {
  try {
    const userId = req.user._id;

    const stories = await Story.find({
      author: userId,
      status: "active",
      expiresAt: { $gt: new Date() },
    })
      .populate("author", "fullName username avatar isVerified")
      .populate("mentions", "fullName username avatar isVerified")
      .populate({
        path: "post",
        populate: {
          path: "author",
          select: "fullName username avatar isVerified",
        },
      })
      .sort({ createdAt: 1 });

    return res.status(200).json({
      code: 200,
      message: "Lấy story của tôi thành công",
      data: stories,
    });
  } catch (error) {
    console.error("getMyStories error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [GET] /api/v1/story/user/:userId
exports.getStoriesByUser = async (req, res) => {
  try {
    const viewerId = req.user._id;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        code: 400,
        message: "ID người dùng không hợp lệ",
      });
    }

    const author = await User.findById(userId).select(
      "fullName username avatar isVerified followers following",
    );

    if (!author) {
      return res.status(404).json({
        code: 404,
        message: "Người dùng không tồn tại",
      });
    }

    const stories = await Story.find({
      author: userId,
      status: "active",
      expiresAt: { $gt: new Date() },
    })
      .populate("author", "fullName username avatar isVerified")
      .populate("mentions", "fullName username avatar isVerified")
      .populate({
        path: "post",
        populate: {
          path: "author",
          select: "fullName username avatar isVerified",
        },
      })
      .sort({ createdAt: 1 });

    const visibleStories = stories.filter((story) =>
      canViewStory(story, viewerId, author),
    );

    return res.status(200).json({
      code: 200,
      message: "Lấy story theo user thành công",
      data: visibleStories,
    });
  } catch (error) {
    console.error("getStoriesByUser error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [POST] /api/v1/story/view/:storyId
exports.viewStory = async (req, res) => {
  try {
    const viewerId = req.user._id;
    const { storyId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        code: 400,
        message: "ID story không hợp lệ",
      });
    }

    const story = await Story.findOne({
      _id: storyId,
      status: "active",
      expiresAt: { $gt: new Date() },
    }).populate("author", "followers following");

    if (!story) {
      return res.status(404).json({
        code: 404,
        message: "Story không tồn tại hoặc đã hết hạn",
      });
    }

    const canView = canViewStory(story, viewerId, story.author);

    if (!canView) {
      return res.status(403).json({
        code: 403,
        message: "Bạn không có quyền xem story này",
      });
    }

    const alreadyViewed = (story.viewers || []).some(
      (item) => item.user && item.user.toString() === viewerId.toString(),
    );

    let finalViewersCount = story.viewersCount || 0;

    if (!alreadyViewed) {
      await Story.updateOne(
        { _id: storyId, "viewers.user": { $ne: viewerId } },
        {
          $push: { viewers: { user: viewerId, viewedAt: new Date(), reactions: [] } },
          $inc: { viewersCount: 1 },
        }
      );
      finalViewersCount += 1;
    }

    return res.status(200).json({
      code: 200,
      message: "Đã xem story",
      data: {
        storyId: story._id,
        viewersCount: finalViewersCount,
      },
    });
  } catch (error) {
    console.error("viewStory error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [GET] /api/v1/story/viewers/:storyId
exports.getStoryViewers = async (req, res) => {
  try {
    const userId = req.user._id;
    const { storyId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        code: 400,
        message: "ID story không hợp lệ",
      });
    }

    const story = await Story.findById(storyId).populate(
      "viewers.user",
      "fullName username avatar isVerified",
    );

    if (!story) {
      return res.status(404).json({
        code: 404,
        message: "Story không tồn tại",
      });
    }

    if (story.author.toString() !== userId.toString()) {
      return res.status(403).json({
        code: 403,
        message: "Bạn không có quyền xem danh sách người xem",
      });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const allViewers = story.viewers || [];
    const startIndex = (page - 1) * limit;
    const paginatedViewers = allViewers.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < allViewers.length;

    return res.status(200).json({
      code: 200,
      message: "Lấy danh sách người xem thành công",
      data: {
        viewersCount: story.viewersCount || allViewers.length,
        viewers: paginatedViewers,
        hasMore,
        page,
        totalPages: Math.ceil(allViewers.length / limit),
      },
    });
  } catch (error) {
    console.error("getStoryViewers error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [PATCH] /api/v1/story/delete/:storyId
exports.deleteStory = async (req, res) => {
  try {
    const userId = req.user._id;
    const { storyId } = req.params;
    const { force = false } = req.query; // ?force=true để xóa dù đang trong highlight

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        code: 400,
        message: "ID story không hợp lệ",
      });
    }

    const story = await Story.findOne({
      _id: storyId,
      author: userId,
      status: { $ne: "deleted" },
    });

    if (!story) {
      return res.status(404).json({
        code: 404,
        message: "Story không tồn tại hoặc bạn không có quyền xóa",
      });
    }

    // Kiểm tra story có đang được dùng trong highlight không
    if (!force) {
      const highlightCount = await StoryHighlight.countDocuments({
        author: userId,
        stories: storyId,
      });

      if (highlightCount > 0) {
        return res.status(200).json({
          code: 200,
          message: `Story này đang được lưu trong ${highlightCount} tin nổi bật. Xóa sẽ làm mất story đó khỏi highlight. Xác nhận xóa?`,
          inHighlights: true,
          highlightCount,
        });
      }
    }

    story.status = "deleted";
    await story.save();

    // Xóa story này khỏi tất cả highlight chứa nó
    await StoryHighlight.updateMany(
      { stories: storyId },
      { $pull: { stories: new mongoose.Types.ObjectId(storyId) } }
    );

    // Xóa luôn các highlight bị rỗng sau khi pull
    await StoryHighlight.deleteMany({
      author: userId,
      stories: { $size: 0 },
    });

    return res.status(200).json({
      code: 200,
      message: "Xóa story thành công",
      inHighlights: false,
    });
  } catch (error) {
    console.error("deleteStory error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [POST] /api/v1/story/reply/:storyId
exports.replyStory = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { storyId } = req.params;
    const { content = "" } = req.body;

    if (!content.trim()) {
      return res.status(400).json({
        code: 400,
        message: "Nội dung phản hồi không được để trống",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        code: 400,
        message: "ID story không hợp lệ",
      });
    }

    const story = await Story.findOne({
      _id: storyId,
      status: { $ne: "deleted" },
    }).populate("author", "fullName username avatar");

    if (!story) {
      return res.status(404).json({
        code: 404,
        message: "Story không tồn tại hoặc đã bị xóa",
      });
    }

    const receiverId = story.author._id;
    const isSelf = senderId.toString() === receiverId.toString();
    const isEmoji = ["❤️", "🔥", "😮", "😂", "👏", "💯"].includes(content.trim());

    // 1. Save reaction to viewer's reactions array using atomic MongoDB update (prevents VersionError OCC concurrency issues)
    const existingViewer = (story.viewers || []).find(
      (v) => v.user && v.user.toString() === senderId.toString(),
    );

    if (!existingViewer) {
      await Story.updateOne(
        { _id: storyId },
        {
          $push: {
            viewers: {
              user: senderId,
              viewedAt: new Date(),
              reactions: [content.trim()],
            },
          },
          $inc: { viewersCount: 1 },
        }
      );
    } else {
      await Story.updateOne(
        { _id: storyId, "viewers.user": senderId },
        {
          $push: {
            "viewers.$.reactions": {
              $each: [content.trim()],
              $slice: -5,
            },
          },
        }
      );
    }

    if (isSelf) {
      return res.status(200).json({
        code: 200,
        message: "Phản hồi story thành công",
      });
    }

    // 2. Chỉ tạo tin nhắn Chat trong Inbox nếu KHÔNG phải là emoji thả nhanh
    let replyMsg = null;
    if (!isEmoji) {
      // Tìm hoặc tạo phòng chat 1-1
      const friendKey = [senderId.toString(), receiverId.toString()].sort().join("_");
      let room = await RoomChat.findOne({ friendKey, typeRoom: "friend" });

      if (!room) {
        room = await RoomChat.create({
          typeRoom: "friend",
          createdBy: senderId,
          friendKey,
          users: [
            { user_id: senderId },
            { user_id: receiverId },
          ],
        });
      }

      const messageContent = `Đã phản hồi story: "${content.trim()}"`;

      replyMsg = await Chat.create({
        user_id: senderId,
        room_chat_id: room._id,
        type: "text",
        content: messageContent,
        metadata: {
          storyId: story._id,
          storyMedia: story.media?.url || "",
          storyType: story.type,
        },
      });

      // Tăng unreadCount cho receiver trong room.users
      let receiverUnread = 1;
      for (const u of room.users) {
        if (u.user_id.toString() === receiverId.toString()) {
          u.unreadCount = (u.unreadCount || 0) + 1;
          receiverUnread = u.unreadCount;
        } else if (u.user_id.toString() === senderId.toString()) {
          u.unreadCount = 0;
        }
      }

      room.lastMessage = {
        message_id: replyMsg._id,
        sender: senderId,
        type: "text",
        content: messageContent,
        createdAt: replyMsg.createdAt,
      };
      await room.save();

      const { syncUserChatBadge } = require("../../../helpers/chatBadge.helper");
      const receiverChatBadge = await syncUserChatBadge(receiverId.toString());

      if (global._io) {
        global._io.to(room._id.toString()).emit("SERVER_RETURN_MESSAGE", replyMsg);
        global._io.to(receiverId.toString()).emit("SERVER_CHAT_LIST_UPDATED", {
          roomId: room._id,
          lastMessage: room.lastMessage,
          roomUnreadCount: receiverUnread,
          chatBadgeCount: receiverChatBadge,
        });
      }
    }

    // 3. Gửi thông báo (Notification) cho tác giả story (chỉ gửi 1 lần duy nhất cho mỗi story)
    try {
      const existingNotif = await Notification.findOne({
        receiver: receiverId,
        sender: senderId,
        refId: story._id,
        refType: "story",
        deleted: false,
      });

      if (!existingNotif) {
        const notifMessage = isEmoji
          ? `${req.user.fullName || "Ai đó"} đã thả ${content.trim()} vào tin của bạn`
          : `${req.user.fullName || "Ai đó"} đã phản hồi story của bạn: "${content.trim()}"`;

        await createNotification({
          receiver: receiverId,
          sender: senderId,
          type: "story_reply",
          title: isEmoji ? "Tương tác story" : "Phản hồi story",
          message: notifMessage,
          refId: story._id,
          refType: "story",
        });
      }
    } catch (notifErr) {
      console.error("Error creating notification for story reply:", notifErr);
    }

    return res.status(200).json({
      code: 200,
      message: isEmoji ? "Đã thả cảm xúc" : "Đã gửi phản hồi thành công",
      data: replyMsg,
    });
  } catch (error) {
    console.error("replyStory error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// ══════════════════════════════════════════════════════════════
// STORY ARCHIVE & HIGHLIGHTS
// ══════════════════════════════════════════════════════════════

// [GET] /api/v1/story/archive
exports.getStoryArchive = async (req, res) => {
  try {
    const userId = req.user._id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = {
      author: userId,
      status: { $ne: "deleted" },
    };

    const [stories, total] = await Promise.all([
      Story.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("author", "fullName username avatar isVerified")
        .populate("mentions", "fullName username avatar isVerified")
        .lean(),
      Story.countDocuments(filter),
    ]);

    // Mark which stories are still active (within 24h)
    const now = new Date();
    const enriched = stories.map((s) => ({
      ...s,
      isExpired: s.expiresAt < now,
    }));

    return res.status(200).json({
      code: 200,
      message: "Lấy kho lưu trữ story thành công",
      data: {
        stories: enriched,
        total,
        page,
        totalPages: Math.ceil(total / limit),
        hasMore: skip + stories.length < total,
      },
    });
  } catch (error) {
    console.error("getStoryArchive error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [POST] /api/v1/story/highlights
exports.createHighlight = async (req, res) => {
  try {
    const userId = req.user._id;
    const { title, storyIds = [], coverImage = "" } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        code: 400,
        message: "Vui lòng nhập tên cho tin nổi bật",
      });
    }

    if (!Array.isArray(storyIds) || storyIds.length === 0) {
      return res.status(400).json({
        code: 400,
        message: "Vui lòng chọn ít nhất 1 story",
      });
    }

    // Verify all stories belong to this user
    const validStories = await Story.find({
      _id: { $in: storyIds },
      author: userId,
      status: { $ne: "deleted" },
    }).select("_id");

    if (validStories.length === 0) {
      return res.status(400).json({
        code: 400,
        message: "Không tìm thấy story hợp lệ",
      });
    }

    const validIds = validStories.map((s) => s._id);

    // Auto cover: use first story's media thumbnail or bg color
    let finalCover = coverImage;
    if (!finalCover) {
      const firstStory = await Story.findById(validIds[0]).lean();
      if (firstStory?.media?.url) {
        finalCover = firstStory.media.url;
      }
    }

    const highlight = await StoryHighlight.create({
      author: userId,
      title: title.trim(),
      coverImage: finalCover,
      stories: validIds,
    });

    const populated = await StoryHighlight.findById(highlight._id)
      .populate("author", "fullName username avatar isVerified")
      .populate({
        path: "stories",
        populate: { path: "author", select: "fullName username avatar isVerified" },
      });

    return res.status(201).json({
      code: 201,
      message: "Tạo tin nổi bật thành công",
      data: populated,
    });
  } catch (error) {
    console.error("createHighlight error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [GET] /api/v1/story/highlights/user/:userId
exports.getUserHighlights = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        code: 400,
        message: "ID người dùng không hợp lệ",
      });
    }

    const highlights = await StoryHighlight.find({ author: userId })
      .sort({ createdAt: -1 })
      .populate({
        path: "stories",
        populate: [
          { path: "author", select: "fullName username avatar isVerified" },
          { path: "mentions", select: "fullName username avatar isVerified" },
        ],
      })
      .lean();

    // Filter out hard-deleted stories within each highlight
    // Stories with status "expired" (past 24h) are intentionally kept — they were saved to the highlight
    const cleaned = highlights.map((h) => ({
      ...h,
      stories: (h.stories || []).filter((s) => s && s.status !== "deleted"),
      hasExpiredStories: (h.stories || []).some(
        (s) => s && s.status !== "deleted" && s.expiresAt && new Date(s.expiresAt) < new Date()
      ),
    }));

    return res.status(200).json({
      code: 200,
      message: "Lấy danh sách tin nổi bật thành công",
      data: cleaned,
    });
  } catch (error) {
    console.error("getUserHighlights error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [PUT] /api/v1/story/highlights/:highlightId
exports.updateHighlight = async (req, res) => {
  try {
    const userId = req.user._id;
    const { highlightId } = req.params;
    const { title, storyIds, coverImage } = req.body;

    if (!mongoose.Types.ObjectId.isValid(highlightId)) {
      return res.status(400).json({
        code: 400,
        message: "ID tin nổi bật không hợp lệ",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      author: userId,
    });

    if (!highlight) {
      return res.status(404).json({
        code: 404,
        message: "Không tìm thấy tin nổi bật",
      });
    }

    if (title !== undefined) {
      highlight.title = title.trim();
    }

    if (coverImage !== undefined) {
      highlight.coverImage = coverImage;
    }

    if (Array.isArray(storyIds)) {
      const validStories = await Story.find({
        _id: { $in: storyIds },
        author: userId,
        status: { $ne: "deleted" },
      }).select("_id");

      highlight.stories = validStories.map((s) => s._id);
    }

    await highlight.save();

    const populated = await StoryHighlight.findById(highlight._id)
      .populate("author", "fullName username avatar isVerified")
      .populate({
        path: "stories",
        populate: { path: "author", select: "fullName username avatar isVerified" },
      });

    return res.status(200).json({
      code: 200,
      message: "Cập nhật tin nổi bật thành công",
      data: populated,
    });
  } catch (error) {
    console.error("updateHighlight error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};

// [DELETE] /api/v1/story/highlights/:highlightId
exports.deleteHighlight = async (req, res) => {
  try {
    const userId = req.user._id;
    const { highlightId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(highlightId)) {
      return res.status(400).json({
        code: 400,
        message: "ID tin nổi bật không hợp lệ",
      });
    }

    const highlight = await StoryHighlight.findOneAndDelete({
      _id: highlightId,
      author: userId,
    });

    if (!highlight) {
      return res.status(404).json({
        code: 404,
        message: "Không tìm thấy tin nổi bật hoặc bạn không có quyền xóa",
      });
    }

    return res.status(200).json({
      code: 200,
      message: "Xóa tin nổi bật thành công",
    });
  } catch (error) {
    console.error("deleteHighlight error:", error);
    return res.status(500).json({
      code: 500,
      message: "Lỗi server",
      error: error.message,
    });
  }
};
