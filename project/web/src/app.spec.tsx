import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./app";

describe("App", () => {
  it("shows the product name as the only main heading", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { level: 1, name: "AREA" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
