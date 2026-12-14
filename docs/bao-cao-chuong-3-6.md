# 3.6. Thiết kế cơ sở dữ liệu

Hệ thống Nexus sử dụng **MongoDB** — cơ sở dữ liệu NoSQL lưu trữ dữ liệu dạng document JSON linh hoạt. Thay vì sơ đồ ERD truyền thống, các collection được liên kết với nhau thông qua tham chiếu **ObjectId (ref)**.

## 3.6.1. Sơ đồ quan hệ giữa các Collection

Hệ thống gồm 19 collection đang hoạt động, chia thành 5 nhóm chức năng:

- **Người dùng & xác thực:** users, forget-password
- **Nội dung:** posts, comments, postLike, comment_likes, postsave, collections
- **Story:** stories, storyHighlights
- **Nhắn tin:** rooms-chat, chats, contact-nicknames
- **Kiểm duyệt & quản trị:** notifications, reports, moderation_logs, blacklisted_hashes, hashtag_blacklists, activity_logs

## 3.6.2. Mô tả chi tiết các Collection

### 1. users

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| fullName | String | Họ và tên |
| email | String | Email đăng nhập, duy nhất |
| username | String | Tên người dùng, duy nhất |
| password | String | Mật khẩu đã mã hóa MD5 |
| avatar | String | Đường dẫn ảnh đại diện |
| bio | String | Giới thiệu bản thân (tối đa 150 ký tự) |
| role | String | Vai trò: user / admin |
| status | String | Trạng thái: active / inactive / blocked |
| isPrivate | Boolean | Tài khoản riêng tư |
| isVerified | Boolean | Tài khoản đã xác minh |
| followers | [ObjectId] | Danh sách người theo dõi |
| following | [ObjectId] | Danh sách đang theo dõi |
| pendingFollowRequests | [ObjectId] | Yêu cầu follow chờ duyệt |
| followersCount | Number | Số người theo dõi |
| followingCount | Number | Số đang theo dõi |
| postsCount | Number | Số bài viết |
| chatBadgeCount | Number | Số tin nhắn chưa đọc |
| pinnedPosts | [Object] | Danh sách bài viết đã ghim |
| lastAudienceSetting | String | Cài đặt hiển thị gần nhất |
| tokenVersion | Number | Phiên bản token (dùng để vô hiệu hóa token cũ) |

### 2. posts

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| author | ObjectId → users | Tác giả bài viết |
| postType | String | Loại bài: normal / quiz |
| caption | String | Nội dung bài viết (tối đa 2200 ký tự) |
| media | [Object] | Danh sách ảnh/video (url, type, thumbnail) |
| hashtags | [String] | Danh sách hashtag |
| mentions | [ObjectId] | Người dùng được tag |
| location | String | Địa điểm |
| quiz | Object | Dữ liệu quiz (options, correctOption, answers) |
| visibility | String | Chế độ hiển thị: public / followers / friends / private / custom |
| allowedUsers | [ObjectId] | Danh sách được xem (khi visibility = custom) |
| status | String | Trạng thái: processing / active / pending_admin / hidden / deleted |
| moderationStatus | String | Kết quả kiểm duyệt: pending / approved / review / rejected |
| moderationSource | String | Nguồn kiểm duyệt: rule / nsfwjs / gemini / human / system |
| requestId | String | Mã định danh lần kiểm duyệt |
| contentVersion | Number | Phiên bản nội dung (tăng mỗi lần chỉnh sửa) |
| likesCount | Number | Số lượt thích |
| commentsCount | Number | Số bình luận |
| savesCount | Number | Số lượt lưu |
| allowComments | Boolean | Cho phép bình luận |
| filterToxicComments | Boolean | Bật lọc bình luận độc hại |
| isAppealed | Boolean | Đã khiếu nại |
| appealStatus | String | Trạng thái khiếu nại: none / pending / approved / rejected |
| isEdited | Boolean | Đã chỉnh sửa |

### 3. comments

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| post | ObjectId → posts | Bài viết chứa bình luận |
| user | ObjectId → users | Người bình luận |
| content | String | Nội dung bình luận (tối đa 1000 ký tự) |
| parentComment | ObjectId → comments | Bình luận cha (reply) |
| replyToComment | ObjectId → comments | Bình luận được reply trực tiếp |
| replyToUser | ObjectId → users | Người được reply |
| mentions | [ObjectId] | Người dùng được tag |
| status | String | Trạng thái: active / hidden / pending_delete / deleted |
| moderation.isToxic | Boolean | Có độc hại không |
| moderation.toxicScore | Number | Điểm độc hại (0-100) |
| moderation.label | String | Nhãn: CLEAN / OFFENSIVE / HATE |
| moderation.engine | String | Công cụ: regex / visobert |
| likesCount | Number | Số lượt thích |
| repliesCount | Number | Số lượt reply |
| isPinned | Boolean | Ghim bình luận |
| isEdited | Boolean | Đã chỉnh sửa |
| editHistory | [Object] | Lịch sử chỉnh sửa |
| canUndoUntil | Date | Thời hạn hoàn tác xóa |

### 4. postLike

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| post | ObjectId → posts | Bài viết được thích |
| user | ObjectId → users | Người thích |
| createdAt | Date | Thời điểm thích |

### 5. comment_likes

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| comment | ObjectId → comments | Bình luận được thích |
| user | ObjectId → users | Người thích |
| createdAt | Date | Thời điểm thích |

### 6. postsave

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| post | ObjectId → posts | Bài viết được lưu |
| user | ObjectId → users | Người lưu |
| collection | ObjectId → collections | Bộ sưu tập chứa bài (có thể null) |
| createdAt | Date | Thời điểm lưu |

### 7. collections

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| name | String | Tên bộ sưu tập |
| user | ObjectId → users | Chủ sở hữu |
| isPrivate | Boolean | Chỉ bản thân xem |
| createdAt | Date | Thời điểm tạo |

### 8. stories

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| author | ObjectId → users | Tác giả story |
| type | String | Loại: image / video / post |
| media | Object | Thông tin ảnh/video (url, type, thumbnail) |
| post | ObjectId → posts | Bài viết chia sẻ (khi type = post) |
| caption | String | Chú thích (tối đa 500 ký tự) |
| textOverlays | [Object] | Các text overlay (text, font, color, position) |
| music | Object | Nhạc nền (url, title, artist, source) |
| visibility | String | Chế độ xem: public / followers / friends / private / custom |
| viewers | [Object] | Danh sách người đã xem (user, viewedAt) |
| viewersCount | Number | Số lượt xem |
| allowReply | Boolean | Cho phép reply |
| status | String | Trạng thái: active / expired / deleted |
| expiresAt | Date | Thời điểm hết hạn (24 giờ sau khi đăng) |

### 9. storyHighlights

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| author | ObjectId → users | Chủ sở hữu highlight |
| title | String | Tiêu đề tin nổi bật (tối đa 50 ký tự) |
| coverImage | String | Ảnh bìa |
| stories | [ObjectId] | Danh sách story thuộc highlight |
| createdAt | Date | Thời điểm tạo |

### 10. rooms-chat

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| typeRoom | String | Loại phòng: friend / group |
| title | String | Tên nhóm chat |
| avatar | String | Ảnh đại diện nhóm |
| createdBy | ObjectId → users | Người tạo phòng |
| friendKey | String | Khóa chống tạo trùng phòng 1-1 |
| users | [Object] | Danh sách thành viên |
| users.user_id | ObjectId → users | ID thành viên |
| users.role | String | Vai trò: member / admin / superAdmin |
| users.unreadCount | Number | Số tin chưa đọc |
| users.muted | Boolean | Tắt thông báo |
| users.pinned | Boolean | Ghim phòng chat |
| lastMessage | Object | Tin nhắn mới nhất |
| themeConfig | Object | Cấu hình giao diện phòng chat |
| groupSettings | Object | Cài đặt quyền nhóm |
| status | String | Trạng thái: active / blocked / archived |

### 11. chats

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| room_chat_id | ObjectId → rooms-chat | Phòng chat |
| user_id | ObjectId → users | Người gửi |
| content | String | Nội dung tin nhắn (tối đa 5000 ký tự) |
| type | String | Loại: text / image / mixed / system |
| images | [Object] | Danh sách ảnh/video đính kèm |
| reply_to | ObjectId → chats | Tin nhắn được reply |
| reactions | [Object] | Danh sách cảm xúc (user_id, emoji) |
| edited | Boolean | Đã chỉnh sửa |
| editHistory | [Object] | Lịch sử chỉnh sửa |
| revoked | Boolean | Đã thu hồi với tất cả |
| deletedFor | [ObjectId] | Danh sách user đã xóa phía mình |
| pinned | Boolean | Đã ghim |
| systemAction | String | Hành động hệ thống (tạo nhóm, đổi tên...) |
| metadata | Object | Dữ liệu phụ cho system message |

### 12. contact-nicknames

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| owner_id | ObjectId → users | Người đặt biệt danh |
| target_id | ObjectId → users | Người được đặt biệt danh |
| nickname | String | Biệt danh (tối đa 50 ký tự) |
| createdAt | Date | Thời điểm tạo |

### 13. notifications

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| receiver | ObjectId → users | Người nhận thông báo |
| sender | ObjectId → users | Người gửi thông báo |
| type | String | Loại: follow / post_like / post_comment / comment_reply / mention / story_reply / moderation_approved / moderation_rejected / appeal_approved / appeal_rejected / toxic_raid_warning |
| title | String | Tiêu đề thông báo |
| message | String | Nội dung thông báo |
| refId | ObjectId | ID đối tượng liên quan |
| refType | String | Loại đối tượng: user / post / comment / story |
| isRead | Boolean | Đã đọc chưa |
| deleted | Boolean | Đã xóa |

### 14. reports

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| reporter_id | ObjectId → users | Người báo cáo |
| target_type | String | Loại mục tiêu: post / comment / user / room |
| target_id | ObjectId | ID mục tiêu bị báo cáo |
| reasonCategory | String | Danh mục: spam / violence / harassment / hate_speech / misinformation / sexual_content / other |
| reason | String | Mô tả chi tiết lý do |
| evidenceMessages | [Object] | Bằng chứng tin nhắn đính kèm |
| status | String | Trạng thái: pending / resolved / dismissed |
| aiAnalysis | Object | Kết quả phân tích AI (toxicScore, category, suggestedAction) |
| resolvedBy | ObjectId → users | Admin xử lý |
| resolvedAction | String | Hành động đã thực hiện |

### 15. moderation_logs

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| requestId | String | Mã định danh lần kiểm duyệt |
| moderationRunId | String | Mã định danh worker run |
| postId | ObjectId → posts | Bài viết được kiểm duyệt |
| userId | ObjectId → users | Tác giả bài viết |
| action | String | Hành động: allow / hold / hide / approve / reject |
| source | String | Nguồn: rule / nsfwjs / gemini / human / system |
| overallRisk | Number | Điểm rủi ro tổng thể (0.0 - 1.0) |
| categories | Object | Điểm từng danh mục (sexual, violence, harassment, hate, scam, spam) |
| severity | String | Mức độ: low / medium / high |
| reasonCode | String | Mã lý do vi phạm |
| evidence | [String] | Bằng chứng vi phạm |
| stage | String | Tầng xử lý: T1 / T2 / T3 / T4 |
| pipelineVersion | String | Phiên bản pipeline kiểm duyệt |
| processingTimeMs | Number | Thời gian xử lý (ms) |
| previousStatus | String | Trạng thái trước khi kiểm duyệt |
| newStatus | String | Trạng thái sau khi kiểm duyệt |
| adminId | ObjectId → users | Admin thực hiện (Tầng 4) |

### 16. blacklisted_hashes

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| hash | String | Fingerprint pHash của ảnh vi phạm, duy nhất |
| reason | String | Lý do bị chặn |
| category | String | Danh mục vi phạm |
| createdAt | Date | Thời điểm thêm vào danh sách |

### 17. hashtag_blacklists

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| tag | String | Hashtag bị chặn, duy nhất |
| createdBy | ObjectId → users | Admin thêm vào danh sách |
| createdAt | Date | Thời điểm thêm vào danh sách |

### 18. forget-password

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| email | String | Email yêu cầu lấy lại mật khẩu |
| otp | String | Mã OTP 6 chữ số |
| expireAt | Date | Thời điểm hết hạn (tự động xóa sau 3 phút) |
| createdAt | Date | Thời điểm tạo |

### 19. activity_logs

| Trường | Kiểu | Mô tả |
|---|---|---|
| _id | ObjectId | Khóa chính |
| admin_id | ObjectId → users | Admin thực hiện hành động |
| action | String | Hành động: ban_user / delete_post / hide_post / blacklist_hashtag / resolve_report |
| target_type | String | Loại mục tiêu: user / post / comment / hashtag / report |
| target_id | String | ID mục tiêu |
| details | String | Chi tiết hành động |
| createdAt | Date | Thời điểm thực hiện |
