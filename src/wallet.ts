// Mobile Wallet Adapter (Seeker Connect): connect + sign a proof message.
// Read-only safety checks never need a signature; this only proves wallet
// ownership for judges. No transaction is ever built or sent.
import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PublicKey } from '@solana/web3.js';

// Identity shown in the wallet connect sheet. URI must be a real, reachable
// https page (Seed Vault rejects unverifiable identity); icon omitted rather
// than pointing at a 404 favicon.
const IDENTITY = { name: 'TailCheck', uri: 'https://github.com/corruptors/tailcheck-seeker' };

// Hermes has no Node Buffer global: decode base64 manually.
function b64ToBytes(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = chars.indexOf(clean[i]), b = chars.indexOf(clean[i + 1]);
    const c = chars.indexOf(clean[i + 2]), d = chars.indexOf(clean[i + 3]);
    out.push((a << 2) | (b >> 4));
    if (clean[i + 2] !== undefined && c >= 0) out.push(((b & 15) << 4) | (c >> 2));
    if (clean[i + 3] !== undefined && d >= 0) out.push(((c & 3) << 6) | d);
  }
  return new Uint8Array(out);
}
const addrToBase58 = (b64: string) => new PublicKey(b64ToBytes(b64)).toBase58();
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';

export type WalletSession = { address: string; authToken: string; signed: boolean };

export async function connectAndSign(): Promise<WalletSession> {
  return transact(async (wallet) => {
    const auth = await wallet.authorize({ identity: IDENTITY, chain: 'solana:mainnet' });
    const account = auth.accounts[0];
    const address = addrToBase58(account.address);
    let signed = false;
    try {
      const payload = new TextEncoder().encode(`TailCheck Seeker sign-in\n${new Date().toISOString()}`);
      const signatures = await wallet.signMessages({ addresses: [account.address], payloads: [payload] });
      signed = signatures.length > 0 && signatures[0].length > 0;
    } catch { /* connected; sign can be retried via Sign test */ }
    return { address, authToken: auth.auth_token, signed };
  });
}

export async function signTestMessage(authToken: string, address: string): Promise<boolean> {
  return transact(async (wallet) => {
    const auth = await wallet.reauthorize({ identity: IDENTITY, auth_token: authToken });
    const account = auth.accounts.find(
      (a) => addrToBase58(a.address) === address,
    ) ?? auth.accounts[0];
    const payload = new TextEncoder().encode(`TailCheck sign test\n${new Date().toISOString()}`);
    const signatures = await wallet.signMessages({ addresses: [account.address], payloads: [payload] });
    return signatures.length > 0 && signatures[0].length > 0;
  });
}

export async function disconnectWallet(authToken: string): Promise<void> {
  try {
    await transact(async (wallet) => {
      await wallet.deauthorize({ auth_token: authToken });
    });
  } catch { /* local disconnect still applies */ }
}

// Live SKR balance via public Solana RPC (read-only, no key).
export async function fetchSkrBalance(owner: string): Promise<number | null> {
  try {
    const res = await fetch('https://api.mainnet-beta.solana.com', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'getTokenAccountsByOwner',
        params: [owner, { mint: SKR_MINT }, { encoding: 'jsonParsed' }],
      }),
    });
    const json = await res.json();
    const accounts = json?.result?.value ?? [];
    return accounts.reduce(
      (sum: number, a: any) => sum + Number(a?.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0), 0,
    );
  } catch { return null; }
}

export type Holding = { mint: string; amount: number };
export async function fetchHoldings(owner: string): Promise<{ sol: number; tokens: Holding[] }> {
  const rpc = async (method: string, params: any[]) => {
    const res = await fetch('https://api.mainnet-beta.solana.com', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({jsonrpc:'2.0',id:1,method,params}) });
    return (await res.json())?.result;
  };
  const [bal, accts, accts22] = await Promise.all([
    rpc('getBalance',[owner]).catch(()=>null),
    rpc('getTokenAccountsByOwner',[owner,{programId:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'},{encoding:'jsonParsed'}]).catch(()=>null),
    rpc('getTokenAccountsByOwner',[owner,{programId:'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'},{encoding:'jsonParsed'}]).catch(()=>null),
  ]);
  const map = new Map<string, number>();
  for (const a of [...(accts?.value??[]), ...(accts22?.value??[])]) {
    const info=a?.account?.data?.parsed?.info; const amt=Number(info?.tokenAmount?.uiAmount??0);
    if(info?.mint && amt>0) map.set(info.mint,(map.get(info.mint)??0)+amt);
  }
  return { sol: Number(bal?.value??0)/1e9, tokens:[...map].map(([mint,amount])=>({mint,amount})).sort((a,b)=>b.amount-a.amount) };
}
