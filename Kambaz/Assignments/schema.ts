import mongoose from "mongoose";
const schema = new mongoose.Schema({
  _id: String,
  title: String,
  description: String,
  points: Number,
  due: String,
  available: String,
  until: String,
  course: String,
},
{ collection: "assignments" });
export default schema;
