// app.js
// This file runs in the browser (not on the server).
// It fetches sensor data from our backend and updates the page.
// It also draws charts using Chart.js.

// We store the 4 chart objects here so we can update them later
var iceChart = null;
var surfaceTempChart = null;
var snowChart = null;
var externalTempChart = null;

// ─────────────────────────────────────────────────────────
// SAFETY STATUS
// Decides if a location is Safe, Caution, or Unsafe
// based on ice thickness and surface temperature
// ─────────────────────────────────────────────────────────
function getSafetyStatus(iceThickness, surfaceTemp) {
  if (iceThickness >= 30 && surfaceTemp <= -2) {
    return "Safe";
  } else if (iceThickness >= 25 && surfaceTemp <= 0) {
    return "Caution";
  } else {
    return "Unsafe";
  }
}

// ─────────────────────────────────────────────────────────
// UPDATE THE CARDS
// Takes the data from /api/latest and puts the numbers
// into the HTML cards on the page
// ─────────────────────────────────────────────────────────
function updateCards(data) {
  // Loop through each location's data
  for (var i = 0; i < data.length; i++) {
    var doc = data[i];
    var location = doc.location;

    // Convert the location name to the id used in the HTML
    // e.g. "Dows Lake" → "dows-lake"
    var id = "";
    if (location === "Dows Lake") id = "dows-lake";
    if (location === "Fifth Avenue") id = "fifth-avenue";
    if (location === "NAC") id = "nac";

    if (id === "") continue; // skip if we don't recognise the location

    // Round numbers to 1 decimal place
    var ice = doc.avgIceThickness.toFixed(1);
    var surface = doc.avgSurfaceTemperature.toFixed(1);
    var snow = doc.maxSnowAccumulation.toFixed(1);
    var extTemp = doc.avgExternalTemperature.toFixed(1);

    // Put the values into the right HTML elements
    document.getElementById("ice-" + id).textContent = ice + " cm";
    document.getElementById("temp-" + id).textContent = surface + " °C";
    document.getElementById("snow-" + id).textContent = snow + " cm";
    document.getElementById("ext-temp-" + id).textContent = extTemp + " °C";

    // Format the window end time nicely
    var timeLabel = "—";
    if (doc.windowEnd) {
      timeLabel = new Date(doc.windowEnd).toLocaleTimeString();
    } else if (doc._ts) {
      timeLabel = new Date(doc._ts * 1000).toLocaleTimeString();
    }
    document.getElementById("time-" + id).textContent = timeLabel;

    // Figure out the safety status
    var status = getSafetyStatus(doc.avgIceThickness, doc.avgSurfaceTemperature);

    // Update the badge text and colour
    var badge = document.getElementById("badge-" + id);
    badge.textContent = status;
    badge.className = "safety-badge"; // reset first

    if (status === "Safe") badge.className = "safety-badge badge-safe";
    if (status === "Caution") badge.className = "safety-badge badge-caution";
    if (status === "Unsafe") badge.className = "safety-badge badge-unsafe";
  }

  // Update the big status badge at the top of the page
  updateSystemStatus(data);
}

// ─────────────────────────────────────────────────────────
// UPDATE THE SYSTEM STATUS BANNER
// Shows the worst status across all 3 locations
// ─────────────────────────────────────────────────────────
function updateSystemStatus(data) {
  var hasUnsafe = false;
  var hasCaution = false;

  for (var i = 0; i < data.length; i++) {
    var status = getSafetyStatus(
      data[i].avgIceThickness,
      data[i].avgSurfaceTemperature,
    );
    if (status === "Unsafe") hasUnsafe = true;
    if (status === "Caution") hasCaution = true;
  }

  var banner = document.getElementById("system-status");

  if (hasUnsafe) {
    banner.textContent = "🚨 System Status: UNSAFE";
    banner.className = "status-badge status-unsafe";
  } else if (hasCaution) {
    banner.textContent = "⚠️ System Status: CAUTION";
    banner.className = "status-badge status-caution";
  } else {
    banner.textContent = "✅ System Status: SAFE";
    banner.className = "status-badge status-safe";
  }
}

// ─────────────────────────────────────────────────────────
// DRAW THE CHARTS
// Takes the history data and draws 4 line charts,
// one per metric, with one line per location
// ─────────────────────────────────────────────────────────
function drawCharts(data) {
  // Separate the data into 3 arrays, one per location
  var dowsLakeData = [];
  var fifthAvenueData = [];
  var nacData = [];

  for (var i = 0; i < data.length; i++) {
    var doc = data[i];
    if (doc.location === "Dows Lake") dowsLakeData.push(doc);
    if (doc.location === "Fifth Avenue") fifthAvenueData.push(doc);
    if (doc.location === "NAC") nacData.push(doc);
  }

  // Build the time labels from Dows Lake (or whichever has data)
  // The x-axis of the chart will show times like "2:05 PM", "2:10 PM", etc.
  var source =
    dowsLakeData.length > 0
      ? dowsLakeData
      : fifthAvenueData.length > 0
        ? fifthAvenueData
        : nacData;

  var labels = [];
  for (var i = 0; i < source.length; i++) {
    var ts = source[i].windowEnd || source[i]._ts;
    if (typeof ts === "number") {
      labels.push(new Date(ts * 1000).toLocaleTimeString());
    } else {
      labels.push(new Date(ts).toLocaleTimeString());
    }
  }

  // Helper: extract one metric field from an array of documents
  function getValues(docsArray, field) {
    var values = [];
    for (var i = 0; i < docsArray.length; i++) {
      values.push(docsArray[i][field]);
    }
    return values;
  }

  // Chart colours for each location
  var colorDows = "#4fc3f7"; // blue
  var colorFifth = "#81c784"; // green
  var colorNAC = "#ffb74d"; // orange

  // Shared chart options (same style for all 4 charts)
  var options = {
    responsive: true,
    plugins: {
      legend: { labels: { color: "#a8d8ea" } },
    },
    scales: {
      x: {
        ticks: { color: "#5a8a9f", maxTicksLimit: 8 },
        grid: { color: "#1a3a5a" },
      },
      y: {
        ticks: { color: "#5a8a9f" },
        grid: { color: "#1a3a5a" },
      },
    },
  };

  // If a chart already exists, destroy it before making a new one
  // (otherwise Chart.js stacks charts on top of each other)
  if (iceChart) iceChart.destroy();
  if (surfaceTempChart) surfaceTempChart.destroy();
  if (snowChart) snowChart.destroy();
  if (externalTempChart) externalTempChart.destroy();

  // Draw the Ice Thickness chart
  iceChart = new Chart(document.getElementById("chart-ice"), {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Dows Lake",
          data: getValues(dowsLakeData, "avgIceThickness"),
          borderColor: colorDows,
          fill: false,
        },
        {
          label: "Fifth Avenue",
          data: getValues(fifthAvenueData, "avgIceThickness"),
          borderColor: colorFifth,
          fill: false,
        },
        {
          label: "NAC",
          data: getValues(nacData, "avgIceThickness"),
          borderColor: colorNAC,
          fill: false,
        },
      ],
    },
    options: options,
  });

  // Draw the Surface Temperature chart
  surfaceTempChart = new Chart(document.getElementById("chart-surface-temp"), {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Dows Lake",
          data: getValues(dowsLakeData, "avgSurfaceTemperature"),
          borderColor: colorDows,
          fill: false,
        },
        {
          label: "Fifth Avenue",
          data: getValues(fifthAvenueData, "avgSurfaceTemperature"),
          borderColor: colorFifth,
          fill: false,
        },
        {
          label: "NAC",
          data: getValues(nacData, "avgSurfaceTemperature"),
          borderColor: colorNAC,
          fill: false,
        },
      ],
    },
    options: options,
  });

  // Draw the Snow Accumulation chart
  snowChart = new Chart(document.getElementById("chart-snow"), {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Dows Lake",
          data: getValues(dowsLakeData, "maxSnowAccumulation"),
          borderColor: colorDows,
          fill: false,
        },
        {
          label: "Fifth Avenue",
          data: getValues(fifthAvenueData, "maxSnowAccumulation"),
          borderColor: colorFifth,
          fill: false,
        },
        {
          label: "NAC",
          data: getValues(nacData, "maxSnowAccumulation"),
          borderColor: colorNAC,
          fill: false,
        },
      ],
    },
    options: options,
  });

  // Draw the External Temperature chart
  externalTempChart = new Chart(document.getElementById("chart-ext-temp"), {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Dows Lake",
          data: getValues(dowsLakeData, "avgExternalTemperature"),
          borderColor: colorDows,
          fill: false,
        },
        {
          label: "Fifth Avenue",
          data: getValues(fifthAvenueData, "avgExternalTemperature"),
          borderColor: colorFifth,
          fill: false,
        },
        {
          label: "NAC",
          data: getValues(nacData, "avgExternalTemperature"),
          borderColor: colorNAC,
          fill: false,
        },
      ],
    },
    options: options,
  });
}

// ─────────────────────────────────────────────────────────
// FETCH LATEST DATA
// Calls /api/latest and updates the cards
// ─────────────────────────────────────────────────────────
function fetchLatest() {
  fetch("/api/latest")
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      updateCards(data);
    })
    .catch(function (error) {
      console.log("Could not load latest data:", error);
    });
}

// ─────────────────────────────────────────────────────────
// FETCH HISTORY DATA
// Calls /api/history and redraws the charts
// ─────────────────────────────────────────────────────────
function fetchHistory() {
  fetch("/api/history")
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      drawCharts(data);
    })
    .catch(function (error) {
      console.log("Could not load history data:", error);
    });
}

// ─────────────────────────────────────────────────────────
// REFRESH
// Runs both fetches and updates the "last updated" time
// ─────────────────────────────────────────────────────────
function refresh() {
  document.getElementById("last-updated-time").textContent =
    new Date().toLocaleTimeString();
  fetchLatest();
  fetchHistory();
}

// Run once right away when the page loads
refresh();

// Then run again every 30 seconds (30000 milliseconds)
setInterval(refresh, 30000);
