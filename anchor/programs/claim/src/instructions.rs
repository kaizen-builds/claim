pub mod back_claim;
pub mod claim_author_payout;
pub mod claim_payout;
pub mod create_claim;
pub mod create_price_claim;
pub mod expire_unbacked;
pub mod fade;
pub mod initialize;
pub mod link_handle;
pub mod resolve;
pub mod resolve_with_pyth;
pub mod set_back_window;

pub use back_claim::*;
pub use claim_author_payout::*;
pub use claim_payout::*;
pub use create_claim::*;
pub use create_price_claim::*;
pub use expire_unbacked::*;
pub use fade::*;
pub use initialize::*;
pub use link_handle::*;
pub use resolve::*;
pub use resolve_with_pyth::*;
pub use set_back_window::*;

use crate::error::ClaimError;
use anchor_lang::prelude::*;

pub fn validate_handle(handle: &str) -> Result<()> {
    require!(
        !handle.is_empty()
            && handle.len() <= crate::constants::MAX_HANDLE_LEN
            && handle
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_'),
        ClaimError::InvalidHandle
    );
    Ok(())
}
