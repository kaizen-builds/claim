use anchor_lang::prelude::*;

#[error_code]
pub enum ClaimError {
    #[msg("Handle must be 1-15 chars of a-z, 0-9 or _ (lowercase)")]
    InvalidHandle,
    #[msg("Claim text must be 1-280 characters")]
    InvalidText,
    #[msg("Resolution source must be 1-200 characters")]
    InvalidSource,
    #[msg("String too long")]
    StringTooLong,
    #[msg("Stake must be greater than zero")]
    InvalidStake,
    #[msg("Deadline must be after the backing window closes")]
    InvalidDeadline,
    #[msg("Back window must be positive")]
    InvalidBackWindow,
    #[msg("Only the configured attestor can link handles")]
    NotAttestor,
    #[msg("This wallet is not linked to the claim's author handle")]
    NotAuthor,
    #[msg("Claim is not waiting to be backed")]
    NotOpen,
    #[msg("The backing window has closed")]
    BackWindowClosed,
    #[msg("The backing window is still open")]
    BackWindowOpen,
    #[msg("Claim is not backed")]
    NotBacked,
    #[msg("Fading is closed for this claim")]
    FadingClosed,
    #[msg("The author can't fade their own claim")]
    AuthorCannotFade,
    #[msg("Fade amount must be greater than zero")]
    InvalidFade,
    #[msg("Total fades can't exceed the author's stake")]
    FadeExceedsStake,
    #[msg("Only the named resolver can resolve this claim")]
    NotResolver,
    #[msg("The claim can't be resolved before its deadline")]
    TooEarly,
    #[msg("Claim is not resolved")]
    NotResolved,
    #[msg("Already paid out")]
    AlreadyPaid,
    #[msg("This handle has money locked in a backed claim and can't be re-linked yet")]
    HandleLocked,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("Not a Pyth PriceUpdateV2 account")]
    NotPythAccount,
    #[msg("Pyth update must be fully verified")]
    PartialVerification,
    #[msg("Pyth update is for a different price feed")]
    WrongFeed,
    #[msg("Pyth price was not published inside the settlement window")]
    PriceOutsideWindow,
    #[msg("Price threshold must be positive with a sane exponent")]
    InvalidThreshold,
}
