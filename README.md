# Movie Store – Itransition Task 6

A movie store single-page application built with React, Vite, Node.js, and Express. It generates deterministic movie data based on a custom seed and supports multiple locales, configurable likes and reviews, pagination, gallery browsing, and animated movie trailers.

## Features

- Deterministic movie generation using a custom seed.
- Random seed generation.
- English (USA) and German (Germany) localization.
- Configurable likes and reviews with fractional values.
- Table view with pagination.
- Gallery view with infinite scrolling.
- Expandable movie details.
- Generated animated trailers with play/pause controls.
- Responsive interface.
- Backend API with input validation.
- Automated frontend and backend tests.

## Tech Stack

**Frontend**
- React
- Vite
- JavaScript
- CSS
- GSAP
- React Intersection Observer

**Backend**
- Node.js
- Express
- Faker
- Seedrandom

**Testing**
- Vitest
- React Testing Library
- Node.js Test Runner
- Supertest

## Project Structure

```text
itransition-task6-movie-store/
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── test/
│       ├── App.jsx
│       ├── App.css
│       └── main.jsx
├── server/
│   └── src/
│       ├── config/
│       ├── data/
│       ├── routes/
│       ├── services/
│       ├── tests/
│       └── server.js
└── README.md
```

## Getting Started

### Prerequisites

- Node.js
- npm

### Backend Setup

```bash
cd server
npm install
npm start
```

The backend server runs at:

`http://localhost:5000`

### Frontend Setup

Open another terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Testing

### Frontend

```bash
cd client
npm test -- --run
```

### Backend

```bash
cd server
npm test
```

## Build

```bash
cd client
npm run build
```

## Author

**Vijaya Tedlapu**

GitHub: [@vijayatedlapu15](https://github.com/vijayatedlapu15)