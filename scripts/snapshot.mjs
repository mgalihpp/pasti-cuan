// Catat saldo harian tiap akun: wallet SOL + wSOL penyimpanan HawkFi + USDC + posisi DLMM + fee belum diklaim + rent akun posisi.
// Jalan di GitHub Actions. Akun: pasti (data/) dan pribadi (data/pribadi/).
import fs from "node:fs";
import { pendingDep, POS_RENT } from "../src/lib/logic.js";
const USDC="EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",WSOL="So11111111111111111111111111111111111111112";
const ACCOUNTS=[
  {id:"pasti",dir:"data/",wallets:["By6HpsukcTeVsV6FyBzhQJ2nzdHP46kXaSPtrCGUzoaR","FRX2rMo5RaNGP5ykNxZAfyrPyyH2LEYTs9reG5u6fsqd"],wsolStorage:["jaCVEH66z7EkyQxvCYoPd2GX929rbSYmKmH9WXvYgiS"]},
  {id:"pribadi",dir:"data/pribadi/",wallets:["81gDB9FDGqLLiCVhNMXBAk9NotKNe2MRECSm8Ck7koGa","8ZSH4SNS7CC7VZF1SE786XFTBvBDMvLbJnWUHc1UzXG6"],wsolStorage:["Gb6nLhdqzb1i4Pp1qayhfY3tQBg1aqkeDcQgeQgyWuUK"]}
];
const RPC_URL=process.env.SOLANA_RPC_URL;
const j=async(u,o)=>{for(let i=0;i<3;i++){try{const r=await fetch(u,o);if(r.ok)return await r.json()}catch{}await new Promise(r=>setTimeout(r,1500))}throw new Error("gagal: "+u)};
const post=(u,method,params)=>j(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
const balance=async(a)=>{for(const u of [...(RPC_URL?[RPC_URL]:[]),"https://solana-rpc.publicnode.com","https://api.mainnet-beta.solana.com"]){try{const r=await post(u,"getBalance",[a]);if(r.result)return r.result.value/1e9}catch{}}throw new Error("rpc gagal "+a)};
// Rent akun posisi DLMM: lamports akun posisi (kembali ke wallet saat ditutup). Alamat tidak terbaca = estimasi POS_RENT.
const posAddr=x=>[x.positionAddress,x.position,x.address,x.position_address,x.pubkey].find(v=>typeof v==="string"&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v))||null;
const lamports=async(a)=>{for(const u of [...(RPC_URL?[RPC_URL]:[]),"https://solana-rpc.publicnode.com","https://api.mainnet-beta.solana.com"]){try{const r=await post(u,"getAccountInfo",[a,{encoding:"base64",dataSlice:{offset:0,length:0}}]);if(r.result&&r.result.value)return r.result.value.lamports/1e9}catch{}}return null};
async function rentOf(user,m){
  const pk=new Set();
  for(const p of m.pools||[]){const addr=p.poolAddress||p.address||p.pool_address;if(!addr)continue;
    try{const r=await j("https://dlmm.datapi.meteora.ag/positions/"+addr+"/pnl?user="+user+"&status=open&page_size=50");for(const x of r.positions||[])if(!x.isClosed){const a=posAddr(x);if(a)pk.add(a)}}catch{}}
  let sum=0,got=0;
  for(const a of pk){const v=await lamports(a);if(v!=null){sum+=v;got++}}
  return sum+Math.max(0,Math.max(m.totalPositions||0,pk.size)-got)*POS_RENT;
}
const today=new Date(Date.now()+7*3600e3).toISOString().slice(0,10);

async function snap(A,priceHint){
  let wal=0,pos=0,fee=0,rent=0,mPrice=priceHint;
  for(const a of A.wallets){wal+=await balance(a);const m=await j("https://dlmm.datapi.meteora.ag/portfolio/open?user="+a);const t=m.total||{};pos+=+(t.balancesSol||0);fee+=+(t.unclaimedFeesSol||0);rent+=await rentOf(a,m);if(!mPrice&&m.solPrice)mPrice=+m.solPrice}
  const price=mPrice;if(!(price>0))throw new Error("harga tidak ada");
  let wsol=0,usdc=0;
  for(const a of A.wallets){try{
    if(!RPC_URL)throw 0;
    const r=await post(RPC_URL,"getTokenAccountsByOwner",[a,{programId:"TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"},{encoding:"jsonParsed"}]);
    for(const x of r.result.value){const i=x.account.data.parsed.info,v=+(i.tokenAmount.uiAmount||0);if(i.mint===WSOL)wsol+=v;else if(i.mint===USDC)usdc+=v}
  }catch{
    try{const b=await j("https://lite-api.jup.ag/ultra/v1/balances/"+a);usdc+=+(b[USDC]?.uiAmount||0)}catch{}
    for(const s of A.wsolStorage.filter(()=>a===A.wallets[1])){try{const r=await post("https://solana-rpc.publicnode.com","getAccountInfo",[s,{encoding:"jsonParsed"}]);wsol+=+(r.result.value.data.parsed.info.tokenAmount.uiAmount||0)}catch{}}
  }}
  const sol=wal+wsol+usdc/price+pos+fee+rent,usd=sol*price;
  if(process.env.INTRADAY){
    const F=A.dir+"intraday.json",now=Date.now();
    const arr=(fs.existsSync(F)?JSON.parse(fs.readFileSync(F,"utf8")):[]).filter(x=>now-x.t<=8*864e5);
    arr.push({t:now,sol:+sol.toFixed(6),price:+(+price).toFixed(4)});
    fs.writeFileSync(F,JSON.stringify(arr)+"\n");
    console.log(A.id,"intraday",arr.length);return;
  }
  const HIST=A.dir+"history.json",TRX=A.dir+"transaksi.json";
  const hist=fs.existsSync(HIST)?JSON.parse(fs.readFileSync(HIST,"utf8")):[];
  const trx=fs.existsSync(TRX)?JSON.parse(fs.readFileSync(TRX,"utf8")).rows:[];
  const idx=hist.findIndex(r=>r.d===today);
  if(idx>=0&&!hist[idx].auto){console.log(A.id,"baris hari ini manual, dilewati");return}
  const prev=hist.filter(r=>r.d<today).pop();
  const dep=pendingDep(hist,trx,today);
  const pd=prev?usd-prev.usd-dep:0;
  const note=`${prev?"Otomatis":"Awal pencatatan"}: wallet ${wal.toFixed(4)} + wSOL HawkFi ${wsol.toFixed(4)} + USDC ${usdc.toFixed(2)} + posisi DLMM ${pos.toFixed(4)} + fee ${fee.toFixed(4)} + rent posisi ${rent.toFixed(4)} SOL`;
  const row={d:today,sol,price,usd,pnlD:pd,pnlT:prev?prev.pnlT+pd:0,dep,auto:true,note};
  if(idx>=0)hist[idx]=row;else hist.push(row);
  fs.mkdirSync(A.dir,{recursive:true});
  fs.writeFileSync(HIST,JSON.stringify(hist,null,1)+"\n");
  console.log(A.id,today,sol.toFixed(4),"SOL",usd.toFixed(2),"USD");
}
let price=null;
try{price=(await j("https://lite-api.jup.ag/price/v3?ids="+WSOL))[WSOL].usdPrice}catch{}
let fail=0;
for(const A of ACCOUNTS){try{await snap(A,price)}catch(e){fail++;console.error(A.id,"gagal:",e.message)}}
if(fail===ACCOUNTS.length)process.exit(1);
