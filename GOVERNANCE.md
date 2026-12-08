# Governance

OS Non-custodial Wallet is a public-good, MIT-licensed project. Governance
is deliberately boring and open, because the real protection for users is
that **nobody controls their funds and anyone can fork** (see
DECENTRALIZATION.md). Governance here only decides what goes into the
reference repository and how the foundation security reserve is spent.

## Principles

1. **Users' funds are never governed.** No vote, maintainer, founder, or
   foundation can move or freeze anyone's coins. There are no exceptions:
   **the wallet charges no fee at all**, and the foundation is funded
   only by voluntary donations (FOUNDATION.md).
2. **Open by default.** Proposals, discussion, decisions, donation reports,
   and spending are public.
3. **No special founder control.** The founder (Khokon) is a maintainer like
   others and at most one multisig signer; he has no veto over the code,
   the treasury, or users, and no ability to control the wallet after
   release beyond proposing changes in the open like anyone else.
4. **Forking is a feature.** If maintainers or the foundation ever act
   against users' interests, the community can fork the MIT-licensed code
   and continue without permission. Existing wallets keep working either way.

## How changes happen

- **Code:** anyone may open an issue or pull request. Changes are discussed
  in public, must pass CI (`npm test` + `npm run build`), and are merged by
  a maintainer after review. Security-sensitive changes need extra review
  and, when funded, external audit.
- **Bigger proposals** (new chains, donation policy, reserve spending,
  signer changes): open a public proposal issue
  first, allow reasonable discussion time, then record the decision and
  rationale in the repo.
- **Releases:** tagged in git with checksums published, so users can verify
  what they run (see DECENTRALIZATION.md).
- **Maintainers:** added/removed in public, based on sustained contribution.
  Maintainer access is about repository hygiene, not power over users.

## Foundation treasury governance

- The reserve (voluntary donations only) is held in a public **3-of-5
  multisig** (recommended; see FOUNDATION.md). No single signer, including
  the founder, can spend alone.
- The reserve is **almost never spent**: only to respond to a brand-new
  security threat (quantum-computer hacking, AI-driven attacks, stronger
  security technology — SECURITY-ROADMAP.md). Any other spending needs a
  public proposal first. Quarterly public reports with on-chain links.
- Signer/threshold changes are announced publicly in advance where practical.

## Conflicts & honesty

- Maintainers/signers disclose relevant conflicts (e.g. paid work for a chain
  or RPC provider) in proposals touching that area.
- **Zero fee is non-negotiable:** the wallet charges no fee, and no fee,
  accrual, background deduction, or designed-to-be-unnoticed charge may
  ever be introduced — by anyone, including the founder or a governance
  vote. Foundation funding is voluntary donations only, invited warmly
  and never pushily; the donate action stays gated until the public
  multisig addresses are published.
- No paid placement, no hidden fees, no selling user data — there is no
  user data to sell, by design.
