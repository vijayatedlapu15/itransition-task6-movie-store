
const { en, de } = require("@faker-js/faker");

const locales = {
  "en-US": {
    name: "English (USA)",
    fakerLocale: en,
  },
  "de-DE": {
    name: "German (Germany)",
    fakerLocale: de,
  },
};

module.exports = locales;
