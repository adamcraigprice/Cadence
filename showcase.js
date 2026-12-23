// Theme switch for the embedded screens, and the ring illustration.
(function () {
  var frames = Array.prototype.slice.call(document.querySelectorAll("iframe[data-screen]"));
  var buttons = Array.prototype.slice.call(document.querySelectorAll(".theme button"));

  // Bump when the screens are rebuilt, so browsers don't mix old and new.
  var VERSION = "4";

  function setTheme(theme) {
    frames.forEach(function (f) {
      var src = "screens/" + f.getAttribute("data-screen") + "?v=" + VERSION + (theme === "dark" ? "&theme=dark" : "");
      if (f.getAttribute("src") !== src) f.setAttribute("src", src);
    });
    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-theme") === theme));
    });
  }
  buttons.forEach(function (b) {
    b.addEventListener("click", function () { setTheme(b.getAttribute("data-theme")); });
  });
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) setTheme("dark");

  // A 29-day cycle drawn the way the app draws it: one slice per day.
  var svg = document.getElementById("ring-demo");
  if (!svg) return;
  var ns = "http://www.w3.org/2000/svg";
  var phases = [];
  for (var d = 0; d < 29; d++) {
    phases.push(d < 5 ? "menstrual" : d < 13 ? "follicular" : d < 18 ? "ovulation" : "luteal");
  }
  var today = 16, c = 150, r = 120, step = 360 / phases.length, gap = 1.6;
  function pt(deg, rad) {
    var a = (deg - 90) * Math.PI / 180;
    return [c + rad * Math.cos(a), c + rad * Math.sin(a)];
  }
  function arc(a, b) {
    var p = pt(a, r), q = pt(b, r);
    return "M " + p[0].toFixed(2) + " " + p[1].toFixed(2) + " A " + r + " " + r + " 0 0 1 " + q[0].toFixed(2) + " " + q[1].toFixed(2);
  }
  var track = document.createElementNS(ns, "circle");
  track.setAttribute("cx", c); track.setAttribute("cy", c); track.setAttribute("r", r);
  track.setAttribute("fill", "none"); track.setAttribute("stroke", "var(--line)");
  svg.appendChild(track);
  phases.forEach(function (ph, i) {
    var p = document.createElementNS(ns, "path");
    p.setAttribute("d", arc(i * step + gap / 2, (i + 1) * step - gap / 2));
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "var(--" + ph + ")");
    p.setAttribute("stroke-width", i === today ? 24 : 18);
    if (i > today) p.setAttribute("stroke-opacity", "0.32");
    svg.appendChild(p);
  });
  var m = pt((today + 0.5) * step, r);
  [["14", "var(--card)", "var(--ink)"], ["4.5", "var(--ink)", "none"]].forEach(function (o) {
    var dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", m[0]); dot.setAttribute("cy", m[1]); dot.setAttribute("r", o[0]);
    dot.setAttribute("fill", o[1]); dot.setAttribute("stroke", o[2]); dot.setAttribute("stroke-width", "2.5");
    svg.appendChild(dot);
  });
  [["Cycle day", 122, 13, "var(--muted)", "var(--sans)", "600"], ["17", 186, 74, "var(--ink)", "var(--display)", "400"], ["Ovulation", 214, 14, "var(--muted)", "var(--sans)", "400"]].forEach(function (t) {
    var el = document.createElementNS(ns, "text");
    el.setAttribute("x", c); el.setAttribute("y", t[1]); el.setAttribute("text-anchor", "middle");
    el.setAttribute("font-size", t[2]); el.setAttribute("fill", t[3]);
    el.setAttribute("font-family", t[4]); el.setAttribute("font-weight", t[5]);
    if (t[0] === "Cycle day") el.setAttribute("letter-spacing", "2.4");
    el.textContent = t[0] === "Cycle day" ? "CYCLE DAY" : t[0];
    svg.appendChild(el);
  });
})();
