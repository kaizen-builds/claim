use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::{constants::*, error::ClaimError, state::*};

#[derive(Accounts)]
pub struct Fade<'info> {
    #[account(mut)]
    pub fader: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Account<'info, Config>,
    #[account(seeds = [PROFILE_SEED, claim.handle.as_bytes()], bump = profile.bump)]
    pub profile: Account<'info, Profile>,
    #[account(mut, seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump)]
    pub claim: Account<'info, Claim>,
    #[account(
        init_if_needed,
        payer = fader,
        space = 8 + Position::INIT_SPACE,
        seeds = [POSITION_SEED, claim.key().as_ref(), fader.key().as_ref()],
        bump
    )]
    pub position: Account<'info, Position>,
    #[account(mut, seeds = [VAULT_SEED, claim.key().as_ref()], bump = claim.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = fader)]
    pub fader_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

/// Even money: a fader risks `amount` to win `amount` from the author's stake,
/// so total fades are capped at the stake.
pub fn handle_fade(ctx: Context<Fade>, amount: u64) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let claim = &mut ctx.accounts.claim;
    require!(claim.status == ClaimStatus::Backed, ClaimError::NotBacked);
    require!(now < claim.resolves_at, ClaimError::FadingClosed);
    require!(amount > 0, ClaimError::InvalidFade);
    require!(ctx.accounts.fader.key() != ctx.accounts.profile.wallet, ClaimError::AuthorCannotFade);
    let new_total = claim.fade_total.checked_add(amount).ok_or(ClaimError::Overflow)?;
    require!(new_total <= claim.stake, ClaimError::FadeExceedsStake);

    token::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.fader_token.to_account_info(),
                mint: ctx.accounts.mint.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.fader.to_account_info(),
            },
        ),
        amount,
        ctx.accounts.mint.decimals,
    )?;

    let position = &mut ctx.accounts.position;
    if position.amount == 0 {
        position.claim = claim.key();
        position.fader = ctx.accounts.fader.key();
        position.claimed = false;
        position.bump = ctx.bumps.position;
        claim.faders = claim.faders.checked_add(1).ok_or(ClaimError::Overflow)?;
    }
    position.amount = position.amount.checked_add(amount).ok_or(ClaimError::Overflow)?;
    claim.fade_total = new_total;
    emit!(ClaimFaded { id: claim.id, fader: position.fader, amount, fade_total: new_total });
    Ok(())
}

#[event]
pub struct ClaimFaded {
    pub id: u64,
    pub fader: Pubkey,
    pub amount: u64,
    pub fade_total: u64,
}
