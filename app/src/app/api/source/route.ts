// Reads a data source right now, for the form ("Now: $1.2B") and to catch typos before a claim is made.
import { NextResponse } from "next/server";
import { readSpec } from "@/lib/server/sources";
import { type AutoType, type Net, validParam } from "@/lib/sources";

const hits = new Map<string, number[]>();
const TYPES = ["mcap", "tvl", "stars", "supply", "sol", "tokbal"];

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 20) return NextResponse.json({ error: "Too many checks in a minute. Try again shortly." }, { status: 429 });
  hits.set(ip, [...recent, now]);

  const q = new URL(req.url).searchParams;
  const type = q.get("type") ?? "";
  const param = q.get("param") ?? "";
  const net: Net = q.get("net") === "mainnet" ? "mainnet" : "devnet";
  if (!TYPES.includes(type) || !validParam(type as AutoType, param)) return NextResponse.json({ error: "That doesn't look right. Check the spelling." }, { status: 400 });
  try {
    const value = await readSpec({ type: type as AutoType, param, op: "above", threshold: 0, net });
    return NextResponse.json({ value });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message.slice(0, 160) : "Couldn't read it." }, { status: 502 });
  }
}
