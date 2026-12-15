import { fireEvent, render, screen } from "@testing-library/react-native";

import { strings } from "../i18n/strings";
import { HomeScreen } from "./homeScreen";

describe("HomeScreen", () => {
  it("shows the product name as a header for screen readers", () => {
    render(<HomeScreen onOpenServerSettings={jest.fn()} />);

    expect(screen.getByRole("header", { name: "AREA" })).toBeOnTheScreen();
  });

  it("does not expose any other header", () => {
    render(<HomeScreen onOpenServerSettings={jest.fn()} />);

    expect(screen.getAllByRole("header")).toHaveLength(1);
  });

  it("asks to open the server settings when the button is pressed", () => {
    const onOpenServerSettings = jest.fn();
    render(<HomeScreen onOpenServerSettings={onOpenServerSettings} />);

    fireEvent.press(screen.getByText(strings.home.openServerSettings));

    expect(onOpenServerSettings).toHaveBeenCalledTimes(1);
  });
});
