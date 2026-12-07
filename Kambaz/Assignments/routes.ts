import AssignmentsDao from "./dao";
import model from "./model";
import seedAssignments from "../Database/assignments.json";

export default function AssignmentRoutes(app) {
  const dao = AssignmentsDao();

  // Seed the collection once so existing courses keep their assignments.
  model.countDocuments().then(async (count) => {
    if (count === 0) await model.insertMany(seedAssignments as any[]);
  }).catch(() => {});

  const findAssignmentsForCourse = async (req, res) => {
    const { courseId } = req.params;
    res.json(await dao.findAssignmentsForCourse(courseId));
  };
  const findAssignmentById = async (req, res) => {
    const assignment = await dao.findAssignmentById(req.params.assignmentId);
    if (!assignment) {
      res.sendStatus(404);
      return;
    }
    res.json(assignment);
  };
  const createAssignmentForCourse = async (req, res) => {
    const { courseId } = req.params;
    const assignment = { ...req.body, course: courseId };
    res.json(await dao.createAssignment(assignment));
  };
  const deleteAssignment = async (req, res) => {
    await dao.deleteAssignment(req.params.assignmentId);
    res.sendStatus(200);
  };
  const updateAssignment = async (req, res) => {
    const status = await dao.updateAssignment(req.params.assignmentId, req.body);
    res.json(status);
  };

  app.get("/api/courses/:courseId/assignments", findAssignmentsForCourse);
  app.post("/api/courses/:courseId/assignments", createAssignmentForCourse);
  app.get("/api/assignments/:assignmentId", findAssignmentById);
  app.put("/api/assignments/:assignmentId", updateAssignment);
  app.delete("/api/assignments/:assignmentId", deleteAssignment);
}
