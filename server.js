require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const ipaddr = require("ipaddr.js");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "10kb" }));
app.use("/api/", rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public")));

const na = value => value === undefined || value === null || value === "" ? "N/A" : value;
function isPublicIp(value) {
  try { return ipaddr.isValid(value) && ipaddr.parse(value).range() === "unicast"; }
  catch { return false; }
}
async function getJson(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "HafizhResidentialProxyChecker/1.1" },
    signal: AbortSignal.timeout(12000)
  });
  let data;
  try { data = await response.json(); } catch { throw new Error("Provider returned an unreadable response."); }
  if (!response.ok) throw new Error(data?.message || `Provider HTTP ${response.status}`);
  return data;
}
function boolStatus(value) {
  if (value === true || value === "yes" || value === "true") return "Detected";
  if (value === false || value === "no" || value === "false") return "Not detected";
  return "N/A";
}

app.get("/api/check", async (req, res) => {
  const requestedIp = String(req.query.ip || "").trim();
  if (requestedIp && !isPublicIp(requestedIp)) {
    return res.status(400).json({ error: "Masukkan alamat IPv4 atau IPv6 publik yang valid." });
  }

  try {
    const geo = await getJson(requestedIp
      ? `https://ipwho.is/${encodeURIComponent(requestedIp)}`
      : "https://ipwho.is/");

    if (!geo || geo.success === false || !geo.ip) {
      return res.status(502).json({ error: geo?.message || "Data geolokasi tidak tersedia." });
    }

    const ip = geo.ip;
    let proxyData = null;
    let proxyNote = "API key ProxyCheck belum dipasang di backend.";
    const apiKey = process.env.PROXYCHECK_API_KEY;

    if (apiKey) {
      try {
        const url = `https://proxycheck.io/v3/${encodeURIComponent(ip)}?key=${encodeURIComponent(apiKey)}&tag=0`;
        const result = await getJson(url);
        if (result.status === "denied" || result.status === "error") {
          proxyNote = result.message || `ProxyCheck status: ${result.status}`;
        } else {
          proxyData = result[ip] || null;
          proxyNote = proxyData ? `ProxyCheck v3: ${result.status || "ok"}` : "ProxyCheck tidak mengembalikan detail untuk IP ini.";
        }
      } catch (err) {
        proxyNote = "Layanan ProxyCheck sedang tidak tersedia atau kuota/API key bermasalah.";
      }
    }

    const network = proxyData?.network || {};
    const detections = proxyData?.detections || {};
    const geoConnection = geo.connection || {};
    const timezone = geo.timezone || {};
    const networkType = typeof network.type === "string" ? network.type : null;

    const detectionValue = key => {
      const item = detections[key];
      if (typeof item === "boolean") return item;
      if (item && typeof item.detected === "boolean") return item.detected;
      return null;
    };
    const isType = name => networkType && networkType.toLowerCase() === name.toLowerCase();

    const response = {
      ip,
      ipVersion: ip.includes(":") ? "IPv6" : "IPv4",
      location: {
        city: na(geo.city), state: na(geo.region), country: na(geo.country),
        countryCode: na(geo.country_code), postal: na(geo.postal),
        timezone: na(timezone.id), latitude: na(geo.latitude), longitude: na(geo.longitude)
      },
      network: {
        isp: na(geoConnection.isp || network.provider),
        organization: na(network.organisation || geoConnection.org),
        asn: na(network.asn || geoConnection.asn),
        asnOrganization: na(network.organisation || network.provider || geoConnection.org),
        connectionType: na(networkType || geoConnection.type),
        status: "Online"
      },
      detection: {
        residential: isType("Residential") ? "Detected" : networkType ? "Not detected" : "N/A",
        datacenter: isType("Hosting") ? "Detected" : networkType ? "Not detected" : "N/A",
        mobile: isType("Wireless") ? "Detected" : networkType ? "Not detected" : "N/A",
        vpn: boolStatus(detectionValue("vpn")),
        proxy: boolStatus(detectionValue("proxy")),
        hosting: boolStatus(detectionValue("hosting")),
        anonymous: boolStatus(detectionValue("anonymous")),
        classification: na(networkType),
        risk: na(detections.risk)
      },
      providers: {
        geolocation: "ipwho.is",
        intelligence: proxyData ? "proxycheck.io v3" : "Unavailable",
        intelligenceNote: proxyNote
      },
      checkedAt: new Date().toISOString()
    };

    // Keep unknown classifications as N/A. Never infer a residential proxy solely from a residential allocation.
    res.json(response);
  } catch (error) {
    console.error("IP check failed:", error.message);
    res.status(502).json({ error: "Tidak dapat mengambil informasi IP sekarang. Coba lagi beberapa saat." });
  }
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`Hafizh Proxy Checker running on http://localhost:${PORT}`));
