import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { changeLanguage, initI18n } from "../i18n/i18n";
import { LanguageSelect } from "./languageSelect";

describe("LanguageSelect", () => {
  beforeEach(async () => {
    await initI18n();
    await changeLanguage("fr");
  });

  it("translates its label and updates the page language", async () => {
    render(<LanguageSelect />);

    await userEvent.selectOptions(screen.getByLabelText("Langue"), "en");

    expect(await screen.findByLabelText("Language")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("area.language")).toBe("en");
  });

  it("shows each language name in its own language", () => {
    render(<LanguageSelect />);

    expect(screen.getByRole("option", { name: "English" })).toHaveAttribute(
      "lang",
      "en",
    );
    expect(screen.getByRole("option", { name: "Français" })).toHaveAttribute(
      "lang",
      "fr",
    );
  });
});
