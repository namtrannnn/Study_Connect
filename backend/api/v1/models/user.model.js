const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
    },

    tokenVersion: {
      type: Number,
      default: 0,
    },

    avatar: {
      type: String,
      default:
        "https://res.cloudinary.com/dn2u3dcrh/image/upload/v1778744158/users/user_somhbs.png",
    },

    bio: {
      type: String,
      default: "",
      maxLength: 150,
      trim: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "blocked"],
      default: "active",
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      default: null,
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    statusOnline: {
      type: String,
      enum: ["online", "offline", "away"],
      default: "offline",
    },

    pendingFollowRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],

    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],

    following: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],

    deleted: {
      type: Boolean,
      default: false,
    },

    chatBadgeCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    postsCount: {
      type: Number,
      default: 0,
    },

    followersCount: {
      type: Number,
      default: 0,
    },

    followingCount: {
      type: Number,
      default: 0,
    },

    isPrivate: {
      type: Boolean,
      default: false,
    },

    lastSelectedAudience: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
      },
    ],

    lastAudienceSetting: {
      type: String,
      enum: ["public", "followers", "friends", "private", "custom"],
      default: "public",
    },

    pinnedPosts: [
      {
        post: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "post",
        },
        pinnedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model("user", userSchema, "users");

module.exports = User;
