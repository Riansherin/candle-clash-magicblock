// Candle Clash — Anchor program skeleton for MagicBlock ER + VRF.
// STATUS: source-complete design, NOT deployed in this build (deploy needs
// a funded devnet wallet; that step is listed in ../SUBMIT.md).
// Follows docs.magicblock.gg: ER quickstart (#[ephemeral], delegate /
// commit / undelegate hooks) and VRF technical details (request via CPI,
// consume in a callback that validates the VRF signer PDA; use
// DEFAULT_EPHEMERAL_QUEUE while delegated, DEFAULT_QUEUE on base layer).
//
// Cargo.toml (when scaffolding with Anchor):
//   anchor-lang = "1.0"
//   ephemeral-rollups-sdk = { version = "0.18", features = ["anchor"] }
//   ephemeral-vrf-sdk = { version = "0.4", features = ["anchor"] }

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_vrf_sdk::anchor::vrf;
use ephemeral_vrf_sdk::instructions::{create_request_randomness_ix, RequestRandomnessParams};
use ephemeral_vrf_sdk::types::SerializableAccountMeta;

declare_id!("11111111111111111111111111111111"); // replace after `anchor keys sync`

#[ephemeral]
#[program]
pub mod candle_clash {
    use super::*;

    /// Base layer: create the player's session PDA (paper balance, round).
    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let s = &mut ctx.accounts.session;
        s.player = ctx.accounts.player.key();
        s.balance = 1_000_000_000; // 1,000 paper USDC, 6 decimals
        s.round = 0;
        s.seed = [0u8; 32];
        s.seed_ready = false;
        Ok(())
    }

    /// Base layer: delegate the session PDA to the Ephemeral Rollup so
    /// round ticks execute gasless at ER latency.
    pub fn delegate_session(ctx: Context<DelegateSession>) -> Result<()> {
        ctx.accounts.delegate_session(
            &ctx.accounts.player,
            &[b"session", ctx.accounts.player.key().as_ref()],
            DelegateConfig::default(),
        )?;
        Ok(())
    }

    /// ER: start a round by requesting VRF randomness. The oracle fulfils
    /// the request and calls back `consume_seed` with the verified word.
    pub fn start_round(ctx: Context<StartRound>, client_seed: u8) -> Result<()> {
        let ix = create_request_randomness_ix(RequestRandomnessParams {
            payer: ctx.accounts.player.key(),
            oracle_queue: ephemeral_vrf_sdk::consts::DEFAULT_EPHEMERAL_QUEUE,
            callback_program_id: crate::ID,
            callback_discriminator: instruction::ConsumeSeed::DISCRIMINATOR.to_vec(),
            caller_seed: [client_seed; 32],
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: ctx.accounts.session.key(),
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        });
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.player.to_account_info(), &ix)?;
        Ok(())
    }

    /// ER callback: only the MagicBlock VRF signer PDA may call this
    /// (enforced by the #[vrf] context validation). Stores the 32-byte
    /// word that deterministically drives headline + 30 ticks client-side
    /// via the same logic in ../src/logic.mjs.
    pub fn consume_seed(ctx: Context<ConsumeSeed>, randomness: [u8; 32]) -> Result<()> {
        let s = &mut ctx.accounts.session;
        s.seed = randomness;
        s.seed_ready = true;
        s.round += 1;
        Ok(())
    }

    /// ER: record the settled paper PnL, then commit + undelegate the
    /// session back to Solana so the result is settled on the base layer.
    pub fn finish_round(ctx: Context<FinishRound>, pnl: i64) -> Result<()> {
        let s = &mut ctx.accounts.session;
        s.balance = s.balance.saturating_add_signed(pnl);
        s.seed_ready = false;
        MagicIntentBundleBuilder::new(
            ctx.accounts.player.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.session.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }
}

#[account]
pub struct Session {
    pub player: Pubkey,
    pub balance: i64,
    pub round: u32,
    pub seed: [u8; 32],
    pub seed_ready: bool,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(init, payer = player, space = 8 + 32 + 8 + 4 + 32 + 1,
              seeds = [b"session", player.key().as_ref()], bump)]
    pub session: Account<'info, Session>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateSession<'info> {
    pub player: Signer<'info>,
    /// CHECK: delegated by the #[delegate] macro CPI
    #[account(mut, del)]
    pub session: AccountInfo<'info>,
}

#[vrf]
#[derive(Accounts)]
pub struct StartRound<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut, seeds = [b"session", player.key().as_ref()], bump)]
    pub session: Account<'info, Session>,
    /// CHECK: VRF oracle queue (delegated queue while on the ER)
    #[account(mut, address = ephemeral_vrf_sdk::consts::DEFAULT_EPHEMERAL_QUEUE)]
    pub oracle_queue: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct ConsumeSeed<'info> {
    #[account(mut)]
    pub session: Account<'info, Session>,
}

#[commit]
#[derive(Accounts)]
pub struct FinishRound<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut, seeds = [b"session", player.key().as_ref()], bump)]
    pub session: Account<'info, Session>,
}
