use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::{constants::*, error::ClaimError, state::*};

#[derive(Accounts)]
pub struct BackClaim<'info> {
    pub author: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [PROFILE_SEED, claim.handle.as_bytes()], bump = profile.bump)]
    pub profile: Account<'info, Profile>,
    #[account(mut, seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump)]
    pub claim: Account<'info, Claim>,
    #[account(mut, seeds = [VAULT_SEED, claim.key().as_ref()], bump = claim.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = author)]
    pub author_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

pub fn handle_back_claim(ctx: Context<BackClaim>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let claim = &mut ctx.accounts.claim;
    let profile = &mut ctx.accounts.profile;
    require!(claim.status == ClaimStatus::Open, ClaimError::NotOpen);
    require!(now < claim.back_by, ClaimError::BackWindowClosed);
    require!(
        profile.wallet != Pubkey::default() && profile.wallet == ctx.accounts.author.key(),
        ClaimError::NotAuthor
    );

    token::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.author_token.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.author.to_account_info(),
            },
        ),
        claim.stake,
        ctx.accounts.mint.decimals,
    )?;

    claim.status = ClaimStatus::Backed;
    claim.backer = ctx.accounts.author.key();
    profile.backed = profile.backed.checked_add(1).ok_or(ClaimError::Overflow)?;
    profile.active_stakes = profile.active_stakes.checked_add(1).ok_or(ClaimError::Overflow)?;
    emit!(ClaimBacked { id: claim.id, author: ctx.accounts.author.key(), stake: claim.stake });
    Ok(())
}

#[event]
pub struct ClaimBacked {
    pub id: u64,
    pub author: Pubkey,
    pub stake: u64,
}
