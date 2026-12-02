use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::{constants::*, error::ClaimError, instructions::validate_handle, state::*};

#[derive(Accounts)]
#[instruction(handle: String)]
pub struct CreateClaim<'info> {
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
        seeds = [VAULT_SEED, claim.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = claim,
    )]
    pub vault: Box<Account<'info, TokenAccount>>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[allow(clippy::too_many_arguments)]
pub fn handle_create_claim(
    ctx: Context<CreateClaim>,
    handle: String,
    text: String,
    source: String,
    post_url: String,
    resolver: Pubkey,
    stake: u64,
    resolves_at: i64,
) -> Result<()> {
    let a = ctx.accounts;
    init_claim(
        &mut a.config,
        &mut a.profile,
        &mut a.claim,
        a.creator.key(),
        ClaimBumps { profile: ctx.bumps.profile, claim: ctx.bumps.claim, vault: ctx.bumps.vault },
        ClaimArgs { handle, text, source, post_url, resolver, stake, resolves_at },
    )
}

pub struct ClaimBumps {
    pub profile: u8,
    pub claim: u8,
    pub vault: u8,
}

pub struct ClaimArgs {
    pub handle: String,
    pub text: String,
    pub source: String,
    pub post_url: String,
    pub resolver: Pubkey,
    pub stake: u64,
    pub resolves_at: i64,
}

/// Shared by create_claim and create_price_claim.
pub fn init_claim(
    config: &mut Account<Config>,
    profile: &mut Account<Profile>,
    claim: &mut Account<Claim>,
    creator: Pubkey,
    bumps: ClaimBumps,
    args: ClaimArgs,
) -> Result<()> {
    let ClaimArgs { handle, text, source, post_url, resolver, stake, resolves_at } = args;
    validate_handle(&handle)?;
    // Byte limits match the account's max_len (Anchor sizes Strings in bytes).
    require!(!text.trim().is_empty() && text.len() <= MAX_TEXT_LEN, ClaimError::InvalidText);
    require!(!source.trim().is_empty() && source.len() <= MAX_SOURCE_LEN, ClaimError::InvalidSource);
    require!(post_url.len() <= MAX_URL_LEN, ClaimError::StringTooLong);
    require!(stake > 0, ClaimError::InvalidStake);

    let now = Clock::get()?.unix_timestamp;
    let back_by = now.checked_add(config.back_window).ok_or(ClaimError::Overflow)?;
    require!(resolves_at > back_by, ClaimError::InvalidDeadline);

    if profile.handle.is_empty() {
        profile.handle = handle.clone();
        profile.bump = bumps.profile;
    }
    profile.claims = profile.claims.checked_add(1).ok_or(ClaimError::Overflow)?;

    claim.id = config.claim_count;
    claim.creator = creator;
    claim.handle = handle;
    claim.text = text;
    claim.source = source;
    claim.post_url = post_url;
    claim.resolver = resolver;
    claim.backer = Pubkey::default();
    claim.stake = stake;
    claim.created_at = now;
    claim.back_by = back_by;
    claim.resolves_at = resolves_at;
    claim.fade_total = 0;
    claim.faders = 0;
    claim.status = ClaimStatus::Open;
    claim.author_right = false;
    claim.resolved_at = 0;
    claim.evidence = String::new();
    claim.author_paid = false;
    claim.bump = bumps.claim;
    claim.vault_bump = bumps.vault;

    config.claim_count = config.claim_count.checked_add(1).ok_or(ClaimError::Overflow)?;

    emit!(ClaimCreated { id: claim.id, claim: claim.key(), handle: claim.handle.clone(), stake, back_by, resolves_at });
    Ok(())
}

#[event]
pub struct ClaimCreated {
    pub id: u64,
    pub claim: Pubkey,
    pub handle: String,
    pub stake: u64,
    pub back_by: i64,
    pub resolves_at: i64,
}
