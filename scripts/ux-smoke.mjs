import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:net";

class CdpClient {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
  }

  async open() {
    this.ws = new WebSocket(this.url);
    this.ws.addEventListener("message", (event) => this.handleMessage(event));
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
  }

  async close() {
    this.ws?.close();
  }

  send(method, params = {}, sessionId = undefined) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) {
      payload.sessionId = sessionId;
    }

    this.ws.send(JSON.stringify(payload));

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  waitForEvent(method, { sessionId, timeoutMs }) {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        this.listeners = this.listeners.filter((listener) => listener !== listenerRecord);
        resolve(undefined);
      }, timeoutMs);

      const listenerRecord = {
        method,
        sessionId,
        resolve: (message) => {
          clearTimeout(timeout);
          this.listeners = this.listeners.filter((listener) => listener !== listenerRecord);
          resolve(message);
        }
      };

      this.listeners.push(listenerRecord);
    });
  }

  handleMessage(event) {
    const message = JSON.parse(event.data);

    if (message.id && this.pending.has(message.id)) {
      const pending = this.pending.get(message.id);
      this.pending.delete(message.id);

      if (message.error) {
        pending.reject(new Error(message.error.message));
        return;
      }

      pending.resolve(message.result ?? {});
      return;
    }

    this.listeners
      .filter(
        (listener) =>
          listener.method === message.method &&
          (!listener.sessionId || listener.sessionId === message.sessionId)
      )
      .forEach((listener) => listener.resolve(message));
  }
}

const baseUrl = process.env.UX_SMOKE_BASE_URL ?? "http://127.0.0.1:4321";
const basePathFromUrl = new URL(baseUrl).pathname.replace(/\/$/, "");
const pathPrefix = (
  process.env.UX_SMOKE_PATH_PREFIX ?? (basePathFromUrl === "/" ? "" : basePathFromUrl)
).replace(/\/$/, "");
const screenshotDir = process.env.UX_SMOKE_SCREENSHOT_DIR;
const skipLegacyRedirects = process.env.UX_SMOKE_SKIP_REDIRECTS === "true";
const chromePath = findChrome();
const userDataDir = await mkdtemp(join(tmpdir(), "kubtel-ux-smoke-"));
const remoteDebuggingPort = await getFreePort();
const results = [];

const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--disable-breakpad",
    "--disable-crash-reporter",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${remoteDebuggingPort}`,
    `--user-data-dir=${userDataDir}`,
    "about:blank"
  ],
  {
    stdio: ["ignore", "ignore", "pipe"]
  }
);

let stderr = "";
chrome.stderr.on("data", (chunk) => {
  stderr += chunk.toString();
});

try {
  await waitForChrome(remoteDebuggingPort);
  const version = await fetchJson(`http://127.0.0.1:${remoteDebuggingPort}/json/version`);
  const client = new CdpClient(version.webSocketDebuggerUrl);
  await client.open();

  const { targetId } = await client.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await client.send("Target.attachToTarget", {
    targetId,
    flatten: true
  });

  await client.send("Page.enable", {}, sessionId);
  await client.send("Runtime.enable", {}, sessionId);
  await client.send("Emulation.setDeviceMetricsOverride", desktopViewport(), sessionId);

  await checkRoute(client, sessionId, "/", "Домашний интернет");
  await checkRoute(client, sessionId, "/tariffs/", "Соберите свои услуги");
  await checkRoute(client, sessionId, "/connect/", "Соберите свои услуги");
  await checkRoute(client, sessionId, "/support/", "Поддержка");
  await checkRoute(client, sessionId, "/contacts/", "Контакты");
  await checkRoute(client, sessionId, "/careers/", "Работа в Kubtel");
  const careerFormUploadState = await evaluate(
    client,
    sessionId,
    `(() => {
      const form = document.querySelector('[data-career-application-form]');
      return {
        hasForm: form !== null,
        fileInputs: form?.querySelectorAll('input[type="file"]').length ?? -1,
        enctype: form?.getAttribute("enctype") ?? null
      };
    })()`
  );
  assert(
    careerFormUploadState.hasForm &&
      careerFormUploadState.fileInputs === 0 &&
      careerFormUploadState.enctype === null,
    `career application form still exposes file uploads: ${JSON.stringify(careerFormUploadState)}`
  );
  await checkRoute(client, sessionId, "/about/", "Kubtel");
  await checkRoute(client, sessionId, "/devices/", "Оборудование");
  await checkRoute(client, sessionId, "/search/", "Найти раздел");
  await checkRoute(client, sessionId, "/business/", "Размещение оборудования и услуги связи");
  await checkRoute(client, sessionId, "/business/hotspot/", "Гостевой Wi‑Fi Hotspot для бизнеса");
  await checkRoute(client, sessionId, "/business/virtualization/", "Виртуализация для бизнеса");
  await checkSeoLandingMetadata(client, sessionId, "/business/hotspot/");
  await checkSeoLandingMetadata(client, sessionId, "/business/virtualization/");
  await checkRoute(client, sessionId, "/business/b2g/", "44-ФЗ");
  await checkRoute(client, sessionId, "/business/datacenter-access/", "Заявка на доступ в ЦОД");
  await checkRoute(client, sessionId, "/business/request/", "Заявка для бизнеса");
  await checkRoute(
    client,
    sessionId,
    "/business/?calculator=telephony#business-calculators",
    "Калькуляторы телефонии"
  );
  await checkResidentialServicePages(client, sessionId);

  await assertHealthEndpoint();
  await checkCmsEntryPoint();
  if (!skipLegacyRedirects) {
    await assertLegacyRedirect();
    await assertB2GLegacyRedirect();
    await assertDatacenterAccessLegacyRedirect();
    await assertLegacyBusinessServiceRedirects();
  }
  await checkHomeAudienceSwitch(client, sessionId);
  await checkPaymentRoutes(client, sessionId);
  await checkContextualHeaderPhone(client, sessionId);
  await checkTariffCtaPath(client, sessionId);
  await checkMobilePath(client, sessionId);
  await checkResponsiveLayouts(client, sessionId);
  await checkMobileB2GRequest(client, sessionId);
  await checkBusinessInternetProfiles(client, sessionId);
  await checkBusinessCalculator(client, sessionId);
  await submitLeadForm(client, sessionId);
  await submitBusinessLeadForm(client, sessionId);
  await checkReadabilityToggle(client, sessionId);
  if (screenshotDir) {
    await captureVisualSamples(client, sessionId, screenshotDir);
  }

  await client.close();
  console.log("UX smoke passed");
  results.forEach((result) => console.log(`- ${result}`));
} catch (error) {
  console.error("UX smoke failed");
  results.forEach((result) => console.error(`- ${result}`));
  if (stderr.trim()) {
    console.error("Chrome stderr:");
    console.error(stderr.trim());
  }
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  if (chrome.exitCode === null) {
    chrome.kill("SIGTERM");
    await Promise.race([new Promise((resolve) => chrome.once("exit", resolve)), delay(1000)]);
  }

  await removeTemporaryProfile(userDataDir);
}

async function removeTemporaryProfile(directory) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
      return;
    } catch (error) {
      if (!isTemporaryProfileCleanupError(error) || attempt === 7) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`Temporary Chrome profile was not removed: ${directory}`);
        console.warn(message);
        return;
      }
      await delay(250);
    }
  }
}

function isTemporaryProfileCleanupError(error) {
  return Boolean(error && ["EBUSY", "EPERM", "ENOTEMPTY"].includes(error.code));
}

async function checkRoute(client, sessionId, path, expectedText) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, path);
  await waitForExpression(
    client,
    sessionId,
    `document.body.innerText.replace(/\\s+/gu, " ").toLocaleLowerCase("ru-RU").includes(${JSON.stringify(expectedText.replace(/\s+/gu, " ").toLocaleLowerCase("ru-RU"))})`,
    `${path} contains ${expectedText}`
  );
  await assertExpression(
    client,
    sessionId,
    "document.documentElement.scrollWidth <= window.innerWidth",
    `${path} has no horizontal overflow on desktop`
  );
  results.push(`desktop route ok: ${path}`);
}

async function checkSeoLandingMetadata(client, sessionId, path) {
  await navigate(client, sessionId, path);
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const canonical = document.querySelector('link[rel="canonical"]')?.href ?? "";
      const robots = document.querySelector('meta[name="robots"]')?.content ?? "";
      const title = document.title;
      return canonical.endsWith(${JSON.stringify(path)}) &&
        robots === "index,follow" &&
        title.includes("| Kubtel") &&
        !title.includes("| Kubtel | Kubtel");
    })()`,
    `${path} has canonical, indexable robots and a non-duplicated title`
  );
  results.push(`SEO metadata ok: ${path}`);
}

async function checkResidentialServicePages(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());

  for (const { path, marker } of [
    { path: "/individual/tv/", marker: "Smart TV" },
    { path: "/individual/internet/", marker: "Подходит для квартиры и частного дома" },
    { path: "/individual/cctv/", marker: "Kubtel Watcher закрывает весь путь" }
  ]) {
    await navigate(client, sessionId, path);
    await assertExpression(
      client,
      sessionId,
      `(() => {
        const panel = document.querySelector('[data-tab-panel-id="about"]');
        return panel !== null && !panel.hidden && panel.innerText.replace(/\\s+/gu, " ").includes(${JSON.stringify(marker.replace(/\s+/gu, " "))});
      })()`,
      `${path} shows the selected service content panel`
    );
  }

  await navigate(client, sessionId, "/individual/tv/");
  await evaluate(
    client,
    sessionId,
    `document.querySelector('[data-content-tab="channels"]')?.click() === undefined`
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-tab-panel-id="channels"]');
      return panel !== null && !panel.hidden && panel.textContent.includes("БелРос");
    })()`,
    "TV channel tab reveals the channel list"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const groups = Array.from(document.querySelectorAll('[data-channel-group]'));
      const total = document.querySelector('.channel-group-controls strong')?.textContent?.trim();
      return groups.length > 0 && groups.every((group) => !group.open) &&
        groups.every((group) => Number(group.querySelector('.channel-group-count')?.textContent) > 0) &&
        Number(total) === document.querySelectorAll('[data-channel]').length;
    })()`,
    "TV categories start collapsed and show channel counts"
  );
  await evaluate(
    client,
    sessionId,
    `document.querySelector('[data-channels-open-all]')?.click() === undefined`
  );
  await assertExpression(
    client,
    sessionId,
    "Array.from(document.querySelectorAll('[data-channel-group]')).every((group) => group.open)",
    "TV category control expands every group"
  );
  await evaluate(
    client,
    sessionId,
    `document.querySelector('[data-channels-close-all]')?.click() === undefined`
  );
  await assertExpression(
    client,
    sessionId,
    "Array.from(document.querySelectorAll('[data-channel-group]')).every((group) => !group.open)",
    "TV category control collapses every group"
  );

  await setViewport(client, sessionId, mobileViewport());
  for (const path of ["/individual/tv/", "/individual/internet/", "/individual/cctv/"]) {
    await navigate(client, sessionId, path);
    await assertExpression(
      client,
      sessionId,
      "document.documentElement.scrollWidth <= window.innerWidth",
      `${path} has no horizontal overflow on mobile`
    );
  }
  results.push("residential service tabs and TV channel list ok");
}

async function assertHealthEndpoint() {
  const response = await fetch(routeUrl("/api/health.json"));
  assert(response.ok, "health endpoint returned non-OK status");
  const health = await response.json();
  assert(health.status === "ok", "health endpoint status is not ok");
  assert(
    Array.isArray(health.checks) && health.checks.every((check) => check.ok),
    "health endpoint has failed checks"
  );
  results.push("health endpoint ok: /api/health.json");
}

async function checkCmsEntryPoint() {
  const editor = await fetch(routeUrl("/admin/"), { redirect: "manual" });
  if (editor.status === 302) {
    const target = new URL(editor.headers.get("location"), editor.url);
    assert(target.pathname.replace(/\/$/, "") === "/admin", "CMS redirects to the Strapi admin");
    return;
  }
  assert(
    editor.ok && (await editor.text()).includes("Панель CMS доступна в серверной версии сайта."),
    "The static site describes where to open the server CMS"
  );
}

async function assertLegacyRedirect() {
  const response = await fetch(routeUrl("/legal/smallbusiness/inet/?utm=ux-smoke"), {
    redirect: "manual"
  });
  const location = response.headers.get("location") ?? "";

  assert(response.status === 301, "legacy B2B URL did not return 301");
  assert(
    location.includes(routePath("/business/request/")) || location.includes("/business/request/"),
    "legacy B2B redirect target is wrong"
  );
  assert(location.includes("service=internet"), "legacy B2B redirect lost service target");
  assert(location.includes("utm=ux-smoke"), "legacy B2B redirect did not preserve query string");
  results.push("legacy B2B redirect ok");
}

async function assertB2GLegacyRedirect() {
  const response = await fetch(routeUrl("/legal/govsector/?utm=ux-smoke"), {
    redirect: "manual"
  });
  const location = response.headers.get("location") ?? "";

  assert(response.status === 301, "legacy B2G URL did not return 301");
  assert(
    location.includes(routePath("/business/b2g/")) || location.includes("/business/b2g/"),
    "legacy B2G redirect target is wrong"
  );
  assert(location.includes("utm=ux-smoke"), "legacy B2G redirect did not preserve query string");
  results.push("legacy B2G redirect ok");
}

async function assertDatacenterAccessLegacyRedirect() {
  const response = await fetch(routeUrl("/legal/smallbusiness/datac/admission/?utm=ux-smoke"), {
    redirect: "manual"
  });
  const location = response.headers.get("location") ?? "";

  assert(response.status === 301, "legacy datacenter access URL did not return 301");
  assert(
    location.includes(routePath("/business/datacenter-access/")) ||
      location.includes("/business/datacenter-access/"),
    "legacy datacenter access redirect target is wrong"
  );
  assert(
    location.includes("utm=ux-smoke"),
    "legacy datacenter access redirect did not preserve query string"
  );
  results.push("legacy datacenter access redirect ok");
}

async function assertLegacyBusinessServiceRedirects() {
  const redirects = [
    ["/business/internet/", "/business/request/", "service=internet"],
    ["/business/static-ip/", "/business/request/", "service=static-ip"],
    ["/business/telephony/", "/business/", "calculator=telephony"],
    ["/business/cctv/", "/business/", "calculator=cctv"],
    ["/business/wifi-auth/", "/business/", "calculator=wifi-auth"],
    ["/business/vps/", "/business/", "calculator=vps"],
    ["/business/vdi/", "/business/", "calculator=vdi"]
  ];

  for (const [source, targetPath, targetQuery] of redirects) {
    const response = await fetch(routeUrl(`${source}?utm=ux-smoke`), { redirect: "manual" });
    const location = response.headers.get("location") ?? "";

    assert(response.status === 301, `${source} did not return 301`);
    assert(
      location.includes(routePath(targetPath)) || location.includes(targetPath),
      `${source} redirect target is wrong`
    );
    assert(location.includes(targetQuery), `${source} redirect lost its destination query`);
    assert(location.includes("utm=ux-smoke"), `${source} redirect did not preserve query string`);
  }

  results.push("legacy business service redirects ok");
}

async function checkHomeAudienceSwitch(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/");
  await assertExpression(
    client,
    sessionId,
    `document.querySelector(".homepage-audience__choice--business")?.textContent.replace(/\\s+/gu, " ").includes("Для бизнеса") === true`,
    "home first screen exposes business choice"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector(".homepage-audience__choice--individual")?.textContent.replace(/\\s+/gu, " ").includes("Для дома") === true`,
    "home first screen exposes residential choice"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('a[href="https://my.kubtel.ru/"]') !== null`,
    "subscriber cabinet link is present"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const quickActions = document.querySelector(".homepage-quick-actions");
      const serviceTools = document.querySelector(".home-tools");
      const payment = quickActions?.querySelector('a[href^="https://kubtel.ru/individual/pay"]');
      const hrefs = [...document.querySelectorAll('a[href]')].map((link) => link.href);
      return (
        quickActions !== null &&
        serviceTools !== null &&
        payment !== null &&
        document.querySelector("form") === null &&
        document.querySelector("input") === null &&
        hrefs.some((href) => href.startsWith("https://my.kubtel.ru/")) &&
        hrefs.some((href) => href.startsWith("https://kubtel.ru/individual/pay")) &&
        hrefs.some((href) => new URL(href).pathname.endsWith("/payment/"))
      );
    })()`,
    "home exposes safe cabinet and official payment links"
  );
  results.push("home audience switch, cabinet link and official payment links ok");
}

async function checkPaymentRoutes(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/payment/");
  const paymentState = await evaluate(
    client,
    sessionId,
    `(() => {
      const hrefs = [...document.querySelectorAll('a[href]')].map((link) => link.href);
      const state = {
        hasOfficialPayment: hrefs.some((href) => href.startsWith("https://kubtel.ru/individual/pay")),
        hasLegalRequest: hrefs.some((href) => href.includes("/business/request/?segment=legal&service=documents-payment")),
        hasB2GRequest: hrefs.some((href) => href.includes("/business/request/?segment=b2g")),
        hasB2GPhone: hrefs.some((href) => href === "tel:+78612001032"),
        hasRouteCards: document.querySelectorAll(".payment-route-card").length >= 3,
        hrefs
      };
      return { ok: Object.entries(state).every(([key, value]) => key === "hrefs" || value === true), ...state };
    })()`
  );
  assert(
    paymentState.ok === true,
    `payment page separates physical, legal and B2G routes: ${JSON.stringify(paymentState)}`
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('form') === null && document.querySelector('input[name="account"]') === null`,
    "payment page does not emulate payment collection"
  );
  results.push("payment routes ok");
}

async function checkContextualHeaderPhone(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/");
  await assertHeaderPhone(client, sessionId, "8 800 222-17-30", "tel:+78002221730");

  await navigate(client, sessionId, "/business/");
  await assertHeaderPhone(client, sessionId, "8 861 200-10-60", "tel:+78612001060");

  await navigate(client, sessionId, "/business/b2g/");
  await assertHeaderPhone(client, sessionId, "8 861 200-10-32", "tel:+78612001032");

  await navigate(client, sessionId, "/business/request/?segment=b2g&service=b2g-consultation");
  await assertHeaderPhone(client, sessionId, "8 861 200-10-32", "tel:+78612001032");

  results.push("contextual header phone ok");
}

async function assertHeaderPhone(client, sessionId, expectedText, expectedHref) {
  await waitForExpression(
    client,
    sessionId,
    `(() => {
      const link = document.querySelector(".header-phone");
      return link?.innerText.trim() === ${JSON.stringify(expectedText)} &&
        link?.getAttribute("href") === ${JSON.stringify(expectedHref)};
    })()`,
    `header phone should be ${expectedText}`
  );
}

async function checkTariffCtaPath(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/tariffs/");
  await waitForReady(client, sessionId);
  await assertExpression(
    client,
    sessionId,
    `location.pathname === ${JSON.stringify(routePath("/individual/configurator/"))} && location.search.includes("service=internet")`,
    "tariffs route opens the residential configurator"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('[data-service-configurator]') !== null`,
    "configurator page contains the service calculator after tariff CTA"
  );
  results.push("tariff CTA path ok");
}

async function checkMobilePath(client, sessionId) {
  await setViewport(client, sessionId, mobileViewport());
  await navigate(client, sessionId, "/");
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const sticky = document.querySelector(".sticky-cta");
      if (!sticky) return false;
      const style = getComputedStyle(sticky);
      const rect = sticky.getBoundingClientRect();
      return style.display !== "none" && rect.height >= 44;
    })()`,
    "mobile sticky CTA is visible and tappable"
  );
  await assertExpression(
    client,
    sessionId,
    `document.documentElement.scrollWidth <= window.innerWidth`,
    "home has no horizontal overflow on mobile"
  );
  await evaluate(
    client,
    sessionId,
    `(() => {
      const menu = document.querySelector(".mobile-nav");
      if (!menu) return false;
      menu.open = true;
      return menu.querySelectorAll('a[href]').length >= 6;
    })()`
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector(".mobile-nav")?.open === true`,
    "mobile menu can be opened"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const options = [...new Set(Array.from(document.querySelectorAll('[data-location-option]'), (item) => item.dataset.locationOption))];
      const current = Array.from(document.querySelectorAll('[data-location-current]')).map((item) => item.textContent?.trim());
      return JSON.stringify(options) === JSON.stringify(["Краснодар", "Динская", "Яблоновский", "Тлюстенхабль", "Новая Адыгея"]) &&
        current.every((location) => location === "Краснодар");
    })()`,
    "location selector contains the five current areas and defaults to Krasnodar"
  );
  const mobileMenuLayout = await evaluate(
    client,
    sessionId,
    `(() => {
      const header = document.querySelector(".site-header");
      const sticky = document.querySelector(".sticky-cta");
      const location = document.querySelector(".mobile-nav-location summary");
      return {
        headerLayer: getComputedStyle(header).zIndex,
        stickyLayer: getComputedStyle(sticky).zIndex,
        locationWidth: location.clientWidth,
        locationScrollWidth: location.scrollWidth
      };
    })()`
  );
  assert(
    Number.parseInt(mobileMenuLayout.headerLayer, 10) >
      Number.parseInt(mobileMenuLayout.stickyLayer, 10) &&
      mobileMenuLayout.locationScrollWidth <= mobileMenuLayout.locationWidth,
    `mobile menu layers above the fixed CTA and wraps the location label: ${JSON.stringify(mobileMenuLayout)}`
  );
  results.push("mobile navigation, CTA layering and location label ok");
}

async function checkResponsiveLayouts(client, sessionId) {
  const sitemapResponse = await fetch(routeUrl("/sitemap.xml"));
  assert(sitemapResponse.ok, "Sitemap is available for responsive route discovery");
  const sitemap = await sitemapResponse.text();
  const routes = [
    ...new Set([
      ...Array.from(
        sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
        ([, url]) => new URL(url).pathname.slice(pathPrefix.length) || "/"
      ),
      "/design-system/",
      "/tariffs/",
      "/connect/"
    ])
  ];
  const viewports = [
    { width: 320, height: 720, deviceScaleFactor: 2, mobile: true },
    mobileViewport(),
    { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false },
    desktopViewport()
  ];

  for (const route of routes) {
    for (const viewport of viewports) {
      await setViewport(client, sessionId, viewport);
      await navigate(client, sessionId, route);
      await assertExpression(
        client,
        sessionId,
        'Boolean(document.querySelector("main h1")?.textContent.trim())',
        `${route} renders its main heading at ${viewport.width}px`
      );
      await assertExpression(
        client,
        sessionId,
        "document.documentElement.scrollWidth <= window.innerWidth",
        `${route} has no horizontal overflow at ${viewport.width}px`
      );

      if (route === "/individual/tv/" && viewport.width <= 390) {
        await assertExpression(
          client,
          sessionId,
          `(() => {
            const tabs = document.querySelector(".service-tabs");
            const buttons = [...(tabs?.querySelectorAll("button") ?? [])];
            const rects = buttons.map((button) => button.getBoundingClientRect());
            return buttons.length >= 3 && rects.every((rect, index) =>
              index === 0 || rect.left >= rects[index - 1].right - 1
            );
          })()`,
          `TV tabs do not overlap at ${viewport.width}px`
        );
      }

      if (route === "/business/" && viewport.width <= 390) {
        await assertExpression(
          client,
          sessionId,
          `(() => {
            const nav = document.querySelector(".business-audience-nav");
            return nav?.querySelectorAll(${JSON.stringify('a[href^="' + routePath("/business/") + '"]')}).length === 3 &&
              nav.getBoundingClientRect().bottom <= window.innerHeight;
          })()`,
          `business audience routes are visible without scrolling at ${viewport.width}px`
        );
      }

      if (route === "/business/request/") {
        await checkBusinessContactLabel(client, sessionId, viewport.width);
      }

      if (route === "/business/request/" && viewport.width <= 390) {
        await assertExpression(
          client,
          sessionId,
          `([...document.querySelectorAll("input, select, textarea")]
            .filter((control) => control.getClientRects().length > 0)
            .every((control) => Number.parseFloat(getComputedStyle(control).fontSize) >= 16))`,
          `request form controls avoid automatic mobile zoom at ${viewport.width}px`
        );
      }
    }
  }

  results.push(`responsive layouts checked at 320, 390, 768 and 1440px on ${routes.length} routes`);
}

function contrastRatio(foreground, background) {
  const luminance = (rgb) => {
    const [r, g, b] = rgb.slice(0, 3).map((component) => {
      const channel = component / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function checkBusinessContactLabel(client, sessionId, width) {
  const result = await evaluate(
    client,
    sessionId,
    `(() => {
      const input = document.querySelector('input[name="contactPerson"]');
      const label = input?.labels?.[0]?.querySelector("span");
      const group = label?.closest("fieldset");
      if (!label || !group || !label.getClientRects().length) return null;

      const style = getComputedStyle(label);
      const color = style.color;
      const tokenColor = style.getPropertyValue("--kb-component-form-label-color").trim();
      const probe = document.createElement("span");
      probe.style.color = tokenColor;
      label.append(probe);
      const usesTokenColor = tokenColor !== "" && getComputedStyle(probe).color === color;
      probe.remove();

      const channels = (value) => value.match(/[\\d.]+/g).map(Number);
      const contrast = ${contrastRatio.toString()};
      const backgroundLayers = [];
      for (let element = group; element; element = element.parentElement) {
        const layer = channels(getComputedStyle(element).backgroundColor);
        backgroundLayers.push(layer);
        if ((layer[3] ?? 1) === 1) break;
      }
      const background = backgroundLayers.reduceRight((base, [r, g, b, alpha = 1]) =>
          [r, g, b].map((channel, index) => channel * alpha + base[index] * (1 - alpha)),
          [255, 255, 255]
      );
      return { usesTokenColor, ratio: contrast(channels(color), background) };
    })()`
  );
  assert(
    result?.usesTokenColor && result.ratio >= 4.5,
    `business contact label uses the form token and meets AA contrast at ${width}px: ${JSON.stringify(result)}`
  );
}

async function checkMobileB2GRequest(client, sessionId) {
  await setViewport(client, sessionId, mobileViewport());
  await navigate(client, sessionId, "/business/request/?segment=b2g&service=b2g-consultation");
  await assertExpression(
    client,
    sessionId,
    `document.documentElement.scrollWidth <= window.innerWidth`,
    "B2G request has no horizontal overflow on mobile"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('input[name="mobilePhone"]') !== null`,
    "B2G request exposes optional mobile phone"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelectorAll('input[name="preferredContact"]').length === 3`,
    "B2G request exposes contact preference choices"
  );
  results.push("mobile B2G request path ok");
}

async function checkReadabilityToggle(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/business/");
  await evaluate(
    client,
    sessionId,
    `(() => {
      const button = document.querySelector("[data-readability-toggle]");
      if (!button) return false;
      button.click();
      return document.body.classList.contains("is-readable");
    })()`
  );
  await assertExpression(
    client,
    sessionId,
    `document.body.classList.contains("is-readable") === true`,
    "readability mode can be enabled"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector("[data-readability-toggle]")?.getAttribute("aria-pressed") === "true"`,
    "readability toggle exposes pressed state"
  );
  await assertExpression(
    client,
    sessionId,
    `getComputedStyle(document.body).fontFamily.toLowerCase().includes("andika")`,
    "readability mode uses the Cyrillic-capable literacy font"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const style = getComputedStyle(document.body);
      return style.filter === "none" && style.color === "rgb(0, 0, 0)";
    })()`,
    "readability mode uses token-driven achromatic colors without CSS filters"
  );
  const readableContrastState = await evaluate(
    client,
    sessionId,
    `(() => {
      const selectors = [
        ".business-hero-copy p",
        ".business-routing-contacts a",
        '.business-calculator-form input:not([type="checkbox"])'
      ];
      const parse = (value) => (value.match(/[\\d.]+/g) || []).slice(0, 3).map(Number);
      const contrast = ${contrastRatio.toString()};
      const background = (element) => {
        let current = element;
        while (current) {
          const value = getComputedStyle(current).backgroundColor;
          if (value && !value.endsWith(", 0)")) return value;
          current = current.parentElement;
        }
        return "rgb(255, 255, 255)";
      };
      return selectors.map((selector) => {
        const element = document.querySelector(selector);
        if (!element) return { selector, ok: true, skipped: true };
        const foreground = getComputedStyle(element).color;
        const elementBackground = getComputedStyle(element).backgroundColor;
        const surface = background(element);
        const ratio = contrast(parse(foreground), parse(surface));
        return {
          selector,
          foreground,
          elementBackground,
          background: surface,
          ratio,
          matchesReadableControl: element.matches(
            'body.is-readable .business-page input:not([type="checkbox"]):not([type="radio"])'
          ),
          parentClass: element.parentElement?.className ?? "",
          ok: ratio >= 7
        };
      });
    })()`
  );
  assert(
    readableContrastState.every((item) => item.ok),
    `readability mode keeps business text and form controls at AAA contrast: ${JSON.stringify(readableContrastState)}`
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const link = document.querySelector(".business-quick-actions .business-link");
      if (!link) return false;
      const style = getComputedStyle(link);
      return style.color !== style.backgroundColor;
    })()`,
    "readability mode keeps secondary business links visible"
  );
  await navigate(client, sessionId, "/business/request/");
  await checkBusinessContactLabel(client, sessionId, desktopViewport().width);
  results.push("readability mode toggle ok");
}

async function checkBusinessCalculator(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/business/?calculator=vps#business-calculators");
  await assertExpression(
    client,
    sessionId,
    `document.querySelectorAll("[data-business-calculator]").length >= 7`,
    "business page exposes all configured calculators"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      return ["internet", "wifi-auth", "vdi"].every((slug) =>
        document.querySelector(\`[data-service-panel="\${slug}"] [data-business-calculator]\`) === null
      );
    })()`,
    "internet, Hot-spot and VDI do not expose calculators"
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('[data-service-panel="vps"].is-active [data-business-calculator]') !== null`,
    "VPS page contains business calculator"
  );
  await evaluate(
    client,
    sessionId,
    `(() => {
      const cpu = document.querySelector('[data-service-panel="vps"] input[name="vCpu"]');
      if (!cpu) return false;
      cpu.value = "8";
      cpu.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })()`
  );
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('[data-service-panel="vps"] [data-calculator-monthly]')?.innerText.includes("Индивидуальный расчёт") === true`,
    "business calculator hides unapproved monthly totals"
  );
  await waitForExpression(
    client,
    sessionId,
    `(() => {
      const href = document.querySelector('[data-service-panel="vps"] [data-calculator-cta]')?.href ?? "";
      return href.includes("configurationSummary=") &&
        !href.includes("monthlyEstimate=") &&
        !href.includes("oneTimeEstimate=");
    })()`,
    "business calculator passes configuration without unapproved estimates"
  );
  await navigate(client, sessionId, "/business/?calculator=colocation#business-calculators");
  await waitForExpression(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="colocation"].is-active');
      const monthly = panel?.querySelector('[data-calculator-monthly]')?.innerText ?? "";
      const oneTime = panel?.querySelector('[data-calculator-onetime]')?.innerText ?? "";
      const power = panel?.querySelector('input[name="powerWatts"]');
      const text = panel?.innerText ?? "";
      return monthly.replace(/\\D/g, "").includes("11260") &&
        oneTime.replace(/\\D/g, "").includes("1200") &&
        power?.max === "10000" &&
        text.includes("Интернет") &&
        text.includes("1 Гбит/с (50 ТБ)") &&
        text.includes("Первичное размещение оборудования") &&
        !text.includes("Удалённые работы инженера");
    })()`,
    "colocation calculator uses approved prices and options"
  );
  await navigate(client, sessionId, "/business/?calculator=cctv#business-calculators");
  await waitForExpression(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="cctv"].is-active');
      const monthly = panel?.querySelector('[data-calculator-monthly]')?.innerText ?? "";
      const text = panel?.innerText ?? "";
      return monthly.replace(/\\D/g, "").includes("4800") &&
        text.includes("Архив: 7 дней") &&
        !text.includes("3 дня");
    })()`,
    "CCTV calculator uses the approved default archive price"
  );
  await navigate(client, sessionId, "/business/?calculator=telephony#business-calculators");
  await waitForExpression(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="telephony"].is-active');
      return (panel?.querySelector('[data-calculator-monthly]')?.innerText ?? "")
        .replace(/\\D/g, "").includes("710");
    })()`,
    "digital unlimited ordinary telephony includes the monthly line fee"
  );
  await evaluate(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="telephony"].is-active');
      const connection = panel?.querySelector('input[name="connectionType"][value="analog"]');
      const tariff = panel?.querySelector('input[name="tariff"][value="timed"]');
      if (!connection || !tariff) return false;
      connection.checked = true;
      tariff.checked = true;
      connection.dispatchEvent(new Event("change", { bubbles: true }));
      tariff.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`
  );
  await waitForExpression(
    client,
    sessionId,
    `(() => {
      const monthly = document.querySelector('[data-service-panel="telephony"].is-active [data-calculator-monthly]')?.innerText ?? "";
      return monthly.replace(/\\D/g, "").includes("244");
    })()`,
    "analog ordinary telephony includes the monthly line fee"
  );
  const cctvInputsSet = await evaluate(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="cctv"]');
      const cameras = panel?.querySelector('input[name="camerasCount"]');
      const archive = panel?.querySelector('input[name="archiveDays"][value="14"]');
      const hardware = panel?.querySelector('input[name="hardwareCount"]');
      const install = panel?.querySelector('input[name="installNeed"]');
      if (!cameras || !archive || !hardware || !install) return false;
      cameras.value = "2";
      archive.checked = true;
      hardware.value = "3";
      install.checked = true;
      cameras.dispatchEvent(new Event("input", { bubbles: true }));
      archive.dispatchEvent(new Event("change", { bubbles: true }));
      hardware.dispatchEvent(new Event("input", { bubbles: true }));
      install.dispatchEvent(new Event("change", { bubbles: true }));
      return {
        cameras: cameras.value,
        archive: archive.checked ? archive.value : "",
        hardware: hardware.value,
        install: install.checked
      };
    })()`
  );
  assert(
    cctvInputsSet.cameras === "2" &&
      cctvInputsSet.archive === "14" &&
      cctvInputsSet.hardware === "3" &&
      cctvInputsSet.install === true,
    `CCTV form accepts selected inputs: ${JSON.stringify(cctvInputsSet)}`
  );
  await delay(100);
  const cctvQuoteState = await evaluate(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="cctv"]');
      const monthly = panel?.querySelector('[data-calculator-monthly]')?.innerText ?? "";
      const lines = panel?.querySelector('[data-calculator-lines]')?.innerText ?? "";
      const href = panel?.querySelector('[data-calculator-cta]')?.href ?? "";
      const params = new URL(href).searchParams;
      const summary = params.get("configurationSummary") ?? "";
      return {
        monthly,
        lines,
        summary,
        estimate: params.get("monthlyEstimate")
      };
    })()`
  );
  assert(
    cctvQuoteState.monthly.replace(/\D/g, "").includes("1600") &&
      cctvQuoteState.lines.includes("Камеры к поставке × 3") &&
      cctvQuoteState.lines.includes("по запросу") &&
      cctvQuoteState.summary.includes("камер к поставке: 3") &&
      cctvQuoteState.summary.includes("нужен монтаж") &&
      cctvQuoteState.estimate === "1600",
    `CCTV quote-only items preserve the known total and request quantities: ${JSON.stringify(cctvQuoteState)}`
  );
  await evaluate(
    client,
    sessionId,
    `(() => {
      const cameras = document.querySelector('[data-service-panel="cctv"] input[name="camerasCount"]');
      if (!cameras) return false;
      cameras.value = "31";
      cameras.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })()`
  );
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector('[data-service-panel="cctv"] [data-calculator-monthly]')?.innerText.includes("Индивидуальный расчёт") === true`,
    "CCTV configurations above 30 cameras switch to personal calculation"
  );
  await navigate(client, sessionId, "/business/?calculator=wifi-auth#business-calculators");
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const cards = [...document.querySelectorAll('[data-service-panel="wifi-auth"] .hotspot-plan-grid article')];
      const prices = cards.map((card) =>
        (card.querySelector(".hotspot-plan-price")?.innerText ?? "").replace(/\\D/g, "")
      );
      const estimates = cards.map((card) =>
        new URL(card.querySelector("a")?.href ?? location.href).searchParams.get("monthlyEstimate")
      );
      const standardText = cards[1]?.innerText ?? "";
      return cards.length === 3 &&
        JSON.stringify(prices) === JSON.stringify(["2000", "3000", "3500"]) &&
        JSON.stringify(estimates) === JSON.stringify(["2000", "3000", "3500"]) &&
        standardText.includes("100 SMS") &&
        !standardText.includes("200 SMS");
    })()`,
    "Hot-spot cards show approved prices and the 100 SMS Standard package"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const panel = document.querySelector('[data-service-panel="telephony"]');
      const text = panel?.innerText ?? "";
      return !text.includes("Агентская схема") &&
        panel?.querySelectorAll('.telephony-tariff-links a').length === 3 &&
        panel?.querySelector('a[href="https://kubtel.ru/files/file/tariffs-megafon.pdf"]') !== null &&
        panel?.querySelector('a[href="https://kubtel.ru/legal/smallbusiness/tel/#service"]') !== null;
    })()`,
    "telephony directions are shown as official tariff links, not calculators"
  );
  results.push("business calculator path ok");
}

async function checkBusinessInternetProfiles(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/business/?calculator=internet#business-calculators");
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('[data-service-panel="internet"].is-active .office-profile-panel') !== null`,
    "internet tab shows office profile panel"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const text = document.querySelector('[data-service-panel="internet"]')?.innerText ?? "";
      return text.includes("Малый офис") &&
        text.includes("Средний офис") &&
        text.includes("Крупный офис") &&
        text.includes("10-20 Мбит/с") &&
        text.includes("30-50 Мбит/с") &&
        text.includes("70-100 Мбит/с");
    })()`,
    "internet tab exposes office size speed profiles"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const hrefs = [...document.querySelectorAll('[data-service-panel="internet"] .office-profile-card a')]
        .map((link) => link.href);
      const comments = hrefs.map((href) => new URL(href).searchParams.get("configurationSummary"));
      return hrefs.length === 3 &&
        hrefs.every((href) => href.includes("/business/request/")) &&
        hrefs.every((href) => href.includes("service=internet")) &&
        hrefs.every((href) => href.includes("officeProfile=")) &&
        JSON.stringify(comments) === JSON.stringify([
          "Малый офис 10-20 Мбит/с",
          "Средний офис 30-50 Мбит/с",
          "Крупный офис 70-100 Мбит/с"
        ]);
    })()`,
    "internet profile CTA links pass selected profile into request"
  );
  const smallOfficeComment = "Малый офис 10-20 Мбит/с";
  await navigate(
    client,
    sessionId,
    `/business/request/?segment=legal&service=internet&officeProfile=small&configurationSummary=${encodeURIComponent(smallOfficeComment)}`
  );
  await assertExpression(
    client,
    sessionId,
    `document.querySelector('textarea[name="configurationSummary"]')?.value === ${JSON.stringify(smallOfficeComment)} &&
      document.querySelector('input[name="officeProfile"]')?.value === "small"`,
    "internet profile is copied into the request comment"
  );
  results.push("business internet office profiles ok");
}

async function submitLeadForm(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/individual/configurator/");
  await delay(1300);
  const load = client.waitForEvent("Page.loadEventFired", { sessionId, timeoutMs: 15000 });
  await evaluate(
    client,
    sessionId,
    `(() => {
      const openButton = document.querySelector("[data-open-configurator-lead]");
      if (!openButton) return "missing-configurator";
      openButton.click();
      const form = document.querySelector("[data-configurator-lead-form]");
      if (!form) return "missing-form";
      const suffix = String(Date.now()).slice(-4);
      form.querySelector('input[name="formStartedAt"]').value = String(Date.now() - 5000);
      form.querySelector('input[name="address"]').value = "Красная, 1";
      form.querySelector('input[name="name"]').value = "Тестовая заявка";
      form.querySelector('input[name="phone"]').value = \`+7 900 123 \${suffix.slice(0, 2)} \${suffix.slice(2)}\`;
      form.querySelector('input[name="consent"]').checked = true;
      form.requestSubmit();
      return "submitted";
    })()`
  );
  await load.catch(() => undefined);
  await waitForReady(client, sessionId);
  await waitForExpression(
    client,
    sessionId,
    `document.querySelector(".form-status") !== null`,
    "lead form status appeared"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const form = document.querySelector("[data-configurator-lead-form]");
      const text = document.querySelector(".form-status")?.innerText ?? "";
      const isStaticPreview = form?.closest("[data-static-preview='true']") !== null;
      if (text.includes("Демо-заявка")) return false;
      return isStaticPreview
        ? text.includes("предпросмотра")
        : text.includes("Заявка принята");
    })()`,
    "lead form shows real server success or static-preview error"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const form = document.querySelector("[data-configurator-lead-form]");
      const text = document.querySelector(".form-status")?.innerText ?? "";
      const isStaticPreview = form?.closest("[data-static-preview='true']") !== null;
      return isStaticPreview
        ? text.includes("Выбранный расчёт")
        : text.includes("KBC-");
    })()`,
    "lead form confirms production lead id or direct static-preview contact"
  );
  results.push("lead form submit path ok");
}

async function submitBusinessLeadForm(client, sessionId) {
  await setViewport(client, sessionId, desktopViewport());
  await navigate(client, sessionId, "/business/request/?service=internet&officeProfile=small");
  await delay(1300);
  const load = client.waitForEvent("Page.loadEventFired", { sessionId, timeoutMs: 15000 });
  await evaluate(
    client,
    sessionId,
    `(() => {
      const form = document.querySelector(".business-request-form");
      if (!form) return "missing-form";
      const suffix = String(Date.now()).slice(-4);
      form.querySelector('input[name="formStartedAt"]').value = String(Date.now() - 5000);
      form.querySelector('input[name="officeProfile"]').value = "small";
      form.querySelector('input[name="phone"]').value = \`+7 900 765 \${suffix.slice(0, 2)} \${suffix.slice(2)}\`;
      form.querySelector('input[name="companyName"]').value = "Тест Бизнес";
      const contactPerson = form.querySelector('input[name="contactPerson"]');
      contactPerson.value = "Иван Тестов";
      form.querySelector('select[name="service"]').value = "internet";
      form.querySelector('input[name="address"]').value = "Красная, 1";
      form.querySelector('textarea[name="configurationSummary"]').value = "Офис на 12 сотрудников, интернет 300 Мбит/с и статический IP";
      form.querySelector('input[name="consent"]').checked = true;
      form.requestSubmit();
      return "submitted";
    })()`
  );
  await load.catch(() => undefined);
  await waitForReady(client, sessionId);
  await waitForExpression(
    client,
    sessionId,
    `(document.querySelector(".form-status")?.innerText ?? "").trim().length > 0`,
    "business lead form status appeared with text"
  );
  const businessStatusText = await evaluate(
    client,
    sessionId,
    `document.querySelector(".form-status")?.innerText ?? ""`
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const form = document.querySelector(".business-request-form");
      const text = document.querySelector(".form-status")?.innerText ?? "";
      const isStaticPreview = form?.dataset.staticPreview === "true";
      if (text.includes("Демо-заявка")) return false;
      return isStaticPreview
        ? text.includes("Заявка не отправлена с этого адреса")
        : text.includes("B2B-заявка принята");
    })()`,
    `business lead form shows real server success or static-preview error: ${businessStatusText}`
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const status = document.querySelector(".form-status");
      const title = status?.querySelector("strong");
      if (!status || !title) return false;
      const ratio = ${contrastRatio.toString()};
      const contrast = () => {
        const parse = (color) => (color.match(/[\\d.]+/g) ?? []).slice(0, 3).map(Number);
        return ratio(parse(getComputedStyle(title).color), parse(getComputedStyle(status).backgroundColor));
      };
      const originalClass = status.className;
      status.className = "form-status is-success";
      const successContrast = contrast();
      status.className = "form-status is-error";
      const errorContrast = contrast();
      status.className = originalClass;
      return successContrast >= 4.5 && errorContrast >= 4.5;
    })()`,
    "form status titles meet AA contrast in success and error states"
  );
  await assertExpression(
    client,
    sessionId,
    `(() => {
      const form = document.querySelector(".business-request-form");
      const text = document.querySelector(".form-status")?.innerText ?? "";
      const isStaticPreview = form?.dataset.staticPreview === "true";
      return form?.querySelector('input[name="officeProfile"]')?.value === "small" &&
        (isStaticPreview ? text.includes("support@kubtel.ru") : text.includes("KBT-B2B-"));
    })()`,
    "business lead form preserves office profile and confirms delivery mode"
  );
  results.push("business lead form submit path ok");
}

async function captureVisualSamples(client, sessionId, directory) {
  await mkdir(directory, { recursive: true });
  await evaluate(
    client,
    sessionId,
    `(() => {
      localStorage.setItem("kubtel-readable-mode", "false");
      document.body.classList.remove("is-readable");
      return true;
    })()`
  );
  const routes = [
    { path: "/", name: "home" },
    { path: "/individual/tv/", name: "residential-tv" },
    { path: "/individual/configurator/", name: "residential-configurator" },
    { path: "/business/", name: "business" },
    { path: "/business/hotspot/", name: "business-hotspot" },
    { path: "/business/virtualization/", name: "business-virtualization" },
    { path: "/business/b2g/", name: "business-b2g" },
    { path: "/business/request/", name: "business-request" },
    { path: "/design-system/", name: "design-system" }
  ];
  const viewports = [
    { name: "320", viewport: { width: 320, height: 720, deviceScaleFactor: 2, mobile: true } },
    { name: "390", viewport: mobileViewport() },
    { name: "768", viewport: { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false } },
    { name: "1440", viewport: desktopViewport() }
  ];

  for (const { path, name } of routes) {
    for (const { name: viewportName, viewport } of viewports) {
      await setViewport(client, sessionId, viewport);
      await navigate(client, sessionId, path);
      await assertExpression(
        client,
        sessionId,
        "document.documentElement.scrollWidth <= window.innerWidth",
        `${path} has no horizontal overflow for screenshot viewport ${viewportName}`
      );
      await writeScreenshot(client, sessionId, join(directory, `${name}-${viewportName}.png`));
      if (path === "/business/request/") {
        await evaluate(
          client,
          sessionId,
          `document.querySelector('[name="contactPerson"]')?.scrollIntoView({
            block: "center",
            behavior: "instant"
          })`
        );
        await writeScreenshot(
          client,
          sessionId,
          join(directory, `business-contact-${viewportName}.png`)
        );
      }
    }
  }

  await setViewport(client, sessionId, mobileViewport());
  await navigate(client, sessionId, "/design-system/");
  await evaluate(
    client,
    sessionId,
    `(() => {
      localStorage.setItem("kubtel-readable-mode", "true");
      document.body.classList.add("is-readable");
      return true;
    })()`
  );
  await writeScreenshot(client, sessionId, join(directory, "design-system-readable-390.png"));
  results.push(`visual screenshots captured: ${directory}`);
}

async function writeScreenshot(client, sessionId, filePath) {
  const { data } = await client.send(
    "Page.captureScreenshot",
    { format: "png", captureBeyondViewport: false, fromSurface: true },
    sessionId
  );
  await writeFile(filePath, Buffer.from(data, "base64"));
}

async function navigate(client, sessionId, path) {
  const load = client.waitForEvent("Page.loadEventFired", { sessionId, timeoutMs: 15000 });
  await client.send("Page.navigate", { url: routeUrl(path).href }, sessionId);
  await load.catch(() => undefined);
  await waitForReady(client, sessionId);
}

async function waitForReady(client, sessionId) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const ready = await evaluate(client, sessionId, "document.readyState", false);
    if (ready === "complete" || ready === "interactive") {
      return;
    }
    await delay(100);
  }
  throw new Error("Page did not become ready");
}

async function waitForExpression(client, sessionId, expression, message, timeoutMs = 5000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if ((await evaluate(client, sessionId, expression)) === true) {
      return;
    }

    await delay(100);
  }

  throw new Error(message);
}

async function setViewport(client, sessionId, viewport) {
  await client.send("Emulation.setDeviceMetricsOverride", viewport, sessionId);
}

async function assertExpression(client, sessionId, expression, message) {
  const value = await evaluate(client, sessionId, expression);
  if (value === true) {
    return;
  }

  if (message.includes("horizontal overflow")) {
    const offenders = await evaluate(
      client,
      sessionId,
      `(() => {
        return [...document.body.querySelectorAll("*")]
          .map((node) => {
            const rect = node.getBoundingClientRect();
            return {
              tag: node.tagName.toLowerCase(),
              className: typeof node.className === "string" ? node.className : "",
              id: node.id,
              text: (node.innerText || node.textContent || "").trim().slice(0, 80),
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              width: Math.round(rect.width)
            };
          })
          .filter((item) => item.width > 0 && (item.right > window.innerWidth || item.left < 0))
          .slice(0, 8);
      })()`
    );
    throw new Error(`${message}: ${JSON.stringify(offenders)}`);
  }

  throw new Error(message);
}

async function evaluate(client, sessionId, expression, awaitPromise = true) {
  const response = await client.send(
    "Runtime.evaluate",
    {
      expression,
      awaitPromise,
      returnByValue: true
    },
    sessionId
  );

  if (response.exceptionDetails) {
    const exception = response.exceptionDetails.exception ?? {};
    throw new Error(
      [
        response.exceptionDetails.description,
        response.exceptionDetails.text,
        exception.description,
        exception.value,
        `expression=${expression.slice(0, 180)}`
      ]
        .filter(Boolean)
        .join(" | ") || "Runtime evaluation failed"
    );
  }

  return response.result?.value;
}

function desktopViewport() {
  return {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false
  };
}

function mobileViewport() {
  return {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  };
}

function routeUrl(path) {
  return new URL(routePath(path), baseUrl);
}

function routePath(path) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${pathPrefix}${normalizedPath}`;
}

async function waitForChrome(port) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (chrome.exitCode !== null) {
      throw new Error(`Chrome exited before DevTools was ready: ${stderr.trim()}`);
    }

    try {
      await fetchJson(`http://127.0.0.1:${port}/json/version`);
      return;
    } catch {
      await delay(100);
    }
  }

  throw new Error("Chrome DevTools endpoint did not become ready");
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${url} ${response.status}`);
  }
  return response.json();
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
  ].filter(Boolean);

  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error("Chrome or Edge was not found. Set CHROME_PATH to run UX smoke.");
  }

  return found;
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (typeof address === "object" && address !== null) {
          resolve(address.port);
          return;
        }
        reject(new Error("Could not allocate a local port"));
      });
    });
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}
