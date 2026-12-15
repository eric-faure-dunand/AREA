import { mount } from "svelte";
import "../../shared/styles.css";
import App from "./App.svelte";
import "./i18n";

mount(App, { target: document.getElementById("app")! });
