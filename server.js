const http = require("http");
const fs = require("fs");
const path = require("path");
const { randomBytes } = require("crypto");

const port = Number(process.env.PORT) || 3000;
const dataDirectory = path.join(__dirname, "data");
const dataFile = path.join(dataDirectory, "todos.json");

fs.mkdirSync(dataDirectory, { recursive: true });
if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, "[]\n");
}

let todos;
try {
  todos = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(todos)) throw new Error("Todo data must be an array");
} catch (error) {
  console.error(`Could not load ${dataFile}:`, error);
  process.exit(1);
}

function saveTodos() {
  const temporaryFile = `${dataFile}.tmp`;
  fs.writeFileSync(temporaryFile, `${JSON.stringify(todos, null, 2)}\n`);
  fs.renameSync(temporaryFile, dataFile);
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 10_000) {
        reject(new Error("Request body is too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    request.on("error", reject);
  });
}

const staticFiles = {
  "/": ["public/index.html", "text/html; charset=utf-8"],
  "/styles.css": ["public/styles.css", "text/css; charset=utf-8"],
  "/app.js": ["public/app.js", "text/javascript; charset=utf-8"],
};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const todoMatch = url.pathname.match(/^\/api\/todos\/([^/]+)$/);

  if (url.pathname === "/api/todos" && request.method === "GET") {
    return sendJson(response, 200, todos);
  }

  if (url.pathname === "/api/todos" && request.method === "POST") {
    try {
      const { text } = await readJson(request);
      if (typeof text !== "string" || !text.trim() || text.trim().length > 200) {
        return sendJson(response, 400, { error: "Todo text must be between 1 and 200 characters." });
      }

      const todo = { id: randomBytes(16).toString("hex"), text: text.trim(), completed: false };
      todos.push(todo);
      saveTodos();
      return sendJson(response, 201, todo);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }
  }

  if (todoMatch && request.method === "PATCH") {
    const todo = todos.find((item) => item.id === todoMatch[1]);
    if (!todo) return sendJson(response, 404, { error: "Todo not found." });
    todo.completed = !todo.completed;
    saveTodos();
    return sendJson(response, 200, todo);
  }

  if (todoMatch && request.method === "DELETE") {
    const index = todos.findIndex((item) => item.id === todoMatch[1]);
    if (index === -1) return sendJson(response, 404, { error: "Todo not found." });
    todos.splice(index, 1);
    saveTodos();
    response.writeHead(204);
    return response.end();
  }

  const staticFile = staticFiles[url.pathname];
  if (request.method === "GET" && staticFile) {
    const [file, contentType] = staticFile;
    response.writeHead(200, { "Content-Type": contentType });
    return fs.createReadStream(path.join(__dirname, file)).pipe(response);
  }

  return sendJson(response, 404, { error: "Not found." });
});

server.listen(port, () => {
  console.log(`Todo app is running at http://localhost:${port}`);
});
