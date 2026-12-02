use anchor_lang::prelude::*;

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
pub const TERMS_SEED: &[u8] = b"terms";

/// Pyth Solana receiver program (same id on devnet and mainnet). It owns every
/// verified PriceUpdateV2 account, both the sponsored push feeds and updates
/// anyone posts from Hermes.
pub const PYTH_RECEIVER_ID: Pubkey = pubkey!("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
/// Anchor discriminator of PriceUpdateV2 (sha256("account:PriceUpdateV2")[..8]).
pub const PRICE_UPDATE_V2_DISC: [u8; 8] = [34, 241, 35, 99, 157, 126, 244, 205];
/// A price claim settles on a Pyth price published in this window after the
/// deadline: publish_time in [resolves_at, resolves_at + PYTH_SETTLE_WINDOW].
pub const PYTH_SETTLE_WINDOW: i64 = 300;
