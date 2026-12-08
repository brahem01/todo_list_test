const assert = require("assert");
const { createTodo, toggleTodo, deleteTodo } = require("../todo-utils");

const created = createTodo("  Write tests  ");
assert.strictEqual(created.text, "Write tests");
assert.strictEqual(created.completed, false);
assert.ok(created.id);
assert.throws(() => createTodo("   "), /between 1 and 200 characters/);
assert.throws(() => createTodo("x".repeat(201)), /between 1 and 200 characters/);
assert.throws(() => createTodo(null), /between 1 and 200 characters/);

const todos = [created];
assert.strictEqual(toggleTodo(todos, created.id).completed, true);
assert.strictEqual(toggleTodo(todos, created.id).completed, false);
assert.strictEqual(toggleTodo(todos, "missing"), null);
assert.strictEqual(deleteTodo(todos, "missing"), false);
assert.strictEqual(deleteTodo(todos, created.id), true);
assert.deepStrictEqual(todos, []);

console.log("Unit tests passed.");
