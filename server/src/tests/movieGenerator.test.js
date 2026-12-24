
const test = require("node:test");
const assert = require("node:assert/strict");

const { generateMovie } = require("../services/movieGenerator");

const seed = "my-secret-seed";
const region = "en-US";

test("Same seed and index generate identical movies", () => {
  const first = generateMovie(seed, region, 1, {
    likes: 3.7,
    reviews: 2.5,
  });

  const second = generateMovie(seed, region, 1, {
    likes: 3.7,
    reviews: 2.5,
  });

  assert.deepStrictEqual(first, second);
});

test("Changing likes does not change core movie data", () => {
  const first = generateMovie(seed, region, 1, {
    likes: 2,
    reviews: 3,
  });

  const second = generateMovie(seed, region, 1, {
    likes: 8,
    reviews: 3,
  });

  assert.equal(first.likes, 2);
  assert.equal(second.likes, 8);

  assert.equal(first.title, second.title);
  assert.deepStrictEqual(first.actors, second.actors);
  assert.equal(first.year, second.year);
  assert.equal(first.genre, second.genre);
  assert.deepStrictEqual(first.trailer, second.trailer);
  assert.deepStrictEqual(first.reviewList, second.reviewList);
});

test("Changing reviews does not change core movie data", () => {
  const first = generateMovie(seed, region, 1, {
    likes: 3,
    reviews: 2,
  });

  const second = generateMovie(seed, region, 1, {
    likes: 3,
    reviews: 8,
  });

  assert.equal(first.reviews, 2);
  assert.equal(second.reviews, 8);

  assert.equal(first.title, second.title);
  assert.deepStrictEqual(first.actors, second.actors);
  assert.equal(first.year, second.year);
  assert.equal(first.genre, second.genre);
  assert.deepStrictEqual(first.trailer, second.trailer);
});

test("Different indexes generate different movie IDs", () => {
  const first = generateMovie(seed, region, 1);
  const second = generateMovie(seed, region, 2);

  assert.notEqual(first.id, second.id);
  assert.notEqual(first.index, second.index);
});

test("Likes and reviews stay within the expected fractional bounds", () => {
  for (let index = 1; index <= 100; index++) {
    const movie = generateMovie(seed, region, index, {
      likes: 3.7,
      reviews: 2.5,
    });

    assert.ok(movie.likes === 3 || movie.likes === 4);
    assert.ok(movie.reviews === 2 || movie.reviews === 3);
  }
});

test("Zero likes and reviews generate zero counts", () => {
  const movie = generateMovie(seed, region, 1, {
    likes: 0,
    reviews: 0,
  });

  assert.equal(movie.likes, 0);
  assert.equal(movie.reviews, 0);
  assert.equal(movie.reviewList.length, 0);
});

test("Maximum likes and reviews generate exactly ten", () => {
  const movie = generateMovie(seed, region, 1, {
    likes: 10,
    reviews: 10,
  });

  assert.equal(movie.likes, 10);
  assert.equal(movie.reviews, 10);
  assert.equal(movie.reviewList.length, 10);
});
