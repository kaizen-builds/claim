use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::{constants::*, error::ClaimError, state::*};

/// A fader collects: 2x their fade if the author was wrong, nothing if right
/// (the position is still marked settled).
#[derive(Accounts)]
pub struct ClaimPayout<'info> {
    pub fader: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Account<'info, Config>,
    #[account(seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump)]
    pub claim: Account<'info, Claim>,
    #[account(
        mut,
        seeds = [POSITION_SEED, claim.key().as_ref(), fader.key().as_ref()],
        bump = position.bump,
        has_one = fader,
        has_one = claim,
    )]
    pub position: Account<'info, Position>,
    #[account(mut, seeds = [VAULT_SEED, claim.key().as_ref()], bump = claim.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint)]
    pub fader_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

pub fn handle_claim_payout(ctx: Context<ClaimPayout>) -> Result<()> {
    let claim = &ctx.accounts.claim;
    require!(claim.status == ClaimStatus::Resolved, ClaimError::NotResolved);
    let position = &mut ctx.accounts.position;
    require!(!position.claimed, ClaimError::AlreadyPaid);
    position.claimed = true;

    let amount = if claim.author_right { 0 } else { position.amount.checked_mul(2).ok_or(ClaimError::Overflow)? };
    if amount > 0 {
        let id = claim.id.to_le_bytes();
        let seeds: &[&[u8]] = &[CLAIM_SEED, id.as_ref(), &[claim.bump]];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.fader_token.to_account_info(),
                    authority: ctx.accounts.claim.to_account_info(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
    }
    emit!(PayoutClaimed { id: ctx.accounts.claim.id, to: ctx.accounts.fader.key(), amount });
    Ok(())
}

#[event]
pub struct PayoutClaimed {
    pub id: u64,
    pub to: Pubkey,
    pub amount: u64,
}
