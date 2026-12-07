import mongoose from "mongoose";
import schema from "./schema";
const model = mongoose.model("Lab6TodoModel", schema);
export default model;
