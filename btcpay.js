const fetch = require('node-fetch');
require('dotenv').config();

const BTCPAY_URL = process.env.BTCPAY_URL;
const BTCPAY_API_KEY = process.env.BTCPAY_API_KEY;
const BTCPAY_STORE_ID = process.env.BTCPAY_STORE_ID;

// Create invoice via BTCPay Server
async function createInvoice({ price, currency, metadata }){
  if(!BTCPAY_URL || !BTCPAY_API_KEY || !BTCPAY_STORE_ID){
    throw new Error('BTCPay not configured. Set BTCPAY_URL, BTCPAY_API_KEY, BTCPAY_STORE_ID in env.');
  }
  const url = `${BTCPAY_URL}/api/v1/stores/${BTCPAY_STORE_ID}/invoices`;
  const body = { price, currency, metadata };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type':'application/json', 'Authorization': `token ${BTCPAY_API_KEY}` },
    body: JSON.stringify(body)
  });
  if(!res.ok){
    const text = await res.text();
    throw new Error('BTCPay create invoice failed: ' + text);
  }
  return res.json();
}

module.exports = { createInvoice };