use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::{
    constants::*,
    error::ClaimError,
    instructions::create_claim::{init_claim, ClaimArgs, ClaimBumps},
    state::*,
};

/// A claim about a price ("SOL above $300 by Mar 31"). Same lifecycle as any
/// claim, but nobody resolves it by hand: resolve_with_pyth settles it from a
/// verified Pyth price after the deadline. The resolver is Pubkey::default(),
/// which can never sign, so the manual path is closed.
#[derive(Accounts)]
#[instruction(handle: String)]
pub struct CreatePriceClaim<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Box<Account<'info, Config>>,
    #[account(
        init_if_needed,
        payer = creator,
        space = 8 + Profile::INIT_SPACE,
        seeds = [PROFILE_SEED, handle.as_bytes()],
        bump
    )]
    pub profile: Box<Account<'info, Profile>>,
    #[account(
        init,
        payer = creator,
        space = 8 + Claim::INIT_SPACE,
        seeds = [CLAIM_SEED, config.claim_count.to_le_bytes().as_ref()],
        bump
    )]
    pub claim: Box<Account<'info, Claim>>,
    #[account(
        init,
        payer = creator,
        space = 8 + PriceTerms::INIT_SPACE,
        seeds = [TERMS_SEED, claim.key().as_ref()],
        bump
    )]
    pub terms: Box<Account<'info, PriceTerms>>,
    #[account(
        init,
        payer = creator,
        seeds = [VAULT_SEED, claim.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = claim,
    )]
    pub vault: Box<Account<'info, TokenAccount>>,
    pub mint: Box<Account<'info, Mint>>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[allow(clippy::too_many_arguments)]
pub fn handle_create_price_claim(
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
    require!(threshold > 0 && (-18..=0).contains(&expo), ClaimError::InvalidThreshold);
    require!(feed_id != [0u8; 32], ClaimError::WrongFeed);
    let a = ctx.accounts;
    init_claim(
        &mut a.config,
        &mut a.profile,
        &mut a.claim,
        a.creator.key(),
        ClaimBumps { profile: ctx.bumps.profile, claim: ctx.bumps.claim, vault: ctx.bumps.vault },
        ClaimArgs { handle, text, source, post_url, resolver: Pubkey::default(), stake, resolves_at },
    )?;
    let terms = &mut a.terms;
    terms.claim = a.claim.key();
    terms.feed_id = feed_id;
    terms.threshold = threshold;
    terms.expo = expo;
    terms.above = above;
    terms.settled_price = 0;
    terms.settled_expo = 0;
    terms.publish_time = 0;
    terms.bump = ctx.bumps.terms;
    Ok(())
}
