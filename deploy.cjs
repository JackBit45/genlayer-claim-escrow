// Deploy ClaimEscrowAdjudicator on studionet + end-to-end demo case. Test GEN only.
const fs = require('fs');
const aw = JSON.parse(fs.readFileSync(__dirname + '/../agent-wallet.json', 'utf8'));
const code = fs.readFileSync(__dirname + '/claim_escrow.py', 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { createClient, createAccount } = await import('genlayer-js');
  const { studionet } = await import('genlayer-js/chains');
  const client = createClient({ chain: studionet, account: createAccount(aw.privateKey) });
  const out = { deployer: aw.address, network: 'studionet' };
  const fees = async (p) => {
    try {
      const est = p ? await client.estimateTransactionFeesForWrite(p)
                    : await client.estimateTransactionFees();
      return { distribution: est.distribution, feeValue: est.feeValue,
               ...(est.messageAllocations ? { messageAllocations: est.messageAllocations } : {}) };
    } catch (e) { console.log('fee est err', e.message.slice(0, 120)); return undefined; }
  };
  const wait = async (hash, label) => {
    const r = await client.waitForTransactionReceipt({ hash, waitUntil: 'finalized', interval: 10000, retries: 180 });
    console.log(label, hash, r.statusName || r.status, r.txExecutionResultName || '');
    return r;
  };
  const write = async (functionName, args) => {
    const p = { address: out.contract, functionName, args, value: 0n };
    const f = await fees(p);
    const hash = await client.writeContract({ ...p, ...(f ? { fees: f } : {}) });
    out[functionName + '_tx'] = hash;
    return wait(hash, functionName);
  };

  const f0 = await fees(null);
  const dhash = await client.deployContract({ code, args: [], ...(f0 ? { fees: f0 } : {}) });
  out.deploy_tx = dhash;
  const dr = await wait(dhash, 'deploy');
  out.contract = dr.data?.contract_address || dr.recipient || dr.to;
  console.log('contract', out.contract);
  fs.writeFileSync(__dirname + '/deployment.json', JSON.stringify(out, null, 1));

  await write('open_case', [aw.address, 1000000n,
    'Deliver a landing page: hero section with headline and CTA, mobile menu works, page loads in under 2 seconds.']);
  await write('submit_evidence', [1n,
    'Delivered: hero section with headline and CTA button is live, mobile menu opens and closes correctly. Load time measured 3.1 seconds on 4G, above the 2 second target.']);
  await write('adjudicate', [1n]);
  const finalCase = await client.readContract({ address: out.contract, functionName: 'get_case', args: [1n] });
  out.demo_case = JSON.parse(finalCase);
  console.log('demo_case', finalCase);
  fs.writeFileSync(__dirname + '/deployment.json', JSON.stringify(out, null, 1));
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
