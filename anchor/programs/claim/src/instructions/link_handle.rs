use anchor_lang::prelude::*;

use crate::{constants::*, error::ClaimError, instructions::validate_handle, state::{Config, Profile}};

/// The attestor (the Claim app, after the user proves they own the X handle)
/// co-signs with the wallet to bind handle -> wallet.
#[derive(Accounts)]
#[instruction(handle: String)]
pub struct LinkHandle<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,
    pub attestor: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init_if_needed,
        payer = wallet,
        space = 8 + Profile::INIT_SPACE,
        seeds = [PROFILE_SEED, handle.as_bytes()],
        bump
    )]
    pub profile: Account<'info, Profile>,
    pub system_program: Program<'info, System>,
}

pub fn handle_link_handle(ctx: Context<LinkHandle>, handle: String) -> Result<()> {
    validate_handle(&handle)?;
    require_keys_eq!(ctx.accounts.attestor.key(), ctx.accounts.config.attestor, ClaimError::NotAttestor);
    let profile = &mut ctx.accounts.profile;
    if profile.handle.is_empty() {
        profile.handle = handle.clone();
        profile.bump = ctx.bumps.profile;
    }
    profile.wallet = ctx.accounts.wallet.key();
    emit!(HandleLinked { handle, wallet: profile.wallet });
    Ok(())
}

#[event]
pub struct HandleLinked {
    pub handle: String,
    pub wallet: Pubkey,
}
