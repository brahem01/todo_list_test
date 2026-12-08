const assert = require("assert");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const serverPath = path.join(__dirname, "..", "server.js");
const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "todo-app-test-"));
let runningChild;

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [serverPath], {
      env: Object.assign({}, process.env, {
        PORT: "0",
        TODO_DATA_DIR: dataDirectory,
      }),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      reject(new Error(`Server did not start in time. ${stderr}`));
    }, 5000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
      const match = stdout.match(/running at http:\/\/localhost:(\d+)/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timeout);
        runningChild = child;
        resolve(Number(match[1]));
      }
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(error);
    });
    child.on("exit", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error(`Server exited before starting (${code}). ${stdout} ${stderr}`));
    });
  });
}

function stopServer() {
  const child = runningChild;
  runningChild = null;
  if (!child || child.exitCode !== null) return Promise.resolve();

  return new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill();
  });
}

function request(port, route, method, payload) {
  return new Promise((resolve, reject) => {
    const body = payload === undefined
      ? null
      : typeof payload === "string" ? payload : JSON.stringify(payload);
    const req = http.request({
      host: "127.0.0.1",
      port,
      path: route,
      method: method || "GET",
      headers: body === null ? {} : { "Content-Type": "application/json" },
    }, (response) => {
      let responseBody = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        responseBody += chunk;
      });
      response.on("end", () => {
        resolve({
          status: response.statusCode,
          headers: response.headers,
          body: responseBody,
          json: () => responseBody ? JSON.parse(responseBody) : null,
        });
      });
    });
    req.on("error", reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function run() {
  try {
    let port = await startServer();

    const page = await request(port, "/");
    assert.strictEqual(page.status, 200);
    assert.ok(page.body.includes("Things to do"));
    assert.strictEqual((await request(port, "/styles.css")).status, 200);
    assert.strictEqual((await request(port, "/app.js")).status, 200);

    let response = await request(port, "/api/todos");
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(response.json(), []);

    response = await request(port, "/api/todos", "POST", { text: "   " });
    assert.strictEqual(response.status, 400);
    response = await request(port, "/api/todos", "POST", { text: "x".repeat(201) });
    assert.strictEqual(response.status, 400);
    response = await request(port, "/api/todos", "POST", "{invalid json");
    assert.strictEqual(response.status, 400);

    response = await request(port, "/api/todos", "POST", { text: "  Integration task  " });
    assert.strictEqual(response.status, 201);
    const todo = response.json();
    assert.strictEqual(todo.text, "Integration task");
    assert.strictEqual(todo.completed, false);

    response = await request(port, `/api/todos/${todo.id}`, "PATCH");
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.json().completed, true);
    response = await request(port, `/api/todos/${todo.id}`, "PATCH");
    assert.strictEqual(response.json().completed, false);
    assert.strictEqual((await request(port, "/api/todos/missing", "PATCH")).status, 404);
    assert.strictEqual((await request(port, `/api/todos/${todo.id}`, "DELETE")).status, 204);
    assert.strictEqual((await request(port, `/api/todos/${todo.id}`, "DELETE")).status, 404);

    response = await request(port, "/api/todos", "POST", { text: "Persist across restart" });
    assert.strictEqual(response.status, 201);
    await stopServer();

    port = await startServer();
    response = await request(port, "/api/todos");
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(response.json().map((item) => item.text), ["Persist across restart"]);
    assert.strictEqual((await request(port, "/api/not-found")).status, 404);

    console.log("Integration tests passed.");
  } finally {
    await stopServer();
    fs.rmdirSync(dataDirectory, { recursive: true });
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
