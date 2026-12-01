use anchor_lang::prelude::*;

use crate::{constants::*, error::ClaimError, state::*};

/// Permissionless: once the window closes, anyone can stamp "wouldn't back it".
#[derive(Accounts)]
pub struct ExpireUnbacked<'info> {
    #[account(mut, seeds = [PROFILE_SEED, claim.handle.as_bytes()], bump = profile.bump)]
    pub profile: Account<'info, Profile>,
    #[account(mut, seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump)]
    pub claim: Account<'info, Claim>,
}

pub fn handle_expire_unbacked(ctx: Context<ExpireUnbacked>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let claim = &mut ctx.accounts.claim;
    require!(claim.status == ClaimStatus::Open, ClaimError::NotOpen);
    require!(now >= claim.back_by, ClaimError::BackWindowOpen);
    claim.status = ClaimStatus::Unbacked;
    let profile = &mut ctx.accounts.profile;
    profile.unbacked = profile.unbacked.checked_add(1).ok_or(ClaimError::Overflow)?;
    emit!(ClaimUnbacked { id: claim.id, handle: claim.handle.clone() });
    Ok(())
}

#[event]
pub struct ClaimUnbacked {
    pub id: u64,
    pub handle: String,
}
