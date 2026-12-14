/**
 * Script kiểm tra trạng thái story trong tất cả highlights
 * Chạy: node scripts/check-highlights.js
 */

require("dotenv").config();
const mongoose = require("mongoose");

const MONGO_URL = process.env.MONGO_URL;

async function run() {
  await mongoose.connect(MONGO_URL);
  console.log("✅ Kết nối DB thành công\n");

  const db = mongoose.connection.db;

  // Lấy tất cả highlights
  const highlights = await db.collection("storyHighlights").find({}).toArray();
  console.log(`📌 Tổng số highlights: ${highlights.length}\n`);

  for (const h of highlights) {
    const storyIds = h.stories || [];
    console.log(`─── Highlight: "${h.title}" (${h._id})`);
    console.log(`    Số story ID lưu trong highlight: ${storyIds.length}`);

    if (storyIds.length === 0) {
      console.log(`    ⚠️  Highlight trống (không có story ID nào)\n`);
      continue;
    }

    // Kiểm tra từng story ID có tồn tại trong collection stories không
    const objectIds = storyIds.map((id) => new mongoose.Types.ObjectId(id));
    const foundStories = await db
      .collection("stories")
      .find({ _id: { $in: objectIds } })
      .toArray();

    const foundIds = foundStories.map((s) => s._id.toString());
    const missingIds = storyIds.filter((id) => !foundIds.includes(id.toString()));

    console.log(`    ✅ Tìm thấy trong DB: ${foundStories.length} story`);

    if (foundStories.length > 0) {
      foundStories.forEach((s) => {
        const isExpired = s.expiresAt && new Date(s.expiresAt) < new Date();
        console.log(
          `       - ${s._id} | status: ${s.status} | ${isExpired ? "⏰ Đã hết hạn 24h" : "🟢 Còn hạn"} | createdAt: ${s.createdAt?.toISOString?.() ?? "?"}`
        );
      });
    }

    if (missingIds.length > 0) {
      console.log(`    ❌ KHÔNG tồn tại trong DB (bị xóa vật lý): ${missingIds.length} story`);
      missingIds.forEach((id) => console.log(`       - ${id}`));
    }

    console.log();
  }

  // Thống kê tổng
  const totalStories = await db.collection("stories").countDocuments();
  const activeStories = await db
    .collection("stories")
    .countDocuments({ status: "active" });
  const expiredStories = await db
    .collection("stories")
    .countDocuments({ status: "expired" });
  const deletedStories = await db
    .collection("stories")
    .countDocuments({ status: "deleted" });
  const pastExpiry = await db
    .collection("stories")
    .countDocuments({ expiresAt: { $lt: new Date() }, status: { $ne: "deleted" } });

  console.log("═══════════════════════════════════════");
  console.log("📊 Thống kê collection stories:");
  console.log(`   Tổng:                ${totalStories}`);
  console.log(`   status=active:       ${activeStories}`);
  console.log(`   status=expired:      ${expiredStories}`);
  console.log(`   status=deleted:      ${deletedStories}`);
  console.log(`   Hết hạn 24h (expiresAt < now, chưa bị deleted): ${pastExpiry}`);
  console.log("═══════════════════════════════════════");

  await mongoose.disconnect();
  console.log("\n✅ Xong.");
}

run().catch((err) => {
  console.error("❌ Lỗi:", err.message);
  process.exit(1);
});
