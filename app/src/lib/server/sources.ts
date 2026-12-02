// Reads the free, keyless sources a claim can settle from. Every read has a short timeout and
// returns a number or throws a message that is safe to show.
import { address, createSolanaRpc } from "@solana/kit";
import { rpc as devnetRpc } from "@/lib/server/chain";
import { checkUrl, type AutoSpec } from "@/lib/sources";

const mainnetRpc = createSolanaRpc(process.env.SOLANA_MAINNET_RPC_URL ?? "https://api.mainnet-beta.solana.com");
const T = () => AbortSignal.timeout(7000);

async function json(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { signal: T(), headers: { accept: "application/json", ...headers }, cache: "no-store" });
  if (r.status === 404) throw new Error("Couldn't find that one.");
  if (r.status === 429 || r.status === 403) throw new Error("The data source is rate-limiting us. Try again in a minute.");
  if (!r.ok) throw new Error(`The data source answered ${r.status}.`);
  return r.json();
}

async function mcap(id: string) {
  const key = process.env.COINGECKO_API_KEY;
  const j = await json(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd&include_market_cap=true`, key ? { "x-cg-demo-api-key": key } : {});
  const v = j?.[id]?.usd_market_cap;
  if (typeof v !== "number" || v <= 0) throw new Error("CoinGecko has no market cap for that id. Use the id from the coin's CoinGecko URL, like solana.");
  return v;
}

async function tvl(param: string) {
  if (!param.startsWith("chain:")) {
    try {
      const v = await json(`https://api.llama.fi/tvl/${encodeURIComponent(param)}`);
      if (typeof v === "number") return v;
    } catch (e) {
      if (!(e instanceof Error) || !/find/.test(e.message)) throw e;
    }
  }
  // Chains (and protocols not found above): look the name up in DefiLlama's chain list.
  const name = param.replace(/^chain:/, "").toLowerCase();
  const chains = (await json("https://api.llama.fi/v2/chains")) as { name: string; tvl: number }[];
  const hit = chains.find((c) => c.name.toLowerCase() === name);
  if (!hit) throw new Error("DefiLlama doesn't list that. Use the slug from its URL, like jito, or chain:Solana.");
  return hit.tvl;
}

async function stars(repo: string) {
  const token = process.env.GITHUB_TOKEN;
  const j = await json(`https://api.github.com/repos/${repo}`, { "user-agent": "claim-keeper", "x-github-api-version": "2022-11-28", ...(token ? { authorization: `Bearer ${token}` } : {}) });
  if (typeof j?.stargazers_count !== "number") throw new Error("GitHub didn't return a star count.");
  return j.stargazers_count as number;
}

export async function readSpec(s: AutoSpec): Promise<number> {
  const chain = s.net === "mainnet" ? mainnetRpc : devnetRpc;
  switch (s.type) {
    case "mcap": return mcap(s.param);
    case "tvl": return tvl(s.param);
    case "stars": return stars(s.param);
    case "supply": {
      const r = await chain.getTokenSupply(address(s.param), { commitment: "confirmed" }).send().catch(() => null);
      if (!r) throw new Error(`Couldn't read a token with that mint on ${s.net}. Check the mint, or try again in a minute.`);
      return Number(r.value.uiAmountString);
    }
    case "sol": {
      const r = await chain.getBalance(address(s.param), { commitment: "confirmed" }).send();
      return Number(r.value) / 1e9;
    }
    case "tokbal": {
      const [owner, mint] = s.param.split(",");
      const r = await chain.getTokenAccountsByOwner(address(owner), { mint: address(mint) }, { encoding: "jsonParsed", commitment: "confirmed" }).send();
      return r.value.reduce((sum, a) => sum + Number((a.account.data as { parsed: { info: { tokenAmount: { uiAmountString: string } } } }).parsed.info.tokenAmount.uiAmountString), 0);
    }
  }
}

export const sourceLink = checkUrl;
