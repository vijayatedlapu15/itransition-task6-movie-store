
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { useInView } from "react-intersection-observer";
import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/movies";
const PAGE_SIZE = 10;


function TrailerPlayer({ movie }) {
  const stageRef = useRef(null);
  const titleRef = useRef(null);
  const particleRefs = useRef([]);
  const timelineRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  const trailer = movie.trailer;

  const particles = useMemo(() => {
    let initialHash = 0;

    for (const char of trailer.id) {
      initialHash = (initialHash * 31 + char.charCodeAt(0)) >>> 0;
    }

    return Array.from({ length: trailer.particleCount }, (_, index) => {
      const hash =
        (initialHash + Math.imul(index + 1, 1664525) + 1013904223) >>> 0;

      return {
        id: index,
        left: hash % 100,
        top: (hash >>> 8) % 100,
        size: 3 + ((hash >>> 16) % 8),
      };
    });
  }, [trailer.id, trailer.particleCount]);

  useEffect(() => {
    if (!stageRef.current || !titleRef.current) return;

    particleRefs.current = [];

    const timeline = gsap.timeline({
      paused: true,
      onComplete: () => setPlaying(false),
    });

    const animationSettings = {
      "zoom-in": {
        from: { scale: trailer.zoom, autoAlpha: 0 },
        to: { scale: 1, autoAlpha: 1 },
        ease: "power3.out",
      },
      "zoom-out": {
        from: { scale: 0.3, autoAlpha: 0 },
        to: { scale: 1, autoAlpha: 1 },
        ease: "power3.out",
      },
      "slide-left": {
        from: { x: 450, autoAlpha: 0 },
        to: { x: 0, autoAlpha: 1 },
        ease: "power3.out",
      },
      "slide-right": {
        from: { x: -450, autoAlpha: 0 },
        to: { x: 0, autoAlpha: 1 },
        ease: "power3.out",
      },
      rotate: {
        from: {
          rotation: trailer.rotation * 2 || 30,
          scale: 0.5,
          autoAlpha: 0,
        },
        to: { rotation: 0, scale: 1, autoAlpha: 1 },
        ease: "back.out(1.7)",
      },
      fade: {
        from: { autoAlpha: 0 },
        to: { autoAlpha: 1 },
        ease: "power2.out",
      },
      glitch: {
        from: { x: 25, skewX: 15, autoAlpha: 0 },
        to: { x: 0, skewX: 0, autoAlpha: 1 },
        ease: "steps(5)",
      },
    };

    const selectedAnimation =
      animationSettings[trailer.animation] || animationSettings.fade;

    // Stage transition
    if (trailer.transition === "wipe") {
      timeline.fromTo(
        stageRef.current,
        {
          filter: "brightness(0.25)",
          clipPath: "inset(0 100% 0 0)",
        },
        {
          filter: "brightness(1)",
          clipPath: "inset(0 0% 0 0)",
          duration: 0.8,
          ease: "power2.inOut",
        }
      );
    } else if (trailer.transition === "flash") {
      timeline.fromTo(
        stageRef.current,
        { filter: "brightness(2.5)" },
        { filter: "brightness(1)", duration: 0.8 }
      );
    } else if (trailer.transition === "zoom") {
      timeline.fromTo(
        stageRef.current,
        { scale: 1.2, filter: "brightness(0.3)" },
        {
          scale: 1,
          filter: "brightness(1)",
          duration: 0.8,
          ease: "power2.out",
        }
      );
    } else {
      timeline.fromTo(
        stageRef.current,
        { filter: "brightness(0.25)" },
        { filter: "brightness(1)", duration: 0.8 }
      );
    }

    // Different title animation for every generated trailer
    timeline.fromTo(
      titleRef.current,
      selectedAnimation.from,
      {
        ...selectedAnimation.to,
        duration: 1.4 / trailer.speed,
        ease: selectedAnimation.ease,
      },
      trailer.titleDelay
    );

    // Animated particles
    timeline.fromTo(
      particleRefs.current,
      { y: 90, autoAlpha: 0, scale: 0.2 },
      {
        y: -100,
        autoAlpha: 0.8,
        scale: 1,
        duration: 2.5 / trailer.speed,
        stagger: 0.07,
        ease: "power2.out",
      },
      0.5
    );

    // Title highlight
    timeline.to(
      titleRef.current,
      {
        scale: 1.08,
        duration: 1.2 / trailer.speed,
        yoyo: true,
        repeat: 1,
        ease: "sine.inOut",
      },
      3.8
    );

    // Trailer ending
    timeline.to(
      titleRef.current,
      { autoAlpha: 0, duration: 0.7 },
      6.8
    );

    timeline.to(
      stageRef.current,
      { filter: "brightness(0.15)", duration: 0.7 },
      7.1
    );

    timelineRef.current = timeline;

    return () => {
      timeline.kill();
      timelineRef.current = null;
    };
  }, [trailer]);

  function playTrailer() {
    const timeline = timelineRef.current;

    if (!timeline) return;

    if (timeline.progress() >= 1) {
      timeline.restart();
    } else {
      timeline.play();
    }

    setPlaying(true);
  }

  function pauseTrailer() {
    const timeline = timelineRef.current;

    if (!timeline) return;

    timeline.pause();
    setPlaying(false);
  }

  return (
    <div className="trailer-container">
      <div
        className={`trailer-stage style-${trailer.style}`}
        ref={stageRef}
        style={{
          background: `linear-gradient(135deg, ${trailer.palette.join(", ")})`,
        }}
      >
        {particles.map((particle, index) => (
          <span
            key={particle.id}
            ref={(element) => {
              particleRefs.current[index] = element;
            }}
            className="trailer-particle"
            style={{
              left: `${particle.left}%`,
              top: `${particle.top}%`,
              width: particle.size,
              height: particle.size,
            }}
          />
        ))}

        <div className="trailer-title" ref={titleRef}>
          {trailer.transition === "flash" && (
            <span className="trailer-eyebrow">
              A CINEMATIC EXPERIENCE
            </span>
          )}

          <h2>{movie.title}</h2>
          <span className="trailer-subtitle">COMING SOON</span>
        </div>

        <span className="trailer-duration">00:08</span>
      </div>

      <div className="trailer-controls">
        <span>Generated cinematic trailer · 8 seconds</span>

        {!playing ? (
          <button className="play-button" onClick={playTrailer}>
            ▶ Play trailer
          </button>
        ) : (
          <button className="play-button" onClick={pauseTrailer}>
            Ⅱ Pause
          </button>
        )}
      </div>
    </div>
  );
}


function MovieDetails({ movie }) {
  return (
    <div className="movie-details">
      <div className="detail-stats">
        <div>
          <span className="detail-label">Likes</span>
          <strong>♥ {movie.likes}</strong>
        </div>

        <div>
          <span className="detail-label">Reviews</span>
          <strong>✎ {movie.reviews}</strong>
        </div>
      </div>

      <TrailerPlayer movie={movie} />

      <section className="review-section">
        <h3>Movie reviews</h3>

        {movie.reviewList.length === 0 ? (
          <p className="empty-reviews">
            No reviews generated for this movie.
          </p>
        ) : (
          movie.reviewList.map((review) => (
            <article className="review-item" key={review.id}>
              <div className="review-heading">
                <strong>{review.author}</strong>
                <span>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </span>
              </div>

              <p>{review.text}</p>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

function App() {
  const [region, setRegion] = useState("en-US");
  const [seed, setSeed] = useState("my-secret-seed");
  const [likes, setLikes] = useState(3.7);
  const [reviews, setReviews] = useState(2.5);

  const [view, setView] = useState("table");
  const [page, setPage] = useState(1);
  const [movies, setMovies] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);

  const loadingRef = useRef(false);

  const { ref: bottomRef } = useInView({
    threshold: 0.1,
    onChange: (visible) => {
      if (
        visible &&
        view === "gallery" &&
        !loadingRef.current &&
        movies.length > 0 &&
        hasMore &&
        !error
      ) {
        loadingRef.current = true;
        setPage((current) => current + 1);
      }
    },
  });

  function resetResults() {
    setPage(1);
    setMovies([]);
    setExpanded({});
    setHasMore(true);
    setError("");
    loadingRef.current = false;
  }

  useEffect(() => {
    let cancelled = false;

    const timer = setTimeout(async () => {
      setLoading(true);
      loadingRef.current = true;

      try {
        const params = new URLSearchParams({
          seed,
          region,
          page: String(page),
          limit: String(PAGE_SIZE),
          likes: String(likes),
          reviews: String(reviews),
        });

        const response = await fetch(`${API_URL}?${params}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load movies");
        }

        if (cancelled) return;

        setMovies((previous) => {
          if (page === 1 || view === "table") {
            return result.movies;
          }

          const existingIds = new Set(
            previous.map((movie) => movie.id)
          );

          return [
            ...previous,
            ...result.movies.filter(
              (movie) => !existingIds.has(movie.id)
            ),
          ];
        });

        setHasMore(result.movies.length === PAGE_SIZE);
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err.message);

          if (page === 1) {
            setMovies([]);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          loadingRef.current = false;
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [seed, region, likes, reviews, page, view]);

  useEffect(() => {
    if (view === "gallery") {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  }, [seed, region, likes, reviews, view]);

  async function generateRandomSeed() {
    try {
      const response = await fetch(`${API_URL}/random-seed`);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error("Could not generate a random seed");
      }

      setSeed(result.seed);
      resetResults();
    } catch (err) {
      setError(err.message);
    }
  }

  function changeView(nextView) {
    if (nextView === view) return;

    setView(nextView);
    resetResults();
  }

  function toggleExpanded(id) {
    setExpanded((previous) => ({
      ...previous,
      [id]: !previous[id],
    }));
  }

  return (
    <main className="app-shell">
      <header className="hero">
        <div className="hero-content">
          <span className="hero-label">
            CINEMA · DISCOVER · EXPERIENCE
          </span>

          <h1>Movie Store</h1>

          <p>
            Explore a universe of movies, stories and cinematic experiences.
          </p>
        </div>
      </header>

      <section className="toolbar">
        <div className="control-group seed-control">
          <label htmlFor="seed">Custom seed</label>

          <div className="seed-input-row">
            <input
              id="seed"
              value={seed}
              onChange={(event) => {
                setSeed(event.target.value);
                resetResults();
              }}
              placeholder="Enter a seed"
            />

            <button
              className="secondary-button"
              onClick={generateRandomSeed}
              type="button"
            >
              Random
            </button>
          </div>
        </div>

        <div className="control-group">
          <label htmlFor="region">Region</label>

          <select
            id="region"
            value={region}
            onChange={(event) => {
              setRegion(event.target.value);
              resetResults();
            }}
          >
            <option value="en-US">English (USA)</option>
            <option value="de-DE">German (Germany)</option>
          </select>
        </div>

        <div className="control-group slider-control">
          <label htmlFor="likes">
            Likes <strong>{likes.toFixed(1)}</strong>
          </label>

          <input
            id="likes"
            type="range"
            min="0"
            max="10"
            step="0.1"
            value={likes}
            onChange={(event) => {
              setLikes(Number(event.target.value));
              resetResults();
            }}
          />
        </div>

        <div className="control-group slider-control">
          <label htmlFor="reviews">
            Reviews <strong>{reviews.toFixed(1)}</strong>
          </label>

          <input
            id="reviews"
            type="range"
            min="0"
            max="10"
            step="0.1"
            value={reviews}
            onChange={(event) => {
              setReviews(Number(event.target.value));
              resetResults();
            }}
          />
        </div>
      </section>

      <section className="library-section">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">YOUR COLLECTION</span>
            <h2>Discover movies</h2>
          </div>

          <div className="view-switch">
            <button
              className={view === "table" ? "active" : ""}
              onClick={() => changeView("table")}
            >
              ☷ Table
            </button>

            <button
              className={view === "gallery" ? "active" : ""}
              onClick={() => changeView("gallery")}
            >
              ▦ Gallery
            </button>
          </div>
        </div>

        {error && (
          <div className="error-message">{error}</div>
        )}

        {view === "table" && (
          <>
            <div className="table-wrapper">
              <table className="movie-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Movie title</th>
                    <th>Actors</th>
                    <th>Year</th>
                    <th>Genre</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {movies.map((movie) => (
                    <Fragment key={movie.id}>
                      <tr>
                        <td>{movie.index}</td>

                        <td className="movie-title-cell">
                          {movie.title}
                        </td>

                        <td>{movie.actors.join(", ")}</td>

                        <td>{movie.year}</td>

                        <td>
                          <span className="genre-tag">
                            {movie.genre}
                          </span>
                        </td>

                        <td>
                          <button
                            className="details-button"
                            onClick={() => toggleExpanded(movie.id)}
                          >
                            {expanded[movie.id] ? "Hide" : "View"}
                          </button>
                        </td>
                      </tr>

                      {expanded[movie.id] && (
                        <tr className="expanded-row">
                          <td colSpan="6">
                            <MovieDetails movie={movie} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <button
                className="secondary-button"
                disabled={page === 1 || loading}
                onClick={() => {
                  setPage((current) => Math.max(1, current - 1));
                  setExpanded({});
                }}
              >
                ← Previous
              </button>

              <span>Page {page}</span>

              <button
                className="secondary-button"
                disabled={loading || movies.length === 0}
                onClick={() => {
                  setPage((current) => current + 1);
                  setExpanded({});
                }}
              >
                Next →
              </button>
            </div>
          </>
        )}

        {view === "gallery" && (
          <>
            <div className="movie-grid">
              {movies.map((movie) => (
                <article className="movie-card" key={movie.id}>
                  <div
                    className="movie-poster"
                    style={{
                      background: `linear-gradient(145deg, ${movie.trailer.palette.join(", ")})`,
                    }}
                  >
                    <span className="poster-index">
                      {String(movie.index).padStart(2, "0")}
                    </span>

                    <h3>{movie.title}</h3>

                    <span className="poster-genre">
                      {movie.genre}
                    </span>
                  </div>

                  <div className="movie-card-body">
                    <div className="movie-card-meta">
                      <span>{movie.year}</span>
                      <span>{movie.actors.length} actors</span>
                    </div>

                    <p>{movie.actors.join(", ")}</p>

                    <button
                      className="details-button"
                      onClick={() => toggleExpanded(movie.id)}
                    >
                      {expanded[movie.id]
                        ? "Hide details"
                        : "Explore movie"}
                    </button>

                    {expanded[movie.id] && (
                      <MovieDetails movie={movie} />
                    )}
                  </div>
                </article>
              ))}
            </div>

            <div className="infinite-loader" ref={bottomRef}>
              {loading && (
                <span>Loading more movies...</span>
              )}

              {!loading && !hasMore && movies.length > 0 && (
                <span>
                  You've reached the end of the available results.
                </span>
              )}
            </div>
          </>
        )}

        {loading && movies.length === 0 && (
          <div className="loading-state">
            Loading movies...
          </div>
        )}

        {!loading && !error && movies.length === 0 && (
          <div className="loading-state">
            No movies to display.
          </div>
        )}
      </section>

      <footer className="footer">
        <span>Movie Store</span>
        <span>Discover your next favourite story.</span>
      </footer>
    </main>
  );
}

export default App;
