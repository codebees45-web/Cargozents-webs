import { useState } from "react";
import paymentService from "../../services/paymentService";
import { flash } from "../../utils/flash";

export default function RazorpayButton({
  orderId,
  amount,
  onSuccess,
}) {
  const [paying, setPaying] = useState(false);

  const handlePayment = async () => {
    if (!window.Razorpay) {
      flash.error("Razorpay checkout failed to load. Please check your internet connection or disable ad-blockers and try again.");
      return;
    }

    try {
      setPaying(true);
      const response = await paymentService.createPayment(orderId);

      const options = {
        key: response.key,
        amount: response.razorpayOrder.amount,
        currency: response.razorpayOrder.currency,
        name: "CargoZent",
        description: "Order Payment",
        order_id: response.razorpayOrder.id,
        handler: async function (payment) {
          try {
            await paymentService.verifyPayment({
              orderId,
              razorpay_order_id: payment.razorpay_order_id,
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_signature: payment.razorpay_signature,
            });
            flash.success("Payment verified successfully!");
            if (onSuccess) onSuccess();
          } catch (verifyErr) {
            flash.error(verifyErr.response?.data?.message || "Payment verification failed. Please contact support.");
          }
        },
        modal: {
          ondismiss: () => {
            flash.warning("Payment window closed before completion.");
          },
        },
        theme: {
          color: "#1B4D3E",
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", (resp) => {
        flash.error(resp?.error?.description || "Payment failed. Please try another method.");
      });
      razorpay.open();
    } catch (err) {
      console.error(err);
      flash.error(err.response?.data?.message || err.message || "Payment failed. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <button
      onClick={handlePayment}
      disabled={paying}
      className="w-full rounded-lg bg-primary py-3 text-white font-semibold hover:opacity-90 transition disabled:opacity-60"
    >
      {paying ? "Opening Payment..." : `Pay ₹${amount}`}
    </button>
  );
}