// Servidor de TESTE que emula as APIs do Supabase (Auth, PostgREST e Storage)
// sobre um Postgres real com a migração do projeto aplicada.
// Cada requisição REST roda com `SET LOCAL ROLE authenticated` + `request.jwt.claim.sub`,
// portanto as políticas RLS, triggers de auditoria e seed são exercitados de verdade.
// NÃO é para produção.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

// Serialização igual à do PostgREST: date como "YYYY-MM-DD", numeric/int8 como número,
// timestamps como string ISO.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(1184, (v) => v.replace(" ", "T"));
pg.types.setTypeParser(1114, (v) => v.replace(" ", "T"));

const PORT = Number(process.env.MOCK_PORT ?? 54321);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://postgres@127.0.0.1:54329/p15" });
const STORAGE_DIR = process.env.STORAGE_DIR ?? fs.mkdtempSync("/tmp/p15-storage-");
const users = new Map(); // email -> { id, password }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function token(user) {
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", iat: now, exp: now + 3600, session_id: crypto.randomUUID() })}.sig`;
}
function decode(auth) {
  if (!auth?.startsWith("Bearer ")) return null;
  try {
    const p = JSON.parse(Buffer.from(auth.slice(7).split(".")[1], "base64url").toString());
    return p.role === "authenticated" && p.exp > Date.now() / 1000 ? p : null;
  } catch {
    return null;
  }
}
function userObj(u) {
  return { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: new Date().toISOString(), app_metadata: { provider: "email" }, user_metadata: u.meta ?? {}, created_at: u.created_at, updated_at: new Date().toISOString() };
}
function session(u) {
  return { access_token: token(u), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `${u.id}.${crypto.randomUUID()}`, user: userObj(u) };
}

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });

const IDENT = /^[a-z_][a-z0-9_]*$/;
const q = (id) => {
  if (!IDENT.test(id)) throw Object.assign(new Error(`invalid identifier ${id}`), { status: 400 });
  return `"${id}"`;
};

function buildWhere(params, values) {
  const parts = [];
  for (const [key, raw] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
    const col = q(key);
    const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is|like|ilike)\.(.*)$/s.exec(raw);
    if (!m) throw Object.assign(new Error(`unsupported filter ${key}=${raw}`), { status: 400 });
    const [, not, op, v] = m;
    let expr;
    if (op === "in") {
      const list = v.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, ""));
      values.push(list);
      expr = `${col}::text = any($${values.length}::text[])`;
    } else if (op === "is") {
      expr = `${col} is ${v === "null" ? "null" : v === "true" ? "true" : "false"}`;
    } else {
      values.push(v);
      const sym = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike" }[op];
      expr = `${col} ${sym} $${values.length}`;
    }
    parts.push(not ? `not (${expr})` : expr);
  }
  return parts.length ? ` where ${parts.join(" and ")}` : "";
}

async function withRole(claims, fn) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (claims) {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [claims.sub]);
    } else await client.query("set local role anon");
    const r = await fn(client);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

function pgError(res, e) {
  const status = e.status ?? (e.code === "42501" ? 403 : e.code === "23505" ? 409 : 400);
  send(res, status, { code: e.code ?? "PGRST000", message: e.message, details: e.detail ?? null, hint: e.hint ?? null });
}

async function rest(req, res, url, claims) {
  const table = url.pathname.replace("/rest/v1/", "");
  const t = `public.${q(table)}`;
  const params = [...url.searchParams.entries()];
  const prefer = req.headers["prefer"] ?? "";
  const wantObject = (req.headers["accept"] ?? "").includes("vnd.pgrst.object");
  const returning = prefer.includes("return=representation") ? " returning *" : "";
  const values = [];
  let sql;

  if (req.method === "GET" || req.method === "HEAD") {
    sql = `select * from ${t}${buildWhere(params, values)}`;
    const order = url.searchParams.get("order");
    if (order) {
      sql +=
        " order by " +
        order
          .split(",")
          .map((o) => {
            const [c, dir, nulls] = o.split(".");
            return `${q(c)} ${dir === "desc" ? "desc" : "asc"}${nulls ? ` ${nulls === "nullsfirst" ? "nulls first" : "nulls last"}` : ""}`;
          })
          .join(", ");
    }
    const range = /(\d+)-(\d+)/.exec(req.headers["range"] ?? "");
    const limit = url.searchParams.get("limit") ?? (range ? Number(range[2]) - Number(range[1]) + 1 : null);
    const offset = url.searchParams.get("offset") ?? (range ? range[1] : null);
    if (limit) sql += ` limit ${Number(limit)}`;
    if (offset) sql += ` offset ${Number(offset)}`;
  } else if (req.method === "POST") {
    const body = JSON.parse((await readBody(req)).toString() || "null");
    const rows = Array.isArray(body) ? body : [body];
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    values.push(JSON.stringify(rows));
    const colList = cols.map(q).join(", ");
    sql = `insert into ${t} (${colList}) select ${colList} from jsonb_populate_recordset(null::${t}, $1::jsonb)`;
    const onConflict = url.searchParams.get("on_conflict");
    if (prefer.includes("resolution=merge-duplicates") && onConflict) {
      const conf = onConflict.split(",").map(q);
      const upd = cols.filter((c) => !onConflict.split(",").includes(c));
      sql += ` on conflict (${conf.join(", ")}) do ${upd.length ? `update set ${upd.map((c) => `${q(c)} = excluded.${q(c)}`).join(", ")}` : "nothing"}`;
    }
    sql += returning;
  } else if (req.method === "PATCH") {
    const body = JSON.parse((await readBody(req)).toString() || "{}");
    const cols = Object.keys(body);
    values.push(JSON.stringify(body));
    sql = `update ${t} set (${cols.map(q).join(", ")}) = (select ${cols.map(q).join(", ")} from jsonb_populate_record(null::${t}, $1::jsonb))`;
    // ROW() exige 2+ colunas; para 1 coluna usa forma simples
    if (cols.length === 1) sql = `update ${t} set ${q(cols[0])} = (select ${q(cols[0])} from jsonb_populate_record(null::${t}, $1::jsonb))`;
    sql += buildWhere(params, values) + returning;
  } else if (req.method === "DELETE") {
    sql = `delete from ${t}${buildWhere(params, values)}${returning}`;
  } else return send(res, 405, { message: "method not allowed" });

  try {
    const r = await withRole(claims, (c) => c.query(sql, values));
    const rows = r.rows ?? [];
    if (wantObject) {
      if (rows.length !== 1) return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${rows.length} rows`, hint: null });
      return send(res, 200, rows[0]);
    }
    if (req.method !== "GET" && !returning) return send(res, req.method === "POST" ? 201 : 204);
    send(res, req.method === "POST" ? 201 : 200, rows, { "Content-Range": `0-${Math.max(rows.length - 1, 0)}/*` });
  } catch (e) {
    pgError(res, e);
  }
}

async function auth(req, res, url) {
  const p = url.pathname.replace("/auth/v1", "");
  const body = req.method === "GET" ? {} : JSON.parse((await readBody(req)).toString() || "{}");
  if (p === "/signup" && req.method === "POST") {
    const email = String(body.email ?? "").toLowerCase();
    if (users.has(email)) return send(res, 422, { code: "user_already_exists", msg: "User already registered", message: "User already registered" });
    if ((body.password ?? "").length < 6) return send(res, 422, { msg: "Password should be at least 6 characters" });
    const u = { id: crypto.randomUUID(), email, password: body.password, meta: body.data ?? {}, created_at: new Date().toISOString() };
    try {
      await pool.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [u.id, email, JSON.stringify(u.meta)]);
    } catch (e) {
      return send(res, 500, { msg: e.message });
    }
    users.set(email, u);
    return send(res, 200, session(u));
  }
  if (p === "/token") {
    if (url.searchParams.get("grant_type") === "password") {
      const u = users.get(String(body.email ?? "").toLowerCase());
      if (!u || u.password !== body.password) return send(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials", msg: "Invalid login credentials" });
      return send(res, 200, session(u));
    }
    if (url.searchParams.get("grant_type") === "refresh_token") {
      const id = String(body.refresh_token ?? "").split(".")[0];
      const u = [...users.values()].find((x) => x.id === id);
      if (!u) return send(res, 400, { error: "invalid_grant", msg: "Invalid Refresh Token" });
      return send(res, 200, session(u));
    }
  }
  const claims = decode(req.headers["authorization"]);
  if (p === "/user" && req.method === "GET") {
    const u = claims && [...users.values()].find((x) => x.id === claims.sub);
    return u ? send(res, 200, userObj(u)) : send(res, 401, { code: "bad_jwt", msg: "invalid JWT" });
  }
  if (p === "/user" && req.method === "PUT") {
    const u = claims && [...users.values()].find((x) => x.id === claims.sub);
    if (!u) return send(res, 401, { msg: "invalid JWT" });
    if (body.password) u.password = body.password;
    return send(res, 200, userObj(u));
  }
  if (p === "/logout") return send(res, 204);
  if (p === "/recover") return send(res, 200, {});
  send(res, 404, { msg: `mock: ${p} não implementado` });
}

async function storage(req, res, url) {
  const claims = decode(req.headers["authorization"]);
  const p = url.pathname.replace("/storage/v1", "");
  let m;
  if ((m = /^\/object\/sign\/([^/]+)\/(.+)$/.exec(p)) && req.method === "GET") {
    const file = path.join(STORAGE_DIR, m[1], decodeURIComponent(m[2]));
    if (!fs.existsSync(file) || url.searchParams.get("token") !== "ok") return send(res, 404, { message: "not found" });
    res.writeHead(200, { "Content-Type": "image/jpeg" });
    return fs.createReadStream(file).pipe(res);
  }
  if (!claims) return send(res, 401, { message: "unauthorized" });
  const own = (objPath) => objPath.split("/")[0] === claims.sub; // emula a política RLS do bucket
  if ((m = /^\/object\/sign\/([^/]+)$/.exec(p)) && req.method === "POST") {
    const body = JSON.parse((await readBody(req)).toString());
    return send(res, 200, body.paths.map((pp) => (own(pp) ? { path: pp, signedURL: `/object/sign/${m[1]}/${pp}?token=ok`, error: null } : { path: pp, signedURL: null, error: "not allowed" })));
  }
  if ((m = /^\/object\/list\/([^/]+)$/.exec(p)) && req.method === "POST") {
    const body = JSON.parse((await readBody(req)).toString());
    if (!own(`${body.prefix}/x`)) return send(res, 200, []);
    const dir = path.join(STORAGE_DIR, m[1], body.prefix);
    return send(res, 200, fs.existsSync(dir) ? fs.readdirSync(dir).map((name) => ({ name, id: name })) : []);
  }
  if ((m = /^\/object\/([^/]+)$/.exec(p)) && req.method === "DELETE") {
    const body = JSON.parse((await readBody(req)).toString());
    const removed = [];
    for (const pp of body.prefixes) {
      if (!own(pp)) continue;
      const f = path.join(STORAGE_DIR, m[1], pp);
      if (fs.existsSync(f)) {
        fs.unlinkSync(f);
        removed.push({ name: pp });
      }
    }
    return send(res, 200, removed);
  }
  if ((m = /^\/object\/([^/]+)\/(.+)$/.exec(p)) && (req.method === "POST" || req.method === "PUT")) {
    const objPath = decodeURIComponent(m[2]);
    if (!own(objPath)) return send(res, 403, { statusCode: "403", error: "Unauthorized", message: "new row violates row-level security policy" });
    const buf = await readBody(req);
    const file = path.join(STORAGE_DIR, m[1], objPath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    return send(res, 200, { Key: `${m[1]}/${objPath}`, Id: crypto.randomUUID() });
  }
  send(res, 404, { message: `mock storage: ${req.method} ${p}` });
}

http
  .createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD");
    res.setHeader("Access-Control-Expose-Headers", "Content-Range");
    if (req.method === "OPTIONS") return send(res, 204);
    const url = new URL(req.url, `http://localhost:${PORT}`);
    try {
      if (url.pathname.startsWith("/rest/v1/")) return await rest(req, res, url, decode(req.headers["authorization"]));
      if (url.pathname.startsWith("/auth/v1/")) return await auth(req, res, url);
      if (url.pathname.startsWith("/storage/v1/")) return await storage(req, res, url);
      send(res, 404, { message: "not found" });
    } catch (e) {
      send(res, e.status ?? 500, { message: e.message });
    }
  })
  .listen(PORT, () => console.log(`mock supabase on :${PORT}, storage at ${STORAGE_DIR}`));
