// server.js
// Backend for the Rideau Canal dashboard.
// Serves the HTML/CSS/JS files from the "public" folder and
// provides two API endpoints that the browser calls for data.

// Load the .env file so we can use our secret keys.
// In LOCAL_MODE this file is not needed — dotenv is safe to call
// even when no .env file exists, it just does nothing.
require("dotenv").config();

const express = require("express");
const path    = require("path");

const app = express();

// Serve everything in the "public" folder as static files.
// Visiting "/" in a browser will load public/index.html.
app.use(express.static(path.join(__dirname, "public")));


// ─────────────────────────────────────────────────────────
// ★ LOCAL MODE SWITCH
//
//   true  → use fake sample data, no Azure account needed
//   false → connect to Azure Cosmos DB for real data
// ─────────────────────────────────────────────────────────
const LOCAL_MODE = false;


// ─────────────────────────────────────────────────────────
// SAMPLE DATA (used only when LOCAL_MODE is true)
//
// These are realistic-looking aggregation documents, the same
// shape that Stream Analytics writes to Cosmos DB.
// ─────────────────────────────────────────────────────────

// Helper: returns an ISO timestamp string offset by `minutesAgo` minutes
function minutesBack(minutesAgo) {
  return new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
}

// Build 12 five-minute windows (= one hour) of fake history for each location.
// Each call to buildHistory() creates a fresh set so the times are always current.
function buildHistory() {
  const locations = [
    { name: "Dows Lake",    baseIce: 32, baseTemp: -4 },
    { name: "Fifth Avenue", baseIce: 28, baseTemp: -2 },
    { name: "NAC",          baseIce: 35, baseTemp: -6 },
  ];

  const docs = [];

  // 12 windows × 3 locations = 36 documents total, oldest first
  for (let window = 11; window >= 0; window--) {
    for (const loc of locations) {
      // Add a little random variation so the charts look realistic
      const ice  = +(loc.baseIce  + (Math.random() * 4 - 2)).toFixed(1);
      const temp = +(loc.baseTemp + (Math.random() * 2 - 1)).toFixed(1);
      const snow = +(Math.random() * 5).toFixed(1);
      const ext  = +(loc.baseTemp - 3 + (Math.random() * 2 - 1)).toFixed(1);

      // Safety status mirrors the same logic as the Stream Analytics query
      let safetyStatus;
      if (ice >= 30 && temp <= -2) {
        safetyStatus = "Safe";
      } else if (ice >= 25 && temp <= 0) {
        safetyStatus = "Caution";
      } else {
        safetyStatus = "Unsafe";
      }

      const windowEnd = minutesBack(window * 5);

      docs.push({
        id:                     `${loc.name}-${windowEnd}`,
        location:               loc.name,
        windowEndTime:          windowEnd,
        avgIceThickness:        ice,
        minIceThickness:        +(ice - 1.5).toFixed(1),
        maxIceThickness:        +(ice + 1.5).toFixed(1),
        avgSurfaceTemperature:  temp,
        minSurfaceTemperature:  +(temp - 1).toFixed(1),
        maxSurfaceTemperature:  +(temp + 1).toFixed(1),
        maxSnowAccumulation:    snow,
        avgExternalTemperature: ext,
        readingCount:           30,
        safetyStatus:           safetyStatus,
        // _ts is the Cosmos DB system timestamp (seconds since epoch).
        // The frontend uses this as a fallback when windowEndTime is absent.
        _ts: Math.floor(new Date(windowEnd).getTime() / 1000),
      });
    }
  }

  return docs;
}


// ─────────────────────────────────────────────────────────
// COSMOS DB CONNECTION (only when LOCAL_MODE is false)
// ─────────────────────────────────────────────────────────
let container = null;

if (!LOCAL_MODE) {
  const { CosmosClient } = require("@azure/cosmos");

  const client = new CosmosClient(process.env.COSMOS_CONNECTION_STRING);

  container = client
    .database(process.env.COSMOS_DATABASE_NAME || "RideauCanalDB")
    .container(process.env.COSMOS_CONTAINER_NAME || "SensorAggregations");
}


// ─────────────────────────────────────────────────────────
// API ENDPOINT 1: GET /api/latest
// Returns the most recent reading for each of the 3 locations.
// The dashboard cards call this every 30 seconds.
// ─────────────────────────────────────────────────────────
app.get("/api/latest", async function (req, res) {

  // ── LOCAL MODE ──
  if (LOCAL_MODE) {
    const history = buildHistory();

    // Pick the last (most recent) document for each location
    const locations = ["Dows Lake", "Fifth Avenue", "NAC"];
    const latest = locations.map(function (loc) {
      // filter() keeps only docs for this location, then we take the last one
      const forThisLocation = history.filter(function (d) {
        return d.location === loc;
      });
      return forThisLocation[forThisLocation.length - 1];
    });

    return res.json(latest);
  }

  // ── AZURE MODE ──
  try {
    const locations = ["Dows Lake", "Fifth Avenue", "NAC"];
    const results   = [];

    for (let i = 0; i < locations.length; i++) {
      const location = locations[i];

      const queryResult = await container.items.query({
        query:      "SELECT * FROM c WHERE c.location = @loc ORDER BY c._ts DESC OFFSET 0 LIMIT 1",
        parameters: [{ name: "@loc", value: location }],
      }).fetchAll();

      if (queryResult.resources.length > 0) {
        results.push(queryResult.resources[0]);
      }
    }

    res.json(results);

  } catch (error) {
    console.log("Error fetching latest data:", error.message);
    res.status(500).json({ error: "Could not get data from Cosmos DB" });
  }
});


// ─────────────────────────────────────────────────────────
// API ENDPOINT 2: GET /api/history
// Returns the last 60 minutes of data for all locations,
// oldest first. The charts on the dashboard use this.
// ─────────────────────────────────────────────────────────
app.get("/api/history", async function (req, res) {

  // ── LOCAL MODE ──
  if (LOCAL_MODE) {
    // buildHistory() already returns 60 minutes of data, oldest first
    return res.json(buildHistory());
  }

  // ── AZURE MODE ──
  try {
    const oneHourAgo = Math.floor(Date.now() / 1000) - 3600;

    const queryResult = await container.items.query({
      query:      "SELECT * FROM c WHERE c._ts >= @oneHourAgo ORDER BY c._ts ASC",
      parameters: [{ name: "@oneHourAgo", value: oneHourAgo }],
    }).fetchAll();

    res.json(queryResult.resources);

  } catch (error) {
    console.log("Error fetching history data:", error.message);
    res.status(500).json({ error: "Could not get history from Cosmos DB" });
  }
});


// ─────────────────────────────────────────────────────────
// Start the server
// ─────────────────────────────────────────────────────────
const PORT = process.env.PORT || 8080;

app.listen(PORT, function () {
  console.log("─────────────────────────────────────────");
  console.log(`  Rideau Canal Dashboard`);
  console.log(`  Mode : ${LOCAL_MODE ? "LOCAL (sample data)" : "AZURE (Cosmos DB)"}`);
  console.log(`  URL  : http://localhost:${PORT}`);
  console.log("─────────────────────────────────────────");
});
