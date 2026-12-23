import useOrderPayment from "../../hooks/useOrderPayment";

export default function RazorpayButton({ orderId, amount, onSuccess }) {
  const { pay, paying } = useOrderPayment(orderId, { onSuccess });

  return (
    <button
      onClick={pay}
      disabled={paying}
      className="w-full min-h-[48px] rounded-lg bg-primary py-3 text-background font-semibold hover:opacity-90 transition disabled:opacity-60"
    >
      {paying ? "Opening Payment..." : `Pay ₹${amount}`}
    </button>
  );
}
