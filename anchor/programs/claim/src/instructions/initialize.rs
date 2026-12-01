use anchor_lang::prelude::*;
use anchor_spl::token::Mint;

use crate::{constants::*, error::ClaimError, state::Config};

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
}

pub fn handle_initialize(ctx: Context<Initialize>, back_window: i64, attestor: Pubkey) -> Result<()> {
    require!(back_window > 0, ClaimError::InvalidBackWindow);
    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.mint = ctx.accounts.mint.key();
    config.attestor = attestor;
    config.back_window = back_window;
    config.claim_count = 0;
    config.bump = ctx.bumps.config;
    Ok(())
}
