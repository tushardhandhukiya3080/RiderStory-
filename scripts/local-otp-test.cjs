// Exercise the real OTP logic against disposable Postgres tables and a mocked SMTP boundary.
const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { PGlite } = require("@electric-sql/pglite"),
  crypto = require("node:crypto");
const db = new PGlite(),
  secret = crypto.randomBytes(32);
class Refusal extends Error {}
let pin,
  fail = true;
const deps = {
  "./firebase": { active: () => false },
  "./google-mail.mjs": {},
  "./gmail.mjs": {
    gmail: async (env, mail) => {
      if (fail) return { ok: false, reason: "authentication" };
      pin = mail.code;
      return { ok: true, accepted: true };
    },
  },
  "./db": {
    root: process.cwd(),
    env: { EMAIL_PROVIDER: "gmail" },
    local: true,
    Refusal,
    requireOK: (ok, msg) => {
      if (!ok) throw new Refusal(msg);
    },
    tx: (f) =>
      db.transaction((t) => f(async (s, p) => (await t.query(s, p)).rows)),
    nonce: () => crypto.randomBytes(32).toString("hex"),
    limit: async () => {},
    issue: async () => () => {},
    audit: async () => {},
    sign: (s) => crypto.createHmac("sha256", secret).update(s).digest("hex"),
  },
  "../data": { cities: ["Ahmedabad"] },
};
function load(name) {
  const out = {};
  new Function(
    "require",
    "exports",
    ts.transpileModule(fs.readFileSync("app/server/" + name + ".ts", "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    }).outputText,
  )((k) => deps[k] || require(k), out);
  return out;
}
deps["./delivery"] = load("delivery");
deps["./password"] = load("password");
const { authenticate } = load("identity");
(async () => {
  await db.exec(
    "create table challenges(id text,mobile text,created timestamptz,expires timestamptz,digest text,tries int default 0)",
  );
  const request = { channel: "email", email: "expiry@example.test" };
  async function send() {
    const token = await authenticate("code", request);
    return { ...request, ...token, code: pin };
  }
  await assert.rejects(send(), /Unable to send/);
  assert.equal((await db.query("select * from challenges")).rows.length, 0);
  fail = false;
  const first = await send();
  await assert.rejects(send(), /recently sent/);
  await db.exec("update challenges set created=now()-interval '61 seconds'");
  const next = await send();
  assert.notEqual(first.challenge, next.challenge);
  await assert.rejects(authenticate("verify", first), /expired/);
  await db.exec("update challenges set expires=now()-interval '1 second'");
  await assert.rejects(authenticate("verify", next), /expired/);
  await db.exec(
    "delete from challenges;create table customers(id text,email text,email_verified boolean,status text,last_login timestamptz);insert into customers values('1','expiry@example.test',true,'Active',now())",
  );
  const last = await send();
  await assert.rejects(
    authenticate("verify", {
      ...last,
      code: String((Number(last.code) + 1) % 1000000).padStart(6, "0"),
    }),
    /incorrect/,
  );
  assert((await authenticate("verify", last)).ok);
  await assert.rejects(authenticate("verify", last), /expired/);
  console.log(
    "PASS mocked SMTP rejection, retry, resend, replacement, expiry, invalid code, verified login and replay rejection",
  );
  // Regression: the configured staff email can also have a customer profile.
  const issued=[];
  const mock = deps["./db"];
  Object.assign(mock.env,{ADMIN_EMAIL:request.email, BOOTSTRAP_OWNER:"1",FIREBASE_PROJECT_ID:"riderstory",FIREBASE_MANAGED:"1",NEXT_PUBLIC_FIREBASE_APP_ID:"1:209208812527:web:7abe66aa038a23f3870c1a"});
  mock.issue=async (_,customer,staff)=>()=>issued.push({customer,role:staff?.role||"customer"});
  await db.exec("alter table customers add column firebase_uid text, add column name text");
  const user={uid:"test-staff",email:request.email,emailVerified:true,customClaims:{riderRole:"super_admin"}};
  deps["firebase-admin/app"]={getApps:()=>[{name:"riderstory"}]};
  deps["firebase-admin/auth"]={getAuth:()=>({
    getUserByEmail:async()=>user,getUser:async()=>user,
    verifyIdToken:async()=>({uid:user.uid,email:user.email,email_verified:true,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:"google.com"}})
  })};
  deps["./identity"]={};
  Object.assign(deps["./firebase"],load("firebase"));
  const publicCode=await send();
  const result=await authenticate("verify",{...publicCode,role:"super_admin",redirectTo:"/admin/"});
  assert(result.ok && !result.staffSession && !result.customToken);
  assert.deepEqual(issued,[{customer:"1",role:"customer"}]);
  const staff={...request,token:"x".repeat(120)};
  const challenge=await authenticate("staffCode",staff);
  const data={...staff,...challenge,code:pin};
  await assert.rejects(authenticate("verify",data),/incorrect/);
  await authenticate("staffVerify",data);
  assert.deepEqual(issued[1],{customer:null,role:"super_admin"});
  user.customClaims={riderRole:"customer"};
  await assert.rejects(authenticate("staffCode",staff),Refusal);
  console.log("PASS same email, customer role on public OTP, distinct staff challenge and revoked role denial (mock Firebase)");
})().finally(() => db.close());
