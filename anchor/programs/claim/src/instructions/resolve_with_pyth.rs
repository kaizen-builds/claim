use anchor_lang::prelude::*;

use crate::{constants::*, error::ClaimError, state::*};

/// Anyone can settle a price claim once its deadline passes, by passing a
/// fully verified Pyth PriceUpdateV2 account for the claim's feed whose
/// publish time falls in [resolves_at, resolves_at + PYTH_SETTLE_WINDOW].
/// That can be a sponsored push-feed account or an update posted from Hermes.
#[derive(Accounts)]
pub struct ResolveWithPyth<'info> {
    #[account(mut, seeds = [PROFILE_SEED, claim.handle.as_bytes()], bump = profile.bump)]
    pub profile: Account<'info, Profile>,
    #[account(mut, seeds = [CLAIM_SEED, claim.id.to_le_bytes().as_ref()], bump = claim.bump)]
    pub claim: Account<'info, Claim>,
    #[account(mut, seeds = [TERMS_SEED, claim.key().as_ref()], bump = terms.bump, has_one = claim)]
    pub terms: Account<'info, PriceTerms>,
    /// CHECK: owner is pinned to the Pyth receiver; bytes are parsed and checked below.
    #[account(owner = PYTH_RECEIVER_ID @ ClaimError::NotPythAccount)]
    pub price_update: UncheckedAccount<'info>,
}

pub struct PythPrice {
    pub feed_id: [u8; 32],
    pub price: i64,
    pub expo: i32,
    pub publish_time: i64,
}

/// Parse a Full-verification PriceUpdateV2. Layout (Borsh):
/// disc 8 | write_authority 32 | verification_level (Full = 1 byte, tag 1)
/// | feed_id 32 | price i64 | conf u64 | exponent i32 | publish_time i64 | ...
pub fn parse_price_update(data: &[u8]) -> Result<PythPrice> {
    require!(data.len() >= 133, ClaimError::NotPythAccount);
    require!(data[..8] == PRICE_UPDATE_V2_DISC, ClaimError::NotPythAccount);
    require!(data[40] == 1, ClaimError::PartialVerification);
    let mut feed_id = [0u8; 32];
    feed_id.copy_from_slice(&data[41..73]);
    let i64_at = |o: usize| i64::from_le_bytes(data[o..o + 8].try_into().unwrap());
    let price = i64_at(73);
    let expo = i32::from_le_bytes(data[89..93].try_into().unwrap());
    let publish_time = i64_at(93);
    Ok(PythPrice { feed_id, price, expo, publish_time })
}

/// Compare price*10^pe with threshold*10^te exactly, as i128.
pub fn author_is_right(price: i64, pe: i32, threshold: i64, te: i32, above: bool) -> Result<bool> {
    let e = pe.min(te);
    let (dp, dt) = ((pe - e) as u32, (te - e) as u32);
    require!(dp <= 18 && dt <= 18, ClaimError::InvalidThreshold);
    let p = (price as i128).checked_mul(10i128.pow(dp)).ok_or(ClaimError::Overflow)?;
    let t = (threshold as i128).checked_mul(10i128.pow(dt)).ok_or(ClaimError::Overflow)?;
    Ok(if above { p > t } else { p < t })
}

pub fn handle_resolve_with_pyth(ctx: Context<ResolveWithPyth>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let claim = &mut ctx.accounts.claim;
    require!(claim.status == ClaimStatus::Backed, ClaimError::NotBacked);
    require!(now >= claim.resolves_at, ClaimError::TooEarly);

    let px = {
        let data = ctx.accounts.price_update.try_borrow_data()?;
        parse_price_update(&data)?
    };
    let terms = &mut ctx.accounts.terms;
    require!(px.feed_id == terms.feed_id, ClaimError::WrongFeed);
    let latest = claim.resolves_at.checked_add(PYTH_SETTLE_WINDOW).ok_or(ClaimError::Overflow)?;
    require!(
        px.publish_time >= claim.resolves_at && px.publish_time <= latest,
        ClaimError::PriceOutsideWindow
    );

    let right = author_is_right(px.price, px.expo, terms.threshold, terms.expo, terms.above)?;
    terms.settled_price = px.price;
    terms.settled_expo = px.expo;
    terms.publish_time = px.publish_time;

    claim.status = ClaimStatus::Resolved;
    claim.author_right = right;
    claim.resolved_at = now;
    claim.evidence = format!("pyth:{}", ctx.accounts.price_update.key());
    let profile = &mut ctx.accounts.profile;
    if right {
        profile.right = profile.right.checked_add(1).ok_or(ClaimError::Overflow)?;
    } else {
        profile.wrong = profile.wrong.checked_add(1).ok_or(ClaimError::Overflow)?;
    }
    emit!(ClaimSettledByPyth { id: claim.id, author_right: right, price: px.price, expo: px.expo, publish_time: px.publish_time });
    Ok(())
}

#[event]
pub struct ClaimSettledByPyth {
    pub id: u64,
    pub author_right: bool,
    pub price: i64,
    pub expo: i32,
    pub publish_time: i64,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_across_exponents() {
        // SOL 72.365 (-8) vs threshold 70 (0)
        assert!(author_is_right(7_236_500_149, -8, 70, 0, true).unwrap());
        assert!(!author_is_right(7_236_500_149, -8, 70, 0, false).unwrap());
        // exactly equal is not "above" and not "below"
        assert!(!author_is_right(7_000_000_000, -8, 70, 0, true).unwrap());
        assert!(!author_is_right(7_000_000_000, -8, 70, 0, false).unwrap());
        // threshold more precise than price
        assert!(author_is_right(72, 0, 7_199, -2, true).unwrap());
    }

    #[test]
    fn parses_full_update_and_rejects_partial() {
        let mut d = vec![0u8; 134];
        d[..8].copy_from_slice(&PRICE_UPDATE_V2_DISC);
        d[40] = 1;
        d[41..73].copy_from_slice(&[7u8; 32]);
        d[73..81].copy_from_slice(&123i64.to_le_bytes());
        d[89..93].copy_from_slice(&(-8i32).to_le_bytes());
        d[93..101].copy_from_slice(&1_700_000_000i64.to_le_bytes());
        let p = parse_price_update(&d).unwrap();
        assert_eq!((p.price, p.expo, p.publish_time, p.feed_id), (123, -8, 1_700_000_000, [7u8; 32]));
        d[40] = 0;
        assert!(parse_price_update(&d).is_err());
        d[40] = 1;
        d[0] = 0;
        assert!(parse_price_update(&d).is_err());
    }
}
