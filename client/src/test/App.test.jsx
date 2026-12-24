import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup } from "@testing-library/react";
import App from "../App";

vi.mock("gsap", () => ({
    gsap: {
        timeline: () => ({
            fromTo: vi.fn().mockReturnThis(),
            to: vi.fn().mockReturnThis(),
            kill: vi.fn(),
            play: vi.fn(),
            pause: vi.fn(),
            restart: vi.fn(),
            progress: () => 0,
        }),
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

beforeEach(() => {
    vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
            ok: true,
            json: async () => mockResponse,
        })
    );
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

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
        render(<App />);

        await screen.findByText("The Secret Kingdom");

        fireEvent.click(screen.getByRole("button", { name: "View" }));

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
                expect.stringContaining("region=de-DE")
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
});