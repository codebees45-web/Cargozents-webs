import { useCallback, useState } from 'react';
import paymentService from '../services/paymentService';
import { flash } from '../utils/flash';

// Razorpay's checkout needs a literal colour; this is the brand forest green.
const CHECKOUT_THEME = '#1B4D3E';

/**
 * Opens Razorpay checkout for one order and verifies the payment on the
 * server. `paying` is true from the click until checkout opens.
 */
export default function useOrderPayment(orderId, { onSuccess } = {}) {
  const [paying, setPaying] = useState(false);

  const pay = useCallback(async () => {
    if (!window.Razorpay) {
      flash.error('Razorpay checkout failed to load. Please check your internet connection or disable ad-blockers and try again.');
      return;
    }
    try {
      setPaying(true);
      const response = await paymentService.createPayment(orderId);
      const razorpay = new window.Razorpay({
        key: response.key,
        amount: response.razorpayOrder.amount,
        currency: response.razorpayOrder.currency,
        name: 'CargoZent',
        description: 'Order Payment',
        order_id: response.razorpayOrder.id,
        handler: async (payment) => {
          try {
            await paymentService.verifyPayment({
              orderId,
              razorpay_order_id: payment.razorpay_order_id,
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_signature: payment.razorpay_signature,
            });
            flash.success('Payment verified successfully!');
            onSuccess?.();
          } catch (verifyErr) {
            flash.error(verifyErr.response?.data?.message || 'Payment verification failed. Please contact support.');
          }
        },
        modal: { ondismiss: () => flash.warning('Payment window closed before completion.') },
        theme: { color: CHECKOUT_THEME },
      });
      razorpay.on('payment.failed', (resp) => {
        flash.error(resp?.error?.description || 'Payment failed. Please try another method.');
      });
      razorpay.open();
    } catch (err) {
      flash.error(err.response?.data?.message || err.message || 'Payment failed. Please try again.');
    } finally {
      setPaying(false);
    }
  }, [orderId, onSuccess]);

  return { pay, paying };
}
