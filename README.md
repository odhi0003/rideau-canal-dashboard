# Rideau Canal Skateway – Web Dashboard

A real-time web dashboard that displays live sensor data from the Rideau Canal Skateway. It shows ice thickness, surface temperature, snow accumulation, and safety status for three locations: Dow's Lake, Fifth Avenue, and NAC.

---

## Overview

The dashboard is a Node.js web application. The backend talks to Azure Cosmos DB to get the latest sensor readings, and the frontend displays them in cards and charts that auto-refresh every 30 seconds.

**Technologies used:**

- Node.js + Express (backend web server)
- Azure Cosmos DB (database)
- Chart.js (line charts in the browser)
- Plain HTML, CSS, and JavaScript (frontend)

---

## Prerequisites

- [Node.js](https://nodejs.org/) installed (version 18 or higher)
- An Azure Cosmos DB account with data already being written by the Stream Analytics job

---

## Installation

1. Clone this repository:

   ```
   git clone https://github.com/YOUR_USERNAME/rideau-canal-dashboard.git
   cd rideau-canal-dashboard
   ```

2. Install the dependencies:

   ```
   npm install
   ```

3. Set up your environment variables (see Configuration below).

---

## Configuration

1. Copy the example file:

   ```
   cp .env.example .env
   ```

2. Open `.env` and fill in your values:

   ```
   COSMOS_CONNECTION_STRING=AccountEndpoint=https://YOUR_ACCOUNT.documents.azure.com:443/;AccountKey=YOUR_KEY==;
   COSMOS_DATABASE_NAME=RideauCanalDB
   COSMOS_CONTAINER_NAME=SensorAggregations
   PORT=8080
   ```

   You can find the connection string in the Azure Portal under:
   **Cosmos DB account → Keys → PRIMARY CONNECTION STRING**

---

## Usage

Start the server:

```
npm start
```

Then open your browser and go to:

```
http://localhost:8080
```

---

## API Endpoints

See [`docs/api-documentation.md`](docs/api-documentation.md) for full details.

| Endpoint       | Method | Description                                     |
| -------------- | ------ | ----------------------------------------------- |
| `/api/latest`  | GET    | Most recent reading for each of the 3 locations |
| `/api/history` | GET    | All readings from the last 60 minutes           |

---

## Dashboard Features

- **Location cards** – Shows the latest ice thickness, surface temperature, snow accumulation, and external temperature for each site
- **Safety badges** – Green (Safe), Yellow (Caution), or Red (Unsafe) based on NCC rules
- **System status banner** – Shows the worst status across all three locations
- **Historical charts** – Four line charts showing the last hour of data for all locations
- **Auto-refresh** – The page updates itself every 30 seconds automatically

---

## Deployment to Azure App Service

1. In the Azure Portal, create an **App Service** (Node.js runtime, Linux).

2. In the App Service settings, go to **Configuration → Application settings** and add these environment variables (same values as your `.env` file):
   - `COSMOS_CONNECTION_STRING`
   - `COSMOS_DATABASE_NAME`
   - `COSMOS_CONTAINER_NAME`

3. Deploy the code using the Azure CLI:

   ```
   az webapp up --name YOUR_APP_NAME --resource-group YOUR_RESOURCE_GROUP --runtime "NODE:18-lts"
   ```

   Or connect your GitHub repository under **Deployment Center** in the App Service settings for automatic deploys.

4. Azure App Service automatically sets the `PORT` variable, so you don't need to add that one.

---

## Troubleshooting

**The page loads but all cards show "—"**

- Check that your Cosmos DB connection string is correct in `.env`
- Make sure the Stream Analytics job is running and writing data to Cosmos DB
- Check the terminal where you ran `npm start` for any error messages

**Charts are empty**

- The history endpoint needs data with timestamps from the last 60 minutes
- Wait for the sensor simulator to run for at least 5–10 minutes to generate enough data

**Cannot connect to Cosmos DB**

- Make sure your Cosmos DB firewall allows connections from your IP address (Azure Portal → Cosmos DB → Networking)

**Port already in use**

- Change the `PORT` value in your `.env` file to something else like `3000`