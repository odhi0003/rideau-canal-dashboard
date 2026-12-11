# API Documentation

This dashboard has two API endpoints. Both are GET requests that return JSON.

---

## GET /api/latest

Returns the most recent sensor reading for each of the three locations.

The dashboard calls this every 30 seconds to update the location cards.

### Request

```
GET http://localhost:8080/api/latest
```

No parameters needed.

### Response

An array of 3 objects, one per location.

```json
[
  {
    "id": "Dows Lake-2024-01-15T14:35:00Z",
    "location": "Dows Lake",
    "windowEnd": "2024-01-15T14:35:00Z",
    "avgIceThickness": 32.4,
    "minIceThickness": 30.1,
    "maxIceThickness": 34.8,
    "avgSurfaceTemperature": -5.2,
    "minSurfaceTemperature": -6.1,
    "maxSurfaceTemperature": -4.3,
    "maxSnowAccumulation": 3.2,
    "avgExternalTemperature": -8.5,
    "readingCount": 30,
    "safetyStatus": "Safe"
  },
  {
    "location": "Fifth Avenue",
    ...
  },
  {
    "location": "NAC",
    ...
  }
]
```

### Field Descriptions

| Field                    | Type   | Description                                 |
| ------------------------ | ------ | ------------------------------------------- |
| `location`               | string | Sensor location name                        |
| `windowEnd`              | string | End time of the 5-minute aggregation window |
| `avgIceThickness`        | number | Average ice thickness in cm                 |
| `minIceThickness`        | number | Minimum ice thickness in cm                 |
| `maxIceThickness`        | number | Maximum ice thickness in cm                 |
| `avgSurfaceTemperature`  | number | Average surface temperature in °C           |
| `minSurfaceTemperature`  | number | Minimum surface temperature in °C           |
| `maxSurfaceTemperature`  | number | Maximum surface temperature in °C           |
| `maxSnowAccumulation`    | number | Maximum snow accumulation in cm             |
| `avgExternalTemperature` | number | Average external (air) temperature in °C    |
| `readingCount`           | number | Number of sensor readings in this window    |
| `safetyStatus`           | string | "Safe", "Caution", or "Unsafe"              |

---

## GET /api/history

Returns all sensor readings from the last 60 minutes, for all locations, sorted oldest first.

The dashboard uses this to draw the historical trend charts.

### Request

```
GET http://localhost:8080/api/history
```

No parameters needed.

### Response

An array of documents (same format as above), covering the last hour, sorted by time ascending.

```json
[
  {
    "location": "Dows Lake",
    "windowEnd": "2024-01-15T13:35:00Z",
    "avgIceThickness": 31.8,
    ...
  },
  {
    "location": "Fifth Avenue",
    "windowEnd": "2024-01-15T13:35:00Z",
    ...
  },
  ...
]
```

The array will typically contain around 36 documents (3 locations × 12 five-minute windows per hour), but may have more or fewer depending on how long the sensor simulator has been running.

---

## Error Response

If something goes wrong (e.g. the database is unreachable), both endpoints return:

```json
{ "error": "Could not get data from Cosmos DB" }
```

with HTTP status code `500`.
