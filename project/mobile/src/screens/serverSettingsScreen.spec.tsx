import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { jsonResponse } from "../api/testFetch";
import { SERVER_URL_STORAGE_KEY } from "../hooks/useServerSettings";
import { strings } from "../i18n/strings";
import { ServerSettingsScreen } from "./serverSettingsScreen";

const SERVER_URL = "http://192.168.1.10:8080";

function submit(text: string) {
  fireEvent.changeText(
    screen.getByLabelText(strings.serverSettings.inputLabel),
    text,
  );
  fireEvent.press(screen.getByText(strings.serverSettings.save));
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ServerSettingsScreen when saving", () => {
  it("tests, saves and confirms a reachable server", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "ok" }));
    render(<ServerSettingsScreen />);

    submit(`${SERVER_URL}/`);

    expect(
      await screen.findByText(strings.serverSettings.saved),
    ).toBeOnTheScreen();
    await expect(AsyncStorage.getItem(SERVER_URL_STORAGE_KEY)).resolves.toBe(
      SERVER_URL,
    );
  });

  it("shows an error and calls no server for an invalid address", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch");
    render(<ServerSettingsScreen />);

    submit("192.168.1.10:8080");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.serverSettings.invalid,
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("shows an error and saves nothing for an unreachable server", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Network request failed"));
    render(<ServerSettingsScreen />);

    submit(SERVER_URL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      strings.serverSettings.unreachable,
    );
    await expect(
      AsyncStorage.getItem(SERVER_URL_STORAGE_KEY),
    ).resolves.toBeNull();
  });
});

describe("ServerSettingsScreen when opening", () => {
  it("shows the address saved on the device", async () => {
    await AsyncStorage.setItem(SERVER_URL_STORAGE_KEY, SERVER_URL);
    render(<ServerSettingsScreen />);

    await waitFor(() => {
      expect(
        screen.getByLabelText(strings.serverSettings.inputLabel),
      ).toHaveDisplayValue(SERVER_URL);
    });
  });
});
