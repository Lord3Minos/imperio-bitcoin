import pages from "./routes.json";
import { mountEditorial } from "../assets/js/script.js";
import { mountEdition } from "../assets/js/edition.js";
import { mountBitcoinTerminal } from "../assets/js/bitcoin-terminal.js";
import { mountRadio } from "../assets/js/radio.js";
import { startNavigation } from "../assets/js/navigation.js";

function mountPage(route, signal) {
  window.imperivmAppearance(route, signal);
  const mounts = [mountEditorial(route, signal), mountEdition(route, signal)];
  mountBitcoinTerminal(route, signal);
  if (route.dataset.route === "conta.html") {
    mounts.push(import("./conta.js").then(({ mountAccount }) => {
      if (!signal.aborted) return mountAccount(route, signal);
    }));
  }
  if (route.dataset.route === "curia.html") {
    mounts.push(import("./curia.js").then(({ mountCuria }) => {
      if (!signal.aborted) return mountCuria(route, signal);
    }));
  }
  return Promise.all(mounts);
}

mountRadio(document.querySelector("[data-radio]"));
startNavigation(pages, mountPage);
