import mongoose from "mongoose";

const opts = (collection: string) => ({ collection, timestamps: true });

export const FolderModel = mongoose.model(
  "PazzaFolderModel",
  new mongoose.Schema(
    {
      _id: String,
      course: { type: String, required: true, index: true },
      name: { type: String, required: true },
      order: { type: Number, default: 0 },
    },
    opts("pazzafolders"),
  ),
);

// One row per course so deleting every folder never re-seeds the defaults.
export const SettingModel = mongoose.model(
  "PazzaSettingModel",
  new mongoose.Schema(
    { _id: String, foldersSeeded: Boolean },
    { collection: "pazzasettings" },
  ),
);

export const PostModel = mongoose.model(
  "PazzaPostModel",
  new mongoose.Schema(
    {
      _id: String,
      course: { type: String, required: true, index: true },
      type: { type: String, enum: ["question", "note"], required: true },
      author: { type: String, required: true },
      authorName: String,
      authorRole: { type: String, enum: ["student", "instructor"] },
      visibility: { type: String, enum: ["class", "users"], default: "class" },
      visibleTo: { type: [String], default: [] },
      folders: { type: [String], default: [] },
      summary: { type: String, required: true, maxlength: 100 },
      details: { type: String, required: true },
      viewedBy: { type: [String], default: [] },
    },
    opts("pazzaposts"),
  ),
);

export const AnswerModel = mongoose.model(
  "PazzaAnswerModel",
  new mongoose.Schema(
    {
      _id: String,
      post: { type: String, required: true, index: true },
      course: String,
      author: { type: String, required: true },
      authorName: String,
      authorRole: { type: String, enum: ["student", "instructor"] },
      content: { type: String, required: true },
    },
    opts("pazzaanswers"),
  ),
);

export const FollowupModel = mongoose.model(
  "PazzaFollowupModel",
  new mongoose.Schema(
    {
      _id: String,
      post: { type: String, required: true, index: true },
      course: String,
      parent: { type: String, default: null },
      author: { type: String, required: true },
      authorName: String,
      authorRole: { type: String, enum: ["student", "instructor"] },
      text: { type: String, required: true },
      resolved: { type: Boolean, default: false },
    },
    opts("pazzafollowups"),
  ),
);
