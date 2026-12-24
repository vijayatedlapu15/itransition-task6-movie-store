
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../server");

test("Health endpoint returns successful response", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
});

test("Movies endpoint returns movie data", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({
      seed: "my-secret-seed",
      region: "en-US",
      page: 1,
      limit: 5,
    });

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.movies.length, 5);
});

test("Same seed returns identical movie data", async () => {
  const query = {
    seed: "my-secret-seed",
    region: "en-US",
    page: 1,
    limit: 5,
  };

  const first = await request(app).get("/api/movies").query(query);
  const second = await request(app).get("/api/movies").query(query);

  assert.deepStrictEqual(first.body.movies, second.body.movies);
});

test("Invalid short seed returns 400", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({ seed: "abc" });

  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});

test("Invalid page returns 400", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({ page: 0 });

  assert.equal(response.status, 400);
});

test("Invalid limit returns 400", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({ limit: 101 });

  assert.equal(response.status, 400);
});

test("Likes and reviews outside 0-10 return 400", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({
      likes: 11,
      reviews: 5,
    });

  assert.equal(response.status, 400);
});

test("Random seed endpoint generates a valid random seed", async () => {
  const response = await request(app).get("/api/movies/random-seed");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.seed.length, 32);
});

test("German region returns localized movie data", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({
      seed: "my-secret-seed",
      region: "de-DE",
      limit: 5,
    });

  assert.equal(response.status, 200);
  assert.equal(response.body.region, "de-DE");
  assert.equal(response.body.movies.length, 5);
});
