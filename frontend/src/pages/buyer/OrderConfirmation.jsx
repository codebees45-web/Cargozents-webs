import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, Navigate } from "react-router-dom";
import DashboardLayout from "../../components/common/DashboardLayout";
import PrebookingAvailability from "../../components/common/PrebookingAvailability";

export default function OrderConfirmation() {
  const { t } = useTranslation(['dashboard', 'common']);
  const navigate = useNavigate();
  const { state } = useLocation();
  const order = state?.order;

  // This page only makes sense right after a booking succeeds — if someone
  // lands here directly (refresh, bookmarked link, back button) send them
  // to their order list instead of showing fabricated data.
  if (!order) {
    return <Navigate to="/buyer/orders" replace />;
  }

  return (
    <DashboardLayout
      title="Order Confirmation"
      subtitle="Your shipment request has been successfully submitted."
    >
      <div className="max-w-4xl mx-auto">

        <div className="rounded-xl border border-primary/10 bg-white shadow-sm">

          <div className="border-b border-primary/10 px-8 py-6">

            <div className="h-16 w-16 rounded-full bg-success/10 flex items-center justify-center">
              <svg
                className="h-8 w-8 text-success"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path
                  d="M5 13l4 4L19 7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h2 className="mt-5 text-2xl font-bold text-primary">
              Shipment Created Successfully
            </h2>

            <p className="mt-2 text-[#5B7A70]">
              Your shipment request has been submitted successfully.
              Our system is now searching for the most suitable driver.
            </p>

          </div>

          <div className="p-8">

            <div className="grid md:grid-cols-2 gap-6">

              <div>
                <p className="text-xs uppercase text-[#5B7A70]">
                  Order ID
                </p>

                <h3 className="font-semibold text-primary mt-1">
                  {order.orderId || order._id}
                </h3>
              </div>

              <div>
                <p className="text-xs uppercase text-[#5B7A70]">
                  Booking Date
                </p>

                <h3 className="font-semibold text-primary mt-1">
                  {new Date(order.createdAt).toLocaleDateString()}
                </h3>
              </div>

              <div>
                <p className="text-xs uppercase text-[#5B7A70]">
                  Pickup
                </p>

                <h3 className="font-semibold text-primary mt-1">
                  {order.pickup?.address}
                </h3>
              </div>

              <div>
                <p className="text-xs uppercase text-[#5B7A70]">
                  Delivery
                </p>

                <h3 className="font-semibold text-primary mt-1">
                  {order.delivery?.address}
                </h3>
              </div>

              <div>
                <p className="text-xs uppercase text-[#5B7A70]">
                  Shipment Status
                </p>

                <span className="inline-flex mt-2 rounded-md bg-warning/10 px-3 py-1 text-warning text-sm font-medium">
                  {order.tracking?.currentStatus || "Submitted"}
                </span>
              </div>

            </div>

            <div className="mt-8 rounded-lg border border-primary/10 bg-background p-6">

              <div className="flex justify-between">

                <span className="text-[#5B7A70]">
                  Estimated Total
                </span>

                <span className="text-2xl font-bold text-primary">
                  ₹{order.pricing?.totalAmount ?? 0}
                </span>

              </div>

            </div>

            {/* AI Pre-Booking Check for Buyer */}
            <div className="mt-6">
              <PrebookingAvailability 
                pickupCity={order.pickup?.address?.split(',').map(s => s.trim()).slice(-2, -1)[0] || 'your pickup'} 
                pickupCoordinates={
                  order.pickup?.location?.coordinates || 
                  (order.pickupLatitude && order.pickupLongitude ? [order.pickupLongitude, order.pickupLatitude] : null)
                }
                vehicleType={order.vehicle?.type}
                weight={order.goods?.weight}
              />
            </div>

            <div className="mt-8 flex flex-wrap gap-4">

              <button
                onClick={() => navigate(`/buyer/orders/${order._id}/track`)}
                className="w-full sm:w-auto min-h-[44px] rounded-lg bg-primary px-6 py-3 text-white transition hover:opacity-90"
              >
                Track Shipment
              </button>

              <button
                onClick={() => navigate("/buyer/orders")}
                className="w-full sm:w-auto min-h-[44px] rounded-lg border border-primary/20 px-6 py-3 text-primary transition hover:bg-primary/5"
              >
                View My Orders
              </button>

              <button
                onClick={() => navigate("/buyer/dashboard")}
                className="w-full sm:w-auto min-h-[44px] rounded-lg border border-primary/20 px-6 py-3 text-primary transition hover:bg-primary/5"
              >
                Back to Dashboard
              </button>

            </div>

          </div>

        </div>

      </div>
    </DashboardLayout>
  );
}