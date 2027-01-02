// Runs a pre-release Home Assistant (`beta` or `dev`) in Docker.
//
// Each channel gets its own copy of `.hass_dev`, made on first start, so a newer
// Home Assistant never upgrades the database that the stable one uses.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CHANNELS = ["beta", "dev"];
const PORTS = [
  "8123:8123",
  "5683:5683/udp",
  "20002:20002/udp",
  "20003:20003/udp",
  "10002:10002/udp",
  "10003:10003/udp",
];

const channel = process.argv[2];
if (!CHANNELS.includes(channel)) {
  console.error(`Usage: node scripts/start-hass.mjs <${CHANNELS.join("|")}>`);
  process.exit(1);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const configDir = path.join(repoRoot, ".hass_run", channel);

if (!existsSync(configDir)) {
  console.log(`Creating ${path.relative(repoRoot, configDir)} from .hass_dev`);
  cpSync(path.join(repoRoot, ".hass_dev"), configDir, { recursive: true });
}

const { status, error } = spawnSync(
  "docker",
  [
    "run",
    "--rm",
    ...PORTS.flatMap((port) => ["-p", port]),
    "-v",
    `${configDir}:/config`,
    `homeassistant/home-assistant:${channel}`,
  ],
  { stdio: "inherit" }
);

if (error) console.error(error.message);
process.exit(status ?? 1);
