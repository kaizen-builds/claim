use anchor_lang::prelude::*;

use crate::{constants::*, error::ClaimError, state::Config};

/// Admin-only. Applies to claims created afterwards; existing claims keep the
/// `back_by` they were created with.
#[derive(Accounts)]
pub struct SetBackWindow<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

pub fn handle_set_back_window(ctx: Context<SetBackWindow>, back_window: i64) -> Result<()> {
    require!(back_window > 0, ClaimError::InvalidBackWindow);
    ctx.accounts.config.back_window = back_window;
    Ok(())
}
