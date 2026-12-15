const express = require("express");
const router = express.Router();

const userMiddleware = require("../middlewares/user.middleware");
const postSaveController = require("../controllers/postSave.controller");

// OVERVIEW
router.get(
  "/overview",
  userMiddleware.requireUser,
  postSaveController.getSavedOverview,
);
// TOGGLE SAVE (save / unsave)
router.post(
  "/toggle/:postId",
  userMiddleware.requireUser,
  postSaveController.toggleSavePost,
);

// GET ALL SAVED POSTS (không collection)
router.get(
  "/all",
  userMiddleware.requireUser,
  postSaveController.getAllSavedPosts,
);

// GET POSTS BY COLLECTION
router.get(
  "/collection/:collectionId",
  userMiddleware.requireUser,
  postSaveController.getPostsByCollection,
);

// CREATE COLLECTION
router.post(
  "/collection",
  userMiddleware.requireUser,
  postSaveController.createCollection,
);

// GET MY COLLECTIONS
router.get(
  "/collections",
  userMiddleware.requireUser,
  postSaveController.getMyCollections,
);

// RENAME COLLECTION
router.patch(
  "/collection/rename/:collectionId",
  userMiddleware.requireUser,
  postSaveController.renameCollection,
);

// DELETE COLLECTION
router.delete(
  "/collection/:collectionId",
  userMiddleware.requireUser,
  postSaveController.deleteCollection,
);

// MOVE POST TO COLLECTION
router.patch(
  "/move/:postId",
  userMiddleware.requireUser,
  postSaveController.movePostToCollection,
);

// ADD POST TO COLLECTION (bài đã lưu → thêm vào collection)
router.post(
  "/collection/add/:postId",
  userMiddleware.requireUser,
  postSaveController.addPostToCollection,
);

// REMOVE POST FROM COLLECTION
router.delete(
  "/collection/remove/:postId",
  userMiddleware.requireUser,
  postSaveController.removePostFromCollection,
);

// GET LIKED POSTS
router.get(
  "/liked",
  userMiddleware.requireUser,
  postSaveController.getLikedPosts,
);

module.exports = router;
