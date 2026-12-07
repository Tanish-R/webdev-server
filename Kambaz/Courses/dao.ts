import { v4 as uuidv4 } from "uuid";
import EnrollmentsDao from "../Enrollments/dao";
export default function CoursesDao(db) {
  function findAllCourses() {
    return db.courses;
  }
  const enrollmentsDao = EnrollmentsDao();
  async function findCoursesForEnrolledUser(userId) {
    const courseIds = await enrollmentsDao.findCourseIdsForUser(userId);
    return db.courses.filter((course) => courseIds.includes(course._id));
  }
  function createCourse(course) {
    const newCourse = { ...course, _id: uuidv4() };
    db.courses = [...db.courses, newCourse];
    return newCourse;
  }
  async function deleteCourse(courseId) {
    db.courses = db.courses.filter((course) => course._id !== courseId);
    await enrollmentsDao.deleteEnrollmentsForCourse(courseId);
  }
  function updateCourse(courseId, courseUpdates) {
    const { courses } = db;
    const course = courses.find((course) => course._id === courseId);
    Object.assign(course, courseUpdates);
    return course;
  }
  return {
    findAllCourses,
    findCoursesForEnrolledUser,
    createCourse,
    deleteCourse,
    updateCourse,
  };
}
