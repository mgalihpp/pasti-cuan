// Catat saldo harian: wallet SOL + posisi DLMM + fee belum diklaim. Jalan di GitHub Actions.
import fs from "node:fs";
const WALLETS=["By6HpsukcTeVsV6FyBzhQJ2nzdHP46kXaSPtrCGUzoaR","FRX2rMo5RaNGP5ykNxZAfyrPyyH2LEYTs9reG5u6fsqd"];
const WSOL_STORAGE=["jaCVEH66z7EkyQxvCYoPd2GX929rbSYmKmH9WXvYgiS"];
const USDC="EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const HIST="data/history.json",TRX="data/transaksi.json";
const j=async(u,o)=>{for(let i=0;i<3;i++){try{const r=await fetch(u,o);if(r.ok)return await r.json()}catch{}await new Promise(r=>setTimeout(r,1500))}throw new Error("gagal: "+u)};
const rpc=async(a)=>{for(const u of ["https://solana-rpc.publicnode.com","https://api.mainnet-beta.solana.com"]){try{const r=await j(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"getBalance",params:[a]})});if(r.result)return r.result.value/1e9}catch{}}throw new Error("rpc gagal "+a)};
let wal=0,pos=0,fee=0,mPrice=null;
for(const a of WALLETS){wal+=await rpc(a);const m=await j("https://dlmm.datapi.meteora.ag/portfolio/open?user="+a);const t=m.total||{};pos+=+(t.balancesSol||0);fee+=+(t.unclaimedFeesSol||0);if(m.solPrice)mPrice=+m.solPrice}
let price=null;
try{price=(await j("https://lite-api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112")).So11111111111111111111111111111111111111112.usdPrice}catch{}
price=price||mPrice;if(!(price>0))throw new Error("harga tidak ada");
const RPC_URL=process.env.SOLANA_RPC_URL;
let wsol=0,usdc=0;
for(const a of WALLETS){try{
  if(!RPC_URL)throw 0;
  const r=await j(RPC_URL,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"getTokenAccountsByOwner",params:[a,{programId:"TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"},{encoding:"jsonParsed"}]})});
  for(const x of r.result.value){const i=x.account.data.parsed.info,v=+(i.tokenAmount.uiAmount||0);if(i.mint==="So11111111111111111111111111111111111111112")wsol+=v;else if(i.mint===USDC)usdc+=v}
}catch{
  try{const b=await j("https://lite-api.jup.ag/ultra/v1/balances/"+a);usdc+=+(b[USDC]?.uiAmount||0)}catch{}
}}
if(!RPC_URL)for(const a of WSOL_STORAGE){try{const r=await j("https://solana-rpc.publicnode.com",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"getAccountInfo",params:[a,{encoding:"jsonParsed"}]})});wsol+=+(r.result.value.data.parsed.info.tokenAmount.uiAmount||0)}catch{}}
const sol=wal+wsol+usdc/price+pos+fee,usd=sol*price;
const hist=JSON.parse(fs.readFileSync(HIST,"utf8"));
const trx=fs.existsSync(TRX)?JSON.parse(fs.readFileSync(TRX,"utf8")).rows:[];
const today=new Date(Date.now()+7*3600e3).toISOString().slice(0,10);
const idx=hist.findIndex(r=>r.d===today);
if(idx>=0&&!hist[idx].auto){console.log("baris hari ini manual, dilewati");process.exit(0)}
const prev=hist.filter(r=>r.d<today).pop();
const dep=trx.filter(x=>x.d===today&&x.tipe!=="Awal").reduce((t,x)=>t+(+x.usd||0),0);
const pd=usd-prev.usd-dep;
const row={d:today,sol,price,usd,pnlD:pd,pnlT:prev.pnlT+pd,dep,auto:true,note:`Otomatis: wallet ${wal.toFixed(4)} + wSOL HawkFi ${wsol.toFixed(4)} + USDC ${usdc.toFixed(2)} + posisi DLMM ${pos.toFixed(4)} + fee ${fee.toFixed(4)} SOL`};
if(idx>=0)hist[idx]=row;else hist.push(row);
fs.writeFileSync(HIST,JSON.stringify(hist,null,1)+"\n");
console.log(today,sol.toFixed(4),"SOL",usd.toFixed(2),"USD");
