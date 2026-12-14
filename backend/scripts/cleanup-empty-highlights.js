/**
 * Xóa các highlight mà toàn bộ story đã bị xóa vật lý khỏi DB
 * Chạy: node scripts/cleanup-empty-highlights.js
 */

require("dotenv").config();
const mongoose = require("mongoose");

async function run() {
  await mongoose.connect(process.env.MONGO_URL);
  console.log("✅ Kết nối DB thành công\n");

  const db = mongoose.connection.db;
  const highlights = await db.collection("storyHighlights").find({}).toArray();

  const toDelete = [];

  for (const h of highlights) {
    const storyIds = (h.stories || []).map((id) => new mongoose.Types.ObjectId(id));

    if (storyIds.length === 0) {
      toDelete.push({ _id: h._id, title: h.title, reason: "Không có story ID nào" });
      continue;
    }

    const count = await db.collection("stories").countDocuments({
      _id: { $in: storyIds },
      status: { $ne: "deleted" },
    });

    if (count === 0) {
      toDelete.push({ _id: h._id, title: h.title, reason: "Toàn bộ story đã bị xóa vật lý" });
    }
  }

  if (toDelete.length === 0) {
    console.log("✅ Không có highlight nào cần xóa.");
  } else {
    console.log(`🗑️  Sẽ xóa ${toDelete.length} highlight trống:`);
    toDelete.forEach((h) => console.log(`   - "${h.title}" (${h._id}) — ${h.reason}`));

    const ids = toDelete.map((h) => h._id);
    const result = await db.collection("storyHighlights").deleteMany({ _id: { $in: ids } });
    console.log(`\n✅ Đã xóa ${result.deletedCount} highlight.`);
  }

  await mongoose.disconnect();
  console.log("✅ Xong.");
}

run().catch((err) => {
  console.error("❌ Lỗi:", err.message);
  process.exit(1);
});
