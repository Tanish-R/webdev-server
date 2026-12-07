import mongoose from "mongoose";
import TodosDao from "./Todos/dao";

export default function Lab6(app) {
  const dao = TodosDao();
  const getConnectionStatus = (req, res) => {
    if (!process.env.DATABASE_CONNECTION_STRING) {
      res.json({
        mongo: false,
        database: "not configured",
        note: "DATABASE_CONNECTION_STRING is not set.",
      });
      return;
    }
    const connected = mongoose.connection.readyState === 1;
    res.json({
      mongo: connected,
      database: connected ? mongoose.connection.name : "not connected",
      note: connected
        ? "Connected using DATABASE_CONNECTION_STRING."
        : "DATABASE_CONNECTION_STRING is set, but the server is not connected.",
    });
  };
  app.get("/lab6/connection", getConnectionStatus);
  app.get("/lab6/status", getConnectionStatus);

  const findTodos = async (req, res) => {
    const { completed } = req.query;
    const todos =
      completed === undefined
        ? await dao.findAllTodos()
        : await dao.findTodosByCompleted(completed === "true");
    res.json(todos);
  };
  const createTodo = async (req, res) => {
    const todo = await dao.createTodo(req.body);
    res.json(todo);
  };
  const updateTodo = async (req, res) => {
    const { todoId } = req.params;
    const status = await dao.updateTodo(todoId, req.body);
    res.json(status);
  };
  const deleteTodo = async (req, res) => {
    const { todoId } = req.params;
    const status = await dao.deleteTodo(todoId);
    res.json(status);
  };
  app.get("/lab6/todos", findTodos);
  app.post("/lab6/todos", createTodo);
  app.put("/lab6/todos/:todoId", updateTodo);
  app.delete("/lab6/todos/:todoId", deleteTodo);
}
