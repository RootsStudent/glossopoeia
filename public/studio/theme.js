/* Applies the light/dark choice made anywhere in Glossopoeia before the studio paints. */
(function () {
  try {
    var t = localStorage.getItem("theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  } catch (e) {}
})();
