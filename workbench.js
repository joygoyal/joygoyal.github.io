const workbench = document.getElementById("workbench");
const scene = document.getElementById("scene");
const waypoints = [...workbench.querySelectorAll(".scene-waypoints [data-stop]")];
const motionToggle = document.getElementById("motion-toggle");
const sceneStatus = document.getElementById("scene-status");
const sceneCount = document.getElementById("scene-count");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrowScreen = window.matchMedia("(max-width: 43rem), (max-width: 58rem) and (max-height: 32rem) and (pointer: coarse)");
const stationRoutes = {
  home: "#top",
  java: "#javapath",
  aurevia: "#aurevia",
  operations: "#experience",
  skills: "#skills",
  contact: "#contact"
};

const stations = [...scene.querySelectorAll(".station")].map((element, index) => {
  const id = element.id.replace("station-", "");
  const waypoint = waypoints.find(button => button.dataset.stop === id);

  return {
    id,
    index,
    element,
    waypoint,
    name: waypoint.textContent,
    heading: element.querySelector("h1, h2"),
    position: { x: 0, y: 0 }
  };
});

const camera = {
  x: 0, y: 0, targetX: 0, targetY: 0,
  tiltX: 0, tiltY: 0, targetTiltX: 0, targetTiltY: 0
};
let active = stations[0];
let frame = 0;
let lastFrame = 0;
let gesture;
let suppressObjectClick = false;
let pendingFocus;
let enteringStation;
let reduceMotion = motionPreference.matches;
let userMotionChoice;

function paintCamera() {
  scene.style.setProperty("--camera-x", `${camera.x.toFixed(2)}px`);
  scene.style.setProperty("--camera-y", `${camera.y.toFixed(2)}px`);
  scene.style.setProperty("--parallax-x", `${camera.tiltX.toFixed(2)}px`);
  scene.style.setProperty("--parallax-y", `${camera.tiltY.toFixed(2)}px`);
}

function advanceCamera(timestamp) {
  const elapsed = lastFrame ? Math.min(timestamp - lastFrame, 50) : 16;
  const response = narrowScreen.matches ? (gesture?.dragging ? 24 : 78) : (gesture?.dragging ? 36 : 125);
  const easing = reduceMotion ? 1 : 1 - Math.exp(-elapsed / response);
  const motion = [
    ["x", "targetX"], ["y", "targetY"],
    ["tiltX", "targetTiltX"], ["tiltY", "targetTiltY"]
  ];

  let settled = true;
  for (const [value, target] of motion) {
    const remaining = camera[target] - camera[value];
    if (Math.abs(remaining) <= .4) {
      camera[value] = camera[target];
    } else {
      camera[value] += remaining * easing;
      if (easing < 1) settled = false;
    }
  }
  paintCamera();

  if (!settled) {
    lastFrame = timestamp;
    frame = requestAnimationFrame(advanceCamera);
    return;
  }

  frame = 0;
  lastFrame = 0;
  if (enteringStation) {
    enteringStation.element.inert = false;
    enteringStation.element.removeAttribute("aria-hidden");
    sceneStatus.textContent = enteringStation.name;
    scene.classList.remove("is-moving");
    enteringStation = undefined;
  }
  if (pendingFocus) {
    pendingFocus.focus({ preventScroll: true });
    pendingFocus = undefined;
  }
}

function requestCamera() {
  if (!frame) frame = requestAnimationFrame(advanceCamera);
}

function moveTo(station, focusHeading = false) {
  const leaving = active !== station;
  if (leaving && active.element.contains(document.activeElement)) {
    station.waypoint.focus({ preventScroll: true });
  }

  if (leaving) {
    enteringStation = station;
    scene.classList.add("is-moving");
  }

  active = station;
  scene.dataset.current = station.id;
  sceneCount.textContent = `${station.index + 1}/${stations.length}`;
  for (const stop of stations) {
    const selected = stop === station;
    stop.element.classList.toggle("is-active", selected);
    const interactive = selected && !enteringStation;
    stop.element.inert = !interactive;
    if (interactive) stop.element.removeAttribute("aria-hidden");
    else stop.element.setAttribute("aria-hidden", "true");
    stop.waypoint.setAttribute("aria-pressed", String(selected));
  }

  camera.targetX = station.position.x;
  camera.targetY = station.position.y;
  camera.targetTiltX = 0;
  camera.targetTiltY = 0;
  pendingFocus = focusHeading ? station.heading : undefined;
  requestCamera();
}

function positionStations() {
  const { width, height } = scene.getBoundingClientRect();
  for (const station of stations) {
    const x = narrowScreen.matches ? station.index * width : Number(station.element.dataset.x) * width * .88;
    const y = narrowScreen.matches ? 0 : Number(station.element.dataset.y) * height;
    station.position = { x, y };
    station.element.style.setProperty("--stop-x", `${x}px`);
    station.element.style.setProperty("--stop-y", `${y}px`);
  }

  camera.x = camera.targetX = active.position.x;
  camera.y = camera.targetY = active.position.y;
  paintCamera();
}

function visit(station, focusHeading = false) {
  const route = stationRoutes[station.id];
  if (location.hash !== route && (active !== station || location.hash)) history.pushState(null, "", route);
  moveTo(station, focusHeading);
}

function syncRoute() {
  const route = location.hash;
  const station = route === "#projects" || !route
    ? stations[0]
    : stations.find(stop => stationRoutes[stop.id] === route);

  if (!station) return;
  for (const panel of [...document.querySelectorAll(".project-dialog[open]")].reverse()) panel.close();
  moveTo(station);
  if (route === "#projects") document.querySelector(".nav-projects").click();
}

for (const trigger of document.querySelectorAll("[data-stop]")) {
  trigger.addEventListener("click", event => {
    if (trigger.matches("a")) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
    }
    const stop = stations.find(station => station.id === trigger.dataset.stop);
    visit(stop, !trigger.closest(".scene-waypoints"));
  });
}

window.addEventListener("hashchange", syncRoute);

for (const button of waypoints) {
  button.addEventListener("keydown", event => {
    const index = waypoints.indexOf(button);
    const nextIndex = {
      ArrowLeft: (index + waypoints.length - 1) % waypoints.length,
      ArrowRight: (index + 1) % waypoints.length,
      Home: 0,
      End: waypoints.length - 1
    }[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    waypoints[nextIndex].focus({ preventScroll: true });
    visit(stations[nextIndex]);
  });
}

scene.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  const control = event.target.closest("button, a, select, input");
  if (control && !control.matches(".scene-object")) return;

  suppressObjectClick = false;
  if (!control && event.pointerType === "mouse") event.preventDefault();

  gesture = {
    id: event.pointerId, x: event.clientX, y: event.clientY,
    cameraX: camera.x, cameraY: camera.y, station: active, startTime: event.timeStamp, dragging: false
  };
});

scene.addEventListener("pointermove", event => {
  if (gesture?.id !== event.pointerId) {
    if (event.pointerType === "mouse" && !reduceMotion && !narrowScreen.matches) {
      const bounds = scene.getBoundingClientRect();
      camera.targetTiltX = ((event.clientX - bounds.left) / bounds.width - .5) * 33;
      camera.targetTiltY = ((event.clientY - bounds.top) / bounds.height - .5) * 25;
      requestCamera();
    }
    return;
  }

  const deltaX = event.clientX - gesture.x;
  const deltaY = event.clientY - gesture.y;
  const horizontal = narrowScreen.matches;
  if (!gesture.dragging) {
    if (horizontal && Math.abs(deltaY) > 10 && Math.abs(deltaY) >= Math.abs(deltaX)) {
      gesture = undefined;
      return;
    }
    if (horizontal ? Math.abs(deltaX) < 10 : Math.hypot(deltaX, deltaY) < 10) return;
    gesture.dragging = true;
    suppressObjectClick = true;
    scene.classList.add("is-dragging");
    scene.setPointerCapture(event.pointerId);
  }

  if (horizontal) {
    const start = gesture.station.index;
    const previous = stations[start - 1]?.position.x ?? gesture.station.position.x - 32;
    const next = stations[start + 1]?.position.x ?? gesture.station.position.x + 32;
    camera.targetX = Math.max(previous, Math.min(next, gesture.cameraX - deltaX));
    camera.targetY = 0;
    requestCamera();
    return;
  }

  const minX = Math.min(...stations.map(stop => stop.position.x));
  const maxX = Math.max(...stations.map(stop => stop.position.x));
  const minY = Math.min(...stations.map(stop => stop.position.y));
  const maxY = Math.max(...stations.map(stop => stop.position.y));
  camera.targetX = Math.min(maxX + 45, Math.max(minX - 45, gesture.cameraX - deltaX));
  camera.targetY = Math.min(maxY + 45, Math.max(minY - 45, gesture.cameraY - deltaY));
  requestCamera();
});

function finishGesture(event) {
  if (event.pointerId !== gesture?.id) return;
  const drag = gesture;
  gesture = undefined;
  scene.classList.remove("is-dragging");

  if (!drag.dragging) return;
  if (event.type !== "pointerup") {
    moveTo(active);
    return;
  }

  if (narrowScreen.matches) {
    const delta = event.clientX - drag.x;
    const distance = Math.abs(delta);
    const longSwipe = distance >= Math.min(64, scene.clientWidth * .16);
    const quickSwipe = distance >= 28 && event.timeStamp - drag.startTime < 230;
    const offset = delta < 0 ? 1 : -1;
    const next = longSwipe || quickSwipe ? stations[drag.station.index + offset] : undefined;
    visit(next ?? drag.station);
    return;
  }

  const deltaX = camera.targetX - drag.cameraX;
  const deltaY = camera.targetY - drag.cameraY;
  const projectedX = camera.targetX + Math.max(-scene.clientWidth * .24, Math.min(scene.clientWidth * .24, deltaX * .7));
  const projectedY = camera.targetY + Math.max(-scene.clientHeight * .22, Math.min(scene.clientHeight * .22, deltaY * .55));
  const distance = stop => Math.hypot(stop.position.x - projectedX, stop.position.y - projectedY);
  visit(stations.reduce((nearest, stop) => distance(stop) < distance(nearest) ? stop : nearest));
}

scene.addEventListener("pointerup", finishGesture);
scene.addEventListener("pointercancel", finishGesture);
scene.addEventListener("lostpointercapture", finishGesture);
scene.addEventListener("click", event => {
  if (suppressObjectClick && event.detail > 0 && event.target.closest(".scene-object")) {
    event.preventDefault();
    event.stopPropagation();
  }
  suppressObjectClick = false;
}, { capture: true });
scene.addEventListener("pointerleave", () => {
  if (!gesture?.dragging) gesture = undefined;
  camera.targetTiltX = 0;
  camera.targetTiltY = 0;
  requestCamera();
});

function applyMotionPreference() {
  reduceMotion = userMotionChoice ?? motionPreference.matches;
  workbench.dataset.motion = reduceMotion ? "reduced" : "full";
  motionToggle.setAttribute("aria-pressed", String(reduceMotion));
  if (reduceMotion) {
    camera.targetTiltX = 0;
    camera.targetTiltY = 0;
    requestCamera();
  }
}

motionToggle.addEventListener("click", () => {
  userMotionChoice = !reduceMotion;
  applyMotionPreference();
});

motionPreference.addEventListener("change", applyMotionPreference);
new ResizeObserver(positionStations).observe(scene);
syncRoute();
positionStations();
applyMotionPreference();
workbench.classList.add("is-ready");
