use anchor_lang::prelude::*;

use crate::{constants::*, error::ClaimError, state::*};

/// The resolver named at creation settles the claim after the deadline,
/// recording an evidence link on-chain.
#[derive(Accounts)]
pub struct Resolve<'info> {
    pub resolver: Signer<'info>,
    #[account(mut, seeds = [PROFILE_SEED, claim.handle.as_bytes()], bump = profile.bump)]
    pub profile: Account<'info, Profile>,
    #[account(mut, seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump, has_one = resolver @ ClaimError::NotResolver)]
    pub claim: Account<'info, Claim>,
}

pub fn handle_resolve(ctx: Context<Resolve>, author_right: bool, evidence: String) -> Result<()> {
    require!(evidence.len() <= MAX_EVIDENCE_LEN, ClaimError::StringTooLong);
    let now = Clock::get()?.unix_timestamp;
    let claim = &mut ctx.accounts.claim;
    require!(claim.status == ClaimStatus::Backed, ClaimError::NotBacked);
    require!(now >= claim.resolves_at, ClaimError::TooEarly);
    claim.status = ClaimStatus::Resolved;
    claim.author_right = author_right;
    claim.resolved_at = now;
    claim.evidence = evidence;
    let profile = &mut ctx.accounts.profile;
    if author_right {
        profile.right = profile.right.checked_add(1).ok_or(ClaimError::Overflow)?;
    } else {
        profile.wrong = profile.wrong.checked_add(1).ok_or(ClaimError::Overflow)?;
    }
    emit!(ClaimResolved { id: claim.id, author_right });
    Ok(())
}

#[event]
pub struct ClaimResolved {
    pub id: u64,
    pub author_right: bool,
}
