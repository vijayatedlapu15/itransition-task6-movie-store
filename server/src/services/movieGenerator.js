
const { Faker } = require("@faker-js/faker");
const seedrandom = require("seedrandom");

const locales = require("../config/locales");
const genres = require("../data/genres.json");
const movieTitles = require("../data/movieTitles.json");
const reviewTexts = require("../data/reviewTexts.json");
const { generateTrailer } = require("./trailerGenerator");

function createRandom(seed, region, index, type) {
  return seedrandom(`${seed}:${region}:${index}:${type}`);
}

function generateCount(seed, region, index, type, amount) {
  const random = createRandom(seed, region, index, type);
  const whole = Math.floor(amount);
  const fraction = amount - whole;

  return whole + (random() < fraction ? 1 : 0);
}

function generateMovie(seed, region, index, options = {}) {
  if (!Number.isInteger(index) || index < 1) {
    throw new Error("Movie index must be a positive integer");
  }

  const localeConfig = locales[region];
  const titleConfig = movieTitles[region];
  const reviewConfig = reviewTexts[region];

  if (!localeConfig || !genres[region] || !titleConfig || !reviewConfig) {
    throw new Error(`Unsupported region: ${region}`);
  }

  const likes = Number(options.likes ?? 0);
  const reviewAmount = Number(options.reviews ?? 0);

  if (
    !Number.isFinite(likes) || likes < 0 || likes > 10 ||
    !Number.isFinite(reviewAmount) || reviewAmount < 0 || reviewAmount > 10
  ) {
    throw new Error("Likes and reviews must be between 0 and 10");
  }

  // Core movie data
  const faker = new Faker({
    locale: [localeConfig.fakerLocale],
  });

  const movieRandom = createRandom(seed, region, index, "movie");
  faker.seed(Math.floor(movieRandom() * 0x100000000));

  // Movie title
  const titleRandom = createRandom(seed, region, index, "title");

  const pickTitle = (items) =>
    items[Math.floor(titleRandom() * items.length)];

  const template = pickTitle(titleConfig.templates);

  const title = template.replace(/\{(\w+)\}/g, (_, key) => {
    const dataKey = {
      noun: "nouns",
      place: "places",
      pluralNoun: "pluralNouns",
      adjective: "adjectives",
    }[key] || key;

    const values = titleConfig[dataKey];

    if (!values || values.length === 0) {
      throw new Error(`Missing title data: ${dataKey} (${region})`);
    }

    return pickTitle(values);
  });

  // Genre
  const genreRandom = createRandom(seed, region, index, "genre");
  const genreIndex = Math.floor(genreRandom() * genres[region].length);

  // Likes
  const likeCount = generateCount(
    seed, region, index, "likes", likes
  );

  // Reviews
  const reviewCount = generateCount(
    seed, region, index, "reviews", reviewAmount
  );

  const generatedReviews = Array.from(
    { length: reviewCount },
    (_, reviewIndex) => {
      const reviewRandom = createRandom(
        seed, region, index, `review:${reviewIndex}`
      );

      const reviewFaker = new Faker({
        locale: [localeConfig.fakerLocale],
      });

      reviewFaker.seed(
        Math.floor(reviewRandom() * 0x100000000)
      );

      const pickReview = (items) =>
        items[Math.floor(reviewRandom() * items.length)];

      const reviewTemplate = pickReview(reviewConfig.templates);

      const text = reviewTemplate.replace(
        /\{(\w+)\}/g,
        (_, key) => {
          const dataKey = {
            adjective: "adjectives",
            noun: "nouns",
          }[key] || key;

          const values = reviewConfig[dataKey];

          if (!values || values.length === 0) {
            throw new Error(
              `Missing review data: ${dataKey} (${region})`
            );
          }

          return pickReview(values);
        }
      );

      return {
        id: `${region}-${index}-review-${reviewIndex + 1}`,
        author: reviewFaker.person.fullName(),
        rating: Math.floor(reviewRandom() * 5) + 1,
        text,
      };
    }
  );

  // Deterministic trailer configuration
  const trailer = generateTrailer(seed, region, index, title);

  return {
    id: `${region}-${index}`,
    index,
    title,
    actors: [
      faker.person.fullName(),
      faker.person.fullName(),
      faker.person.fullName(),
    ],
    year: faker.number.int({ min: 1970, max: 2026 }),
    genre: genres[region][genreIndex],
    likes: likeCount,
    reviews: reviewCount,
    reviewList: generatedReviews,
    trailer,
  };
}

module.exports = { generateMovie };
