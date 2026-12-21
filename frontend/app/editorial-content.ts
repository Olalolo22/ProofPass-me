import { meDemoUrl, meRepositoryUrl } from './me-project';

const core = 'https://github.com/Olalolo22/ProofPass';
export const harborDisclosure = `${meRepositoryUrl}/blob/main/PRIOR_WORK.md`;
export const deploymentRecord = `${meRepositoryUrl}/blob/main/run-records/mechain_400-1.json`;
export const meGuide = `${meRepositoryUrl}/tree/main/app`;

export const journey = [
  {
    title: 'Start with a signed PDF.',
    detail: 'Use a credential from an approved issuer.',
    label: 'Signed document',
    boundary: 'Stays on your device',
  },
  {
    title: 'Make the proof locally.',
    detail: 'Your device checks what was signed for the policy you need.',
    label: 'Local proof',
    boundary: 'Submit the proof, not the PDF',
  },
  {
    title: 'Send the proof, not the PDF.',
    detail: 'ME checks the proof and binds the Pass to your verified ME ID.',
    label: 'ME ID + Pass',
    boundary: 'Recorded against a verified ME ID',
  },
  {
    title: 'Let the app check your Pass.',
    detail: 'The app asks whether you qualify for its policy right now.',
    label: 'Eligibility check',
    boundary: 'Checked when the app needs it',
  },
] as const;

export const demoFund = {
  rule: 'You need a valid Accredited Investor Pass and an active, verified ME ID.',
  withdrawal: 'A missing, expired or revoked Pass won’t stop you from taking out your principal.',
  href: meDemoUrl,
};

export const evidence = [
  { name: 'ME Pass registry', environment: 'ME testnet', detail: 'Verifies proofs and checks current ME ID eligibility.', href: deploymentRecord },
  { name: 'Demo treasury fund', environment: 'ME testnet', detail: 'Gates deposits under the accredited-investor policy.', href: deploymentRecord },
  { name: 'ME ID eligibility', environment: 'HARBOR', detail: 'Requires an active ME Hub address at the required verification level.', href: harborDisclosure },
  { name: 'Local proving program', environment: 'Reused core', detail: 'Checks signed credentials locally. HARBOR binds the output to the ME address.', href: harborDisclosure },
];

export const questions = [
  { question: 'Does ProofPass receive my document?', answer: 'No. The original signed PDF stays on the device running the prover. The app reads the resulting proof file, and a proof can be submitted to the registry. This does not make the on-chain activity anonymous.' },
  { question: 'What does a Pass actually prove?', answer: 'It is evidence for a specific policy, based on what an approved issuer signed. It is not a guarantee that the underlying statement is true, a general approval to invest, or a substitute for the app’s other checks.' },
  { question: 'What if a Pass expires or an ME ID is suspended?', answer: 'The registry checks whether the Pass remains valid and the ME ID is still active. Expired and revoked Passes fail the check, and suspension prevents the identity from qualifying.' },
  { question: 'Which addresses are supported?', answer: 'The documented HARBOR eligibility check uses a native ME Hub address. It does not cover linked MetaMask accounts.' },
  { question: 'Is this real money?', answer: 'No. The HARBOR demo fund is on ME testnet and uses test assets. The original Stellar examples are a separate testnet prototype.' },
  { question: 'Can I explore without connecting a wallet?', answer: 'Yes. The landing walkthrough needs no wallet. In the ME demo, the read-only address box lets you inspect a public ME address without signing or uploading a proof.' },
];

export const resources = [
  { title: 'ProofPass whitepaper', type: 'Research · Stellar prior work', detail: 'The original design for verifying eligibility without collecting documents.', href: `${core}/blob/main/ProofPass%20White%20Paper.pdf` },
  { title: 'Trust model', type: 'Documentation · Stellar prior work', detail: 'Who to trust and what the Stellar deployment exposes.', href: '/docs/trust-model/' },
  { title: 'Project history', type: 'Architecture · Stellar prior work', detail: 'Proving, policy, and deployment milestones before HARBOR.', href: `${core}/blob/main/PROJECT_STATUS.md` },
  { title: 'HARBOR prior-work disclosure', type: 'Implementation · ME Network', detail: 'What HARBOR built, what it reused, and its limits.', href: harborDisclosure },
  { title: 'ME testnet run record', type: 'Deployment record · ME testnet', detail: 'Dated contract addresses, policy settings, and transactions.', href: deploymentRecord },
];
