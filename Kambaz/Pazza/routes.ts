import { v4 as uuidv4 } from "uuid";
import UserModel from "../Users/model";
import EnrollmentsDao from "../Enrollments/dao";
import {
  FolderModel,
  SettingModel,
  PostModel,
  AnswerModel,
  FollowupModel,
} from "./models";
import { authorize, canSeePost, canModify, isInstructor, roleOf, fullName } from "./access";

const DEFAULT_FOLDERS = [
  "hw1", "hw2", "hw3", "hw4", "hw5", "hw6",
  "project", "exam", "logistics", "other", "office_hours",
];

export default function PazzaRoutes(app) {
  const enrollments = EnrollmentsDao();
  const wrap = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.status(500).json({ message: "Server error" });
    }
  };

  // ---------- helpers ----------
  const roster = async (courseId: string) => {
    const ids = await enrollments.findUserIdsForCourse(courseId);
    return UserModel.find({ _id: { $in: ids } })
      .select("_id firstName lastName username role")
      .lean();
  };

  const ensureFolders = async (courseId: string) => {
    const seeded = await SettingModel.findById(courseId);
    if (seeded?.foldersSeeded) return;
    if ((await FolderModel.countDocuments({ course: courseId })) === 0) {
      await FolderModel.insertMany(
        DEFAULT_FOLDERS.map((name, order) => ({
          _id: uuidv4(), course: courseId, name, order,
        })),
      );
    }
    await SettingModel.updateOne(
      { _id: courseId },
      { $set: { foldersSeeded: true } },
      { upsert: true },
    );
  };

  const loadPost = async (req, res, opts = {}) => {
    const post = await PostModel.findById(req.params.postId ?? req.params.id);
    if (!post) {
      res.sendStatus(404);
      return {};
    }
    const user = await authorize(req, res, post.course as string, opts);
    if (!user) return {};
    if (!canSeePost(user, post)) {
      res.sendStatus(403);
      return {};
    }
    return { post, user };
  };

  const validatePost = async (body, courseId) => {
    const errors: Record<string, string> = {};
    if (!["question", "note"].includes(body.type)) errors.type = "Invalid post type";
    const summary = (body.summary ?? "").trim();
    if (!summary) errors.summary = "Summary is required";
    else if (summary.length > 100) errors.summary = "Summary must be 100 characters or less";
    const text = (body.details ?? "").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
    if (!text && !/<img/i.test(body.details ?? "")) errors.details = "Details are required";
    const folders = Array.isArray(body.folders) ? body.folders : [];
    if (folders.length === 0) errors.folders = "Select at least one folder";
    else {
      const valid = await FolderModel.countDocuments({ course: courseId, _id: { $in: folders } });
      if (valid !== folders.length) errors.folders = "Invalid folder selection";
    }
    const visibility: "class" | "users" = body.visibility === "users" ? "users" : "class";
    const visibleTo = visibility === "users" ? (body.visibleTo ?? []) : [];
    if (visibility === "users" && visibleTo.length === 0)
      errors.visibleTo = "Select at least one user or Instructors";
    return { errors, clean: { type: body.type, summary, details: body.details, folders, visibility, visibleTo } };
  };

  // ---------- roster ----------
  app.get("/api/courses/:cid/pazza/roster", wrap(async (req, res) => {
    if (!(await authorize(req, res, req.params.cid))) return;
    res.json(await roster(req.params.cid));
  }));

  // ---------- folders ----------
  app.get("/api/courses/:cid/pazza/folders", wrap(async (req, res) => {
    if (!(await authorize(req, res, req.params.cid))) return;
    await ensureFolders(req.params.cid);
    res.json(await FolderModel.find({ course: req.params.cid }).sort({ order: 1, createdAt: 1 }));
  }));

  app.post("/api/courses/:cid/pazza/folders", wrap(async (req, res) => {
    if (!(await authorize(req, res, req.params.cid, { instructorOnly: true }))) return;
    await ensureFolders(req.params.cid);
    const name = (req.body.name ?? "").trim();
    if (!name) return res.status(400).json({ message: "Folder name is required" });
    const dup = await FolderModel.exists({
      course: req.params.cid,
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    });
    if (dup) return res.status(400).json({ message: "Folder already exists" });
    const last = await FolderModel.findOne({ course: req.params.cid }).sort({ order: -1 });
    const folder = await FolderModel.create({
      _id: uuidv4(), course: req.params.cid, name, order: (last?.order ?? -1) + 1,
    });
    res.json(folder);
  }));

  app.put("/api/pazza/folders/:id", wrap(async (req, res) => {
    const folder = await FolderModel.findById(req.params.id);
    if (!folder) return res.sendStatus(404);
    if (!(await authorize(req, res, folder.course as string, { instructorOnly: true }))) return;
    const name = (req.body.name ?? "").trim();
    if (!name) return res.status(400).json({ message: "Folder name is required" });
    const dup = await FolderModel.exists({
      course: folder.course,
      _id: { $ne: folder._id },
      name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    });
    if (dup)
      return res.status(400).json({ message: "A folder with that name already exists. Please choose a different name." });
    folder.name = name;
    await folder.save();
    res.json(folder);
  }));

  app.post("/api/courses/:cid/pazza/folders/delete", wrap(async (req, res) => {
    if (!(await authorize(req, res, req.params.cid, { instructorOnly: true }))) return;
    const ids: string[] = req.body.ids ?? [];
    await FolderModel.deleteMany({ course: req.params.cid, _id: { $in: ids } });
    await PostModel.updateMany({ course: req.params.cid }, { $pull: { folders: { $in: ids } } });
    res.json({ deleted: ids });
  }));

  // ---------- posts ----------
  app.get("/api/courses/:cid/pazza/posts", wrap(async (req, res) => {
    const user = await authorize(req, res, req.params.cid);
    if (!user) return;
    const all = await PostModel.find({ course: req.params.cid }).sort({ createdAt: -1 }).lean();
    const posts = all.filter((p) => canSeePost(user, p));
    const counts = await AnswerModel.aggregate([
      { $match: { post: { $in: posts.map((p) => p._id) } } },
      { $group: { _id: "$post", n: { $sum: 1 } } },
    ]);
    const byPost = Object.fromEntries(counts.map((c) => [c._id, c.n]));
    res.json(
      posts.map(({ viewedBy, ...p }) => ({
        ...p,
        views: viewedBy.length,
        unread: !viewedBy.includes(user._id),
        answerCount: byPost[p._id] ?? 0,
      })),
    );
  }));

  app.post("/api/courses/:cid/pazza/posts", wrap(async (req, res) => {
    const user = await authorize(req, res, req.params.cid);
    if (!user) return;
    const { errors, clean } = await validatePost(req.body, req.params.cid);
    if (Object.keys(errors).length) return res.status(400).json({ errors });
    const post = await PostModel.create({
      ...clean,
      _id: uuidv4(),
      course: req.params.cid,
      author: user._id,
      authorName: fullName(user),
      authorRole: roleOf(user),
      viewedBy: [user._id],
    });
    const { viewedBy, ...rest } = post.toObject();
    res.json({ ...rest, views: viewedBy.length, unread: false, answerCount: 0 });
  }));

  app.get("/api/pazza/posts/:id", wrap(async (req, res) => {
    const { post, user } = await loadPost(req, res);
    if (!post) return;
    // timestamps:false so merely viewing a post does not mark it "edited"
    await PostModel.updateOne(
      { _id: post._id },
      { $addToSet: { viewedBy: user._id } },
      { timestamps: false },
    );
    const fresh = await PostModel.findById(post._id).lean();
    const { viewedBy, ...rest } = fresh;
    res.json({ ...rest, views: viewedBy.length, unread: false });
  }));

  app.put("/api/pazza/posts/:id", wrap(async (req, res) => {
    const { post, user } = await loadPost(req, res);
    if (!post) return;
    if (!canModify(user, post)) return res.sendStatus(403);
    const { errors, clean } = await validatePost(req.body, post.course as string);
    if (Object.keys(errors).length) return res.status(400).json({ errors });
    Object.assign(post, clean);
    await post.save();
    const { viewedBy, ...rest } = post.toObject();
    res.json({ ...rest, views: viewedBy.length, unread: false });
  }));

  app.delete("/api/pazza/posts/:id", wrap(async (req, res) => {
    const { post, user } = await loadPost(req, res);
    if (!post) return;
    if (!canModify(user, post)) return res.sendStatus(403);
    await AnswerModel.deleteMany({ post: post._id });
    await FollowupModel.deleteMany({ post: post._id });
    await post.deleteOne();
    res.sendStatus(200);
  }));

  // ---------- answers ----------
  app.get("/api/pazza/posts/:id/answers", wrap(async (req, res) => {
    const { post } = await loadPost(req, res);
    if (!post) return;
    res.json(await AnswerModel.find({ post: post._id }).sort({ createdAt: 1 }));
  }));

  app.post("/api/pazza/posts/:id/answers", wrap(async (req, res) => {
    const { post, user } = await loadPost(req, res);
    if (!post) return;
    if (post.type !== "question") return res.status(400).json({ message: "Only questions can be answered" });
    const text = (req.body.content ?? "").replace(/<[^>]*>/g, "").trim();
    if (!text) return res.status(400).json({ message: "Answer cannot be empty" });
    const role = roleOf(user);
    const answer = await AnswerModel.create({
      _id: uuidv4(), post: post._id, course: post.course,
      author: user._id, authorName: fullName(user), authorRole: role,
      content: req.body.content,
    });
    res.json(answer);
  }));

  const loadAnswer = async (req, res) => {
    const answer = await AnswerModel.findById(req.params.id);
    if (!answer) { res.sendStatus(404); return {}; }
    const post = await PostModel.findById(answer.post);
    const user = post && (await authorize(req, res, post.course as string));
    if (!user) return {};
    if (!canSeePost(user, post)) { res.sendStatus(403); return {}; }
    if (!canModify(user, answer)) { res.sendStatus(403); return {}; }
    return { answer };
  };
  app.put("/api/pazza/answers/:id", wrap(async (req, res) => {
    const { answer } = await loadAnswer(req, res);
    if (!answer) return;
    const text = (req.body.content ?? "").replace(/<[^>]*>/g, "").trim();
    if (!text) return res.status(400).json({ message: "Answer cannot be empty" });
    answer.content = req.body.content;
    await answer.save();
    res.json(answer);
  }));
  app.delete("/api/pazza/answers/:id", wrap(async (req, res) => {
    const { answer } = await loadAnswer(req, res);
    if (!answer) return;
    await answer.deleteOne();
    res.sendStatus(200);
  }));

  // ---------- followups (flat list; client nests via `parent`) ----------
  app.get("/api/pazza/posts/:id/followups", wrap(async (req, res) => {
    const { post } = await loadPost(req, res);
    if (!post) return;
    res.json(await FollowupModel.find({ post: post._id }).sort({ createdAt: 1 }));
  }));

  app.post("/api/pazza/posts/:id/followups", wrap(async (req, res) => {
    const { post, user } = await loadPost(req, res);
    if (!post) return;
    const text = (req.body.text ?? "").trim();
    if (!text) return res.status(400).json({ message: "Text is required" });
    const parent = req.body.parent ?? null;
    if (parent && !(await FollowupModel.exists({ _id: parent, post: post._id })))
      return res.status(400).json({ message: "Invalid parent" });
    const followup = await FollowupModel.create({
      _id: uuidv4(), post: post._id, course: post.course, parent,
      author: user._id, authorName: fullName(user), authorRole: roleOf(user), text,
    });
    res.json(followup);
  }));

  const loadFollowup = async (req, res) => {
    const followup = await FollowupModel.findById(req.params.id);
    if (!followup) { res.sendStatus(404); return {}; }
    const post = await PostModel.findById(followup.post);
    const user = post && (await authorize(req, res, post.course as string));
    if (!user) return {};
    if (!canSeePost(user, post)) { res.sendStatus(403); return {}; }
    return { followup, user };
  };
  app.put("/api/pazza/followups/:id", wrap(async (req, res) => {
    const { followup, user } = await loadFollowup(req, res);
    if (!followup) return;
    if (typeof req.body.resolved === "boolean") {
      if (followup.parent) return res.status(400).json({ message: "Only discussions can be resolved" });
      followup.resolved = req.body.resolved;
    }
    if (typeof req.body.text === "string") {
      if (!canModify(user, followup)) return res.sendStatus(403);
      const text = req.body.text.trim();
      if (!text) return res.status(400).json({ message: "Text is required" });
      followup.text = text;
    }
    await followup.save();
    res.json(followup);
  }));
  app.delete("/api/pazza/followups/:id", wrap(async (req, res) => {
    const { followup, user } = await loadFollowup(req, res);
    if (!followup) return;
    if (!canModify(user, followup)) return res.sendStatus(403);
    const all = await FollowupModel.find({ post: followup.post }).select("_id parent").lean();
    const doomed = new Set<string>([followup._id as string]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const f of all)
        if (f.parent && doomed.has(f.parent) && !doomed.has(f._id)) { doomed.add(f._id); grew = true; }
    }
    await FollowupModel.deleteMany({ _id: { $in: [...doomed] } });
    res.json({ deleted: [...doomed] });
  }));

  // ---------- Class at a Glance ----------
  app.get("/api/courses/:cid/pazza/stats", wrap(async (req, res) => {
    const user = await authorize(req, res, req.params.cid);
    if (!user) return;
    const posts = (await PostModel.find({ course: req.params.cid }).lean()).filter((p) => canSeePost(user, p));
    const ids = posts.map((p) => p._id);
    const answers = await AnswerModel.find({ post: { $in: ids } }).lean();
    const answered = new Set(answers.map((a) => a.post));
    const users = await roster(req.params.cid);
    res.json({
      unreadPosts: posts.filter((p) => !p.viewedBy.includes(user._id)).length,
      unansweredQuestions: posts.filter((p) => p.type === "question" && !answered.has(p._id)).length,
      totalPosts: posts.length,
      instructorResponses: answers.filter((a) => a.authorRole === "instructor").length,
      studentResponses: answers.filter((a) => a.authorRole === "student").length,
      studentsEnrolled: users.filter((u: any) => !isInstructor(u)).length,
    });
  }));
}
