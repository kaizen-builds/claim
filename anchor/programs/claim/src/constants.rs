pub const CONFIG_SEED: &[u8] = b"config";
pub const PROFILE_SEED: &[u8] = b"profile";
pub const CLAIM_SEED: &[u8] = b"claim";
pub const VAULT_SEED: &[u8] = b"vault";
pub const POSITION_SEED: &[u8] = b"position";

/// X handles are 1..=15 chars of [a-z0-9_] (we store them lowercased).
pub const MAX_HANDLE_LEN: usize = 15;
/// Same as a post.
pub const MAX_TEXT_LEN: usize = 280;
/// Resolution source, e.g. "CoinGecko ETH/USD daily close, Dec 31 2026".
pub const MAX_SOURCE_LEN: usize = 200;
/// Evidence URL recorded by the resolver.
pub const MAX_EVIDENCE_LEN: usize = 200;
/// Optional link to the original post.
pub const MAX_URL_LEN: usize = 200;
