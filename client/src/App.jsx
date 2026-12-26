
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { useInView } from "react-intersection-observer";
import "./App.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/movies"
).replace(/\/+$/, "");
const PAGE_SIZE = 10;

async function parseJsonResponse(response, fallbackMessage) {
  const contentType = response.headers?.get?.("content-type") || "";
  if (contentType && !contentType.includes("application/json")) {
    throw new Error(fallbackMessage);
  }

  try {
    return await response.json();
  } catch {
    throw new Error(fallbackMessage);
  }
}

function getParticleHash(seed, index, salt) {
  const value = `${salt}:${seed}:${index}:${salt}`;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // MurmurHash3 fmix32 finalizer so nearby salts/indexes have uncorrelated outputs
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822507);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 3266489909);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

function buildParticlePath(trailerId, index) {
  const modeRoll = getParticleHash(trailerId, index, "mode");
  const radius = 5 + getParticleHash(trailerId, index, "radius") * 5;
  const secondaryScale = 0.65 + getParticleHash(trailerId, index, "scale2") * 0.45;
  const sway = (getParticleHash(trailerId, index, "sway") - 0.5) * 4;
  const sign = getParticleHash(trailerId, index, "sign") < 0.5 ? -1 : 1;

  if (modeRoll < 0.22) {
    // Primarily horizontal (left or right) with gentle vertical float
    return [
      { x: sign * radius, y: sway, scale: 1.08 },
      { x: sign * radius * 0.3, y: -sway * 1.1, scale: 0.92 },
      { x: -sign * radius * 0.45, y: sway * 0.4, scale: 0.85 },
    ];
  }

  if (modeRoll < 0.44) {
    // Primarily vertical (up or down) with gentle horizontal sway
    return [
      { x: sway, y: sign * radius, scale: 1.08 },
      { x: -sway * 1.1, y: sign * radius * 0.25, scale: 0.92 },
      { x: sway * 0.4, y: -sign * radius * 0.45, scale: 0.85 },
    ];
  }

  // Gentle curved local floating arc across full 360 degrees
  const angle = getParticleHash(trailerId, index, "angle") * Math.PI * 2;
  const turn =
    (getParticleHash(trailerId, index, "turnDir") < 0.5 ? -1 : 1) *
    (Math.PI * 0.45 + getParticleHash(trailerId, index, "turnAmt") * Math.PI * 0.35);
  const angle2 = angle + turn;
  const angle3 = angle2 + turn * 0.85;

  return [
    {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      scale: 1.1,
    },
    {
      x: Math.cos(angle2) * radius * secondaryScale,
      y: Math.sin(angle2) * radius * secondaryScale,
      scale: 0.95,
    },
    {
      x: Math.cos(angle3) * radius * 0.4,
      y: Math.sin(angle3) * radius * 0.4,
      scale: 0.82,
    },
  ];
}

function TrailerPlayer({ movie }) {
  const stageRef = useRef(null);
  const titleRef = useRef(null);
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const particleRefs = useRef([]);
  const timelineRef = useRef(null);
  const playingRef = useRef(false);
  const completedRef = useRef(false);
  const segmentIndexRef = useRef(0);
  const segmentSwitchingRef = useRef(false);
  const playbackSessionRef = useRef(0);

  const [playing, setPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [transitionClass, setTransitionClass] = useState("");

  const trailer = movie.trailer;
  const trailerId = trailer.id;
  const trailerDuration = Math.max(1, Number(trailer.duration) || 8);
  const trailerSpeed = Math.max(0.5, Number(trailer.speed) || 1);
  const trailerAnimation = trailer.animation || "fade";
  const trailerTitleDelay = Math.max(0, Number(trailer.titleDelay) || 0);
  const trailerParticleCount = Math.max(0, Number(trailer.particleCount) || 0);
  const trailerZoom = Number(trailer.zoom) || 1;
  const trailerRotation = Number(trailer.rotation) || 0;
  const trailerDefaultTransition = trailer.transition || "fade";
  const palette =
    Array.isArray(trailer.palette) && trailer.palette.length > 0
      ? trailer.palette
      : ["#0f0c29", "#302b63", "#24243e"];

  const segments = useMemo(
    () => (Array.isArray(trailer.segments) ? trailer.segments : []),
    [trailer.segments]
  );
  const currentSegment = segments[segmentIndex];

  const videoSrc = currentSegment
    ? `/videos/optimized/${currentSegment.clip}`
    : "";
  const posterSrc = currentSegment
    ? `/videos/thumbnails/${currentSegment.clip.replace(".mp4", ".jpg")}`
    : "";
  const audioSrc = "/audio/trailer-music.mp3";

  const durationSeconds = Math.max(1, Math.round(trailerDuration));
  const formattedDuration = `00:${String(durationSeconds).padStart(2, "0")}`;

  const particles = useMemo(
    () =>
      Array.from({ length: trailerParticleCount }, (_, index) => {
        const waypoints = buildParticlePath(trailerId, index).map((point) => ({
          x: Number(point.x.toFixed(2)),
          y: Number(point.y.toFixed(2)),
          scale: Number(point.scale.toFixed(2)),
        }));
        const fadeInDelay = Number(
          (getParticleHash(trailerId, index, "inDelay") * 0.14).toFixed(2)
        );
        const fadeInDuration = Number(
          (0.25 + getParticleHash(trailerId, index, "inDur") * 0.2).toFixed(2)
        );
        const leg1Fraction = Number(
          (0.3 + getParticleHash(trailerId, index, "leg1") * 0.12).toFixed(2)
        );
        const leg2Fraction = Number(
          (0.3 + getParticleHash(trailerId, index, "leg2") * 0.12).toFixed(2)
        );
        const minOpacity = Number(
          (0.24 + getParticleHash(trailerId, index, "minOp") * 0.1).toFixed(2)
        );
        const maxOpacity = Number(
          (0.42 + getParticleHash(trailerId, index, "maxOp") * 0.16).toFixed(2)
        );
        const shimmerCycles =
          getParticleHash(trailerId, index, "shimmer") < 0.5 ? 2 : 3;

        return {
          id: `${trailerId}-particle-${index}`,
          left: Number(
            (6 + getParticleHash(trailerId, index, "left") * 88).toFixed(2)
          ),
          top: Number(
            (8 + getParticleHash(trailerId, index, "top") * 84).toFixed(2)
          ),
          size: 2 + Math.floor(getParticleHash(trailerId, index, "size") * 3),
          waypoints,
          fadeInDelay,
          fadeInDuration,
          leg1Fraction,
          leg2Fraction,
          minOpacity,
          maxOpacity,
          shimmerCycles,
        };
      }),
    [trailerId, trailerParticleCount]
  );

  function stopAudio({ reset = false } = {}) {
    const audio = audioRef.current;
    if (!audio) return;

    audio.pause();
    audio.loop = false;

    if (reset) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek errors before audio metadata is loaded
      }
    }
  }

  function startAudio(reset = false) {
    const audio = audioRef.current;
    if (!audio) return;

    const sessionId = playbackSessionRef.current;
    audio.loop = false;
    audio.volume = 0.3;

    if (reset) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek errors before audio metadata is loaded
      }
    }

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((error) => {
        if (sessionId !== playbackSessionRef.current) return;
        console.warn("Background music could not be played:", error);
      });
    }
  }

  function applySegmentVisuals(video, segment) {
    if (!video || !segment) return;

    video.playbackRate = segment.playbackRate || 1;
    video.style.filter = `brightness(${segment.brightness || 1}) saturate(${
      segment.saturation || 1
    })`;

    const radians = Math.abs(trailerRotation) * (Math.PI / 180);
    const rect = stageRef.current?.getBoundingClientRect();
    const aspect =
      rect && rect.width > 0 && rect.height > 0
        ? rect.width / rect.height
        : 16 / 9;

    const coverScale =
      trailerRotation === 0
        ? 1
        : Math.max(
            Math.cos(radians) + aspect * Math.sin(radians),
            Math.cos(radians) + (1 / aspect) * Math.sin(radians)
          );

    const segmentZoom = segment.zoom || 1;
    const combinedZoom = Math.min(
      Math.max(segmentZoom * trailerZoom, coverScale),
      2.8
    );

    video.style.transform = `scale(${combinedZoom.toFixed(
      3
    )}) rotate(${trailerRotation}deg)`;
  }

  function handlePlaybackFailure() {
    playbackSessionRef.current += 1;
    playingRef.current = false;
    completedRef.current = false;
    segmentSwitchingRef.current = false;

    videoRef.current?.pause();
    stopAudio({ reset: true });
    timelineRef.current?.pause(0);

    setTransitionClass("");
    setVideoError(true);
    setPlaying(false);
    setHasStarted(false);
  }

  function attemptVideoPlay(video, sessionId) {
    if (!video) return;

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        if (sessionId !== playbackSessionRef.current) return;
        handlePlaybackFailure();
      });
    }
  }

  useEffect(() => {
    if (!stageRef.current || !titleRef.current) return;

    const videoElement = videoRef.current;
    const audioElement = audioRef.current;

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
        },
      },
    };

    const selectedAnimation =
      animationSettings[trailerAnimation] || animationSettings.fade;

    const titleDuration = Math.max(0.5, 1.4 / trailerSpeed);
    const titleFadeOutStart = Math.max(0, trailerDuration - 1.2);
    const clampedTitleDelay = Math.min(
      trailerTitleDelay,
      Math.max(0, titleFadeOutStart - 0.5)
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
      clampedTitleDelay
    );

    const fadeOutDuration = Math.min(0.55, trailerDuration * 0.12);
    const particleFadeOutStart = Math.max(0.5, trailerDuration - fadeOutDuration);

    particles.forEach((particle, index) => {
      const element = particleRefs.current[index];
      if (!element) return;

      const [wp1, wp2, wp3] = particle.waypoints;
      const leg1Duration = Number((trailerDuration * particle.leg1Fraction).toFixed(3));
      const leg2Duration = Number((trailerDuration * particle.leg2Fraction).toFixed(3));
      const leg3Duration = Math.max(
        0.4,
        Number((trailerDuration - leg1Duration - leg2Duration).toFixed(3))
      );

      // Continuous independent local motion spanning [0, trailerDuration]
      timeline.fromTo(
        element,
        { x: 0, y: 0, scale: 0.85 },
        {
          x: wp1.x,
          y: wp1.y,
          scale: wp1.scale,
          duration: leg1Duration,
          ease: "sine.inOut",
        },
        0
      );
      timeline.to(
        element,
        {
          x: wp2.x,
          y: wp2.y,
          scale: wp2.scale,
          duration: leg2Duration,
          ease: "sine.inOut",
        },
        leg1Duration
      );
      timeline.to(
        element,
        {
          x: wp3.x,
          y: wp3.y,
          scale: wp3.scale,
          duration: leg3Duration,
          ease: "sine.inOut",
        },
        leg1Duration + leg2Duration
      );

      // Smooth appearance right from the start of playback
      const inEnd = particle.fadeInDelay + particle.fadeInDuration;
      timeline.fromTo(
        element,
        { opacity: 0 },
        {
          opacity: particle.maxOpacity,
          duration: particle.fadeInDuration,
          ease: "sine.out",
        },
        particle.fadeInDelay
      );

      // Subtle continuous visibility throughout the middle of the trailer (never dips to 0)
      const shimmerWindow = Math.max(0, particleFadeOutStart - inEnd);
      if (shimmerWindow > 0.4) {
        const segmentDuration = shimmerWindow / particle.shimmerCycles;
        for (let step = 0; step < particle.shimmerCycles; step++) {
          const targetOpacity =
            step % 2 === 0 ? particle.minOpacity : particle.maxOpacity;
          timeline.to(
            element,
            {
              opacity: targetOpacity,
              duration: segmentDuration,
              ease: "sine.inOut",
            },
            inEnd + step * segmentDuration
          );
        }
      }

      // Smooth fade-out right as the trailer finishes
      timeline.to(
        element,
        {
          opacity: 0,
          duration: fadeOutDuration,
          ease: "sine.inOut",
        },
        particleFadeOutStart
      );
    });

    timeline.to(
      titleRef.current,
      {
        opacity: 0,
        duration: 0.7,
        ease: "power2.in",
      },
      titleFadeOutStart
    );

    timelineRef.current = timeline;

    return () => {
      playbackSessionRef.current += 1;
      playingRef.current = false;
      completedRef.current = false;
      segmentSwitchingRef.current = false;

      videoElement?.pause();

      if (audioElement) {
        audioElement.pause();
        audioElement.loop = false;
        try {
          audioElement.currentTime = 0;
        } catch {
          // Ignore seek errors before audio metadata is loaded
        }
      }

      timeline.kill();
      timelineRef.current = null;
    };
  }, [
    trailerId,
    trailerAnimation,
    trailerDuration,
    trailerSpeed,
    trailerTitleDelay,
    particles,
  ]);

  useEffect(() => {
    segmentSwitchingRef.current = false;
  }, [segmentIndex]);

  function finishTrailer() {
    if (completedRef.current && !playingRef.current) return;

    playbackSessionRef.current += 1;
    playingRef.current = false;
    completedRef.current = true;
    segmentSwitchingRef.current = false;
    segmentIndexRef.current = 0;

    const video = videoRef.current;
    if (video) {
      video.pause();
      try {
        video.currentTime = segments[0]?.start || 0;
      } catch {
        // Ignore seek errors before metadata is loaded
      }
    }

    stopAudio({ reset: true });
    timelineRef.current?.pause(0);

    setTransitionClass("");
    setPlaying(false);
    setCompleted(true);
    setSegmentIndex(0);
  }

  function applySegmentTransition() {
    const transition =
      currentSegment?.transition || trailerDefaultTransition || "fade";
    setTransitionClass(`transition-${transition}`);
  }

  function handleVideoReady() {
    const video = videoRef.current;
    if (!video || !currentSegment) return;

    segmentSwitchingRef.current = false;

    try {
      video.currentTime = currentSegment.start || 0;
    } catch {
      // Ignore seek errors if clip is not seekable yet
    }

    applySegmentVisuals(video, currentSegment);

    if (playingRef.current) {
      applySegmentTransition();
      attemptVideoPlay(video, playbackSessionRef.current);
    } else {
      setTransitionClass("");
    }
  }

  function moveToNextSegment() {
    if (
      !playingRef.current ||
      completedRef.current ||
      segmentSwitchingRef.current
    ) {
      return;
    }

    segmentSwitchingRef.current = true;

    const currentIdx = segmentIndexRef.current;
    if (currentIdx < segments.length - 1) {
      const nextIdx = currentIdx + 1;
      segmentIndexRef.current = nextIdx;
      setTransitionClass("");
      setSegmentIndex(nextIdx);
    } else {
      finishTrailer();
    }
  }

  function handleVideoTimeUpdate() {
    const video = videoRef.current;
    if (
      !video ||
      !currentSegment ||
      !playingRef.current ||
      completedRef.current
    ) {
      return;
    }

    const segmentEnd =
      (currentSegment.start || 0) +
      currentSegment.duration * (video.playbackRate || 1);

    if (video.currentTime >= segmentEnd - 0.05) {
      moveToNextSegment();
    }
  }

  function handleAudioEnded() {
    stopAudio({ reset: true });
  }

  function handleAudioError() {
    stopAudio({ reset: false });
    console.warn("Background music could not be loaded.");
  }

  function playTrailer() {
    if (!segments.length) return;

    const sessionId = ++playbackSessionRef.current;
    const isReplay = completedRef.current;

    setVideoError(false);
    playingRef.current = true;
    completedRef.current = false;
    segmentSwitchingRef.current = false;
    setHasStarted(true);
    setPlaying(true);

    if (isReplay) {
      segmentIndexRef.current = 0;
      setSegmentIndex(0);
      setCompleted(false);
      setTransitionClass("");

      const video = videoRef.current;
      const firstSegment = segments[0];

      if (video && firstSegment) {
        try {
          video.currentTime = firstSegment.start || 0;
        } catch {
          // Will be reset in handleVideoReady when metadata loads
        }
        applySegmentVisuals(video, firstSegment);

        if (video.readyState >= 1) {
          attemptVideoPlay(video, sessionId);
        }
      }

      timelineRef.current?.restart(true);
      startAudio(true);
    } else {
      const video = videoRef.current;
      const activeSegment = segments[segmentIndexRef.current];

      if (video && activeSegment) {
        applySegmentVisuals(video, activeSegment);

        if (video.readyState >= 1) {
          attemptVideoPlay(video, sessionId);
        }
      }

      timelineRef.current?.play();
      startAudio(false);
    }
  }

  function pauseTrailer() {
    playbackSessionRef.current += 1;
    playingRef.current = false;
    segmentSwitchingRef.current = false;

    videoRef.current?.pause();
    stopAudio({ reset: false });
    timelineRef.current?.pause();

    setPlaying(false);
  }

  const showPosterTitle = !playing && (!hasStarted || completed);
  const playButtonLabel = completed
    ? "Replay trailer"
    : hasStarted
      ? "Resume trailer"
      : "Play trailer";

  return (
    <div className="trailer-container">
      <div
        className={`trailer-stage style-${trailer.style}${playing ? " is-playing" : ""}`}
        ref={stageRef}
        style={{
          background: `linear-gradient(135deg, ${palette.join(", ")})`,
        }}
      >
        {currentSegment && (
          <video
            key={`${trailerId}-${segmentIndex}-${currentSegment.clip}`}
            ref={videoRef}
            className={`trailer-video ${transitionClass}`}
            src={videoSrc}
            preload="auto"
            poster={posterSrc}
            muted
            playsInline
            onLoadedMetadata={handleVideoReady}
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={moveToNextSegment}
            onError={handlePlaybackFailure}
          />
        )}

        <audio
          ref={audioRef}
          src={audioSrc}
          preload="auto"
          loop={false}
          onEnded={handleAudioEnded}
          onError={handleAudioError}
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

        {showPosterTitle && (
          <div className="trailer-poster-title">
            <h2>{movie.title}</h2>
          </div>
        )}

        <span className="trailer-duration">{formattedDuration}</span>
      </div>

      <div className="trailer-controls">
        <span>Generated cinematic trailer · {durationSeconds} seconds</span>

        {!playing ? (
          <button
            className="play-button"
            onClick={playTrailer}
            disabled={!segments.length}
          >
            {playButtonLabel}
          </button>
        ) : (
          <button className="play-button" onClick={pauseTrailer}>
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

      <TrailerPlayer key={movie.id} movie={movie} />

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
    const controller = new AbortController();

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

        const response = await fetch(`${API_URL}?${params}`, {
          signal: controller.signal,
        });
        const result = await parseJsonResponse(
          response,
          "Unable to load movies"
        );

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
        if (!cancelled && err.name !== "AbortError") {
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
      controller.abort();
      clearTimeout(timer);
    };
  }, [seed, region, likes, reviews, page, view]);

  useEffect(() => {
    if (view === "gallery") {
      window.scrollTo({
        top: 0,
        behavior: "auto",
      });
    }
  }, [seed, region, likes, reviews, view]);

  async function generateRandomSeed() {
    try {
      const response = await fetch(`${API_URL}/random-seed`);
      const result = await parseJsonResponse(
        response,
        "Could not generate a random seed"
      );

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Could not generate a random seed"
        );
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
