import mongoose from "mongoose";
import moduleSchema from "../Modules/schema";
const courseSchema = new mongoose.Schema({
  _id: String,
  name: String,
  number: String,
  credits: Number,
  description: String,
  image: String,
  startDate: Date,
  endDate: Date,
  department: String,
  modules: [moduleSchema],
},
{ collection: "courses" });
export default courseSchema;