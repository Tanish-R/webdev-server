import { v4 as uuidv4 } from "uuid";
import model from "./model";

export default function ModulesDao() {
  function findModulesForCourse(courseId) {
    //const { modules } = db;
    return model.find({ course: courseId });
  }
  function createModule(module) {
    const newModule = { ...module, _id: uuidv4() };
    //db.modules = [...db.modules, newModule];
    return model.create(newModule);
  }
  function deleteModule(moduleId) {
    return model.deleteOne({ _id: moduleId });
  }
  function updateModule(moduleId, moduleUpdates) {
    return model.updateOne({ _id: moduleId }, { $set: moduleUpdates });
  }
  return { findModulesForCourse, createModule, deleteModule, updateModule };
}
