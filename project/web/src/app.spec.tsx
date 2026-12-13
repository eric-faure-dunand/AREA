import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { App } from "./app";
import { initI18n } from "./i18n/i18n";

describe("App", () => {
  beforeAll(async () => {
    await initI18n();
  });

  it("shows the product name as the only main heading", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", { level: 1, name: "AREA" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("offers a language choice", () => {
    render(<App />);

    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });
});
