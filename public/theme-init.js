(() => {
  let choice = null;
  try {
    choice = localStorage.getItem("kinora_theme_v1");
  } catch {
    choice = null;
  }
  const dark = choice === "dark" || (choice !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
