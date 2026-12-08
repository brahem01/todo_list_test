const form = document.querySelector("#todo-form");
const input = document.querySelector("#todo-input");
const list = document.querySelector("#todo-list");
const emptyState = document.querySelector("#empty-state");
const taskCount = document.querySelector("#task-count");
const message = document.querySelector("#message");

function showError(error) {
  message.textContent = error.message || "Something went wrong. Please try again.";
}

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Could not complete the request.");
  }
  return response.status === 204 ? null : response.json();
}

function renderTodos(todos) {
  list.replaceChildren();
  emptyState.hidden = todos.length > 0;
  taskCount.textContent = `${todos.filter((todo) => !todo.completed).length} left`;

  for (const todo of todos) {
    const item = document.createElement("li");
    item.className = `todo-item${todo.completed ? " completed" : ""}`;

    const toggle = document.createElement("button");
    toggle.className = "toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", `${todo.completed ? "Mark as not done" : "Mark as done"}: ${todo.text}`);
    toggle.setAttribute("aria-pressed", String(todo.completed));
    if (todo.completed) {
      toggle.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8 3 3 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    toggle.addEventListener("click", async () => {
      try {
        message.textContent = "";
        await request(`/api/todos/${encodeURIComponent(todo.id)}`, { method: "PATCH" });
        await loadTodos();
      } catch (error) {
        showError(error);
      }
    });

    const text = document.createElement("span");
    text.className = "todo-text";
    text.textContent = todo.text;

    const remove = document.createElement("button");
    remove.className = "delete";
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete: ${todo.text}`);
    remove.textContent = "×";
    remove.addEventListener("click", async () => {
      try {
        message.textContent = "";
        await request(`/api/todos/${encodeURIComponent(todo.id)}`, { method: "DELETE" });
        await loadTodos();
      } catch (error) {
        showError(error);
      }
    });

    item.append(toggle, text, remove);
    list.append(item);
  }
}

async function loadTodos() {
  renderTodos(await request("/api/todos"));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  try {
    message.textContent = "";
    await request("/api/todos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    input.value = "";
    input.focus();
    await loadTodos();
  } catch (error) {
    showError(error);
  }
});

loadTodos().catch(showError);
