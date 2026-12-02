use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// The stake token (devnet: our own test USDC mint).
    pub mint: Pubkey,
    /// Key that vouches a wallet owns an X handle.
    pub attestor: Pubkey,
    /// How long an author has to back a claim (24h in production, seconds in tests).
    pub back_window: i64,
    pub claim_count: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Profile {
    #[max_len(15)]
    pub handle: String,
    /// Wallet linked to this handle; Pubkey::default() when not linked yet.
    pub wallet: Pubkey,
    pub claims: u32,
    pub backed: u32,
    pub unbacked: u32,
    pub right: u32,
    pub wrong: u32,
    /// Backed claims whose author payout hasn't been collected yet.
    /// While > 0 the handle can't be re-linked to another wallet.
    pub active_stakes: u32,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum ClaimStatus {
    /// Waiting for the author to back it.
    Open,
    /// Author locked the stake; anyone can fade until the deadline.
    Backed,
    /// Author let the window close. Permanent.
    Unbacked,
    /// Resolver has settled it.
    Resolved,
}

#[account]
#[derive(InitSpace)]
pub struct Claim {
    pub id: u64,
    pub creator: Pubkey,
    #[max_len(15)]
    pub handle: String,
    #[max_len(280)]
    pub text: String,
    #[max_len(200)]
    pub source: String,
    #[max_len(200)]
    pub post_url: String,
    pub resolver: Pubkey,
    /// Wallet that backed the claim (set in back_claim); receives the author payout.
    pub backer: Pubkey,
    pub stake: u64,
    pub created_at: i64,
    pub back_by: i64,
    pub resolves_at: i64,
    pub fade_total: u64,
    pub faders: u32,
    pub status: ClaimStatus,
    pub author_right: bool,
    pub resolved_at: i64,
    #[max_len(200)]
    pub evidence: String,
    pub author_paid: bool,
    pub bump: u8,
    pub vault_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Position {
    pub claim: Pubkey,
    pub fader: Pubkey,
    pub amount: u64,
    pub claimed: bool,
    pub bump: u8,
}

/// Machine-checkable terms for a price claim, stored next to the Claim in its
/// own PDA ["terms", claim] so the Claim layout never changes.
/// The author is right when the Pyth price is strictly above (or below) the
/// threshold. Price and threshold are both value * 10^expo.
#[account]
#[derive(InitSpace)]
pub struct PriceTerms {
    pub claim: Pubkey,
    pub feed_id: [u8; 32],
    pub threshold: i64,
    pub expo: i32,
    pub above: bool,
    /// Filled in by resolve_with_pyth.
    pub settled_price: i64,
    pub settled_expo: i32,
    pub publish_time: i64,
    pub bump: u8,
}
