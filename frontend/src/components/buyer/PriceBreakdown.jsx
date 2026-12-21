import { useMemo } from "react";
import { ReceiptIndianRupee } from "lucide-react";
import { estimateFreightFare } from "../../utils/fareEstimate";

export default function PriceBreakdown({
  distance = 0,
  selectedVehicle,
  weight = 0,
  goodsCategory = "",
  fragile = false,
  hazardous = false,
  refrigerated = false,
  deliveryType = "Standard",
  insurance = "Standard",
  couponDiscount = 0,
  onContinue,
}) {
  const pricing = useMemo(
    () =>
      estimateFreightFare({
        distance,
        vehicleType: selectedVehicle?.name || "Mini Truck",
        weight,
        goodsCategory,
        fragile,
        hazardous,
        refrigerated,
        deliveryType,
        insurance,
        couponDiscount,
      }),
    [distance, selectedVehicle, weight, goodsCategory, fragile, hazardous, refrigerated, deliveryType, insurance, couponDiscount]
  );

  const Row = ({ label, value }) => (
    <div className="flex justify-between items-center py-2">

      <span className="text-[#5B7A70]">
        {label}
      </span>

      <span className="font-medium">
        ₹ {value}
      </span>

    </div>
  );

  return (
    <div className="bg-white rounded-xl border border-primary/10 shadow-sm p-6">

      <div className="flex items-center gap-3">

        <ReceiptIndianRupee
          className="text-primary"
          size={24}
        />

        <div>

          <h2 className="font-semibold text-xl text-primary">
            Price Breakdown
          </h2>

          <p className="text-sm text-[#5B7A70]">
            Estimated logistics charges
          </p>

        </div>

      </div>

      <div className="mt-8 space-y-1">

        <Row label="Base Fare" value={pricing.baseFare} />
        <Row label="Distance Charge" value={pricing.distanceCharge} />
        {pricing.weightCharge > 0 && (
          <Row label="Weight Charge" value={pricing.weightCharge} />
        )}
        {pricing.categoryCharge > 0 && (
          <Row label={`Product Handling (${goodsCategory || "Cargo"})`} value={pricing.categoryCharge} />
        )}
        {pricing.handlingCharge > 0 && (
          <Row label="Special Handling" value={pricing.handlingCharge} />
        )}
        <Row label="Fuel Surcharge (10%)" value={pricing.fuelSurcharge} />
        <Row label="Estimated Toll Charges" value={pricing.tollCharge} />
        {pricing.expressCharge > 0 && (
          <Row label={`${deliveryType} Delivery`} value={pricing.expressCharge} />
        )}
        <Row label="Insurance" value={pricing.insuranceCharge} />
        <Row label="GST (5% GTA)" value={pricing.gst} />

        {couponDiscount > 0 && (

          <div className="flex justify-between py-2 text-success">

            <span>Coupon Discount</span>

            <span>
              - ₹ {couponDiscount}
            </span>

          </div>

        )}

      </div>

      <hr className="my-5 border-primary/10" />

      <div className="flex justify-between items-center">

        <h3 className="text-lg font-semibold text-primary">
          Total Amount
        </h3>

        <h3 className="text-2xl font-bold text-primary">
          ₹ {pricing.total}
        </h3>

      </div>

      {onContinue && (
        <div className="mt-6">

          <button
            type="button"
            onClick={onContinue}
            className="w-full rounded-lg bg-primary py-3 text-white font-semibold hover:opacity-90 transition"
          >
            Continue Booking
          </button>

        </div>
      )}

    </div>
  );
}