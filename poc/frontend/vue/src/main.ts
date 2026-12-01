import { createApp } from "vue";
import "../../shared/builder/builder.css";
import "../../shared/styles.css";
import App from "./App.vue";
import { i18n } from "./i18n";

createApp(App).use(i18n).mount("#app");
