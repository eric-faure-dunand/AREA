// Serveur factice qui respecte shared/openapi.yaml.
// Aucune dépendance : il tourne avec Node.js seul, en local ou dans Docker Compose.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const catalogue = readFileSync(new URL("../about.json", import.meta.url));
const port = Number(process.env.PORT ?? 4000);

/** Adresse considérée comme déjà utilisée, pour provoquer l'erreur 409 déclarée. */
const TAKEN_EMAIL = "taken@example.com";

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null);
      }
    });
  });
}

let nextId = 1;

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/about.json") {
    return send(res, 200, catalogue);
  }
  if (req.method === "POST" && req.url === "/api/auth/register") {
    const body = await readJson(req);
    const valid =
      body &&
      typeof body.email === "string" &&
      body.email.includes("@") &&
      typeof body.password === "string" &&
      body.password.length >= 8;
    if (!valid) {
      return send(res, 400, { code: "VALIDATION_ERROR", message: "invalid email or password" });
    }
    if (body.email === TAKEN_EMAIL) {
      return send(res, 409, { code: "EMAIL_TAKEN", message: "email already used" });
    }
    return send(res, 201, { id: nextId++, email: body.email });
  }
  send(res, 404, { code: "NOT_FOUND", message: "not found" });
}).listen(port, () => console.log(`mock-api à l'écoute sur le port ${port}`));
