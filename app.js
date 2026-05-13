const baseFeeds = [
  {
    source: "BBC News",
    category: "International",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml"
  },
  {
    source: "The Guardian",
    category: "International",
    url: "https://www.theguardian.com/world/rss"
  },
  {
    source: "CNBC",
    category: "Business",
    url: "https://www.cnbc.com/id/100003114/device/rss/rss.html"
  },
  {
    source: "MIT Technology Review",
    category: "Technology",
    url: "https://www.technologyreview.com/feed/"
  },
  {
    source: "ScienceDaily",
    category: "Science",
    url: "https://www.sciencedaily.com/rss/top/science.xml"
  },
  {
    source: "NPR Health",
    category: "Health",
    url: "https://feeds.npr.org/1128/rss.xml"
  },
  {
    source: "ESPN",
    category: "Sports",
    url: "https://www.espn.com/espn/rss/news"
  },
  {
    source: "The Guardian Culture",
    category: "Culture",
    url: "https://www.theguardian.com/culture/rss"
  },
  {
    source: "NASA Climate",
    category: "Climate",
    url: "https://climate.nasa.gov/news/rss.xml"
  }
];

const nationalFeeds = {
  US: {
    name: "United States",
    feeds: [
      { source: "NPR", category: "National", url: "https://feeds.npr.org/1001/rss.xml" },
      { source: "Associated Press", category: "National", url: "https://apnews.com/hub/ap-top-news?output=rss" }
    ]
  },
  GB: {
    name: "United Kingdom",
    feeds: [
      { source: "BBC UK", category: "National", url: "https://feeds.bbci.co.uk/news/uk/rss.xml" },
      { source: "The Guardian UK", category: "National", url: "https://www.theguardian.com/uk-news/rss" }
    ]
  },
  AT: {
    name: "Austria",
    feeds: [
      { source: "ORF", category: "National", url: "https://rss.orf.at/news.xml" },
      { source: "Google News Austria", category: "National", url: "https://news.google.com/rss?hl=de-AT&gl=AT&ceid=AT:de" }
    ]
  },
  DE: {
    name: "Germany",
    feeds: [
      { source: "Tagesschau", category: "National", url: "https://www.tagesschau.de/xml/rss2" },
      { source: "Google News Germany", category: "National", url: "https://news.google.com/rss?hl=de&gl=DE&ceid=DE:de" }
    ]
  },
  FR: {
    name: "France",
    feeds: [
      { source: "France 24", category: "National", url: "https://www.france24.com/en/france/rss" },
      { source: "Google News France", category: "National", url: "https://news.google.com/rss?hl=fr&gl=FR&ceid=FR:fr" }
    ]
  },
  CA: {
    name: "Canada",
    feeds: [
      { source: "CBC", category: "National", url: "https://www.cbc.ca/cmlink/rss-topstories" },
      { source: "Google News Canada", category: "National", url: "https://news.google.com/rss?hl=en-CA&gl=CA&ceid=CA:en" }
    ]
  },
  AU: {
    name: "Australia",
    feeds: [
      { source: "ABC Australia", category: "National", url: "https://www.abc.net.au/news/feed/51120/rss.xml" },
      { source: "Google News Australia", category: "National", url: "https://news.google.com/rss?hl=en-AU&gl=AU&ceid=AU:en" }
    ]
  },
  IN: {
    name: "India",
    feeds: [
      { source: "The Hindu", category: "National", url: "https://www.thehindu.com/news/national/feeder/default.rss" },
      { source: "Google News India", category: "National", url: "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en" }
    ]
  }
};

const fallbackArticles = [
  {
    title: "Live feeds could not be reached from this browser",
    description: "The page is ready to collect news, but your current browser or network blocked the RSS proxy. Try Refresh, use a local server, or replace the proxy in app.js with your own backend endpoint.",
    source: "CurrentWire",
    category: "International",
    link: "https://www.bbc.com/news/world",
    publishedAt: new Date().toISOString()
  },
  {
    title: "Use the source list to audit where stories come from",
    description: "This site keeps every article tied to its original publisher and opens links in a new tab so readers can verify context at the source.",
    source: "CurrentWire",
    category: "Technology",
    link: "https://www.npr.org/sections/news/",
    publishedAt: new Date().toISOString()
  }
];

const categories = ["All", "International", "National", "Business", "Technology", "Science", "Health", "Sports", "Culture", "Climate"];

const state = {
  articles: [],
  country: "US",
  selectedCategory: "All",
  query: "",
  sort: "newest"
};

const articleGrid = document.querySelector("#articleGrid");
const articleTemplate = document.querySelector("#articleTemplate");
const categoryTabs = document.querySelector("#categoryTabs");
const countrySelect = document.querySelector("#countrySelect");
const feedStatus = document.querySelector("#feedStatus");
const lastUpdated = document.querySelector("#lastUpdated");
const resultCount = document.querySelector("#resultCount");
const resultsTitle = document.querySelector("#resultsTitle");
const searchInput = document.querySelector("#searchInput");
const sortSelect = document.querySelector("#sortSelect");
const sourceList = document.querySelector("#sourceList");
const refreshButton = document.querySelector("#refreshButton");
const sourceSummary = document.querySelector("#sourceSummary");
const themeToggle = document.querySelector("#themeToggle");
const themeLabel = document.querySelector("#themeLabel");

function getActiveFeeds() {
  return [...baseFeeds, ...nationalFeeds[state.country].feeds];
}

function proxyUrl(feedUrl) {
  return `/api/rss?url=${encodeURIComponent(feedUrl)}`;
}

function stripHtml(value = "") {
  const doc = new DOMParser().parseFromString(value, "text/html");
  return doc.body.textContent.replace(/\s+/g, " ").trim();
}

function parseFeed(xmlText, feed) {
  const xml = new DOMParser().parseFromString(xmlText, "application/xml");
  const errorNode = xml.querySelector("parsererror");
  if (errorNode) {
    throw new Error(`Could not parse ${feed.source}`);
  }

  return [...xml.querySelectorAll("item, entry")].slice(0, 8).map((item) => {
    const title = stripHtml(item.querySelector("title")?.textContent || "Untitled story");
    const description = stripHtml(
      item.querySelector("description")?.textContent ||
      item.querySelector("summary")?.textContent ||
      item.querySelector("content")?.textContent ||
      "No summary is available from this feed."
    );
    const linkNode = item.querySelector("link");
    const link = linkNode?.getAttribute("href") || linkNode?.textContent || feed.url;
    const date =
      item.querySelector("pubDate")?.textContent ||
      item.querySelector("published")?.textContent ||
      item.querySelector("updated")?.textContent ||
      new Date().toISOString();

    return {
      title,
      description,
      link: link.trim(),
      source: feed.source,
      category: feed.category,
      publishedAt: safeIsoDate(date)
    };
  });
}

async function fetchFeed(feed) {
  const response = await fetch(proxyUrl(feed.url));
  if (!response.ok) {
    throw new Error(`${feed.source} responded with ${response.status}`);
  }
  return parseFeed(await response.text(), feed);
}

function uniqueArticles(articles) {
  const seen = new Set();
  return articles.filter((article) => {
    const key = `${article.title.toLowerCase()}|${article.link}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function safeIsoDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function normalizeCountryCode(code) {
  const country = String(code || "").toUpperCase();
  return nationalFeeds[country] ? country : "US";
}

function countryFromLocale() {
  const locale = navigator.languages?.[0] || navigator.language || "";
  const match = locale.match(/-([A-Za-z]{2})\b/);
  return normalizeCountryCode(match?.[1]);
}

async function detectCountry() {
  const saved = localStorage.getItem("currentwire-country");
  if (saved && nationalFeeds[saved]) {
    return saved;
  }

  try {
    if (navigator.geolocation) {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          maximumAge: 86400000,
          timeout: 5000
        });
      });
      const params = new URLSearchParams({
        lat: position.coords.latitude,
        lon: position.coords.longitude
      });
      const response = await fetch(`/api/country?${params}`);
      if (response.ok) {
        const data = await response.json();
        return normalizeCountryCode(data.countryCode);
      }
    }
  } catch {
    // Permission denied, unavailable GPS, or reverse geocoding failure. IP detection follows.
  }

  try {
    const response = await fetch("/api/location");
    if (response.ok) {
      const data = await response.json();
      return normalizeCountryCode(data.countryCode);
    }
  } catch {
    // Locale fallback below keeps the app usable offline or behind strict networks.
  }

  return countryFromLocale();
}

function getVisibleArticles() {
  const query = state.query.toLowerCase();
  const filtered = state.articles.filter((article) => {
    const inCategory = state.selectedCategory === "All" || article.category === state.selectedCategory;
    const matchesQuery = !query || [article.title, article.description, article.source, article.category]
      .join(" ")
      .toLowerCase()
      .includes(query);
    return inCategory && matchesQuery;
  });

  return filtered.sort((a, b) => {
    if (state.sort === "source") return a.source.localeCompare(b.source);
    if (state.sort === "category") return a.category.localeCompare(b.category);
    return new Date(b.publishedAt) - new Date(a.publishedAt);
  });
}

function renderCategories() {
  categoryTabs.innerHTML = "";
  categories.forEach((category) => {
    const button = document.createElement("button");
    button.className = "category-tab";
    button.type = "button";
    button.role = "tab";
    button.textContent = category;
    button.setAttribute("aria-selected", String(category === state.selectedCategory));
    button.addEventListener("click", () => {
      state.selectedCategory = category;
      renderCategories();
      renderArticles();
    });
    categoryTabs.append(button);
  });
}

function renderCountryOptions() {
  countrySelect.innerHTML = "";
  Object.entries(nationalFeeds).forEach(([code, country]) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = country.name;
    option.selected = code === state.country;
    countrySelect.append(option);
  });
}

function renderSources() {
  sourceList.innerHTML = "";
  sourceSummary.textContent = `National stories are set to ${nationalFeeds[state.country].name}.`;
  getActiveFeeds().forEach((feed) => {
    const item = document.createElement("li");
    item.innerHTML = `<strong>${feed.source}</strong><span>${feed.category}</span>`;
    sourceList.append(item);
  });
}

function renderArticles() {
  const articles = getVisibleArticles();
  articleGrid.innerHTML = "";
  resultsTitle.textContent = state.selectedCategory === "All" ? "Top Stories" : state.selectedCategory;
  resultCount.textContent = `${articles.length} ${articles.length === 1 ? "article" : "articles"}`;

  if (!articles.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No articles match this filter yet. Try another category or search.";
    articleGrid.append(empty);
    return;
  }

  articles.forEach((article) => {
    const card = articleTemplate.content.cloneNode(true);
    card.querySelector(".category-pill").textContent = article.category;
    card.querySelector(".source-name").textContent = article.source;
    card.querySelector("h3").textContent = article.title;
    card.querySelector(".description").textContent = article.description;
    card.querySelector("time").dateTime = article.publishedAt;
    card.querySelector("time").textContent = formatDate(article.publishedAt);
    card.querySelector("a").href = article.link;
    articleGrid.append(card);
  });
}

async function loadNews() {
  feedStatus.textContent = "Loading latest stories...";
  lastUpdated.textContent = `Contacting trusted sources for ${nationalFeeds[state.country].name}`;
  refreshButton.disabled = true;

  if (location.protocol === "file:") {
    state.articles = fallbackArticles;
    feedStatus.textContent = "Start the local server to load live RSS";
    lastUpdated.textContent = "Run: node server.js";
    refreshButton.disabled = false;
    renderArticles();
    return;
  }

  const activeFeeds = getActiveFeeds();
  const settled = await Promise.allSettled(activeFeeds.map(fetchFeed));
  const articles = uniqueArticles(settled.flatMap((result) => result.status === "fulfilled" ? result.value : []));
  const failed = settled.filter((result) => result.status === "rejected").length;

  state.articles = articles.length ? articles : fallbackArticles;
  feedStatus.textContent = articles.length
    ? `Loaded ${articles.length} stories from ${activeFeeds.length - failed} feeds`
    : "Showing fallback stories";
  lastUpdated.textContent = `Updated ${new Date().toLocaleString()}`;
  refreshButton.disabled = false;
  renderArticles();
  renderSources();
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeLabel.textContent = isDark ? "Dark" : "Light";
  localStorage.setItem("currentwire-theme", theme);
}

function initTheme() {
  setTheme(localStorage.getItem("currentwire-theme") || "dark");
}

searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  renderArticles();
});

sortSelect.addEventListener("change", (event) => {
  state.sort = event.target.value;
  renderArticles();
});

countrySelect.addEventListener("change", (event) => {
  state.country = normalizeCountryCode(event.target.value);
  localStorage.setItem("currentwire-country", state.country);
  renderCountryOptions();
  renderSources();
  loadNews();
});

refreshButton.addEventListener("click", loadNews);

themeToggle.addEventListener("click", () => {
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

async function init() {
  renderCategories();
  initTheme();
  state.country = await detectCountry();
  localStorage.setItem("currentwire-country", state.country);
  renderCountryOptions();
  renderSources();
  loadNews();
}

init();
