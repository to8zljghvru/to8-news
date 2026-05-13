const http = require("node:http");
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");

const port = Number(process.env.PORT || 8090);
const host = process.env.HOST || "0.0.0.0";
const root = __dirname;
const allowedFeeds = new Set([
  "https://feeds.bbci.co.uk/news/world/rss.xml",
  "https://feeds.bbci.co.uk/news/uk/rss.xml",
  "https://feeds.npr.org/1001/rss.xml",
  "https://www.theguardian.com/world/rss",
  "https://www.theguardian.com/uk-news/rss",
  "https://apnews.com/hub/ap-top-news?output=rss",
  "https://www.cnbc.com/id/100003114/device/rss/rss.html",
  "https://www.technologyreview.com/feed/",
  "https://www.sciencedaily.com/rss/top/science.xml",
  "https://feeds.npr.org/1128/rss.xml",
  "https://www.espn.com/espn/rss/news",
  "https://www.theguardian.com/culture/rss",
  "https://climate.nasa.gov/news/rss.xml",
  "https://rss.orf.at/news.xml",
  "https://news.google.com/rss?hl=de-AT&gl=AT&ceid=AT:de",
  "https://www.tagesschau.de/xml/rss2",
  "https://news.google.com/rss?hl=de&gl=DE&ceid=DE:de",
  "https://www.france24.com/en/france/rss",
  "https://news.google.com/rss?hl=fr&gl=FR&ceid=FR:fr",
  "https://www.cbc.ca/cmlink/rss-topstories",
  "https://news.google.com/rss?hl=en-CA&gl=CA&ceid=CA:en",
  "https://www.abc.net.au/news/feed/51120/rss.xml",
  "https://news.google.com/rss?hl=en-AU&gl=AU&ceid=AU:en",
  "https://www.thehindu.com/news/national/feeder/default.rss",
  "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en"
]);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function send(response, status, body, headers = {}) {
  if (response.headersSent || response.writableEnded) return;
  response.writeHead(status, {
    "Cache-Control": "no-store",
    ...headers
  });
  response.end(body);
}

function getJson(url, callback) {
  const request = https.get(url, {
    headers: {
      "Accept": "application/json",
      "User-Agent": "CurrentWire local news reader/1.0"
    },
    timeout: 6000
  }, (apiResponse) => {
    const chunks = [];
    apiResponse.on("data", (chunk) => chunks.push(chunk));
    apiResponse.on("end", () => {
      try {
        callback(null, JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (error) {
        callback(error);
      }
    });
  });

  request.on("timeout", () => request.destroy(new Error("Location request timed out")));
  request.on("error", callback);
}

function serveStatic(request, response) {
  const requestPath = new URL(request.url, `http://${request.headers.host}`).pathname;
  const cleanPath = requestPath === "/" ? "/index.html" : decodeURIComponent(requestPath);
  const filePath = path.normalize(path.join(root, cleanPath));

  if (!filePath.startsWith(root)) {
    send(response, 403, "Forbidden", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      send(response, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
      return;
    }

    send(response, 200, data, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream"
    });
  });
}

function fetchFeed(feedUrl, response) {
  if (!allowedFeeds.has(feedUrl)) {
    send(response, 400, "Feed is not allow-listed", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  const request = https.get(feedUrl, {
    headers: {
      "User-Agent": "CurrentWire local news reader/1.0"
    },
    timeout: 12000
  }, (feedResponse) => {
    if (feedResponse.statusCode >= 300 && feedResponse.statusCode < 400 && feedResponse.headers.location) {
      feedResponse.resume();
      const redirectUrl = new URL(feedResponse.headers.location, feedUrl).toString();
      if (allowedFeeds.has(redirectUrl)) {
        fetchFeed(redirectUrl, response);
      } else {
        send(response, 502, "Feed redirected to a URL that is not allow-listed", {
          "Content-Type": "text/plain; charset=utf-8"
        });
      }
      return;
    }

    if (feedResponse.statusCode !== 200) {
      send(response, 502, `Feed responded with ${feedResponse.statusCode}`, {
        "Content-Type": "text/plain; charset=utf-8"
      });
      feedResponse.resume();
      return;
    }

    const chunks = [];
    feedResponse.on("data", (chunk) => chunks.push(chunk));
    feedResponse.on("end", () => {
      send(response, 200, Buffer.concat(chunks), {
        "Content-Type": feedResponse.headers["content-type"] || "application/xml; charset=utf-8"
      });
    });
  });

  request.on("timeout", () => request.destroy(new Error("Feed request timed out")));
  request.on("error", (error) => {
    send(response, 502, error.message, { "Content-Type": "text/plain; charset=utf-8" });
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === "/api/rss") {
    fetchFeed(url.searchParams.get("url") || "", response);
    return;
  }

  if (url.pathname === "/api/location") {
    getJson("https://ipapi.co/json/", (error, data = {}) => {
      if (error) {
        send(response, 502, error.message, { "Content-Type": "application/json; charset=utf-8" });
        return;
      }
      send(response, 200, JSON.stringify({ countryCode: data.country_code || "US" }), {
        "Content-Type": "application/json; charset=utf-8"
      });
    });
    return;
  }

  if (url.pathname === "/api/country") {
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      send(response, 400, JSON.stringify({ countryCode: "US" }), {
        "Content-Type": "application/json; charset=utf-8"
      });
      return;
    }

    const lookupUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    getJson(lookupUrl, (error, data = {}) => {
      if (error) {
        send(response, 502, error.message, { "Content-Type": "application/json; charset=utf-8" });
        return;
      }
      send(response, 200, JSON.stringify({ countryCode: data.countryCode || "US" }), {
        "Content-Type": "application/json; charset=utf-8"
      });
    });
    return;
  }

  serveStatic(request, response);
});

server.listen(port, host, () => {
  const displayHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  console.log(`CurrentWire is running at http://${displayHost}:${port}`);
});
