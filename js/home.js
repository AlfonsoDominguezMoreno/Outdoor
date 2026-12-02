if (!localStorage.getItem("authToken")) {
  window.location.replace("index.html");
}

const MEMBER_PREFIX = "unido:";
const DIFFICULTY_PREFIX = "Nivel: ";
const GPS_PREFIX = "gps:";

let routesList = [];
let pickerMap = null;
let markerA = null;
let markerB = null;
let routeLine = null;
let pointA = null;
let pointB = null;

document.addEventListener("DOMContentLoaded", () => {
  const user = getStoredUser();
  const userLabel = document.getElementById("user-greeting");
  if (user && userLabel) {
    userLabel.textContent = user.name;
  }

  document.getElementById("btn-logout").addEventListener("click", (e) => {
    e.preventDefault();
    clearSession();
    window.location.replace("index.html");
  });

  document.getElementById("btn-new-project").addEventListener("click", () => openFormModal());
  document.getElementById("btn-close-modal").addEventListener("click", () => closeFormModal());
  document.getElementById("btn-clear-map").addEventListener("click", resetPickerMap);
  document.getElementById("project-form").addEventListener("submit", handleFormSubmit);

  loadRoutes();
});

function initPickerMap() {
  if (pickerMap) return;

  pickerMap = L.map("route-picker-map").setView([27.02, -108.94], 11);

  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18,
    attribution: "Tiles &copy; Esri",
  }).addTo(pickerMap);

  pickerMap.on("click", (e) => {
    if (!pointA) {
      setPointA(e.latlng);
    } else if (!pointB) {
      setPointB(e.latlng);
    } else {
      resetPickerMap();
      setPointA(e.latlng);
    }
  });
}

function createPinIcon(letter, color) {
  return L.divIcon({
    className: "custom-pin-wrapper",
    html: `<div class="map-pin" style="background:${color}">${letter}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function setPointA(latlng) {
  pointA = { lat: Number(latlng.lat.toFixed(5)), lng: Number(latlng.lng.toFixed(5)) };
  if (markerA) pickerMap.removeLayer(markerA);

  markerA = L.marker([pointA.lat, pointA.lng], {
    icon: createPinIcon("A", "#10b981"),
  })
    .addTo(pickerMap)
    .bindPopup("Punto A: Inicio");

  updateMapStatus();
}

function setPointB(latlng) {
  pointB = { lat: Number(latlng.lat.toFixed(5)), lng: Number(latlng.lng.toFixed(5)) };
  if (markerB) pickerMap.removeLayer(markerB);

  markerB = L.marker([pointB.lat, pointB.lng], {
    icon: createPinIcon("B", "#ef4444"),
  })
    .addTo(pickerMap)
    .bindPopup("Punto B: Meta / Cumbre");

  drawRouteConnection();
  updateMapStatus();
}

function drawRouteConnection() {
  if (routeLine) pickerMap.removeLayer(routeLine);
  if (!pointA || !pointB) return;

  routeLine = L.polyline(
    [
      [pointA.lat, pointA.lng],
      [pointB.lat, pointB.lng],
    ],
    {
      color: "#34d399",
      weight: 4,
      dashArray: "8, 8",
    }
  ).addTo(pickerMap);
}

function resetPickerMap() {
  pointA = null;
  pointB = null;
  if (markerA && pickerMap) pickerMap.removeLayer(markerA);
  if (markerB && pickerMap) pickerMap.removeLayer(markerB);
  if (routeLine && pickerMap) pickerMap.removeLayer(routeLine);
  markerA = null;
  markerB = null;
  routeLine = null;
  updateMapStatus();
}

function calculateDistanceKm(a, b) {
  if (!a || !b) return 0;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const calc =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return (2 * R * Math.atan2(Math.sqrt(calc), Math.sqrt(1 - calc))).toFixed(2);
}

function updateMapStatus() {
  const statusEl = document.getElementById("map-status");
  if (!pointA) {
    statusEl.innerHTML = `1. Haz clic en el mapa para fijar el <strong>Punto A (Inicio)</strong>.`;
  } else if (!pointB) {
    statusEl.innerHTML = `Punto A fijado (${pointA.lat}, ${pointA.lng}). Ahora marca el <strong>Punto B (Meta)</strong>.`;
  } else {
    const km = calculateDistanceKm(pointA, pointB);
    statusEl.innerHTML = `Ruta conectada: <strong>${km} km</strong> entre A y B.`;
  }
}

function parseRouteData(project) {
  const rawTechs = Array.isArray(project.technologies) ? project.technologies : [];
  const members = [];
  let difficulty = "Intermedio";
  let coords = null;

  rawTechs.forEach((item) => {
    if (item.startsWith(MEMBER_PREFIX)) {
      const memberInfo = item.slice(MEMBER_PREFIX.length);
      const [id, name] = memberInfo.split("|");
      members.push({
        id: id || memberInfo,
        name: name || id || "Senderista",
        raw: item,
      });
    } else if (item.startsWith(DIFFICULTY_PREFIX)) {
      difficulty = item.slice(DIFFICULTY_PREFIX.length);
    } else if (item.startsWith(GPS_PREFIX)) {
      const [aStr, bStr] = item.slice(GPS_PREFIX.length).split("|");
      if (aStr && bStr) {
        const [latA, lngA] = aStr.split(",").map(Number);
        const [latB, lngB] = bStr.split(",").map(Number);
        if (!Number.isNaN(latA) && !Number.isNaN(latB)) {
          coords = {
            a: { lat: latA, lng: lngA },
            b: { lat: latB, lng: lngB },
          };
        }
      }
    }
  });

  const mountainName = (project.title || "").split(" — ")[0];
  return { members, difficulty, mountainName, coords };
}

function getCurrentUserIdentifier() {
  const user = getStoredUser();
  if (!user) return { id: "anon", name: "Usuario" };
  return {
    id: String(user.id || user._id || user.email),
    name: user.name || user.email || "Usuario",
  };
}

function openFormModal(project = null) {
  const modal = document.getElementById("project-modal");
  const modalTitle = document.getElementById("modal-title");
  const submitBtn = document.getElementById("btn-submit-project");

  modal.classList.remove("hidden");
  initPickerMap();

  setTimeout(() => {
    pickerMap.invalidateSize();
    resetPickerMap();

    if (project) {
      const { difficulty, mountainName, coords } = parseRouteData(project);
      document.getElementById("project-id").value = project._id;
      document.getElementById("proj-mountain").value = mountainName;
      document.getElementById("proj-difficulty").value = difficulty;
      document.getElementById("proj-description").value = project.description || "";

      if (coords) {
        setPointA(coords.a);
        setPointB(coords.b);
        pickerMap.fitBounds(
          [
            [coords.a.lat, coords.a.lng],
            [coords.b.lat, coords.b.lng],
          ],
          { padding: [35, 35] }
        );
      }

      modalTitle.textContent = "Actualizar Montaña";
      submitBtn.textContent = "Guardar Cambios";
    } else {
      document.getElementById("project-form").reset();
      document.getElementById("project-id").value = "";
      modalTitle.textContent = "Registrar Montaña";
      submitBtn.textContent = "Guardar Montaña";
    }
  }, 60);
}

function closeFormModal() {
  document.getElementById("project-modal").classList.add("hidden");
  document.getElementById("project-form").reset();
  document.getElementById("project-id").value = "";
  resetPickerMap();
}

async function loadRoutes() {
  const container = document.getElementById("projects-container");
  container.innerHTML = `<p class="muted">Cargando montañas en el mapa...</p>`;

  try {
    const data = await apiRequest("/projects");
    routesList = Array.isArray(data) ? data : data.projects || [];
    updateStats(routesList);
    renderRoutes(routesList);
  } catch (err) {
    if (!getToken()) {
      window.location.replace("index.html");
      return;
    }
    container.innerHTML = `<p class="feedback error">${err.message}</p>`;
  }
}

function updateStats(list) {
  const currentUser = getCurrentUserIdentifier();
  let totalParticipants = 0;
  let myJoined = 0;

  list.forEach((route) => {
    const { members } = parseRouteData(route);
    totalParticipants += members.length;
    if (members.some((m) => m.id === currentUser.id)) {
      myJoined += 1;
    }
  });

  document.getElementById("total-projects").textContent = list.length;
  document.getElementById("total-members").textContent =
    `${totalParticipants} ${totalParticipants === 1 ? "persona" : "personas"}`;
  document.getElementById("my-joined-count").textContent = myJoined;
}

function renderRoutes(list) {
  const container = document.getElementById("projects-container");
  const currentUser = getCurrentUserIdentifier();

  if (!list.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Todavía no hay montañas trazadas en el mapa.</p>
        <p class="muted">Haz clic en <strong>+ Crear Ruta en Mapa</strong> para marcar el Punto A y Punto B.</p>
      </div>`;
    return;
  }

  container.innerHTML = list
    .map((project) => {
      const { members, difficulty, mountainName, coords } = parseRouteData(project);
      const isJoined = members.some((m) => m.id === currentUser.id);
      const countText =
        members.length === 1 ? "1 persona unida" : `${members.length} personas unidas`;

      const distanceBadge = coords
        ? `<div class="tags-row"><span class="tag"><img src="assets/ubicacion.png" alt="Ubicación" class="tag-icon"> Distancia: ${calculateDistanceKm(coords.a, coords.b)} km</span></div>`
        : "";

      const mapBoxHtml = coords
        ? `<div id="card-map-${project._id}" class="card-mini-map"></div>`
        : `<div class="no-map-banner">Sin coordenadas marcadas (haz clic en Editar para trazar A → B)</div>`;

      const membersNames = members.length
        ? `<p class="members-list"><strong>Inscritos:</strong> ${members
            .map((m) => escapeHtml(m.name))
            .join(", ")}</p>`
        : `<p class="members-list muted">Sé el primero en unirte a esta salida.</p>`;

      const joinButton = isJoined
        ? `<button type="button" class="btn-joined" onclick="toggleJoinRoute('${project._id}')">✓ Unido (Salir de la ruta)</button>`
        : `<button type="button" class="btn-join" onclick="toggleJoinRoute('${project._id}')">+ Unirme a esta ruta</button>`;

      return `
        <article class="project-card">
          ${mapBoxHtml}
          <div class="project-body">
            <div class="card-top-meta">
              <span class="badge">${escapeHtml(difficulty)}</span>
              <span class="count-badge">👥 ${countText}</span>
            </div>

            <h3>${escapeHtml(mountainName)}</h3>

            <p class="project-desc">${escapeHtml(project.description)}</p>

            ${distanceBadge}

            <div class="participants-box">
              ${membersNames}
            </div>

            ${joinButton}
          </div>

          <div class="project-actions">
            <button type="button" class="btn-secondary" onclick="editRouteById('${project._id}')">Editar</button>
            <button type="button" class="btn-danger" onclick="removeRoute('${project._id}')">Eliminar</button>
          </div>
        </article>`;
    })
    .join("");

  list.forEach((project) => {
    const { coords } = parseRouteData(project);
    if (!coords) return;

    const mapEl = document.getElementById(`card-map-${project._id}`);
    if (!mapEl) return;

    const miniMap = L.map(mapEl, {
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 18,
    }).addTo(miniMap);

    L.marker([coords.a.lat, coords.a.lng], { icon: createPinIcon("A", "#10b981") }).addTo(miniMap);
    L.marker([coords.b.lat, coords.b.lng], { icon: createPinIcon("B", "#ef4444") }).addTo(miniMap);

    const line = L.polyline(
      [
        [coords.a.lat, coords.a.lng],
        [coords.b.lat, coords.b.lng],
      ],
      { color: "#34d399", weight: 4, dashArray: "6, 6" }
    ).addTo(miniMap);

    miniMap.fitBounds(line.getBounds(), { padding: [28, 28] });
  });
}

window.toggleJoinRoute = async function (routeId) {
  const project = routesList.find((r) => r._id === routeId);
  if (!project) return;

  const currentUser = getCurrentUserIdentifier();
  const { members, difficulty, mountainName, coords } = parseRouteData(project);
  const alreadyJoined = members.some((m) => m.id === currentUser.id);

  const updatedMembers = alreadyJoined
    ? members.filter((m) => m.id !== currentUser.id).map((m) => m.raw)
    : [...members.map((m) => m.raw), `${MEMBER_PREFIX}${currentUser.id}|${currentUser.name}`];

  const rebuiltTechnologies = [
    `${DIFFICULTY_PREFIX}${difficulty}`,
    ...(coords ? [`${GPS_PREFIX}${coords.a.lat},${coords.a.lng}|${coords.b.lat},${coords.b.lng}`] : []),
    ...updatedMembers,
  ];

  try {
    await apiRequest(`/projects/${routeId}`, {
      method: "PUT",
      body: JSON.stringify({
        title: mountainName,
        description: project.description,
        technologies: rebuiltTechnologies,
        images: project.images || [],
      }),
    });

    await loadRoutes();
  } catch (err) {
    alert(`No se pudo actualizar tu asistencia: ${err.message}`);
  }
};

async function handleFormSubmit(e) {
  e.preventDefault();

  if (!pointA || !pointB) {
    alert("Selecciona tanto el Punto A (Inicio) como el Punto B (Meta) haciendo clic en el mapa.");
    return;
  }

  const submitBtn = document.getElementById("btn-submit-project");
  submitBtn.disabled = true;
  submitBtn.textContent = "Guardando...";

  const routeId = document.getElementById("project-id").value;
  const user = getStoredUser();
  const currentUser = getCurrentUserIdentifier();

  const mountainName = document.getElementById("proj-mountain").value.trim();
  const difficulty = document.getElementById("proj-difficulty").value;

  let preservedMembers = [`${MEMBER_PREFIX}${currentUser.id}|${currentUser.name}`];
  if (routeId) {
    const existing = routesList.find((r) => r._id === routeId);
    if (existing) {
      preservedMembers = parseRouteData(existing).members.map((m) => m.raw);
    }
  }

  const body = {
    title: mountainName,
    description: document.getElementById("proj-description").value.trim(),
    technologies: [
      `${DIFFICULTY_PREFIX}${difficulty}`,
      `${GPS_PREFIX}${pointA.lat},${pointA.lng}|${pointB.lat},${pointB.lng}`,
      ...preservedMembers,
    ],
    images: [],
  };

  if (user && (user.id || user._id)) {
    body.userId = user.id || user._id;
  }

  try {
    if (routeId) {
      await apiRequest(`/projects/${routeId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
    } else {
      await apiRequest("/projects", {
        method: "POST",
        body: JSON.stringify(body),
      });
    }

    closeFormModal();
    await loadRoutes();
  } catch (err) {
    alert(`Error al guardar la montaña: ${err.message}`);
  } finally {
    submitBtn.disabled = false;
  }
}

window.editRouteById = async function (id) {
  try {
    const data = await apiRequest(`/projects/${id}`);
    const target = data.project || data;
    openFormModal(target);
  } catch (err) {
    const fallback = routesList.find((r) => r._id === id);
    if (fallback) {
      openFormModal(fallback);
    } else {
      alert(`No se pudo cargar la montaña: ${err.message}`);
    }
  }
};

window.removeRoute = async function (id) {
  const confirmed = confirm("¿Seguro que deseas eliminar esta montaña?");
  if (!confirmed) return;

  try {
    await apiRequest(`/projects/${id}`, {
      method: "DELETE",
    });
    await loadRoutes();
  } catch (err) {
    alert(err.message);
  }
};

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}
