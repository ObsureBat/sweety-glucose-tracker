const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const request = require("supertest");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const pool = require("../db");
const app = require("../app");
const seed = require("../seed");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = require("node:crypto").randomBytes(32).toString("hex");
const profile = { name: "Test", email: "test@example.com", password: "Test-only-345" };
const reading = { date: "2024-02-29", timeSlot: "After lunch", value: 125 };
const slots = ["Morning (fasting)", "After breakfast", "After lunch", "After dinner"];
let db;

before(async () => {
    db = await pool.connect();
    // Route all requests through one connection with only temporary tables visible.
    await db.query("SET search_path TO pg_temp");
    const schema = fs.readFileSync(path.join(__dirname, "../schema.sql"), "utf8");
    await db.query(schema.replaceAll("CREATE TABLE", "CREATE TEMP TABLE"));
    pool.query = db.query.bind(db);
});

beforeEach(async () => {
    await db.query("TRUNCATE pg_temp.readings, pg_temp.users RESTART IDENTITY");
    await db.query("INSERT INTO users(name,email,password_hash) VALUES ('A','a@example.com','unused'),('B','b@example.com','unused')");
});

after(async () => {
    if (db) db.release(true);
    await pool.end();
});

function as(userId = 1) {
    const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "5m" });
    return request.agent(app).set("Cookie", "token=" + token);
}

function add(changes = {}) {
    return as().post("/api/readings").send({ ...reading, ...changes }).expect(201);
}

test("registration hashes the password and rejects duplicate email", async () => {
    const register = () => request(app).post("/api/register").send(profile);
    const { body } = await register().expect(201);
    assert.deepEqual(Object.keys(body.user).sort(), ["email", "id", "name"]);
    const result = await db.query("SELECT password_hash FROM users WHERE email=$1", [profile.email]);
    assert.ok(await bcrypt.compare(profile.password, result.rows[0].password_hash));
    await register().expect(409);
});

for (const [field, value] of [["name"," "], ["email","invalid"], ["password","short"]]) {
    test("reject invalid " + field, async () => {
        await request(app).post("/api/register").send({ ...profile, [field]: value }).expect(400);
    });
}

test("sign in, restore session, reject wrong password and log out", async () => {
    const agent = request.agent(app);
    await agent.post("/api/register").send(profile).expect(201);
    await agent.post("/api/login").send({ ...profile, password: "wrong" }).expect(401);
    await agent.post("/api/login").send(profile).expect(200);
    const me = await agent.get("/api/me").expect(200);
    assert.equal(me.body.email, profile.email);
    await agent.post("/api/logout").expect(200);
    await agent.get("/api/me").expect(401);
});

for (const route of ["me","readings","reports"]) {
    test("requires login for " + route, async () => {
        await request(app).get("/api/" + route).expect(401);
        await request(app).get("/api/" + route).set("Cookie","token=invalid").expect(401);
    });
}

for (const value of [undefined,39,601,125.5,"120"]) {
    test("reject glucose " + JSON.stringify(value), async () => {
        await as().post("/api/readings").send({ ...reading, value }).expect(400);
        assert.deepEqual((await as().get("/api/readings")).body, []);
    });
}
for (const value of [40,600]) {
    test("accept boundary " + value, async () => {
        assert.equal((await add({ value })).body.value, value);
    });
}
for (const date of ["2999-01-01","2025-02-29","bad"]) {
    test("reject date " + date, async () => {
        await as().post("/api/readings").send({ ...reading, date }).expect(400);
        await as().get("/api/reports").query({ date }).expect(400);
    });
}
test("reject unknown slot", async () => {
    await as().post("/api/readings").send({ ...reading, timeSlot: "Snack" }).expect(400);
});
test("duplicate and full day", async () => {
    await add();
    await as().post("/api/readings").send(reading).expect(409);
    for (const i of [3,1,0]) await add({ timeSlot: slots[i] });
    const result = await as().post("/api/readings").send(reading).expect(409);
    assert.match(result.body.message, /4 readings/);
    assert.deepEqual((await as().get("/api/readings")).body.map(r => r.timeSlot), slots);
});
test("edit, reject occupied slot, delete and reuse", async () => {
    const url = "/api/readings/" + (await add()).body.id;
    await add({ timeSlot: slots[0] });
    await as().put(url).send({ ...reading, timeSlot: slots[0] }).expect(409);
    const edited = await as().put(url).send({ ...reading, value: 145 }).expect(200);
    assert.equal(edited.body.value, 145);
    await as().delete(url).expect(200);
    await as().delete(url).expect(404);
    await add();
});
test("second account cannot read, alter or delete another account's records", async () => {
    const url = "/api/readings/" + (await add({userId: 2})).body.id;
    assert.deepEqual((await as(2).get("/api/readings")).body, []);
    await as(2).put(url).send(reading).expect(404);
    await as(2).delete(url).expect(404);
    assert.equal((await as(2).get("/api/reports?date=2024-02-29")).body.daily.count, 0);
});

async function report(date) {
    return (await as().get("/api/reports").query({ date }).expect(200)).body;
}
test("empty reports", async () => {
    const data = await report(reading.date);
    assert.deepEqual(data.daily, { highest:null, lowest:null, average:null, count:0, readings:[] });
    assert.deepEqual(data.monthly.trend, []);
});
test("daily and weighted monthly averages, leap day and range cutoff", async () => {
    await add({ date: "2024-02-01", value: 100 });
    await add({ value: 110 });
    await add({ timeSlot: slots[0], value: 140 });
    const data = await report("2024-03-01");
    assert.equal(data.monthly.average, 116.7);
    assert.equal(data.monthly.trend.length, 2);
    assert.equal(data.monthly.highest, 140);
    assert.equal(data.monthly.lowest, 100);
    assert.equal((await report("2024-02-28")).monthToDate.count, 1);
    assert.equal((await report(reading.date)).daily.average, 125);
});
test("January includes previous December", async () => {
    await add({ date: "2023-12-31" });
    assert.equal((await report("2024-01-01")).monthly.count, 1);
});
for (const q of ["page=0","limit=101","page=1.1","sort=other","timeSlot=X","from=2024-02-02&to=2024-01-01"]) {
    test("reject " + q, async () => { await as().get("/api/readings?" + q).expect(400); });
}
for (const [sort, first] of [["highest",150],["lowest",125],["newest",125],["oldest",150]]) {
    test("filtered pagination " + sort, async () => {
        await add();
        await add({ date:"2024-02-01", value:150 });
        await add({ timeSlot:slots[0] });
        const url = "/api/readings?limit=1&timeSlot=After%20lunch&sort=" + sort;
        const a = await as().get(url).expect(200);
        const b = await as().get(url + "&page=2").expect(200);
        assert.equal(a.body.pagination.totalPages, 2);
        assert.equal(a.body.readings[0].value, first);
        assert.notEqual(a.body.readings[0].id, b.body.readings[0].id);
    });
}
test("demo seed repeats safely and leaves other users untouched", async () => {
    await add();
    const first = await seed(db);
    assert.ok(first.inserted >= 280 && first.inserted <= 330);
    assert.equal((await seed(db)).inserted, 0);
    assert.equal((await as().get("/api/readings")).body.length, 1);
});
