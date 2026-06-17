import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { amount, currency, uid, txId } = req.body;

  if (!amount || !currency || !uid || !txId) {
    return res.status(400).json({ error: 'Missing required fields: amount, currency, uid, txId' });
  }

  const apiKey = process.env.NOWPAYMENTS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'NOWPAYMENTS_API_KEY not configured' });
  }

  const baseUrl = process.env.APP_URL || 'http://localhost:3000';

  try {
    const response = await fetch('https://api.nowpayments.io/v1/invoice', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        price_amount: amount,
        price_currency: 'usd',
        pay_currency: currency.toLowerCase(),
        order_id: `${uid}_${txId}`,
        order_description: `YieldMax FX Deposit for ${uid}`,
        success_url: `${baseUrl}/dashboard/funding?success=1`,
        cancel_url: `${baseUrl}/dashboard/funding?cancel=1`,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('NOWPayments API Error:', data);
      return res.status(response.status).json({ error: data.message || 'Failed to create invoice' });
    }

    return res.status(200).json({
      invoice_url: data.invoice_url,
      invoice_id: data.id,
    });
  } catch (error: any) {
    console.error('Error calling NOWPayments:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
