import seedUsers from "./users.json";
import seedEnrollments from "./enrollments.json";
import UserModel from "../Users/model";
import EnrollmentModel from "../Enrollments/model";

// Idempotent: inserts seed users / enrollments only when missing.
export default async function seedDatabase() {
  for (const user of seedUsers as any[]) {
    const exists = await UserModel.exists({
      $or: [{ _id: user._id }, { username: user.username }],
    });
    if (!exists) await UserModel.create(user);
  }
  if ((await EnrollmentModel.countDocuments()) === 0) {
    await EnrollmentModel.insertMany(seedEnrollments as any[]);
  }
}
