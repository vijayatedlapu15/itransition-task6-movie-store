import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup } from "@testing-library/react";
import App from "../App";

const timelineMock = {
    fromTo: vi.fn().mockReturnThis(),
    to: vi.fn().mockReturnThis(),
    kill: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    restart: vi.fn(),
    progress: vi.fn(() => 0),
};

vi.mock("gsap", () => ({
    gsap: {
        timeline: () => timelineMock,
    },
}));

const mockMovie = {
    id: "en-US-1",
    index: 1,
    title: "The Secret Kingdom",
    actors: ["Actor One", "Actor Two", "Actor Three"],
    year: 2024,
    genre: "Adventure",
    likes: 4,
    reviews: 2,
    reviewList: [
        {
            id: "review-1",
            author: "Test User",
            rating: 5,
            text: "An excellent movie.",
        },
    ],
    trailer: {
        id: "trailer-1",
        title: "The Secret Kingdom",
        duration: 8,
        style: "cinematic",
        palette: ["#0f0c29", "#302b63", "#24243e"],
        animation: "zoom-in",
        speed: 1,
        zoom: 1.5,
        rotation: 0,
        titleDelay: 1,
        particleCount: 5,
        transition: "fade",
        segments: [
            {
                clip: "clip-01.mp4",
                start: 0,
                duration: 4,
                playbackRate: 1,
                zoom: 1.1,
                brightness: 1,
                saturation: 1,
                transition: "fade",
            },
            {
                clip: "clip-02.mp4",
                start: 0,
                duration: 4,
                playbackRate: 1,
                zoom: 1.05,
                brightness: 1,
                saturation: 1,
                transition: "wipe",
            },
        ],
    },
};

const mockResponse = {
    success: true,
    seed: "my-secret-seed",
    region: "en-US",
    page: 1,
    limit: 10,
    likes: 3.7,
    reviews: 2.5,
    movies: [mockMovie],
};

let mediaPlaySpy;
let mediaPauseSpy;

beforeEach(() => {
    vi.clearAllMocks();

    Object.defineProperty(HTMLMediaElement.prototype, "readyState", {
        configurable: true,
        get: () => 2,
    });

    mediaPlaySpy = vi
        .spyOn(HTMLMediaElement.prototype, "play")
        .mockResolvedValue(undefined);
    mediaPauseSpy = vi
        .spyOn(HTMLMediaElement.prototype, "pause")
        .mockImplementation(() => {});

    vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
            ok: true,
            headers: { get: () => "application/json" },
            json: async () => mockResponse,
        })
    );
});

afterEach(() => {
    cleanup();
    mediaPlaySpy?.mockRestore();
    mediaPauseSpy?.mockRestore();
    vi.unstubAllGlobals();
});

async function openExpandedMovie() {
    render(<App />);
    await screen.findByText("The Secret Kingdom");
    fireEvent.click(screen.getByRole("button", { name: "View" }));
}

describe("Movie Store App", () => {
    it("renders the Movie Store heading", () => {
        render(<App />);

        expect(
            screen.getByRole("heading", { name: /movie store/i })
        ).toBeInTheDocument();
    });

    it("renders the movie discovery section", () => {
        render(<App />);

        expect(
            screen.getByText(/discover movies/i)
        ).toBeInTheDocument();
    });

    it("loads and displays movies from the API", async () => {
        render(<App />);

        expect(
            await screen.findByText("The Secret Kingdom")
        ).toBeInTheDocument();

        expect(fetch).toHaveBeenCalled();
    });

    it("updates the likes slider value", async () => {
        render(<App />);

        await screen.findByText("The Secret Kingdom");

        const likesSlider = screen.getByLabelText(/likes/i);

        fireEvent.change(likesSlider, {
            target: { value: "5.5" },
        });

        expect(likesSlider).toHaveValue("5.5");
    });

    it("expands movie details when View is clicked", async () => {
        await openExpandedMovie();

        expect(
            screen.getByRole("heading", { name: /movie reviews/i })
        ).toBeInTheDocument();

        expect(screen.getByText("An excellent movie.")).toBeInTheDocument();
    });

    it("switches the movie region to German", async () => {
        render(<App />);

        await screen.findByText("The Secret Kingdom");

        const regionSelect = screen.getByLabelText(/region/i);

        fireEvent.change(regionSelect, {
            target: { value: "de-DE" },
        });

        expect(regionSelect).toHaveValue("de-DE");

        await waitFor(() => {
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining("region=de-DE"),
                expect.any(Object)
            );
        });
    });

    it("updates the reviews slider value", async () => {
        render(<App />);

        await screen.findByText("The Secret Kingdom");

        const reviewsSlider = screen.getByLabelText(/reviews/i);

        fireEvent.change(reviewsSlider, {
            target: { value: "7.5" },
        });

        expect(reviewsSlider).toHaveValue("7.5");
    });

    it("requests a new random seed when Random is clicked", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async (url) => {
                if (String(url).includes("/random-seed")) {
                    return {
                        ok: true,
                        headers: { get: () => "application/json" },
                        json: async () => ({
                            success: true,
                            seed: "abcdef1234567890abcdef1234567890",
                        }),
                    };
                }
                return {
                    ok: true,
                    headers: { get: () => "application/json" },
                    json: async () => mockResponse,
                };
            })
        );

        render(<App />);
        await screen.findByText("The Secret Kingdom");

        fireEvent.click(screen.getByRole("button", { name: "Random" }));

        await waitFor(() => {
            expect(screen.getByLabelText(/custom seed/i)).toHaveValue(
                "abcdef1234567890abcdef1234567890"
            );
        });
    });

    it("resets table view to page 1 when adjusting likes or reviews", async () => {
        render(<App />);
        await screen.findByText("The Secret Kingdom");

        fireEvent.click(screen.getByRole("button", { name: "Next →" }));
        await waitFor(() => {
            expect(screen.getByText("Page 2")).toBeInTheDocument();
        });

        const likesSlider = screen.getByLabelText(/likes/i);
        fireEvent.change(likesSlider, { target: { value: "8.0" } });

        await waitFor(() => {
            expect(screen.getByText("Page 1")).toBeInTheDocument();
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining("page=1"),
                expect.any(Object)
            );
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining("likes=8"),
                expect.any(Object)
            );
        });
    });

    it("supports table pagination with Next and Previous buttons", async () => {
        render(<App />);
        await screen.findByText("The Secret Kingdom");

        fireEvent.click(screen.getByRole("button", { name: "Next →" }));
        await waitFor(() => {
            expect(screen.getByText("Page 2")).toBeInTheDocument();
            expect(fetch).toHaveBeenCalledWith(
                expect.stringContaining("page=2"),
                expect.any(Object)
            );
        });

        fireEvent.click(screen.getByRole("button", { name: "← Previous" }));
        await waitFor(() => {
            expect(screen.getByText("Page 1")).toBeInTheDocument();
        });
    });
});

describe("TrailerPlayer lifecycle and particles", () => {
    it("plays, pauses, advances segments without resetting audio, finishes cleanly, and replays repeatedly", async () => {
        await openExpandedMovie();

        const video = document.querySelector("video.trailer-video");
        const audio = document.querySelector("audio");

        expect(video).toBeInTheDocument();
        expect(audio).toBeInTheDocument();
        expect(audio.loop).toBe(false);

        // Start playback
        fireEvent.click(screen.getByRole("button", { name: "Play trailer" }));
        expect(mediaPlaySpy).toHaveBeenCalledTimes(2);
        expect(timelineMock.play).toHaveBeenCalled();

        // Pause halfway and preserve audio position
        audio.currentTime = 2.4;
        fireEvent.click(screen.getByRole("button", { name: "Pause" }));
        expect(mediaPauseSpy).toHaveBeenCalledTimes(2);
        expect(audio.currentTime).toBe(2.4);
        expect(timelineMock.pause).toHaveBeenCalled();

        // Resume playback
        fireEvent.click(screen.getByRole("button", { name: "Resume trailer" }));
        expect(audio.currentTime).toBe(2.4);

        // Advance from segment 0 to segment 1 without pausing or resetting audio
        mediaPauseSpy.mockClear();
        audio.currentTime = 4.1;
        fireEvent.ended(video);

        expect(audio.currentTime).toBe(4.1);
        expect(mediaPauseSpy).not.toHaveBeenCalled();

        const secondVideo = document.querySelector("video.trailer-video");
        expect(secondVideo.getAttribute("src")).toContain("clip-02.mp4");

        // Complete final segment -> video & audio MUST stop and reset, never restart audio
        mediaPlaySpy.mockClear();
        mediaPauseSpy.mockClear();
        fireEvent.ended(secondVideo);

        expect(mediaPauseSpy).toHaveBeenCalled();
        expect(audio.currentTime).toBe(0);
        expect(audio.loop).toBe(false);
        expect(mediaPlaySpy).not.toHaveBeenCalled();
        expect(timelineMock.pause).toHaveBeenCalledWith(0);
        expect(
            screen.getByRole("button", { name: "Replay trailer" })
        ).toBeInTheDocument();
        expect(document.querySelector(".trailer-poster-title")).toBeInTheDocument();

        // Replay #1
        mediaPlaySpy.mockClear();
        fireEvent.click(screen.getByRole("button", { name: "Replay trailer" }));
        expect(timelineMock.restart).toHaveBeenCalledWith(true);
        expect(mediaPlaySpy).toHaveBeenCalledTimes(2);

        // Finish replay #1
        const replayVideo1 = document.querySelector("video.trailer-video");
        fireEvent.ended(replayVideo1);
        const replayVideo1Seg2 = document.querySelector("video.trailer-video");
        mediaPlaySpy.mockClear();
        fireEvent.ended(replayVideo1Seg2);
        expect(mediaPlaySpy).not.toHaveBeenCalled();
        expect(audio.currentTime).toBe(0);

        // Replay #2
        fireEvent.click(screen.getByRole("button", { name: "Replay trailer" }));
        expect(timelineMock.restart).toHaveBeenCalledTimes(2);
        expect(mediaPlaySpy).toHaveBeenCalledTimes(2);
    });

    it("stops and resets audio when video playback errors", async () => {
        await openExpandedMovie();

        const video = document.querySelector("video.trailer-video");
        const audio = document.querySelector("audio");

        fireEvent.click(screen.getByRole("button", { name: "Play trailer" }));
        audio.currentTime = 3.2;

        mediaPauseSpy.mockClear();
        fireEvent.error(video);

        expect(mediaPauseSpy).toHaveBeenCalled();
        expect(audio.currentTime).toBe(0);
        expect(
            screen.getByText(/unable to play this trailer/i)
        ).toBeInTheDocument();
    });

    it("stops and resets audio and kills timeline when collapsing movie details", async () => {
        await openExpandedMovie();

        const audio = document.querySelector("audio");
        fireEvent.click(screen.getByRole("button", { name: "Play trailer" }));
        audio.currentTime = 1.8;

        mediaPauseSpy.mockClear();
        timelineMock.kill.mockClear();

        fireEvent.click(screen.getByRole("button", { name: "Hide" }));

        expect(mediaPauseSpy).toHaveBeenCalled();
        expect(audio.currentTime).toBe(0);
        expect(timelineMock.kill).toHaveBeenCalled();
    });

    it("keeps video playing gracefully when background audio play is rejected", async () => {
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
        mediaPlaySpy.mockImplementation(function () {
            if (this.tagName === "AUDIO") {
                return Promise.reject(new Error("Autoplay blocked"));
            }
            return Promise.resolve(undefined);
        });

        await openExpandedMovie();

        fireEvent.click(screen.getByRole("button", { name: "Play trailer" }));

        await waitFor(() => {
            expect(warnSpy).toHaveBeenCalled();
        });

        expect(
            screen.queryByText(/unable to play this trailer/i)
        ).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();

        warnSpy.mockRestore();
    });

    it("generates bounded deterministic particles with varied directions and full-duration timing", async () => {
        const manyParticleResponse = {
            ...mockResponse,
            movies: [
                {
                    ...mockMovie,
                    trailer: {
                        ...mockMovie.trailer,
                        particleCount: 24,
                    },
                },
            ],
        };

        vi.stubGlobal(
            "fetch",
            vi.fn().mockResolvedValue({
                ok: true,
                headers: { get: () => "application/json" },
                json: async () => manyParticleResponse,
            })
        );

        await openExpandedMovie();

        const stage = document.querySelector(".trailer-stage");
        const particles = Array.from(document.querySelectorAll(".trailer-particle"));
        expect(particles).toHaveLength(24);

        // Hidden before playback starts
        expect(stage.classList.contains("is-playing")).toBe(false);

        for (const el of particles) {
            const left = parseFloat(el.style.left);
            const top = parseFloat(el.style.top);
            const width = parseFloat(el.style.width);
            expect(left).toBeGreaterThanOrEqual(6);
            expect(left).toBeLessThanOrEqual(94);
            expect(top).toBeGreaterThanOrEqual(8);
            expect(top).toBeLessThanOrEqual(92);
            expect(width).toBeGreaterThanOrEqual(2);
            expect(width).toBeLessThanOrEqual(4);
        }

        const motionCalls = timelineMock.fromTo.mock.calls.filter(
            ([el, fromVars]) =>
                el?.classList?.contains("trailer-particle") &&
                "x" in fromVars &&
                "y" in fromVars
        );
        expect(motionCalls).toHaveLength(24);

        let hasPosX = false;
        let hasNegX = false;
        let hasPosY = false;
        let hasNegY = false;
        const quadrants = new Set();

        for (const [, , toVars, position] of motionCalls) {
            expect(position).toBe(0);
            expect(Math.abs(toVars.x)).toBeLessThanOrEqual(10);
            expect(Math.abs(toVars.y)).toBeLessThanOrEqual(10);
            if (toVars.x > 0) hasPosX = true;
            if (toVars.x < 0) hasNegX = true;
            if (toVars.y > 0) hasPosY = true;
            if (toVars.y < 0) hasNegY = true;
            quadrants.add(`${toVars.x >= 0 ? "+" : "-"}${toVars.y >= 0 ? "+" : "-"}`);
        }

        expect(hasPosX && hasNegX && hasPosY && hasNegY).toBe(true);
        expect(quadrants.size).toBeGreaterThanOrEqual(3);

        // Verify particles fade in near t=0 and fade out at the end of the trailer
        const fadeInCalls = timelineMock.fromTo.mock.calls.filter(
            ([el, fromVars]) =>
                el?.classList?.contains("trailer-particle") &&
                fromVars.opacity === 0
        );
        expect(fadeInCalls).toHaveLength(24);
        for (const [, , toVars, startAt] of fadeInCalls) {
            expect(startAt).toBeLessThanOrEqual(0.14);
            expect(toVars.opacity).toBeLessThanOrEqual(0.58);
        }

        const fadeOutCalls = timelineMock.to.mock.calls.filter(
            ([el, toVars]) =>
                el?.classList?.contains("trailer-particle") &&
                toVars.opacity === 0
        );
        expect(fadeOutCalls).toHaveLength(24);
        for (const [, , startAt] of fadeOutCalls) {
            expect(startAt).toBeCloseTo(7.45, 2);
        }

        // Toggle visibility class across play -> pause -> resume
        fireEvent.click(screen.getByRole("button", { name: "Play trailer" }));
        expect(stage.classList.contains("is-playing")).toBe(true);

        fireEvent.click(screen.getByRole("button", { name: "Pause" }));
        expect(stage.classList.contains("is-playing")).toBe(false);

        fireEvent.click(screen.getByRole("button", { name: "Resume trailer" }));
        expect(stage.classList.contains("is-playing")).toBe(true);
    });
});