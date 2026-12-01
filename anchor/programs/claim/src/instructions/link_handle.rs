use anchor_lang::prelude::*;

use crate::{constants::*, error::ClaimError, instructions::validate_handle, state::{Config, Profile}};

/// The attestor (the Claim app's server key) binds an X handle to a wallet after
/// the wallet has proven ownership off-chain (a signed message) and, in production,
/// the handle has been verified with X sign-in. The attestor pays, so linking costs
/// the user nothing. On devnet the handle check is a clearly labelled demo step.
#[derive(Accounts)]
#[instruction(handle: String)]
pub struct LinkHandle<'info> {
    #[account(mut)]
    pub attestor: Signer<'info>,
    /// CHECK: any wallet address; ownership is proven off-chain to the attestor.
    pub wallet: UncheckedAccount<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = attestor @ ClaimError::NotAttestor)]
    pub config: Account<'info, Config>,
    #[account(
        init_if_needed,
        payer = attestor,
        space = 8 + Profile::INIT_SPACE,
        seeds = [PROFILE_SEED, handle.as_bytes()],
        bump
    )]
    pub profile: Account<'info, Profile>,
    pub system_program: Program<'info, System>,
}

pub fn handle_link_handle(ctx: Context<LinkHandle>, handle: String) -> Result<()> {
    validate_handle(&handle)?;
    let profile = &mut ctx.accounts.profile;
    if profile.handle.is_empty() {
        profile.handle = handle.clone();
        profile.bump = ctx.bumps.profile;
    }
    let wallet = ctx.accounts.wallet.key();
    require!(
        profile.active_stakes == 0 || profile.wallet == Pubkey::default() || profile.wallet == wallet,
        ClaimError::HandleLocked
    );
    profile.wallet = wallet;
    emit!(HandleLinked { handle, wallet });
    Ok(())
}

#[event]
pub struct HandleLinked {
    pub handle: String,
    pub wallet: Pubkey,
}
