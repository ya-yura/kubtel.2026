import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { adaptServiceContent } from "./cms/service-content-release.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const contentRoot = resolve(root, "src/content");
const collectionFolders = new Set(["tariffs", "services", "faq", "careers", "promos", "coverage"]);

async function sourceRecords(directory = contentRoot) {
  const entries = await readdir(directory, { withFileTypes: true });
  const records = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) records.push(...(await sourceRecords(path)));
    else if (entry.isFile() && entry.name.endsWith(".json")) {
      records.push({
        sourceKey: relative(contentRoot, path).split(sep).join("/"),
        data: JSON.parse(await readFile(path, "utf8"))
      });
    }
  }
  return records;
}

function isCollectionRecord(key) {
  const parts = key.split("/");
  return parts.length === 2 && collectionFolders.has(parts[0]);
}

function safePath(key) {
  if (typeof key !== "string" || !/^(?:[\w-]+\/)*[\w-]+\.json$/.test(key)) {
    throw new Error(`Недопустимый ключ записи: ${key}`);
  }
  return join(contentRoot, key);
}

export function validateSnapshot(snapshot, sources) {
  if (snapshot?.version !== 1 || !Array.isArray(snapshot.records)) {
    throw new Error("Неизвестный формат выгрузки CMS");
  }
  const expected = new Map(sources.map((record) => [record.sourceKey, record.data]));
  const records = adaptServiceContent(snapshot.records, sources);
  const seen = new Set();
  for (const { sourceKey, data } of records) {
    safePath(sourceKey);
    const canonical = sourceKey.toLowerCase();
    if (seen.has(canonical) || (!expected.has(sourceKey) && !isCollectionRecord(sourceKey))) {
      throw new Error(`Повтор или неизвестный ключ CMS: ${sourceKey}`);
    }
    seen.add(canonical);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error(`Запись CMS должна быть объектом: ${sourceKey}`);
    }
    if (sourceKey.startsWith("copy/")) {
      const keys = Object.keys(expected.get(sourceKey));
      if (
        keys.length !== Object.keys(data).length ||
        keys.some((key) => typeof data[key] !== "string")
      ) {
        throw new Error(`Неполный набор текстовых полей: ${sourceKey}`);
      }
    }
  }
  for (const key of expected.keys()) {
    if (!isCollectionRecord(key) && !seen.has(key.toLowerCase())) {
      throw new Error(`Обязательная запись не опубликована в CMS: ${key}`);
    }
  }
  return records;
}

async function api(path, options = {}) {
  const base = process.env.STRAPI_URL;
  const token = process.env.STRAPI_API_TOKEN;
  if (!base || !token) throw new Error("Задайте STRAPI_URL и STRAPI_API_TOKEN");
  const response = await fetch(new URL(path, base), {
    ...options,
    signal: AbortSignal.timeout(20000),
    redirect: "error",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/json",
      "content-type": "application/json"
    }
  });
  if (!response.ok) throw new Error(`Strapi ${options.method ?? "GET"}: HTTP ${response.status}`);
  return response.json();
}

const endpoint = "/api/editorial-records";

async function readRecords(status, projection) {
  const records = [];
  let page = 1;
  let pageCount;
  do {
    const params = new URLSearchParams({
      status,
      sort: "sourceKey:asc",
      ...projection,
      "pagination[page]": String(page),
      "pagination[pageSize]": "100"
    });
    const response = await api(`${endpoint}?${params}`);
    pageCount = response.meta?.pagination?.pageCount;
    if (!Array.isArray(response.data) || !Number.isInteger(pageCount)) {
      throw new Error("Неожиданный ответ API контента Strapi");
    }
    records.push(...response.data);
  } while (++page <= pageCount);
  return records;
}

async function importContent(sources) {
  const config = parse(await readFile(join(root, "scripts/cms/legacy-decap-config.yml"), "utf8"));
  const metadata = new Map(
    config.collections.flatMap((section) =>
      (section.files ?? []).map((file) => [
        file.file,
        { title: file.label, section: section.label, fields: file.fields }
      ])
    )
  );
  const keysOnly = { "fields[0]": "sourceKey" };
  const [drafts, published] = await Promise.all([
    readRecords("draft", keysOnly),
    readRecords("published", keysOnly)
  ]);
  const existing = new Set([...drafts, ...published].map(({ sourceKey }) => sourceKey));
  let created = 0;
  for (const { sourceKey, data } of sources) {
    if (existing.has(sourceKey)) continue;
    const meta = metadata.get(`src/content/${sourceKey}`);
    const fields = sourceKey.startsWith("copy/")
      ? Object.entries(data).map(([key, value]) => ({
          key,
          label: meta?.fields.find((field) => field.name === key)?.label ?? key,
          value
        }))
      : undefined;
    await api(`${endpoint}?status=published`, {
      method: "POST",
      body: JSON.stringify({
        data: {
          sourceKey,
          title: meta?.title ?? data.title ?? data.question ?? basename(sourceKey, ".json"),
          section: meta?.section ?? sourceKey.split("/")[0],
          ...(fields ? { fields } : { data })
        }
      })
    });
    created++;
  }
  console.log(`Создано записей: ${created}. Существующие записи сохранены.`);
}

function toSnapshotRecord({ sourceKey, fields, data }) {
  if (!sourceKey.startsWith("copy/")) return { sourceKey, data };
  if (!Array.isArray(fields) || new Set(fields.map(({ key }) => key)).size !== fields.length) {
    throw new Error(`Нет текстовых полей или их ключи повторяются: ${sourceKey}`);
  }
  return {
    sourceKey,
    data: Object.fromEntries(fields.map(({ key, value }) => [key, value ?? ""]))
  };
}

async function main(command, path) {
  const sources = await sourceRecords();
  if (command === "import") return importContent(sources);
  if (!path || !["export", "apply"].includes(command)) {
    throw new Error("Использование: cms-content.mjs import | export <file> | apply <file>");
  }
  if (command === "export") {
    const records = (await readRecords("published", { populate: "fields" })).map(toSnapshotRecord);
    const snapshot = { version: 1, records: validateSnapshot({ version: 1, records }, sources) };
    await mkdir(dirname(resolve(path)), { recursive: true });
    const temporary = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(snapshot) + "\n", { mode: 0o600, flag: "wx" });
    await rename(temporary, path);
    console.log(`Выгружено опубликованных записей: ${records.length}`);
    return;
  }
  if (process.env.KUBTEL_CMS_SNAPSHOT !== "true") {
    throw new Error(
      "Когда apply запускается в изолированной сборке, KUBTEL_CMS_SNAPSHOT должен быть true"
    );
  }
  const records = validateSnapshot(JSON.parse(await readFile(path, "utf8")), sources);
  const published = new Set(records.map(({ sourceKey }) => sourceKey));
  for (const { sourceKey } of sources) {
    if (!published.has(sourceKey)) await unlink(safePath(sourceKey));
  }
  for (const { sourceKey, data } of records) {
    const path = safePath(sourceKey);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, JSON.stringify(data, null, 2) + "\n");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv[2], process.argv[3]);
}
