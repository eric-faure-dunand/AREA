import { render, screen } from "@testing-library/react-native";

import { HomeScreen } from "./homeScreen";

describe("HomeScreen", () => {
  it("shows the product name as a header for screen readers", () => {
    render(<HomeScreen />);

    expect(screen.getByRole("header", { name: "AREA" })).toBeOnTheScreen();
  });

  it("does not expose any other header", () => {
    render(<HomeScreen />);

    expect(screen.getAllByRole("header")).toHaveLength(1);
  });
});
