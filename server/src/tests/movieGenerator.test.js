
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

test("Changing reviews does not change likes", () => {
  const first = generateMovie(seed, region, 1, {
    likes: 3.7,
    reviews: 1,
  });

  const second = generateMovie(seed, region, 1, {
    likes: 3.7,
    reviews: 9,
  });

  assert.equal(first.likes, second.likes);
});

test("Different seeds produce different movie and trailer data", () => {
  const first = generateMovie("seed-one-123456", region, 1);
  const second = generateMovie("seed-two-654321", region, 1);

  assert.notDeepStrictEqual(first.trailer, second.trailer);
  assert.ok(
    first.title !== second.title ||
      first.year !== second.year ||
      JSON.stringify(first.actors) !== JSON.stringify(second.actors)
  );
});

test("Trailer configuration stays within valid bounds and uses unique clips", () => {
  for (let index = 1; index <= 20; index++) {
    const movie = generateMovie(seed, region, index);
    const { trailer } = movie;

    assert.ok(trailer.duration >= 5 && trailer.duration <= 10);
    assert.ok(trailer.segments.length >= 2 && trailer.segments.length <= 3);

    const uniqueClips = new Set(trailer.segments.map((s) => s.clip));
    assert.equal(uniqueClips.size, trailer.segments.length);

    const sum = trailer.segments.reduce((acc, s) => acc + s.duration, 0);
    assert.ok(Math.abs(sum - trailer.duration) < 0.01);
  }
});

test("Different regions produce distinct localized content and trailers", () => {
  const enMovie = generateMovie(seed, "en-US", 1, { likes: 2, reviews: 2 });
  const deMovie = generateMovie(seed, "de-DE", 1, { likes: 2, reviews: 2 });

  assert.notEqual(enMovie.title, deMovie.title);
  assert.notDeepStrictEqual(enMovie.actors, deMovie.actors);
  assert.notEqual(enMovie.reviewList[0].text, deMovie.reviewList[0].text);
  assert.notDeepStrictEqual(enMovie.trailer, deMovie.trailer);
});

test("Fractional likes follow expected probability trend", () => {
  let fours = 0;
  const total = 200;

  for (let index = 1; index <= total; index++) {
    const movie = generateMovie(seed, region, index, { likes: 3.7, reviews: 0 });
    assert.ok(movie.likes === 3 || movie.likes === 4);
    if (movie.likes === 4) fours++;
  }

  assert.ok(fours > 110 && fours < 170, `Expected ~140 fours, got ${fours}`);
});
