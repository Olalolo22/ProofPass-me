export const markets = [
  {
    id: 1, slug: 'treasury-vault', name: 'Treasury vault', pass: 'Investor Pass',
    summary: 'Deposit testnet USDC to receive permissioned sTBILL shares.',
    rule: 'An active Accredited Investor Pass and an authorized sTBILL trustline are required to deposit.',
    action: 'The gate checks investor eligibility. The trustline controls whether the wallet can receive the permissioned shares.',
  },
  {
    id: 2, slug: 'cross-border-yield', name: 'Cross-border yield', pass: 'Investor Pass',
    summary: 'Use the same Investor Pass in a second vault.',
    rule: 'An active Accredited Investor Pass is required to deposit or claim yield.',
    action: 'You can redeem your principal even if the Pass expires or is revoked.',
  },
  {
    id: 3, slug: 'medical-supply', name: 'Medical supply checkout', pass: 'Pharmacist Pass',
    summary: 'Explore a wholesale checkout that checks for a pharmacy license.',
    rule: 'An active Licensed Pharmacist Pass is required to purchase. An Investor Pass does not qualify.',
    action: 'The checkout checks the pharmacist policy independently of the two finance markets.',
  },
] as const;
