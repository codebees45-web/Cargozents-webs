import { useMemo, useState } from "react";
import {
  MapPin,
  Truck,
  Package,
  Weight,
  Clock3,
  IndianRupee,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { estimateFreightFare, formatDistance, formatDuration } from "../../utils/fareEstimate";
import BillDetails from "./BillDetails";

export default function ShipmentSummary({
  formData,
  selectedVehicle,
  estimatedPrice = 0,
  distance = 0,
  eta = "--",
}) {
  const [showBill, setShowBill] = useState(false);

  const fare = useMemo(
    () =>
      selectedVehicle && distance > 0
        ? estimateFreightFare({
            distance,
            vehicleType: selectedVehicle.name,
            weight: Number(formData.weight || 0),
            goodsCategory: formData.goodsCategory,
            fragile: formData.fragile,
            hazardous: formData.hazardous,
            refrigerated: formData.refrigerated,
            deliveryType: formData.deliveryType,
            insurance: formData.insurance,
            couponDiscount: Number(formData.couponDiscount || 0),
          })
        : null,
    [selectedVehicle, distance, formData]
  );

  const displayPrice = estimatedPrice || fare?.total || 0;

  return (
    <div className="sticky top-6 rounded-xl border border-primary/10 bg-white shadow-sm">

      {/* Header */}

      <div className="border-b border-primary/10 p-6">

        <h2 className="text-xl font-semibold text-primary">
          Shipment Summary
        </h2>

        <p className="mt-1 text-sm text-[#5B7A70]">
          Review your shipment details before continuing.
        </p>

      </div>

      {/* Body */}

      <div className="space-y-6 p-6">

        {/* Pickup */}

        <Section
          icon={<MapPin size={18} />}
          title="Pickup"
          value={
            formData.pickupAddress ||
            "Not selected"
          }
        />

        {/* Delivery */}

        <Section
          icon={<MapPin size={18} />}
          title="Delivery"
          value={
            formData.deliveryAddress ||
            "Not selected"
          }
        />

        {/* Vehicle */}

        <Section
          icon={<Truck size={18} />}
          title="Vehicle"
          value={
            selectedVehicle?.name ||
            "Not selected"
          }
        />

        {/* Goods */}

        <Section
          icon={<Package size={18} />}
          title="Goods"
          value={
            formData.goodsName ||
            "Not entered"
          }
        />

        {/* Weight */}

        <Section
          icon={<Weight size={18} />}
          title="Weight"
          value={
            formData.weight
              ? `${formData.weight} KG`
              : "--"
          }
        />

        {/* Distance */}

        <Section
          icon={<MapPin size={18} />}
          title="Distance"
          value={formatDistance(distance)}
        />

        {/* ETA */}

        <Section
          icon={<Clock3 size={18} />}
          title="Estimated Travel Time"
          value={formatDuration(eta)}
        />

        {/* Insurance */}

        <Section
          icon={<ShieldCheck size={18} />}
          title="Insurance"
          value={
            formData.insurance ||
            "Standard"
          }
        />

      </div>

      {/* Footer */}

      <div className="border-t border-primary/10 p-6">

        <div className="flex items-center justify-between">

          <div className="flex items-center gap-2">

            <IndianRupee
              size={20}
              className="text-primary"
            />

            <div>
              <span className="font-medium text-primary block leading-tight">
                Estimated Cost
              </span>
              {fare && (
                <button
                  type="button"
                  onClick={() => setShowBill((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#5B7A70] hover:text-primary transition"
                >
                  {showBill ? "Hide bill details" : "View bill details"}
                  {showBill ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              )}
            </div>

          </div>

          <span className="text-2xl font-bold text-primary tabular-nums">
            ₹ {Number(displayPrice).toLocaleString("en-IN")}
          </span>

        </div>

        {showBill && fare && (
          <div className="mt-4 rounded-lg border border-primary/10 bg-background p-3">
            <BillDetails pricing={fare} compact />
          </div>
        )}

        <button
          className="mt-6 w-full rounded-lg bg-primary py-3 font-semibold text-white transition hover:opacity-90"
        >
          Continue
        </button>

      </div>

    </div>
  );
}

function Section({
  icon,
  title,
  value,
}) {
  return (
    <div className="flex items-start gap-3">

      <div className="mt-1 text-primary">
        {icon}
      </div>

      <div className="flex-1">

        <p className="text-xs uppercase tracking-wide text-[#5B7A70]">
          {title}
        </p>

        <p className="mt-1 font-medium text-primary break-words">
          {value}
        </p>

      </div>

    </div>
  );
}