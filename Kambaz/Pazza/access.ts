import EnrollmentsDao from "../Enrollments/dao";

const INSTRUCTOR_ROLES = ["FACULTY", "TA", "ADMIN"];
export const isInstructor = (user: any) =>
  !!user && INSTRUCTOR_ROLES.includes(user.role);
export const roleOf = (user: any): "student" | "instructor" =>
  isInstructor(user) ? "instructor" : "student";
export const fullName = (user: any) =>
  `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.username;

const enrollments = EnrollmentsDao();

// Resolves the session user and verifies enrollment (ADMIN bypasses).
// Sends 401/403 itself and returns null when access is denied.
export async function authorize(
  req: any,
  res: any,
  courseId: string,
  opts: { instructorOnly?: boolean } = {},
) {
  const user = req.session["currentUser"];
  if (!user) {
    res.sendStatus(401);
    return null;
  }
  if (user.role !== "ADMIN" && !(await enrollments.isUserEnrolled(user._id, courseId))) {
    res.status(403).json({ message: "Not enrolled in this course" });
    return null;
  }
  if (opts.instructorOnly && !isInstructor(user)) {
    res.status(403).json({ message: "Instructors only" });
    return null;
  }
  return user;
}

export function canSeePost(user: any, post: any) {
  if (post.visibility !== "users") return true;
  if (post.author === user._id) return true;
  if (post.visibleTo.includes(user._id)) return true;
  return post.visibleTo.includes("INSTRUCTORS") && isInstructor(user);
}

export const canModify = (user: any, doc: any) =>
  isInstructor(user) || doc.author === user._id;
