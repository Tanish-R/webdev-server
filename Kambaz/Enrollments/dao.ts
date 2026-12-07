import { v4 as uuidv4 } from "uuid";
import model from "./model";
import UserModel from "../Users/model";

export default function EnrollmentsDao(_db?: unknown) {
  function enrollUserInCourse(userId, courseId) {
    return model.create({
      user: userId,
      course: courseId,
      _id: `${userId}-${courseId}`,
    });
  }
  function unenrollUserFromCourse(user, course) {
    return model.deleteOne({ user, course });
  }
  async function findCoursesForUser(userId) {
    const enrollments = await model.find({ user: userId }).populate("course");
    return enrollments.map((enrollment) => enrollment.course);
  }
  function unenrollAllUsersFromCourse(courseId) {
    return model.deleteMany({ course: courseId });
  }

  const findUserIdsForCourse = async (courseId: string) =>
    (await model.find({ course: courseId })).map((e) => e.user as string);
  const findUsersForCourse = async (courseId: string) => {
    const userIds = await findUserIdsForCourse(courseId);
    return UserModel.find({ _id: { $in: userIds } });
  };
  const isUserEnrolled = async (userId: string, courseId: string) =>
    !!(await model.exists({ user: userId, course: courseId }));
  return {
    enrollUserInCourse,
    unenrollUserFromCourse,
    findCoursesForUser,
    unenrollAllUsersFromCourse,
    findUserIdsForCourse,
    findUsersForCourse,
    isUserEnrolled,
  };
}
