const Report = require("../models/report.model");
const Post = require("../models/post.model");
const PostComment = require("../models/postComment.model");
const User = require("../models/user.model");
const RoomChat = require("../models/roomChat.model");
const Chat = require("../models/chat.model");
const mongoose = require("mongoose");
const { analyzeContentWithAI } = require("../services/aiModeration.service");

/**
 * Xử lý kiểm duyệt báo cáo thông minh ngầm:
 * - Ngưỡng 1: Từ >= 2 báo cáo (hoặc 1 báo cáo nếu khiêu dâm 18+/bạo lực) -> Tự động gọi Gemini AI quét ngầm
 * - Ngưỡng 2: Từ >= 3 báo cáo VÀ AI xác nhận độc hại >= 65% -> Tự động tạm ẩn bài viết (status: hidden)
 */
async function handleAutoReportModeration({ target_type, target_id, reasonCategory, reason }) {
  try {
    const pendingReports = await Report.find({
      target_id,
      target_type,
      status: "pending",
      deleted: false,
    });
    const reportCount = pendingReports.length;

    const isUrgentCategory = ["sexual_content", "violence"].includes(reasonCategory);
    const shouldTriggerAI = reportCount >= 2 || isUrgentCategory;

    let aiResult = null;

    if (shouldTriggerAI) {
      const existingAnalyzed = pendingReports.find(
        (r) => r.aiAnalysis && r.aiAnalysis.analyzedAt && r.aiAnalysis.toxicScore !== undefined && r.aiAnalysis.toxicScore > 0
      );

      if (existingAnalyzed && existingAnalyzed.aiAnalysis) {
        aiResult = existingAnalyzed.aiAnalysis;
      } else {
        let textToAnalyze = "";
        let imageUrls = [];
        if (target_type === "post") {
          const post = await Post.findById(target_id);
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
        } else if (target_type === "comment") {
          const comment = await PostComment.findById(target_id);
          textToAnalyze = comment ? comment.content : "";
          if (comment && comment.image) {
            imageUrls = [comment.image];
          }
        } else if (target_type === "user") {
          const u = await User.findById(target_id);
          textToAnalyze = u ? `${u.fullName || ""} ${u.bio || ""}` : "";
          if (u && u.avatar) {
            imageUrls = [u.avatar];
          }
        } else if (target_type === "room") {
          const r = pendingReports[0];
          const evidenceMsgs = Array.isArray(r?.evidenceMessages) ? r.evidenceMessages : [];
          const evidenceText = evidenceMsgs
            .map((m) => `${m.senderName || "User"}: ${m.content || ""}`)
            .join(" | ");
          const room = await RoomChat.findById(target_id).select("title").lean();
          textToAnalyze = `${room?.title || ""} ${evidenceText}`.trim();
          // Lấy ảnh từ các tin nhắn bằng chứng (tối đa 3 ảnh đầu tiên)
          imageUrls = evidenceMsgs
            .flatMap((m) => (Array.isArray(m.images) ? m.images : []))
            .filter(Boolean)
            .slice(0, 3);
        }

        console.log(`[Auto Report AI] 🤖 Kích hoạt Gemini AI quét ngầm cho ${target_type} ${target_id} (${reportCount} lượt báo cáo, ${imageUrls.length} ảnh)`);
        aiResult = await analyzeContentWithAI(textToAnalyze, reason, reasonCategory, imageUrls);
      }

      if (aiResult) {
        await Report.updateMany(
          { target_id, target_type, status: "pending", deleted: false },
          {
            $set: {
              aiAnalysis: {
                toxicScore: aiResult.toxicScore ?? 0,
                category: aiResult.category || "normal",
                summary: aiResult.summary || "Đã phân tích tự động bằng Gemini AI",
                suggestedAction: aiResult.suggestedAction || "none",
                analyzedAt: new Date(),
              },
            },
          }
        );
      }
    }

    const isExtremeViolation = aiResult && aiResult.toxicScore >= 80 && isUrgentCategory;
    const isCrowdReportViolation =
      reportCount >= 3 && aiResult && (aiResult.toxicScore >= 65 || aiResult.suggestedAction === "hide_post");

    if (isExtremeViolation || isCrowdReportViolation) {
      if (target_type === "post") {
        const post = await Post.findById(target_id);
        if (post && post.status !== "hidden" && post.status !== "deleted") {
          await Post.findByIdAndUpdate(target_id, {
            $set: {
              status: "hidden",
            },
          });
          console.log(
            `[Auto Report Protection] 🛡️ Đã TỰ ĐỘNG TẠM ẨN bài viết ${target_id} (${reportCount} báo cáo, ${aiResult?.toxicScore}% độc hại)`
          );
        }
      } else if (target_type === "comment") {
        const comment = await PostComment.findById(target_id);
        if (comment && !comment.deleted) {
          await PostComment.findByIdAndUpdate(target_id, {
            $set: {
              deleted: true,
            },
          });
          console.log(
            `[Auto Report Protection] 🛡️ Đã TỰ ĐỘNG TẠM ẨN bình luận ${target_id} (${reportCount} báo cáo, ${aiResult?.toxicScore}% độc hại)`
          );
        }
      }
    }
  } catch (autoErr) {
    console.error("[handleAutoReportModeration error]:", autoErr);
  }
}

// [POST] /api/v1/report
module.exports.createReport = async (req, res) => {
  try {
    const reporterId = req.user._id;
    const { target_type, target_id, reasonCategory, reason, includeRecentMessages = true } = req.body;

    // Validate
    if (!["post", "comment", "user", "room"].includes(target_type)) {
      return res.status(400).json({ message: "Loại đối tượng không hợp lệ" });
    }
    if (!mongoose.Types.ObjectId.isValid(target_id)) {
      return res.status(400).json({ message: "ID đối tượng không hợp lệ" });
    }
    const validCategories = ["spam", "violence", "harassment", "hate_speech", "misinformation", "sexual_content", "other"];
    if (!validCategories.includes(reasonCategory)) {
      return res.status(400).json({ message: "Phân loại vi phạm không hợp lệ" });
    }

    // Check target exists
    let target = null;
    if (target_type === "post") target = await Post.findById(target_id);
    else if (target_type === "comment") target = await PostComment.findById(target_id);
    else if (target_type === "user") target = await User.findById(target_id);
    else if (target_type === "room") target = await RoomChat.findOne({ _id: target_id, deleted: false });

    if (!target) {
      return res.status(404).json({ message: "Không tìm thấy đối tượng bị báo cáo" });
    }

    // Prevent self-report for user type
    if (target_type === "user" && String(target_id) === String(reporterId)) {
      return res.status(400).json({ message: "Không thể báo cáo chính mình" });
    }

    // Verify member for room report
    if (target_type === "room") {
      const isMember = Array.isArray(target.users) && target.users.some((u) => String(u.user_id) === String(reporterId));
      if (!isMember) {
        return res.status(403).json({ message: "Bạn không phải thành viên của nhóm chat này" });
      }
    }

    // Prevent duplicate pending report
    const existing = await Report.findOne({
      reporter_id: reporterId,
      target_id,
      target_type,
      status: "pending",
      deleted: false,
    });
    if (existing) {
      return res.status(409).json({ message: "Bạn đã báo cáo nội dung này rồi" });
    }

    let evidenceMessages = [];
    if (target_type === "room" && includeRecentMessages !== false) {
      const recentMsgs = await Chat.find({ room_chat_id: target_id, deleted: false })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("user_id", "fullName username")
        .lean();

      evidenceMessages = recentMsgs.reverse().map((m) => ({
        senderId: m.user_id?._id || m.user_id || null,
        senderName: m.user_id?.fullName || "Thành viên",
        senderUsername: m.user_id?.username || "",
        content: m.content || "",
        type: m.type || "text",
        images: Array.isArray(m.images) ? m.images.map((img) => img?.url).filter(Boolean) : [],
        createdAt: m.createdAt,
      }));
    }

    const report = await Report.create({
      reporter_id: reporterId,
      target_type,
      target_id,
      reasonCategory,
      reason: reason?.trim() || "",
      evidenceMessages,
    });

    // Kích hoạt cơ chế kiểm duyệt báo cáo thông minh ngầm (non-blocking)
    setImmediate(() => {
      handleAutoReportModeration({ target_type, target_id, reasonCategory, reason: reason?.trim() || "" });
    });

    return res.status(201).json({
      code: 201,
      message: "Đã gửi báo cáo thành công. Chúng tôi sẽ xem xét trong thời gian sớm nhất.",
      data: { _id: report._id },
    });
  } catch (error) {
    console.error("createReport error:", error);
    return res.status(500).json({ message: "Gửi báo cáo thất bại" });
  }
};
