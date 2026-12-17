const Chat = require("../models/chat.model");
const RoomChat = require("../models/roomChat.model");
const User = require("../models/user.model");
const mongoose = require("mongoose");
const { redisClient } = require("../../../config/redis");
const { syncUserChatBadge } = require("../../../helpers/chatBadge.helper");

// [GET] /api/v1/chat/:roomId/messages
module.exports.getMessagesByRoom = async (req, res) => {
  try {
    const userId = req.user._id;
    const { roomId } = req.params;

    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 30);
    const skip = (page - 1) * limit;

    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(400).json({
        code: 400,
        message: "roomId không hợp lệ",
      });
    }

    const room = await RoomChat.findOne({
      _id: roomId,
      deleted: false,
      "users.user_id": userId,
    }).lean();

    if (!room) {
      return res.status(403).json({
        message: "Bạn không thuộc phòng chat này",
      });
    }

    // Lấy deletedAt của user trong room (thời điểm user xóa đoạn chat)
    const currentUserInRoom = room.users.find(
      (u) => u.user_id.toString() === userId.toString(),
    );

    if (!currentUserInRoom || !currentUserInRoom.isActive) {
      return res.status(403).json({
        message: "Bạn không thuộc phòng chat này",
      });
    }

    // Chỉ lấy tin nhắn SAU thời điểm xóa (nếu có)
    const messageFilter = {
      room_chat_id: roomId,
      deleted: false,
      deletedFor: { $ne: userId },
    };
    // Dùng lastDeletedAt — thời điểm xóa cuối, vẫn còn sau khi nhắn lại
    const cutoffTime = currentUserInRoom.lastDeletedAt || currentUserInRoom.deletedAt;
    if (cutoffTime) {
      messageFilter.createdAt = { $gt: cutoffTime };
    }

    const messages = await Chat.find(messageFilter)
      .populate({
        path: "user_id",
        select: "_id fullName username avatar isVerified",
      })
      .populate({
        path: "reply_to",
        select: "_id content images type revoked deleted user_id createdAt",
        populate: {
          path: "user_id",
          select: "_id fullName username avatar",
        },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    const orderedMessages = messages.reverse();

    const lastMessage = orderedMessages[orderedMessages.length - 1];

    if (lastMessage && lastMessage._id) {
      await RoomChat.updateOne(
        {
          _id: roomId,
          "users.user_id": userId,
        },
        {
          $set: {
            "users.$.lastReadMessage": lastMessage._id,
            "users.$.lastReadAt": new Date(),
            "users.$.unreadCount": 0,
          },
        },
      ).catch((err) => console.log("RoomChat.updateOne read error:", err));

      const newBadgeCount = await syncUserChatBadge(userId.toString());
      global._io?.to(userId.toString()).emit("SERVER_UNREAD_CHAT_COUNT_UPDATED", {
        chatBadgeCount: newBadgeCount,
      });
    }

    return res.status(200).json({
      code: 200,
      message: "Lấy tin nhắn thành công",
      data: {
        messages: orderedMessages,
        page,
        limit,
        hasMore: messages.length === limit,
      },
    });
  } catch (error) {
    console.error("getMessagesByRoom error:", error);
    return res.status(500).json({
      code: 500,
      message: error.message || "Không thể lấy danh sách tin nhắn",
    });
  }
};

// [POST] /api/v1/chat/upload-images
// Upload ảnh lên Cloudinary, trả về array { url, public_id }
const uploadStreamToCloudinary = require("../../../helpers/cloudinary.helper");

module.exports.uploadChatImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ code: 400, message: "Không có ảnh nào được gửi" });
    }

    const uploaded = await Promise.all(
      req.files.map((file) =>
        uploadStreamToCloudinary(file.buffer, "/chat").then((result) => ({
          url: result.url,
          public_id: result.public_id,
        })),
      ),
    );

    return res.status(200).json({ code: 200, data: uploaded });
  } catch (error) {
    console.error("uploadChatImages error:", error);
    return res.status(500).json({ code: 500, message: "Upload ảnh thất bại" });
  }
};

const cloudinaryHelper = require("../../../helpers/cloudinary.helper");

// [PATCH] /api/v1/chat/message/:messageId/revoke
// Thu hồi tin nhắn — mọi người thấy "Tin nhắn đã được thu hồi", xóa ảnh Cloudinary
module.exports.revokeMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ code: 400, message: "messageId không hợp lệ" });
    }

    const message = await Chat.findOne({ _id: messageId, user_id: userId, deleted: false });
    if (!message) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy tin nhắn hoặc bạn không có quyền thu hồi" });
    }

    // Xóa ảnh trên Cloudinary nếu có
    if (message.images?.length > 0) {
      const publicIds = message.images.map((img) => img.public_id).filter(Boolean);
      if (publicIds.length > 0) {
        await cloudinaryHelper.deleteMultipleFromCloudinary(publicIds);
      }
    }

    message.revoked = true;
    message.revokedAt = new Date();
    message.content = "";
    message.images = [];
    await message.save();

    // Emit cho tất cả người trong room
    // Nếu đây là lastMessage của room thì cập nhật preview
    const room = await RoomChat.findById(message.room_chat_id).select("lastMessage").lean();
    if (room?.lastMessage?.message_id?.toString() === message._id.toString()) {
      await RoomChat.updateOne(
        { _id: message.room_chat_id },
        { $set: { "lastMessage.content": "Tin nhắn đã được thu hồi", "lastMessage.imagesCount": 0 } },
      );
    }

    global._io?.to(message.room_chat_id.toString()).emit("SERVER_MESSAGE_REVOKED", {
      messageId: message._id,
      roomId: message.room_chat_id,
    });

    return res.status(200).json({ code: 200, message: "Đã thu hồi tin nhắn" });
  } catch (error) {
    console.error("revokeMessage error:", error);
    return res.status(500).json({ code: 500, message: "FAILED!" });
  }
};

// [PATCH] /api/v1/chat/message/:messageId/delete-for-me
// Xóa tin nhắn phía mình — chỉ mình không thấy
module.exports.deleteMessageForMe = async (req, res) => {
  try {
    const userId = req.user._id;
    const { messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ code: 400, message: "messageId không hợp lệ" });
    }

    await Chat.updateOne(
      { _id: messageId },
      { $addToSet: { deletedFor: userId } },
    );

    return res.status(200).json({ code: 200, message: "Đã xóa tin nhắn" });
  } catch (error) {
    console.error("deleteMessageForMe error:", error);
    return res.status(500).json({ code: 500, message: "FAILED!" });
  }
};

// [PATCH] /api/v1/chat/message/:messageId/react
// Toggle reaction emoji cho tin nhắn
module.exports.reactToMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ code: 400, message: "messageId không hợp lệ" });
    }
    if (!emoji) {
      return res.status(400).json({ code: 400, message: "emoji không được để trống" });
    }

    const message = await Chat.findById(messageId);
    if (!message) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy tin nhắn" });
    }

    const existingIdx = message.reactions.findIndex(
      (r) => r.user_id.toString() === userId.toString() && r.emoji === emoji,
    );

    if (existingIdx >= 0) {
      // Đã react rồi → bỏ reaction
      message.reactions.splice(existingIdx, 1);
    } else {
      // Xóa reaction cũ của user (nếu có emoji khác) rồi thêm mới
      message.reactions = message.reactions.filter(
        (r) => r.user_id.toString() !== userId.toString(),
      );
      message.reactions.push({ user_id: userId, emoji, createdAt: new Date() });
    }

    await message.save();

    // Emit realtime cho tất cả trong room
    global._io?.to(message.room_chat_id.toString()).emit("SERVER_MESSAGE_REACTED", {
      messageId: message._id,
      roomId: message.room_chat_id,
      reactions: message.reactions,
    });

    return res.status(200).json({ code: 200, data: { reactions: message.reactions } });
  } catch (error) {
    console.error("reactToMessage error:", error);
    return res.status(500).json({ code: 500, message: "FAILED!" });
  }
};

// [PATCH] /api/v1/chat/message/:messageId/edit
module.exports.editMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const { messageId } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ code: 400, message: "messageId không hợp lệ" });
    }

    const trimmedContent = typeof content === "string" ? content.trim() : "";
    if (!trimmedContent) {
      return res.status(400).json({ code: 400, message: "Nội dung tin nhắn không được để trống" });
    }

    const message = await Chat.findOne({
      _id: messageId,
      user_id: userId,
      deleted: false,
      revoked: { $ne: true },
    });

    if (!message) {
      return res.status(404).json({ code: 404, message: "Không tìm thấy tin nhắn hoặc bạn không có quyền chỉnh sửa" });
    }

    if (message.type === "system") {
      return res.status(400).json({ code: 400, message: "Không thể chỉnh sửa tin nhắn hệ thống" });
    }

    message.editHistory.push({
      oldContent: message.content || "",
      editedAt: new Date(),
    });
    message.content = trimmedContent;
    message.edited = true;
    message.editedAt = new Date();
    await message.save();

    const room = await RoomChat.findById(message.room_chat_id).select("lastMessage").lean();
    if (room?.lastMessage?.message_id?.toString() === message._id.toString()) {
      await RoomChat.updateOne(
        { _id: message.room_chat_id },
        { $set: { "lastMessage.content": message.content } },
      );
    }

    global._io?.to(message.room_chat_id.toString()).emit("SERVER_MESSAGE_EDITED", {
      messageId: message._id,
      roomId: message.room_chat_id,
      content: message.content,
      edited: true,
      editedAt: message.editedAt,
    });

    return res.status(200).json({
      code: 200,
      message: "Đã chỉnh sửa tin nhắn",
      data: {
        _id: message._id,
        content: message.content,
        edited: message.edited,
        editedAt: message.editedAt,
      },
    });
  } catch (error) {
    console.error("editMessage error:", error);
    return res.status(500).json({ code: 500, message: "FAILED!" });
  }
};
