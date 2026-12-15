import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TextField } from "./textField";

describe("TextField", () => {
  it("is reachable through its label", () => {
    render(<TextField label="Adresse e-mail" name="email" type="email" />);

    const input = screen.getByLabelText("Adresse e-mail");
    expect(input).toHaveAttribute("name", "email");
    expect(input).toHaveAttribute("aria-invalid", "false");
  });

  it("links its error message to the field", () => {
    render(
      <TextField
        label="Adresse e-mail"
        name="email"
        error="Adresse e-mail invalide."
      />,
    );

    const input = screen.getByLabelText("Adresse e-mail");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Adresse e-mail invalide.");
  });
});
