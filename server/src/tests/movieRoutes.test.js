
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

test("Whitespace-only seed returns 400", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({ seed: "      " });

  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});

test("Unsupported region returns 400", async () => {
  const response = await request(app)
    .get("/api/movies")
    .query({ region: "fr-FR" });

  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
});

test("Pagination returns sequential deterministic pages", async () => {
  const page1 = await request(app)
    .get("/api/movies")
    .query({ seed: "my-secret-seed", region: "en-US", page: 1, limit: 5 });
  const page2 = await request(app)
    .get("/api/movies")
    .query({ seed: "my-secret-seed", region: "en-US", page: 2, limit: 5 });

  assert.equal(page1.status, 200);
  assert.equal(page2.status, 200);
  assert.deepStrictEqual(
    page1.body.movies.map((m) => m.index),
    [1, 2, 3, 4, 5]
  );
  assert.deepStrictEqual(
    page2.body.movies.map((m) => m.index),
    [6, 7, 8, 9, 10]
  );
});

test("Empty-string numeric query params return 400", async () => {
  const likesRes = await request(app)
    .get("/api/movies")
    .query({ likes: "" });
  const reviewsRes = await request(app)
    .get("/api/movies")
    .query({ reviews: "" });
  const pageRes = await request(app)
    .get("/api/movies")
    .query({ page: "" });

  assert.equal(likesRes.status, 400);
  assert.equal(reviewsRes.status, 400);
  assert.equal(pageRes.status, 400);
});

test("Changing likes or reviews keeps unrelated fields identical via API", async () => {
  const base = await request(app)
    .get("/api/movies")
    .query({ seed: "my-secret-seed", region: "en-US", page: 1, limit: 3, likes: 2, reviews: 2 });
  const changedLikes = await request(app)
    .get("/api/movies")
    .query({ seed: "my-secret-seed", region: "en-US", page: 1, limit: 3, likes: 9, reviews: 2 });
  const changedReviews = await request(app)
    .get("/api/movies")
    .query({ seed: "my-secret-seed", region: "en-US", page: 1, limit: 3, likes: 2, reviews: 9 });

  for (let i = 0; i < 3; i++) {
    assert.equal(base.body.movies[i].title, changedLikes.body.movies[i].title);
    assert.deepStrictEqual(base.body.movies[i].trailer, changedLikes.body.movies[i].trailer);
    assert.deepStrictEqual(base.body.movies[i].reviewList, changedLikes.body.movies[i].reviewList);

    assert.equal(base.body.movies[i].title, changedReviews.body.movies[i].title);
    assert.deepStrictEqual(base.body.movies[i].trailer, changedReviews.body.movies[i].trailer);
    assert.equal(base.body.movies[i].likes, changedReviews.body.movies[i].likes);
  }
});
