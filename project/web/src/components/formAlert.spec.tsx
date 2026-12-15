import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormAlert } from "./formAlert";

describe("FormAlert", () => {
  it("announces an error immediately", () => {
    render(<FormAlert tone="error">Identifiants incorrects.</FormAlert>);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Identifiants incorrects.",
    );
  });

  it("announces a success politely", () => {
    render(<FormAlert tone="success">Compte créé.</FormAlert>);

    expect(screen.getByRole("status")).toHaveTextContent("Compte créé.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
