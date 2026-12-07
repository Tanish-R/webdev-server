import { v4 as uuidv4 } from "uuid";
import model from "./model";

export default function EnrollmentsDao(_db?: unknown) {
  const enrollUserInCourse = async (userId: string, courseId: string) => {
    const existing = await model.findOne({ user: userId, course: courseId });
    if (existing) return existing;
    return model.create({ _id: uuidv4(), user: userId, course: courseId });
  };
  const unenrollUserFromCourse = (userId: string, courseId: string) =>
    model.deleteOne({ user: userId, course: courseId });
  const findCourseIdsForUser = async (userId: string) =>
    (await model.find({ user: userId })).map((e) => e.course as string);
  const findUserIdsForCourse = async (courseId: string) =>
    (await model.find({ course: courseId })).map((e) => e.user as string);
  const isUserEnrolled = async (userId: string, courseId: string) =>
    !!(await model.exists({ user: userId, course: courseId }));
  const deleteEnrollmentsForCourse = (courseId: string) =>
    model.deleteMany({ course: courseId });
  return {
    enrollUserInCourse,
    unenrollUserFromCourse,
    findCourseIdsForUser,
    findUserIdsForCourse,
    isUserEnrolled,
    deleteEnrollmentsForCourse,
  };
}
