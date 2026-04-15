// ── CONSTANTS ────────────────────────────────────────────────────────────────

const HYDERABAD_BOUNDS = L.latLngBounds([17.24, 78.24], [17.57, 78.62]);
const STUDY_RASTER_BOUNDS = L.latLngBounds([17.2958593, 78.3829722], [17.4725986, 78.5365507]);

const RISK_COLORS = {
  1: "#18b7a0",
  2: "#54d26f",
  3: "#e6be31",
  4: "#ff8f3d",
  5: "#eb5757",
};

const RISK_LABELS = {
  1: "Very Low Risk",
  2: "Low Risk",
  3: "Moderate Risk",
  4: "High Risk",
  5: "Very High Risk",
};

const RISK_TEMPERATURES = {
  1: "< 28°C",
  2: "28–34°C",
  3: "34–38°C",
  4: "38–42°C",
  5: "> 42°C",
};

const MODEL_ARCHITECTURE = window.NN_ARCHITECTURE || {
  modelName: "RQ1 Spatial Temperature Predictor",
  version: "fallback",
  architectureFile: "nn-architecture.js",
  documentationFile: "NN_ARCHITECTURE.md",
  inputFeatures: ["Latitude", "Longitude"],
  layerSizes: [2, 12, 8, 1],
  hiddenActivation: "tanh",
  outputActivation: "linear",
  learningRate: 0.045,
  epochs: 4200,
  seed: 42,
};

// ── QUERY CONTENT ────────────────────────────────────────────────────────────

const queryContent = {
  rq1: {
    shortLabel: "RQ1",
    title: "LST Classification",
    description: "Landsat 8 Band 10 thermal data (May 2023) was converted to LST in °C then reclassified into 5 heat risk zones using QGIS Reclassify by Table. DN values 1–5 represent Very Low to Very High risk.",
    details: [
      ["Tool", "Processing Toolbox → Reclassify by Table"],
      ["Input", "LST_GHMC.tif (Landsat B10 derived)"],
      ["Output", "Heat_Risk_Zones.tif / Risk1.tif"],
      ["Key finding", "~65% of GHMC in High or Very High risk"],
    ],
  },
  rq2: {
    shortLabel: "RQ2",
    title: "NDVI vs LST Overlay",
    description: "Raster Calculator expression (LST−35)×(NDVI−0.3) identifies pixels where high LST and low NDVI coincide — the strongest urban heat hotspots with no vegetation cooling.",
    details: [
      ["Tool", "Raster Calculator"],
      ["Expression", "(LST_GHMC@1 − 35) × (NDVI_GHMC@1 − 0.3)"],
      ["Output", "NDVI_LST_Overlay.tif"],
      ["Finding", "Strong inverse correlation — vegetation cools up to 8°C"],
    ],
  },
  rq3: {
    shortLabel: "RQ3",
    title: "Ward Heat Zones",
    description: "Zonal Statistics computed mean, min, max and std dev LST for each 2km×2km grid zone. 64 zones generated via Python (official ward boundaries unavailable online).",
    details: [
      ["Tool", "Processing Toolbox → Zonal Statistics"],
      ["Zones", "64 grid cells (2km×2km)"],
      ["Min mean LST", "35.2°C (north, near Hussain Sagar)"],
      ["Max mean LST", "45.4°C (south, urban core)"],
    ],
  },
  rq4: {
    shortLabel: "RQ4",
    title: "Urban Heat Island",
    description: "Binary raster: (LST > 38) × (NDBI > −0.1). Value 1 = confirmed UHI zone (high thermal signature AND high built-up density). Shown here by filtering DN ≥ 4 from classified polygons.",
    details: [
      ["Tool", "Raster Calculator"],
      ["Expression", "(LST > 38) × (NDBI > −0.1)"],
      ["Output", "UHI_Intensity.tif"],
      ["Finding", "UHI covers majority of built-up core"],
    ],
  },
  rq5: {
    shortLabel: "RQ5",
    title: "Slope & Terrain",
    description: "Slope derived from SRTM DEM 30m using Raster → Analysis → Slope. GHMC is predominantly flat (0–5°) on the Deccan Plateau — flat terrain means no topographic airflow, amplifying heat retention.",
    details: [
      ["Tool", "Raster → Analysis → Slope"],
      ["Input", "DEM_GHMC.tif (472–637m elevation)"],
      ["Result", "Mostly 0–5° slope across GHMC"],
      ["Implication", "No topographic cooling — heat accumulates"],
    ],
  },
  rq6: {
    shortLabel: "RQ6",
    title: "Solar Potential",
    description: "High LST zones (DN = 5, LST > 42°C) identified as optimal for rooftop solar panels. High surface temperature = high solar irradiance = maximum electricity generation potential.",
    details: [
      ["Expression", "if(Heat_Risk = 5, 1, 0)"],
      ["Logic", "High LST → High solar irradiance"],
      ["Output", "Solar_Optimal.tif (gold = optimal zones)"],
      ["Benefit", "Turns heat problem into energy opportunity"],
    ],
  },
  vq1: {
    shortLabel: "VQ1",
    title: "Water Cooling Buffer",
    description: "500m dissolved buffer around all water bodies identifies natural urban cooling zones. Hussain Sagar and Musi River create large east-west cooling corridors.",
    details: [
      ["Tool", "Vector → Geoprocessing → Buffer"],
      ["Distance", "500 metres, Dissolve = Yes"],
      ["Output", "Water_Bodies_Buffer_500m.gpkg"],
      ["Finding", "87 lakes provide distributed 500m cooling influence"],
    ],
  },
  vq2: {
    shortLabel: "VQ2",
    title: "Ward Choropleth",
    description: "LST zonal statistics joined to 64 ward grid zones and displayed as a graduated choropleth. Shows clear spatial heat gradient from cool north to hot south across GHMC.",
    details: [
      ["Layer", "Ward Heat Zones (LST_mean field)"],
      ["Symbology", "Graduated → Reds → Natural Breaks 5 classes"],
      ["Gradient", "10°C difference north to south"],
      ["Finding", "Central GHMC zones consistently hottest"],
    ],
  },
  vq3: {
    shortLabel: "VQ3",
    title: "Industrial Heat Zones",
    description: "Intersection of industrial land parcels with Very High Risk (DN=5) zones. Workers in these areas face compound occupational and environmental heat stress.",
    details: [
      ["Tool", "GDAL Polygonize → Filter → Intersection"],
      ["Filter", "risk_level = 5 (Very High only)"],
      ["Output", "VQ3_Vulnerable_Industrial_Areas.gpkg"],
      ["Finding", "18 industrial parcels in eastern GHMC"],
    ],
  },
  vq4: {
    shortLabel: "VQ4",
    title: "Healthcare Gaps",
    description: "Difference operation subtracts 500m hospital buffers from Very High Risk zones. Remaining areas = extreme heat with NO hospital within 500m — critical public health vulnerability.",
    details: [
      ["Tool", "Vector → Geoprocessing → Difference"],
      ["Input", "Very High Risk zones"],
      ["Overlay", "Hospital 500m buffers"],
      ["Finding", "Large peripheral areas severely underserved"],
    ],
  },
  vq5: {
    shortLabel: "VQ5",
    title: "Heat Road Corridors",
    description: "Intersection of road network with Very High Risk zones identifies hottest commuter and pedestrian corridors. Recommends: tree-lined streets, cool pavement, shading infrastructure.",
    details: [
      ["Tool", "Vector → Geoprocessing → Intersection"],
      ["Input", "Roads_GHMC + Risk Zone Vector"],
      ["Output", "Heat_Road_Corridors.gpkg"],
      ["Finding", "Central GHMC roads almost entirely in extreme heat"],
    ],
  },
  km: {
    shortLabel: "ML",
    title: "K-Means Cluster",
    description: "K-Means (k=5) implemented from scratch using NumPy (sklearn unavailable in QGIS Mac due to libgfortran error). Features: LST, NDVI, NDBI normalised. Clusters sorted by LST centroid. Validates RQ1 thresholds.",
    details: [
      ["Features", "LST, NDVI, NDBI (normalised)"],
      ["Iterations", "50 max, converges at ~1e-4"],
      ["Sorting", "Cluster 1 = coolest, Cluster 5 = hottest"],
      ["Finding", "Identical spatial patterns to RQ1"],
    ],
  },
  nn: {
    shortLabel: "NN",
    title: "Latitude-Longitude Temperature Prediction",
    description: "Feed-forward neural network trained on ward-zone centroid coordinates and spatially expanded input features. Clicking inside the study area predicts the expected land surface temperature for that location.",
    details: [
      ["Architecture", "Separate file: nn-architecture.js"],
      ["Inputs", "Latitude, Longitude, Latitude^2, Longitude^2, Latitude x Longitude"],
      ["Training labels", "Ward zone LST_mean (°C)"],
      ["Goal", "Interactive temperature prediction for clicked locations"],
    ],
  },
};

// ── DATA PREPARATION ─────────────────────────────────────────────────────────

// FIX: derive UHI data from heatRiskData by filtering DN >= 4
const uhiFeatures = heatRiskData.features.filter(
  (f) => Number(f.properties?.DN) >= 4
);
const uhiData = { type: "FeatureCollection", features: uhiFeatures };

// FIX: derive solar data from heatRiskData by filtering DN === 5
const solarFeatures = heatRiskData.features.filter(
  (f) => Number(f.properties?.DN) === 5
);
const solarData = { type: "FeatureCollection", features: solarFeatures };

const heatCounts = heatRiskData.features.reduce((acc, f) => {
  const dn = Number(f.properties?.DN);
  acc[dn] = (acc[dn] || 0) + 1;
  return acc;
}, {});

const wardValues = wardZonesData.features
  .map((f) => Number(f.properties?.LST_mean))
  .filter(Number.isFinite);

const wardStats = {
  mean: wardValues.reduce((s, v) => s + v, 0) / wardValues.length,
  min: Math.min(...wardValues),
  max: Math.max(...wardValues),
};

const totalHeat = Object.values(heatCounts).reduce((s, v) => s + v, 0);
const highRiskCount = (heatCounts[4] || 0) + (heatCounts[5] || 0);
const highRiskPercent = `${Math.round((highRiskCount / totalHeat) * 100)}%`;

const trainingSamples = wardZonesData.features.map((feature) => {
  const center = getFeatureCenter(feature);
  return {
    zoneId: feature.properties?.id ?? "N/A",
    lat: center.lat,
    lng: center.lng,
    inputs: buildSpatialFeatureVector(center.lat, center.lng),
    temperature: Number(feature.properties?.LST_mean),
  };
}).filter((sample) => Number.isFinite(sample.lat) && Number.isFinite(sample.lng) && Number.isFinite(sample.temperature));

const neuralModel = trainTemperatureModel(trainingSamples);
queryContent.nn.details = [
  ["Architecture", neuralModel.architectureLabel],
  ["Input features", MODEL_ARCHITECTURE.inputFeatures.join(", ")],
  ["Training samples", trainingSamples.length.toLocaleString("en-IN")],
  ["RMSE", `${fmtNum(neuralModel.metrics.rmse, 2)}°C`],
];

// ── MAP INIT ─────────────────────────────────────────────────────────────────

const map = L.map("map", {
  center: [17.39, 78.49],
  zoom: 11,
  zoomControl: true,
  scrollWheelZoom: true,
  minZoom: 4,
  maxZoom: 18,
});

L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
  subdomains: "abcd",
  maxZoom: 20,
}).addTo(map);

// ── LAYER REGISTRY ───────────────────────────────────────────────────────────

function getLSTColor(v) {
  if (v < 28) return RISK_COLORS[1];
  if (v < 34) return RISK_COLORS[2];
  if (v < 38) return RISK_COLORS[3];
  if (v < 42) return RISK_COLORS[4];
  return RISK_COLORS[5];
}

const layerRegistry = {

  ghmcBoundary: {
    label: "GHMC Boundary",
    caption: "Reference administrative outline",
    count: ghmcBoundaryData.features.length,
    styleType: "line",
    swatch: "#8aa7d6",
    layer: L.geoJSON(ghmcBoundaryData, {
      style: {
        color: "#a7bee6",
        weight: 2.2,
        opacity: 0.85,
        fillOpacity: 0,
        dashArray: "8 6",
      },
      onEachFeature: (_, layer) => {
        layer.on("click", () => showFeatureInfo("GHMC Boundary", [
          ["Name", "Greater Hyderabad Municipal Corporation"],
          ["Area", "~650 sq km"],
          ["CRS", "EPSG:4326 (display) / 32644 (analysis)"],
        ], "Reference outline — all analysis layers are clipped to this boundary."));
      },
    }),
  },

  heatRisk: {
    label: "Heat Risk Zones",
    caption: "RQ1 | LST classified into 5 risk levels",
    count: heatRiskData.features.length,
    styleType: "fill",
    swatch: "linear-gradient(135deg,#18b7a0,#eb5757)",
    layer: L.geoJSON(heatRiskData, {
      style: (f) => ({
        color: RISK_COLORS[f.properties?.DN] || "#999",
        fillColor: RISK_COLORS[f.properties?.DN] || "#999",
        weight: 0.4,
        opacity: 0.5,
        fillOpacity: 0.68,
      }),
      onEachFeature: (f, layer) => {
        const dn = Number(f.properties?.DN);
        layer.bindTooltip(`${RISK_LABELS[dn] || "Unknown"} · ${RISK_TEMPERATURES[dn] || ""}`);
        layer.on({
          click: (e) => showFeatureInfo("Heat Risk Zone", [
            ["Risk class", badgeHtml(RISK_COLORS[dn], RISK_LABELS[dn] || "Unknown")],
            ["LST range", RISK_TEMPERATURES[dn] || "N/A"],
            ["DN value", dn],
            ["Location", fmtLatLng(e.latlng)],
          ]),
          mouseover: () => layer.setStyle({ weight: 1.4, fillOpacity: 0.85 }),
          mouseout: () => layerRegistry.heatRisk.layer.resetStyle(layer),
        });
      },
    }),
  },

  rq2Map: {
    label: "NDVI vs LST Overlay",
    caption: "RQ2 | Rendered NDVI-LST raster overlay",
    count: 1,
    styleType: "fill",
    swatch: "linear-gradient(135deg,#b4f0c8,#ffb347)",
    layer: createStaticOverlayLayer(
      "RQ2_NDVI_LST_4326.png",
      STUDY_RASTER_BOUNDS,
      "RQ2 NDVI-LST Overlay",
      [
        ["Type", "Rendered raster overlay"],
        ["Source", "RQ2_NDVI_LST_4326.png"],
        ["Original export", "RQ2_NDVI_LST_4326.png.tif"],
      ],
      "Rendered QGIS overlay showing where low vegetation and high land surface temperature coincide.",
    ),
  },

  kMeansCluster: {
    label: "K-Means Cluster",
    caption: "KM | Rendered cluster raster overlay",
    count: 5,
    styleType: "fill",
    swatch: "linear-gradient(135deg,#8dd8ff,#ef2f2f)",
    layer: createStaticOverlayLayer(
      "K_mean.png",
      STUDY_RASTER_BOUNDS,
      "K-Means Cluster",
      [
        ["Type", "Rendered raster overlay"],
        ["Source", "K_mean.png"],
        ["Original export", "K_mean.tif"],
        ["Meaning", "Cluster 1 = coolest ... Cluster 5 = hottest"],
      ],
      "K-Means clustering on LST, NDVI, and NDBI. This rendered image shows cluster classes, not exact pixel temperatures.",
    ),
  },

  wardZones: {
    label: "Ward Heat Zones",
    caption: "RQ3 | Mean LST per 2km×2km grid zone",
    count: wardZonesData.features.length,
    styleType: "fill",
    swatch: "#ff8f3d",
    layer: L.geoJSON(wardZonesData, {
      style: (f) => ({
        color: "rgba(255,255,255,0.5)",
        fillColor: getLSTColor(Number(f.properties?.LST_mean)),
        weight: 1,
        opacity: 0.45,
        fillOpacity: 0.55,
      }),
      onEachFeature: (f, layer) => {
        const p = f.properties || {};
        layer.bindTooltip(`Zone ${p.id ?? "?"} · Mean: ${fmtNum(p.LST_mean, 1)}°C`);
        layer.on("click", () => showFeatureInfo("Ward Heat Zone", [
          ["Zone ID", p.id ?? "N/A"],
          ["Mean LST", `${fmtNum(p.LST_mean, 2)}°C`],
          ["Min LST", `${fmtNum(p.LST_min, 2)}°C`],
          ["Max LST", `${fmtNum(p.LST_max, 2)}°C`],
          ["Std dev", fmtNum(p.LST_stdev, 3)],
          ["Risk class", badgeHtml(getLSTColor(Number(p.LST_mean)), RISK_LABELS[getRiskClass(Number(p.LST_mean))] || "")],
        ]));
      },
    }),
  },

  uhi: {
    label: "UHI Hotspot View",
    caption: "RQ4 | DN ≥ 4 (High + Very High Risk only)",
    count: uhiData.features.length,
    styleType: "fill",
    swatch: "#eb5757",
    layer: L.geoJSON(uhiData, {
      style: {
        color: "#ff7a7a",
        fillColor: "#eb5757",
        weight: 0.5,
        opacity: 0.55,
        fillOpacity: 0.38,
      },
      onEachFeature: (f, layer) => {
        const dn = Number(f.properties?.DN);
        layer.on("click", (e) => showFeatureInfo("Urban Heat Island Zone", [
          ["Risk class", RISK_LABELS[dn] || "High heat"],
          ["DN filter", "DN ≥ 4 = High + Very High Risk"],
          ["LST range", dn === 5 ? "> 42°C" : "38–42°C"],
          ["Location", fmtLatLng(e.latlng)],
        ], "UHI zones derived by filtering classified heat polygons to DN ≥ 4. Confirms Urban Heat Island across the built-up core."));
      },
    }),
  },

  // FIX: Solar layer now uses GeoJSON filter (DN=5) instead of missing PNG image
  solar: {
    label: "Solar Panel Zones",
    caption: "RQ6 | Very High LST = optimal solar sites",
    count: solarData.features.length,
    styleType: "fill",
    swatch: "#ffd700",
    layer: L.geoJSON(solarData, {
      style: {
        color: "#f5a623",
        fillColor: "#ffd700",
        weight: 0.4,
        opacity: 0.6,
        fillOpacity: 0.55,
      },
      onEachFeature: (f, layer) => {
        layer.bindTooltip("Optimal Solar Zone — LST > 42°C");
        layer.on("click", (e) => showFeatureInfo("Solar Panel Potential Zone", [
          ["LST class", "Very High Risk (DN = 5)"],
          ["LST range", "> 42°C"],
          ["Solar logic", "High LST → High solar irradiance"],
          ["Recommendation", "Install rooftop solar panels"],
          ["Location", fmtLatLng(e.latlng)],
        ], "Zones with LST > 42°C have the highest solar irradiance. Same heat that causes risk also enables maximum electricity generation from rooftop panels."));
      },
    }),
  },

  waterBuffer: {
    label: "Water Cooling Buffer",
    caption: "VQ1 | 500m buffer around water bodies",
    count: waterBufferData.features.length,
    styleType: "fill",
    swatch: "#3da5ff",
    layer: L.geoJSON(waterBufferData, {
      style: {
        color: "#7cc4ff",
        fillColor: "#3da5ff",
        weight: 1.6,
        opacity: 0.85,
        dashArray: "6 5",
        fillOpacity: 0.14,
      },
      onEachFeature: (_, layer) => {
        layer.on("click", () => showFeatureInfo("Water Cooling Buffer (VQ1)", [
          ["Buffer distance", "500 metres"],
          ["Method", "Vector → Buffer, Dissolve = Yes"],
          ["Purpose", "Natural cooling influence zone"],
          ["Coverage", "Hussain Sagar + Musi River + 87 lakes"],
        ], "Areas within 500m of water bodies benefit from evaporative cooling. Protects residents from extreme heat during summer."));
      },
    }),
  },

  waterBodies: {
    label: "Water Bodies",
    caption: "87 lakes, rivers and ponds",
    count: waterBodiesData.features.length,
    styleType: "fill",
    swatch: "#1cc6a3",
    layer: L.geoJSON(waterBodiesData, {
      style: {
        color: "#0ea583",
        fillColor: "#1cc6a3",
        weight: 0.9,
        opacity: 0.8,
        fillOpacity: 0.6,
      },
      onEachFeature: (f, layer) => {
        const p = f.properties || {};
        const name = p["name:en"] || p.name || "Unnamed water body";
        layer.bindTooltip(name);
        layer.on("click", () => showFeatureInfo("Water Body", [
          ["Name", name],
          ["OSM type", p.osm_type || "N/A"],
          ["Natural", p.natural || "water"],
        ]));
      },
    }),
  },

  healthGaps: {
    label: "Healthcare Gaps",
    caption: "VQ4 | High heat, no hospital within 500m",
    count: healthcareGapsData.features.length,
    styleType: "fill",
    swatch: "#ffb347",
    layer: L.geoJSON(healthcareGapsData, {
      style: (f) => {
        const level = Number(f.properties?.risk_level) || 4;
        return {
          color: "#ffb347",
          fillColor: level >= 5 ? "#eb5757" : "#ffb347",
          weight: 0.6,
          opacity: 0.7,
          fillOpacity: 0.32,
        };
      },
      onEachFeature: (f, layer) => {
        const level = Number(f.properties?.risk_level) || 4;
        layer.on("click", () => showFeatureInfo("Healthcare Gap Zone (VQ4)", [
          ["Risk level", level],
          ["Meaning", "Very High heat with NO hospital ≤ 500m"],
          ["Method", "Difference: Risk zones minus Hospital buffers"],
        ], "These zones are in extreme heat but have no hospital within 500m. Critical vulnerability during heat wave events."));
      },
    }),
  },

  roads: {
    label: "Heat Road Corridors",
    caption: "VQ5 | Roads through extreme heat zones",
    count: roadsData.features.length,
    styleType: "line",
    swatch: "#ff5d5d",
    layer: L.geoJSON(roadsData, {
      style: (f) => ({
        color: "#ff5d5d",
        weight: ["primary", "trunk", "motorway"].includes(f.properties?.type) ? 2.8 : 1.6,
        opacity: 0.82,
      }),
      onEachFeature: (f, layer) => {
        const p = f.properties || {};
        if (p.name) layer.bindTooltip(p.name);
        layer.on("click", () => showFeatureInfo("Heat Road Corridor (VQ5)", [
          ["Road name", p.name || "Unnamed road"],
          ["Type", p.type || "N/A"],
          ["Reference", p.ref || "N/A"],
          ["Status", "In Very High Heat Risk zone"],
        ], "Road segments passing through Very High Risk zones. Pedestrians and outdoor workers face extreme thermal exposure."));
      },
    }),
  },

  industrial: {
    label: "Industrial Heat Zones",
    caption: "VQ3 | Industrial land in extreme heat",
    count: industrialData.features.length,
    styleType: "fill",
    swatch: "#ae6bff",
    layer: L.geoJSON(industrialData, {
      style: {
        color: "#c997ff",
        fillColor: "#ae6bff",
        weight: 1,
        opacity: 0.75,
        fillOpacity: 0.35,
      },
      onEachFeature: (f, layer) => {
        const p = f.properties || {};
        const name = p["name:en"] || p.name || "Industrial area";
        layer.bindTooltip(name);
        layer.on("click", () => showFeatureInfo("Industrial Heat Zone (VQ3)", [
          ["Name", name],
          ["Land use", p.landuse || "industrial"],
          ["OSM ID", p.osm_id || "N/A"],
          ["Heat exposure", "Very High Risk (LST > 42°C)"],
        ], "Industrial zones intersecting Very High Risk areas. Workers face compound occupational and environmental heat stress."));
      },
    }),
  },

  hospitals: {
    label: "Hospitals",
    caption: "62 healthcare access points",
    count: hospitalsData.features.length,
    styleType: "point",
    swatch: "#64e8ff",
    layer: L.geoJSON(hospitalsData, {
      pointToLayer: (_, latlng) => L.circleMarker(latlng, {
        radius: 6,
        color: "#0aa8c6",
        fillColor: "#64e8ff",
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.92,
      }),
      onEachFeature: (f, layer) => {
        const p = f.properties || {};
        const name = p.name || "Hospital";
        layer.bindTooltip(name);
        layer.on("click", () => showFeatureInfo("Hospital", [
          ["Name", name],
          ["Phone", p.phone || p["contact:phone"] || "N/A"],
          ["Emergency", p.emergency || "N/A"],
          ["Website", p.website ? `<a href="${p.website}" target="_blank" rel="noreferrer" style="color:#64e8ff">Open</a>` : "N/A"],
        ]));
      },
    }),
  },

};

// ── ACTIVE STATE ─────────────────────────────────────────────────────────────

const activeState = {
  queryKey: "rq1",
  selectedLayerKey: "heatRisk",
};

// ── RENDER UI ────────────────────────────────────────────────────────────────

function renderTopbarStats() {
  const stats = [
    { label: "Mean LST", value: `${fmtNum(wardStats.mean, 2)}°C` },
    { label: "Max LST", value: `${fmtNum(wardStats.max, 2)}°C` },
    { label: "Hospitals", value: hospitalsData.features.length.toLocaleString("en-IN") },
  ];
  document.getElementById("topbarStats").innerHTML = stats.map((s) => `
    <div class="pill">
      <span class="pill-label">${s.label}</span>
      <span class="pill-value">${s.value}</span>
    </div>
  `).join("");
}

function renderMetricCards() {
  const cards = [
    { label: "Heat polygons", value: heatRiskData.features.length.toLocaleString("en-IN") },
    { label: "Ward zones", value: wardZonesData.features.length.toLocaleString("en-IN") },
    { label: "High + very high", value: highRiskPercent },
    { label: "NN samples", value: trainingSamples.length.toLocaleString("en-IN") },
  ];
  document.getElementById("metricGrid").innerHTML = cards.map((c) => `
    <article class="metric-card">
      <div class="metric-value">${c.value}</div>
      <div class="metric-label">${c.label}</div>
    </article>
  `).join("");
}

function renderLegend() {
  document.getElementById("legendList").innerHTML = [1,2,3,4,5].map((r) => `
    <div class="legend-item">
      <div>
        <strong>${RISK_LABELS[r]}</strong>
        <span>${RISK_TEMPERATURES[r]}</span>
      </div>
      <div class="legend-color" style="background:${RISK_COLORS[r]}"></div>
    </div>
  `).join("");
}

function renderNeuralNetSummary() {
  document.getElementById("nnCard").innerHTML = `
    <div class="nn-architecture">
      <strong>${neuralModel.architectureLabel}</strong>
      <span>Neural network predictor ready. Click inside the study area to estimate land surface temperature.</span>
    </div>
  `;
}

function renderPredictionCard(prediction = null) {
  const container = document.getElementById("predictionCard");
  if (!prediction) {
    container.innerHTML = `
      <p class="prediction-value prediction-value-empty"></p>
      <p class="subtitle">Click inside a ward polygon to predict land surface temperature.</p>
    `;
    return;
  }

  const outOfBounds = !Number.isFinite(prediction.temperature);

  container.innerHTML = `
    <p class="prediction-value ${outOfBounds ? "prediction-value-empty" : ""}">${outOfBounds ? "" : `${fmtNum(prediction.temperature, 2)}°C`}</p>
    <p class="subtitle">${prediction.locationLabel}</p>
    ${infoRowHtml("Predicted risk", outOfBounds ? "N/A" : badgeHtml(RISK_COLORS[prediction.riskClass], RISK_LABELS[prediction.riskClass]))}
    ${infoRowHtml("Region", prediction.regionLabel)}
    ${infoRowHtml("Clicked point", prediction.coordinates)}
    ${infoRowHtml("Ward zone", prediction.zoneLabel)}
    ${infoRowHtml("Observed ward mean", `${fmtNum(prediction.observedTemperature, 2)}°C`)}
    ${infoRowHtml("Prediction error", `${fmtNum(prediction.error, 2)}°C`)}
    ${outOfBounds ? `<div class="info-note">Prediction is only shown inside the mapped ward study area because the model was trained on ward-zone temperature samples.</div>` : ""}
  `;
}

function renderQueryTabs() {
  const container = document.getElementById("queryTabs");
  container.innerHTML = Object.entries(queryContent).map(([key, q]) => `
    <button class="tab-button ${key === activeState.queryKey ? "is-active" : ""}"
            data-query-key="${key}" type="button">
      <strong>${q.shortLabel}</strong>
      <span>${q.title}</span>
    </button>
  `).join("");
  container.querySelectorAll("[data-query-key]").forEach((btn) => {
    btn.addEventListener("click", () => showQuery(btn.dataset.queryKey));
  });
}

function renderLayerControls() {
  const container = document.getElementById("layerList");
  // Show all layers except ghmcBoundary (it stays permanently on map)
  const entries = Object.entries(layerRegistry).filter(([k]) => k !== "ghmcBoundary");
  container.innerHTML = entries.map(([key, cfg]) => {
    const swatchClass = cfg.styleType === "line"
      ? "layer-swatch line"
      : cfg.styleType === "point"
        ? "layer-swatch point"
        : "layer-swatch";
    return `
      <button class="layer-button ${activeState.selectedLayerKey === key ? "is-active" : ""}"
              data-layer-key="${key}" type="button">
        <div class="${swatchClass}" style="background:${cfg.swatch}"></div>
        <div class="layer-copy">
          <strong>${cfg.label}</strong>
          <span>${cfg.caption}</span>
        </div>
        <div class="layer-meta">
          <div>${cfg.count.toLocaleString("en-IN")}</div>
          <div class="toggle"></div>
        </div>
      </button>
    `;
  }).join("");

  // FIX: use button.dataset.layerKey (camelCase from data-layer-key)
  container.querySelectorAll("[data-layer-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.layerKey; // FIX: explicit property access
      selectLayer(key);
    });
  });
}

// ── INTERACTIONS ─────────────────────────────────────────────────────────────

function showQuery(queryKey) {
  const q = queryContent[queryKey];
  if (!q) return;
  activeState.queryKey = queryKey;
  document.getElementById("infoTitle").textContent = `${q.shortLabel} | ${q.title}`;
  document.getElementById("infoCard").innerHTML = `
    <p>${q.description}</p>
    ${q.details.map(([k, v]) => infoRowHtml(k, v)).join("")}
  `;
  document.querySelectorAll("[data-query-key]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.queryKey === queryKey);
  });
}

function showFeatureInfo(title, rows, note = "") {
  document.getElementById("infoTitle").textContent = title;
  document.getElementById("infoCard").innerHTML = `
    ${rows.map(([k, v]) => infoRowHtml(k, v)).join("")}
    ${note ? `<div class="info-note">${note}</div>` : ""}
  `;
}

function selectLayer(layerKey) {
  const cfg = layerRegistry[layerKey];
  if (!cfg) return;

  activeState.selectedLayerKey = layerKey;

  // Remove all non-boundary layers
  Object.entries(layerRegistry).forEach(([k, entry]) => {
    if (k === "ghmcBoundary") return;
    if (map.hasLayer(entry.layer)) map.removeLayer(entry.layer);
  });

  // Add selected layer
  cfg.layer.addTo(map);

  // Update button states — FIX: use dataset.layerKey consistently
  document.querySelectorAll("[data-layer-key]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.layerKey === layerKey);
  });

  fitVisibleLayers();
}

function fitVisibleLayers() {
  try {
    const selectedLayer = layerRegistry[activeState.selectedLayerKey]?.layer;
    const bounds = selectedLayer?.getBounds?.();
    if (bounds && bounds.isValid()) {
      map.fitBounds(bounds.pad(0.1));
      return;
    }
  } catch (_) {}
  resetHyderabadBoundary();
}

function resetHyderabadBoundary() {
  map.fitBounds(HYDERABAD_BOUNDS.pad(0.04));
}

function createStaticOverlayLayer(imagePath, bounds, title, rows, note = "") {
  const layer = L.imageOverlay(imagePath, bounds, {
    opacity: 0.86,
    interactive: true,
  });

  layer.on("click", (e) => showFeatureInfo(title, [
    ...rows,
    ["Location", fmtLatLng(e.latlng)],
  ], note));

  return layer;
}

function trainTemperatureModel(samples) {
  const featureRanges = {
    inputs: getVectorRanges(samples.map((sample) => sample.inputs)),
    temperature: getRange(samples.map((sample) => sample.temperature)),
  };

  const network = createNetwork(MODEL_ARCHITECTURE.layerSizes, seededRandom(MODEL_ARCHITECTURE.seed));
  const epochs = MODEL_ARCHITECTURE.epochs;
  const learningRate = MODEL_ARCHITECTURE.learningRate;

  const normalizedSamples = samples.map((sample) => ({
    inputs: normalizeVector(sample.inputs, featureRanges.inputs),
    target: normalize(sample.temperature, featureRanges.temperature),
    sample,
  }));

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const gradients = createGradientAccumulator(network);

    normalizedSamples.forEach(({ inputs, target }) => {
      const cache = forwardPass(network, inputs);
      const output = cache.activations[cache.activations.length - 1][0];
      const deltaOutput = [2 * (output - target)];
      accumulateGradients(network, cache, deltaOutput, gradients);
    });

    applyGradients(network, gradients, learningRate / normalizedSamples.length);
  }

  const predictions = samples.map((sample) => {
    const temperature = predictTemperature(network, featureRanges, sample.lat, sample.lng);
    return { actual: sample.temperature, predicted: temperature };
  });

  return {
    network,
    featureRanges,
    architectureLabel: MODEL_ARCHITECTURE.layerSizes.join(" -> "),
    epochs,
    metrics: calculateRegressionMetrics(predictions),
  };
}

function predictTemperature(network, featureRanges, lat, lng) {
  const normalizedInputs = normalizeVector(buildSpatialFeatureVector(lat, lng), featureRanges.inputs);
  const activations = forwardPass(network, normalizedInputs).activations;
  const normalizedOutput = activations[activations.length - 1][0];
  const denormalized = denormalize(normalizedOutput, featureRanges.temperature);
  return clamp(denormalized, featureRanges.temperature.min - 0.5, featureRanges.temperature.max + 0.5);
}

function handleMapPredictionClick(event) {
  const latlng = event?.latlng;
  if (!latlng) return;

  const containingWard = findContainingWard(latlng);
  if (!containingWard) {
    renderPredictionCard({
      temperature: NaN,
      observedTemperature: NaN,
      error: NaN,
      riskClass: 3,
      locationLabel: "Outside the ward study grid",
      regionLabel: "Outside study area",
      coordinates: fmtLatLng(latlng),
      zoneLabel: "Not available",
    });
    return;
  }

  const observedTemperature = Number(containingWard.properties?.LST_mean);
  const predictedTemperature = predictTemperature(neuralModel.network, neuralModel.featureRanges, latlng.lat, latlng.lng);
  const error = Math.abs(predictedTemperature - observedTemperature);
  const riskClass = getRiskClass(predictedTemperature);
  const regionLabel = getRegionLabel(latlng, containingWard);
  const prediction = {
    temperature: predictedTemperature,
    observedTemperature,
    error,
    riskClass,
    locationLabel: `Predicted from clicked latitude/longitude in ${regionLabel}`,
    regionLabel,
    coordinates: fmtLatLng(latlng),
    zoneLabel: `Zone ${containingWard.properties?.id ?? "N/A"}`,
  };

  renderPredictionCard(prediction);
}

// ── HELPERS ──────────────────────────────────────────────────────────────────

function getRiskClass(lst) {
  if (lst < 28) return 1;
  if (lst < 34) return 2;
  if (lst < 38) return 3;
  if (lst < 42) return 4;
  return 5;
}

function getFeatureCenter(feature) {
  const bounds = getGeometryBounds(feature?.geometry);
  return {
    lat: (bounds.minLat + bounds.maxLat) / 2,
    lng: (bounds.minLng + bounds.maxLng) / 2,
  };
}

function getGeometryBounds(geometry) {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  const visitCoordinate = (coordinate) => {
    if (!Array.isArray(coordinate) || coordinate.length < 2) return;
    const [lng, lat] = coordinate;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  };

  const walk = (node) => {
    if (!Array.isArray(node)) return;
    if (typeof node[0] === "number") {
      visitCoordinate(node);
      return;
    }
    node.forEach(walk);
  };

  walk(geometry?.coordinates || []);

  return { minLat, maxLat, minLng, maxLng };
}

function findContainingWard(latlng) {
  return wardZonesData.features.find((feature) => pointInGeometry(latlng, feature.geometry)) || null;
}

function getRegionLabel(latlng, wardFeature) {
  const rowIndex = Number(wardFeature?.properties?.row_index);
  const colIndex = Number(wardFeature?.properties?.col_index);

  if (Number.isFinite(rowIndex) && Number.isFinite(colIndex)) {
    const vertical = rowIndex <= 1 ? "North" : rowIndex >= 5 ? "South" : "Central";
    const horizontal = colIndex <= 2 ? "West" : colIndex >= 6 ? "East" : "Central";
    if (vertical === "Central" && horizontal === "Central") {
      return "Central study region";
    }
    if (vertical === "Central") {
      return `${horizontal} study region`;
    }
    if (horizontal === "Central") {
      return `${vertical} study region`;
    }
    return `${vertical}-${horizontal} study region`;
  }

  const latMid = (STUDY_RASTER_BOUNDS.getNorth() + STUDY_RASTER_BOUNDS.getSouth()) / 2;
  const lngMid = (STUDY_RASTER_BOUNDS.getEast() + STUDY_RASTER_BOUNDS.getWest()) / 2;
  const vertical = latlng.lat >= latMid ? "North" : "South";
  const horizontal = latlng.lng >= lngMid ? "East" : "West";
  return `${vertical}-${horizontal} study region`;
}

function pointInGeometry(latlng, geometry) {
  if (!geometry) return false;
  if (geometry.type === "Polygon") {
    return pointInPolygonCoordinates(latlng, geometry.coordinates);
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some((polygonCoords) => pointInPolygonCoordinates(latlng, polygonCoords));
  }
  return false;
}

function pointInPolygonCoordinates(latlng, polygonCoords) {
  if (!Array.isArray(polygonCoords) || polygonCoords.length === 0) return false;
  const [outerRing, ...holes] = polygonCoords;
  if (!pointInRing(latlng, outerRing)) return false;
  return !holes.some((ring) => pointInRing(latlng, ring));
}

function pointInRing(latlng, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects = ((yi > latlng.lat) !== (yj > latlng.lat))
      && (latlng.lng < ((xj - xi) * (latlng.lat - yi)) / ((yj - yi) || 1e-12) + xi);
    if (intersects) inside = !inside;
  }
  return inside;
}

function getRange(values) {
  return {
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

function getVectorRanges(vectors) {
  if (!vectors.length) return [];
  return vectors[0].map((_, index) => getRange(vectors.map((vector) => vector[index])));
}

function normalizeVector(vector, ranges) {
  return vector.map((value, index) => normalize(value, ranges[index]));
}

function buildSpatialFeatureVector(lat, lng) {
  return [
    lat,
    lng,
    lat * lat,
    lng * lng,
    lat * lng,
  ];
}

function normalize(value, range) {
  if (range.max === range.min) return 0;
  return (value - range.min) / (range.max - range.min);
}

function denormalize(value, range) {
  return range.min + value * (range.max - range.min);
}

function createNetwork(layerSizes, random) {
  const layers = [];
  for (let layerIndex = 0; layerIndex < layerSizes.length - 1; layerIndex += 1) {
    const inputSize = layerSizes[layerIndex];
    const outputSize = layerSizes[layerIndex + 1];
    const limit = Math.sqrt(6 / (inputSize + outputSize));
    layers.push({
      weights: Array.from({ length: outputSize }, () =>
        Array.from({ length: inputSize }, () => (random() * 2 - 1) * limit)
      ),
      biases: Array.from({ length: outputSize }, () => 0),
    });
  }
  return { layers };
}

function createGradientAccumulator(network) {
  return network.layers.map((layer) => ({
    weights: layer.weights.map((row) => row.map(() => 0)),
    biases: layer.biases.map(() => 0),
  }));
}

function forwardPass(network, inputs) {
  const activations = [inputs];
  const zs = [];
  let current = inputs;

  network.layers.forEach((layer, index) => {
    const z = layer.weights.map((row, rowIndex) =>
      row.reduce((sum, weight, colIndex) => sum + weight * current[colIndex], layer.biases[rowIndex])
    );
    zs.push(z);
    current = index === network.layers.length - 1
      ? z.slice()
      : z.map((value) => Math.tanh(value));
    activations.push(current);
  });

  return { activations, zs };
}

function accumulateGradients(network, cache, outputDelta, gradients) {
  let delta = outputDelta.slice();

  for (let layerIndex = network.layers.length - 1; layerIndex >= 0; layerIndex -= 1) {
    const layer = network.layers[layerIndex];
    const activationPrev = cache.activations[layerIndex];

    for (let row = 0; row < layer.weights.length; row += 1) {
      gradients[layerIndex].biases[row] += delta[row];
      for (let col = 0; col < layer.weights[row].length; col += 1) {
        gradients[layerIndex].weights[row][col] += delta[row] * activationPrev[col];
      }
    }

    if (layerIndex === 0) continue;

    const propagated = Array.from({ length: network.layers[layerIndex - 1].weights.length }, () => 0);
    for (let row = 0; row < layer.weights.length; row += 1) {
      for (let col = 0; col < layer.weights[row].length; col += 1) {
        propagated[col] += layer.weights[row][col] * delta[row];
      }
    }

    delta = propagated.map((value, neuronIndex) => {
      const activation = cache.activations[layerIndex][neuronIndex];
      return value * (1 - activation * activation);
    });
  }
}

function applyGradients(network, gradients, learningRate) {
  network.layers.forEach((layer, layerIndex) => {
    layer.weights.forEach((row, rowIndex) => {
      row.forEach((_, colIndex) => {
        layer.weights[rowIndex][colIndex] -= learningRate * gradients[layerIndex].weights[rowIndex][colIndex];
      });
      layer.biases[rowIndex] -= learningRate * gradients[layerIndex].biases[rowIndex];
    });
  });
}

function calculateRegressionMetrics(predictions) {
  const count = predictions.length || 1;
  const meanActual = predictions.reduce((sum, item) => sum + item.actual, 0) / count;
  let mse = 0;
  let mae = 0;
  let sse = 0;
  let sst = 0;

  predictions.forEach(({ actual, predicted }) => {
    const error = predicted - actual;
    mse += error * error;
    mae += Math.abs(error);
    sse += error * error;
    const centered = actual - meanActual;
    sst += centered * centered;
  });

  mse /= count;
  mae /= count;

  return {
    mae,
    rmse: Math.sqrt(mse),
    r2: sst === 0 ? 1 : 1 - (sse / sst),
  };
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function infoRowHtml(label, value) {
  return `
    <div class="info-row">
      <strong>${label}</strong>
      <span>${value}</span>
    </div>
  `;
}

function badgeHtml(color, label) {
  return `<span class="badge" style="background:${color}">${label}</span>`;
}

function fmtLatLng(latlng) {
  if (!latlng) return "N/A";
  return `${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}`;
}

function fmtNum(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "N/A";
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// ── INIT ─────────────────────────────────────────────────────────────────────

renderTopbarStats();
renderMetricCards();
renderLegend();
renderNeuralNetSummary();
renderPredictionCard();
renderQueryTabs();
renderLayerControls();

// Add default layer
layerRegistry.heatRisk.layer.addTo(map);

showQuery(activeState.queryKey);

map.whenReady(() => {
  setTimeout(() => {
    map.invalidateSize();
    map.fitBounds(HYDERABAD_BOUNDS.pad(0.04));
  }, 120);
});

window.addEventListener("resize", () => {
  setTimeout(() => map.invalidateSize(), 80);
});

window.addEventListener("pageshow", () => {
  renderPredictionCard();
});

map.on("click", handleMapPredictionClick);
document.getElementById("fitAllBtn").addEventListener("click", fitVisibleLayers);
document.getElementById("resetViewBtn").addEventListener("click", resetHyderabadBoundary);
