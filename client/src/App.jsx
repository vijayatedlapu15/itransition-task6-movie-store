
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
  const videoRef = useRef(null);
  const particleRefs = useRef([]);
  const timelineRef = useRef(null);
  const playingRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [transitionClass, setTransitionClass] = useState("");

  const trailer = movie.trailer;
  const segments = trailer.segments || [];
  const currentSegment = segments[segmentIndex];

  const videoSrc = currentSegment
    ? `/videos/optimized/${currentSegment.clip}`
    : "";

  const audioRef = useRef(null);

  const audioSrc = "/audio/trailer-music.mp3";

  const particles = useMemo(() => {
    const randomAt = (index, salt) => {
      const value = `${trailer.id}:${index}:${salt}`;

      const hash = [...value].reduce(
        (result, char) =>
          Math.imul(result ^ char.charCodeAt(0), 16777619) >>> 0,
        2166136261
      );

      return hash / 4294967296;
    };

    return Array.from({ length: trailer.particleCount }, (_, index) => ({
      id: index,
      left: 2 + randomAt(index, 1) * 96,
      top: 2 + randomAt(index, 2) * 96,
      size: 3 + Math.floor(randomAt(index, 3) * 6),
    }));
  }, [trailer.id, trailer.particleCount]);

  useEffect(() => {
    if (!stageRef.current || !titleRef.current) return;

    particleRefs.current = [];

    const timeline = gsap.timeline({ paused: true });

    const animationSettings = {
      "zoom-in": {
        from: { scale: 0.5, opacity: 0 },
        to: { scale: 1, opacity: 1 },
      },
      "zoom-out": {
        from: { scale: 1.6, opacity: 0 },
        to: { scale: 1, opacity: 1 },
      },
      "slide-left": {
        from: { x: 180, opacity: 0 },
        to: { x: 0, opacity: 1 },
      },
      "slide-right": {
        from: { x: -180, opacity: 0 },
        to: { x: 0, opacity: 1 },
      },
      rotate: {
        from: { rotation: -12, scale: 0.8, opacity: 0 },
        to: { rotation: 0, scale: 1, opacity: 1 },
      },
      fade: {
        from: { opacity: 0 },
        to: { opacity: 1 },
      },
      glitch: {
        from: {
          x: -15,
          skewX: 15,
          opacity: 0,
          filter: "blur(8px)",
        },
        to: {
          x: 0,
          skewX: 0,
          opacity: 1,
          filter: "blur(0px)",
          duration: 0.8,
        },
      },
    };

    const selectedAnimation =
      animationSettings[trailer.animation] ||
      animationSettings.fade;

    const titleDuration = Math.max(
      0.5,
      1.4 / trailer.speed
    );

    timeline.fromTo(
      titleRef.current,
      selectedAnimation.from,
      {
        ...selectedAnimation.to,
        duration: titleDuration,
        ease: "power3.out",
        visibility: "visible",
      },
      trailer.titleDelay
    );

    particleRefs.current.forEach((particle) => {
      if (!particle) return;

      timeline.fromTo(
        particle,
        {
          y: 30,
          opacity: 0,
        },
        {
          y: -100,
          opacity: 0.8,
          duration: 2.5 / trailer.speed,
          ease: "power1.out",
        },
        0
      );
    });

    timeline.to(
      titleRef.current,
      {
        opacity: 0,
        duration: 0.7,
        ease: "power2.in",
      },
      Math.max(0, trailer.duration - 1.2)
    );

    timelineRef.current = timeline;

    return () => {
      timeline.kill();
      timelineRef.current = null;
    };
  }, [trailer]);

  useEffect(() => {
    playingRef.current = playing;

    const video = videoRef.current;

    if (!video) return;

    if (playing) {
      if (video.readyState >= 1) {
        video.play().catch(() => {
          setVideoError(true);
          setPlaying(false);
        });
      }
    } else {
      video.pause();
    }
  }, [playing, segmentIndex]);

  function finishTrailer() {
    playingRef.current = false;

    if (videoRef.current) {
      videoRef.current.pause();
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    timelineRef.current?.pause();
    setPlaying(false);
    setCompleted(true);
  }

  function applySegmentTransition() {
    const transition = currentSegment?.transition || "fade";

    setTransitionClass(`transition-${transition}`);
  }

  function handleVideoReady() {
    const video = videoRef.current;

    if (!video || !currentSegment) return;

    applySegmentTransition();
    video.currentTime = currentSegment.start || 0;
    video.playbackRate = currentSegment.playbackRate || 1;

    video.style.filter = `
    brightness(${currentSegment.brightness || 1})
    saturate(${currentSegment.saturation || 1})
  `;

    const segmentZoom = currentSegment.zoom || 1;
    const trailerZoom = trailer.zoom || 1;

    const combinedZoom = Math.min(
      segmentZoom * trailerZoom,
      2.8
    );

    const rotation = trailer.rotation || 0;

    video.style.transform = `
    scale(${combinedZoom})
    rotate(${rotation}deg)
  `;

    if (playingRef.current) {
      video.play().catch(() => {
        setVideoError(true);
        setPlaying(false);
      });
    }
  }

  function handleVideoTimeUpdate() {
    const video = videoRef.current;

    if (!video || !currentSegment || !playingRef.current) {
      return;
    }

    const segmentEnd =
      (currentSegment.start || 0) +
      currentSegment.duration * video.playbackRate;

    if (video.currentTime >= segmentEnd - 0.08) {
      if (segmentIndex < segments.length - 1) {
        setSegmentIndex((previous) => previous + 1);
      } else {
        finishTrailer();
      }
    }
  }

  function playTrailer() {
    if (!segments.length) return;

    setVideoError(false);

    if (completed) {
      setSegmentIndex(0);
      setCompleted(false);

      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }

      timelineRef.current?.restart();
    } else {
      timelineRef.current?.play();
    }

    if (audioRef.current) {
      audioRef.current.volume = 0.3;
      audioRef.current.play().catch((error) => {
        console.warn("Background music could not be played:", error);
      });
    }

    playingRef.current = true;
    setPlaying(true);
  }

  function pauseTrailer() {
    playingRef.current = false;
    videoRef.current?.pause();
    audioRef.current?.pause();
    timelineRef.current?.pause();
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
        {currentSegment && (
          <video
            key={videoSrc}
            ref={videoRef}
            className={`trailer-video ${transitionClass}`}
            src={videoSrc}
            preload="auto"
            poster={`/videos/thumbnails/${currentSegment.clip.replace(".mp4", ".jpg")}`}
            playsInline
            onLoadedMetadata={handleVideoReady}
            onTimeUpdate={handleVideoTimeUpdate}
            onError={() => setVideoError(true)}
          />
        )}

        <audio
          ref={audioRef}
          src={audioSrc}
          preload="auto"
          loop
        />

        <div className="trailer-video-overlay" />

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
              width: `${particle.size}px`,
              height: `${particle.size}px`,
            }}
          />
        ))}

        <div className="trailer-title" ref={titleRef}>
          <h2>{movie.title}</h2>
        </div>
        {!playing && (
          <div className="trailer-poster-title">
            <h2>{movie.title}</h2>
          </div>
        )}

        <span className="trailer-duration">00:08</span>
      </div>

      <div className="trailer-controls">
        <span>Generated cinematic trailer · 8 seconds</span>

        {!playing ? (
          <button
            className="play-button"
            onClick={playTrailer}
            disabled={!segments.length}
          >
            {completed ? "Replay trailer" : "Play trailer"}
          </button>
        ) : (
          <button
            className="play-button"
            onClick={pauseTrailer}
          >
            Pause
          </button>
        )}
      </div>

      {videoError && (
        <p className="trailer-error">
          Unable to play this trailer. Please check the video files.
        </p>
      )}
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
