import { fetchWithTimeout } from "./http.js";

const KILL_COMMAND = /^(K\s+\S|KBKILL\s+\S)/i;

export function isKillCommand(command) {
  return KILL_COMMAND.test(String(command || "").trim());
}

function profileUrl(source) {
  const userId = encodeURIComponent(source.userId);
  if (source.type === "group" && source.groupId) return `https://api.line.me/v2/bot/group/${encodeURIComponent(source.groupId)}/member/${userId}`;
  if (source.type === "room" && source.roomId) return `https://api.line.me/v2/bot/room/${encodeURIComponent(source.roomId)}/member/${userId}`;
  return `https://api.line.me/v2/bot/profile/${userId}`;
}

// Drop control/format characters (bidi marks, zero-width) and the separators this reply uses, which
// decorative names sometimes contain and which make the line render oddly.
const cleanName = (name) => name.replace(/[\p{C}\p{Zl}\p{Zp}｜|：:]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);

export async function fetchDisplayName(source, env, fetcher = fetch) {
  if (!source?.userId || !env.LINE_CHANNEL_ACCESS_TOKEN) return "";
  try {
    const res = await fetchWithTimeout(profileUrl(source), { headers: { Authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}` } }, fetcher, 2000);
    if (!res.ok) return "";
    const name = (await res.json())?.displayName;
    return typeof name === "string" ? cleanName(name) : "";
  } catch {
    return "";
  }
}

// Adds a "K單人員：name" line after the record lines of a successful kill reply; warning lines stay last.
export async function addKillAuthor(reply, command, source, env, fetcher = fetch) {
  if (!reply || reply.type !== "text" || !reply.text.startsWith("✅") || !isKillCommand(command)) return reply;
  const name = await fetchDisplayName(source, env, fetcher);
  if (!name) return reply;
  const warn = reply.text.indexOf("\n⚠️");
  const head = warn === -1 ? reply.text : reply.text.slice(0, warn);
  const rest = warn === -1 ? "" : reply.text.slice(warn);
  return { ...reply, text: `${head}\nK單人員：${name}${rest}` };
}
