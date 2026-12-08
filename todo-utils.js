const { randomBytes } = require("crypto");

function createTodo(text) {
  if (typeof text !== "string" || !text.trim() || text.trim().length > 200) {
    throw new Error("Todo text must be between 1 and 200 characters.");
  }

  return { id: randomBytes(16).toString("hex"), text: text.trim(), completed: false };
}

function toggleTodo(todos, id) {
  const todo = todos.find((item) => item.id === id);
  if (!todo) return null;

  todo.completed = !todo.completed;
  return todo;
}

function deleteTodo(todos, id) {
  const index = todos.findIndex((item) => item.id === id);
  if (index === -1) return false;

  todos.splice(index, 1);
  return true;
}

module.exports = { createTodo, toggleTodo, deleteTodo };
