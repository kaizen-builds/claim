pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("EGyGbeK6DwdfkemC5XjYNx5R36eKDHECRuf8n5rhmArr");

/// Claim: put up or shut up. A confident take becomes an on-chain claim; the
/// author has a window to back it with a stake or be marked "wouldn't back it".
#[program]
pub mod claim {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, back_window: i64, attestor: Pubkey) -> Result<()> {
        instructions::initialize::handle_initialize(ctx, back_window, attestor)
    }

    pub fn set_back_window(ctx: Context<SetBackWindow>, back_window: i64) -> Result<()> {
        instructions::set_back_window::handle_set_back_window(ctx, back_window)
    }

    pub fn link_handle(ctx: Context<LinkHandle>, handle: String) -> Result<()> {
        instructions::link_handle::handle_link_handle(ctx, handle)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn create_claim(
        ctx: Context<CreateClaim>,
        handle: String,
        text: String,
        source: String,
        post_url: String,
        resolver: Pubkey,
        stake: u64,
        resolves_at: i64,
    ) -> Result<()> {
        instructions::create_claim::handle_create_claim(ctx, handle, text, source, post_url, resolver, stake, resolves_at)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn create_price_claim(
        ctx: Context<CreatePriceClaim>,
        handle: String,
        text: String,
        source: String,
        post_url: String,
        feed_id: [u8; 32],
        threshold: i64,
        expo: i32,
        above: bool,
        stake: u64,
        resolves_at: i64,
    ) -> Result<()> {
        instructions::create_price_claim::handle_create_price_claim(
            ctx, handle, text, source, post_url, feed_id, threshold, expo, above, stake, resolves_at,
        )
    }

    pub fn back_claim(ctx: Context<BackClaim>) -> Result<()> {
        instructions::back_claim::handle_back_claim(ctx)
    }

    pub fn expire_unbacked(ctx: Context<ExpireUnbacked>) -> Result<()> {
        instructions::expire_unbacked::handle_expire_unbacked(ctx)
    }

    pub fn fade(ctx: Context<Fade>, amount: u64) -> Result<()> {
        instructions::fade::handle_fade(ctx, amount)
    }

    pub fn resolve(ctx: Context<Resolve>, author_right: bool, evidence: String) -> Result<()> {
        instructions::resolve::handle_resolve(ctx, author_right, evidence)
    }

    pub fn resolve_with_pyth(ctx: Context<ResolveWithPyth>) -> Result<()> {
        instructions::resolve_with_pyth::handle_resolve_with_pyth(ctx)
    }

    pub fn claim_payout(ctx: Context<ClaimPayout>) -> Result<()> {
        instructions::claim_payout::handle_claim_payout(ctx)
    }

    pub fn claim_author_payout(ctx: Context<ClaimAuthorPayout>) -> Result<()> {
        instructions::claim_author_payout::handle_claim_author_payout(ctx)
    }
}
