const express = require('express');
const bodyParser = require('body-parser');
const pg = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

require('dotenv').config();
const PORT = process.env.PORT || 4000;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const app = express();
app.use(bodyParser.json());

// simple health
app.get('/', (req,res)=>res.send({ok:true}));

// Auth: signup (minimal)
app.post('/api/auth/signup', async (req,res)=>{
  const { email, password, full_name } = req.body;
  if(!email||!password) return res.status(400).send({error:'email+password required'});
  const hash = await bcrypt.hash(password, 12);
  try{
    await pool.query('INSERT INTO users (email,password_hash,full_name) VALUES ($1,$2,$3)', [email,hash,full_name||null]);
    res.send({ok:true});
  }catch(e){
    console.error(e);
    res.status(500).send({error:'db'});
  }
});

// Auth: login
app.post('/api/auth/login', async (req,res)=>{
  const { email, password } = req.body;
  const q = await pool.query('SELECT id,password_hash,role FROM users WHERE email=$1', [email]);
  const row = q.rows[0];
  if(!row) return res.status(401).send({error:'invalid'});
  const match = await bcrypt.compare(password, row.password_hash);
  if(!match) return res.status(401).send({error:'invalid'});
  const token = jwt.sign({ userId: row.id, role: row.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
  res.send({ token });
});

// Create BTCPay invoice endpoint
app.post('/api/deposits/create', async (req,res)=>{
  const { userId, amount_cents, currency, method, metadata } = req.body;
  if(!userId || !amount_cents) return res.status(400).send({error:'userId and amount_cents required'});

  // ensure wallet exists
  const walletQ = await pool.query('SELECT id FROM wallets WHERE user_id=$1', [userId]);
  if(!walletQ.rows[0]) return res.status(400).send({error:'no wallet for user'});
  const walletId = walletQ.rows[0].id;

  if(method === 'btc'){
    // create BTCPay invoice and save a pending transaction with reference to invoice id
    const btcpay = require('./btcpay');
    try{
      const invoice = await btcpay.createInvoice({ price: (amount_cents/100).toFixed(2), currency: currency || 'USD', metadata: metadata || { userId } });
      // save transaction (pending) with reference invoice id
      await pool.query('INSERT INTO transactions (wallet_id, amount_cents, type, method, status, reference_id, metadata) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [walletId, amount_cents, 'deposit', 'btc', 'pending', invoice.id, JSON.stringify({ checkoutUrl: invoice.checkoutLink || invoice.url || invoice.id })]);
      return res.send({ invoiceId: invoice.id, checkoutUrl: invoice.checkoutLink || invoice.url || invoice.id });
    }catch(e){
      console.error('btcpay error', e.message);
      return res.status(500).send({ error: 'btcpay_error', detail: e.message });
    }
  }

  // cash/manual deposit: create pending transaction
  if(method === 'cash'){
    // create pending transaction record (simplified)
    await pool.query('INSERT INTO transactions (wallet_id, amount_cents, type, method, status, metadata) VALUES ($1,$2,$3,$4,$5,$6)',
      [walletId, amount_cents, 'deposit', 'cash', 'pending', JSON.stringify(metadata||{})]);
    return res.send({ ok:true });
  }
  res.status(400).send({error:'unsupported method'});
});

// BTCPay webhook handler (POST)
app.post('/api/webhooks/btcpay', async (req,res)=>{
  const payload = req.body;
  // NOTE: verify signature in production and check signature header
  console.log('btcpay webhook', payload);
  try{
    const invoice = payload && payload.data && payload.data.id ? payload.data : payload;
    const invoiceId = invoice.id || (payload && payload.id);
    const status = (payload && payload.data && payload.data.status) || payload.status;
    if(!invoiceId){
      return res.status(400).send('no invoice id');
    }
    // find pending transaction with this invoice id
    const txQ = await pool.query('SELECT * FROM transactions WHERE reference_id=$1 AND status=$2', [invoiceId, 'pending']);
    if(txQ.rows.length===0){
      return res.status(200).send('no pending tx');
    }
    const tx = txQ.rows[0];
    // when status indicates paid/complete, credit wallet
    if(status === 'complete' || status === 'paid' || status === 'confirmed'){
      await pool.query('BEGIN');
      await pool.query("UPDATE transactions SET status='completed' WHERE id=$1", [tx.id]);
      await pool.query('UPDATE wallets SET balance_cents = balance_cents + $1 WHERE id=$2', [tx.amount_cents, tx.wallet_id]);
      await pool.query('INSERT INTO audit_logs (entity_type, entity_id, action, actor_id, metadata) VALUES ($1,$2,$3,$4,$5)',
        ['transaction', tx.id, 'btcpay_invoice_completed', null, JSON.stringify({ invoice: invoiceId })]);
      await pool.query('COMMIT');
      return res.status(200).send('ok');
    }
    return res.status(200).send('ignored status');
  }catch(e){
    console.error('webhook error', e);
    try{ await pool.query('ROLLBACK'); }catch(_e){}
    res.status(500).send('err');
  }
});

// Simple user dashboard
app.get('/api/user/dashboard', async (req,res)=>{
  const userId = req.query.userId;
  if(!userId) return res.status(400).send({error:'userId required'});
  const walletQ = await pool.query('SELECT id,balance_cents FROM wallets WHERE user_id=$1', [userId]);
  const wallet = walletQ.rows[0] || null;
  const txQ = await pool.query('SELECT * FROM transactions WHERE wallet_id=$1 ORDER BY created_at DESC LIMIT 20', [wallet?wallet.id:null]);
  res.send({ wallet, transactions: txQ.rows });
});

app.listen(PORT, ()=>console.log('API running on', PORT));
