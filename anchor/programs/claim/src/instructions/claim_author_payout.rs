use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};

use crate::{constants::*, error::ClaimError, instructions::PayoutClaimed, state::*};

/// The author collects: stake + all fades if right; the unmatched part of
/// their stake (stake - fades) if wrong.
#[derive(Accounts)]
pub struct ClaimAuthorPayout<'info> {
    pub author: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [PROFILE_SEED, claim.handle.as_bytes()], bump = profile.bump)]
    pub profile: Account<'info, Profile>,
    #[account(mut, seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump)]
    pub claim: Account<'info, Claim>,
    #[account(mut, seeds = [VAULT_SEED, claim.key().as_ref()], bump = claim.vault_bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint)]
    pub author_token: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

pub fn handle_claim_author_payout(ctx: Context<ClaimAuthorPayout>) -> Result<()> {
    let claim = &mut ctx.accounts.claim;
    require_keys_eq!(ctx.accounts.author.key(), claim.backer, ClaimError::NotAuthor);
    require!(claim.status == ClaimStatus::Resolved, ClaimError::NotResolved);
    require!(!claim.author_paid, ClaimError::AlreadyPaid);
    claim.author_paid = true;
    let profile = &mut ctx.accounts.profile;
    profile.active_stakes = profile.active_stakes.saturating_sub(1);

    let amount = if claim.author_right {
        claim.stake.checked_add(claim.fade_total).ok_or(ClaimError::Overflow)?
    } else {
        claim.stake.checked_sub(claim.fade_total).ok_or(ClaimError::Overflow)?
    };
    let id = claim.id;
    let bump = claim.bump;
    if amount > 0 {
        let id_bytes = id.to_le_bytes();
        let seeds: &[&[u8]] = &[CLAIM_SEED, id_bytes.as_ref(), &[bump]];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.author_token.to_account_info(),
                    authority: ctx.accounts.claim.to_account_info(),
                },
                &[seeds],
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;
    }
    emit!(PayoutClaimed { id, to: ctx.accounts.author.key(), amount });
    Ok(())
}
