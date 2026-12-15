const PostSave = require("../models/postsave.model");
const Post = require("../models/post.model");
const Collection = require("../models/collection.model");
const PostLike = require("../models/postLike.model");

exports.getSavedOverview = async (req, res) => {
  try {
    const userId = req.user.id;

    // Lấy 4 ảnh preview cho All posts — chỉ bản ghi collection: null
    const allSaves = await PostSave.find({ user: userId, collection: null })
      .populate("post", "media")
      .sort({ createdAt: -1 })
      .limit(4)
      .lean();

    const allCount = await PostSave.countDocuments({ user: userId, collection: null });

    const allPreviewImages = allSaves
      .map((item) => item.post?.media?.find(m => m.type === 'image')?.url || item.post?.media?.[0]?.url)
      .filter(Boolean);

    // Lấy collections của user
    const collections = await Collection.find({ user: userId })
      .sort({ createdAt: -1 })
      .lean();

    // Với mỗi collection, lấy 4 ảnh preview + count
    const collectionItems = await Promise.all(
      collections.map(async (collection) => {
        const saves = await PostSave.find({
          user: userId,
          collection: collection._id,
        })
          .populate("post", "media")
          .sort({ createdAt: -1 })
          .limit(4)
          .lean();

        const count = await PostSave.countDocuments({
          user: userId,
          collection: collection._id,
        });

        const previewImages = saves
          .map((item) => item.post?.media?.[0]?.url)
          .filter(Boolean);

        return {
          _id: collection._id,
          name: collection.name,
          type: "collection",
          previewImages,
          count,
        };
      }),
    );

    return res.json({
      success: true,
      data: [
        {
          _id: null,
          name: "All posts",
          type: "all",
          previewImages: allPreviewImages,
          count: allCount,
        },
        ...collectionItems,
      ],
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.toggleSavePost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;
    const collectionId = req.body?.collectionId || null;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post không tồn tại",
      });
    }

    if (collectionId) {
      const collection = await Collection.findOne({
        _id: collectionId,
        user: userId,
      });

      if (!collection) {
        return res.status(404).json({
          success: false,
          message: "Collection không tồn tại",
        });
      }
    }

    const existing = await PostSave.findOne({
      post: postId,
      user: userId,
      collection: null,
    });

    if (existing) {
      // Xóa bản ghi collection: null (All posts)
      await existing.deleteOne();

      // Xóa luôn tất cả bản ghi trong các collection khác
      await PostSave.deleteMany({
        post: postId,
        user: userId,
        collection: { $ne: null },
      });

      await Post.findByIdAndUpdate(postId, {
        $inc: { savesCount: -1 },
      });

      return res.json({
        success: true,
        message: "Đã bỏ lưu bài viết",
      });
    }

    await PostSave.create({
      post: postId,
      user: userId,
      collection: collectionId,
    });

    await Post.findByIdAndUpdate(postId, {
      $inc: { savesCount: 1 },
    });

    return res.json({
      success: true,
      message: "Đã lưu bài viết",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.getPostsByCollection = async (req, res) => {
  try {
    const userId = req.user.id;
    const { collectionId } = req.params;
    const collection = await Collection.findOne({
      _id: collectionId,
      user: userId,
    });

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: "Collection không tồn tại",
      });
    }
    const saves = await PostSave.find({
      user: userId,
      collection: collectionId,
    })
      .populate({
        path: "post",
        populate: {
          path: "author",
          select: "fullName username avatar isVerified",
        },
      })
      .sort({ createdAt: -1 })
      .lean();

    // lấy ra post thôi
    const posts = saves.map((item) => ({ ...item.post, isSaved: true }));

    return res.json({
      success: true,
      data: {
        collection: {
          _id: collection._id,
          name: collection.name,
        },
        posts: posts,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.getAllSavedPosts = async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = Math.min(Number(req.query.limit) || 10, 20);
    const cursor = req.query.cursor;

    // Chỉ lấy bản ghi collection: null (bài lưu từ feed)
    // Tránh hiện trùng bài đã được thêm vào bộ sưu tập
    const filter = { user: userId, collection: null };
    if (cursor) {
      filter.createdAt = { $lt: new Date(cursor) };
    }

    const saves = await PostSave.find(filter)
      .populate({
        path: "post",
        populate: { path: "author", select: "fullName username avatar isVerified" },
      })
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = saves.length > limit;
    const items = hasMore ? saves.slice(0, limit) : saves;
    const posts = items.map((item) => {
      if (!item.post) return null;
      const p = item.post;
      return { ...p, isSaved: true };
    }).filter(Boolean);

    const total = await PostSave.countDocuments({ user: userId, collection: null });

    return res.json({
      success: true,
      data: { posts },
      nextCursor: items.length > 0 ? items[items.length - 1].createdAt : null,
      hasMore,
      total,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.getMyCollections = async (req, res) => {
  try {
    const userId = req.user.id;

    const collections = await Collection.find({ user: userId })
      .sort({ createdAt: -1 })
      .lean();

    // Lấy ảnh preview cho mỗi collection
    const collectionsWithPreview = await Promise.all(
      collections.map(async (col) => {
        // Lấy tất cả bài trong collection, duyệt từng bài để tìm bài có ảnh
        const saves = await PostSave.find({ user: userId, collection: col._id })
          .populate("post", "media")
          .sort({ createdAt: 1 }) // lấy bài đầu tiên được thêm vào
          .lean();

        // Tìm ảnh đầu tiên có thể hiển thị trong toàn bộ collection
        let previewImage = null;
        for (const s of saves) {
          const img = s.post?.media?.find(m => m.type === 'image')?.url || s.post?.media?.[0]?.url;
          if (img) {
            previewImage = img;
            break;
          }
        }

        return { ...col, previewImages: previewImage ? [previewImage] : [] };
      })
    );

    return res.json({
      success: true,
      data: collectionsWithPreview,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.renameCollection = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { collectionId } = req.params;
    const { name } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ success: false, message: "Tên không được để trống" });
    }

    const collection = await Collection.findOneAndUpdate(
      { _id: collectionId, user: userId },
      { name: name.trim() },
      { new: true }
    );

    if (!collection) {
      return res.status(404).json({ success: false, message: "Collection không tồn tại" });
    }

    return res.json({ success: true, data: collection });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.createCollection = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name } = req.body;

    const collection = await Collection.create({
      name,
      user: userId,
    });

    return res.json({
      success: true,
      data: collection,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.deleteCollection = async (req, res) => {
  try {
    const userId = req.user.id;
    const { collectionId } = req.params;

    const collection = await Collection.findOneAndDelete({
      _id: collectionId,
      user: userId,
    });

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: "Collection không tồn tại",
      });
    }

    // ❗ xóa luôn các save liên quan
    await PostSave.deleteMany({
      user: userId,
      collection: collectionId,
    });

    return res.json({
      success: true,
      message: "Đã xóa collection",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.addPostToCollection = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;
    const { collectionId } = req.body;

    if (!collectionId) {
      return res.status(400).json({ success: false, message: "collectionId là bắt buộc" });
    }

    const collection = await Collection.findOne({ _id: collectionId, user: userId });
    if (!collection) {
      return res.status(404).json({ success: false, message: "Collection không tồn tại" });
    }

    // Kiểm tra bài đã lưu chưa
    const existing = await PostSave.findOne({ post: postId, user: userId });
    if (!existing) {
      return res.status(400).json({ success: false, message: "Bài viết chưa được lưu" });
    }

    // Kiểm tra bài đã có trong collection này chưa
    const alreadyIn = await PostSave.findOne({ post: postId, user: userId, collection: collectionId });
    if (alreadyIn) {
      return res.status(400).json({ success: false, message: "Bài viết đã có trong bộ sưu tập này" });
    }

    // Tạo thêm 1 bản ghi postsave với collection
    await PostSave.create({ post: postId, user: userId, collection: collectionId });

    return res.json({ success: true, message: "Đã thêm bài vào bộ sưu tập" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.removePostFromCollection = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;
    const { collectionId } = req.body;

    await PostSave.deleteOne({ post: postId, user: userId, collection: collectionId });

    return res.json({ success: true, message: "Đã xóa bài khỏi bộ sưu tập" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.movePostToCollection = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;
    const { newCollectionId } = req.body;

    const { oldCollectionId } = req.body;

    const save = await PostSave.findOne({
      user: userId,
      post: postId,
      collection: oldCollectionId,
    });

    if (!save) {
      return res.status(404).json({
        success: false,
        message: "Post chưa được lưu",
      });
    }
    if (newCollectionId) {
      const collection = await Collection.findOne({
        _id: newCollectionId,
        user: userId,
      });

      if (!collection) {
        return res.status(404).json({
          success: false,
          message: "Collection mới không tồn tại",
        });
      }
    }
    save.collection = newCollectionId;
    await save.save();

    return res.json({
      success: true,
      message: "Đã chuyển collection",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

exports.getLikedPosts = async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = Math.min(Number(req.query.limit) || 10, 20);
    const cursor = req.query.cursor;

    const filter = { user: userId };
    if (cursor) {
      filter.createdAt = { $lt: new Date(cursor) };
    }

    const likes = await PostLike.find(filter)
      .populate({
        path: "post",
        populate: { path: "author", select: "fullName username avatar isVerified" },
      })
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = likes.length > limit;
    const items = hasMore ? likes.slice(0, limit) : likes;
    const posts = items
      .map((item) => (item.post ? { ...item.post, isLiked: true, isSaved: false } : null))
      .filter(Boolean);

    return res.json({
      success: true,
      data: { posts },
      nextCursor: items.length > 0 ? items[items.length - 1].createdAt : null,
      hasMore,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
