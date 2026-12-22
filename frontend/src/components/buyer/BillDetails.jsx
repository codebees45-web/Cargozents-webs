import { formatDistance } from "../../utils/fareEstimate";

/**
 * Swiggy / Zomato-style itemized Bill Details breakdown using the existing
 * Cargozents theme colors so users clearly see how every rupee is calculated.
 */
export default function BillDetails({ pricing, compact = false }) {
  if (!pricing) return null;

  const meta = pricing.meta || {};
  const rowCls = `flex items-center justify-between gap-3 ${
    compact ? "py-1.5 text-xs" : "py-2 text-sm"
  }`;

  const rows = [
    {
      label: "Base fare",
      sub: "Vehicle dispatch & pickup",
      value: pricing.baseFare,
    },
    {
      label: "Distance charge",
      sub:
        meta.distance > 0 && meta.perKm
          ? `${formatDistance(meta.distance)} × ₹${meta.perKm}/km`
          : null,
      value: pricing.distanceCharge,
    },
    pricing.weightCharge > 0
      ? {
          label: "Weight charge",
          sub: meta.weight > 0 ? `${meta.weight} kg (₹150 / 500 kg)` : null,
          value: pricing.weightCharge,
        }
      : null,
    pricing.categoryCharge > 0
      ? {
          label: "Product handling",
          sub: meta.goodsCategory || "Cargo category",
          value: pricing.categoryCharge,
        }
      : null,
    pricing.handlingCharge > 0
      ? {
          label: "Special handling",
          sub: "Fragile / Cold / Hazardous",
          value: pricing.handlingCharge,
        }
      : null,
    {
      label: "Fuel surcharge",
      sub: "10% of distance charge",
      value: pricing.fuelSurcharge,
    },
    pricing.tollCharge > 0
      ? {
          label: "Estimated highway toll",
          sub: "Applied on trips above 25 km",
          value: pricing.tollCharge,
        }
      : null,
    pricing.expressCharge > 0
      ? {
          label: `${meta.deliveryType || "Priority"} delivery`,
          sub: "Priority dispatch fee",
          value: pricing.expressCharge,
        }
      : null,
    pricing.insuranceCharge > 0
      ? {
          label: "Transit insurance",
          sub: "Protects goods in transit",
          value: pricing.insuranceCharge,
        }
      : null,
    {
      label: "GST (5% GTA)",
      sub: "Road freight tax",
      value: pricing.gst,
    },
  ].filter(Boolean);

  return (
    <div className={compact ? "space-y-0.5" : "space-y-1"}>
      {rows.map((row) => (
        <div key={row.label} className={rowCls}>
          <div className="min-w-0">
            <p className="text-primary/90 leading-tight">{row.label}</p>
            {row.sub && (
              <p className="text-[11px] text-[#5B7A70] leading-tight mt-0.5">
                {row.sub}
              </p>
            )}
          </div>
          <span className="shrink-0 font-medium text-primary tabular-nums">
            ₹{Number(row.value || 0).toLocaleString("en-IN")}
          </span>
        </div>
      ))}

      {meta.couponDiscount > 0 && (
        <div className={rowCls}>
          <span className="text-success font-medium">Coupon discount</span>
          <span className="shrink-0 font-semibold text-success tabular-nums">
            − ₹{Number(meta.couponDiscount).toLocaleString("en-IN")}
          </span>
        </div>
      )}

      <div className="my-2 border-t border-dashed border-primary/20" />

      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          <p className={`font-semibold text-primary ${compact ? "text-xs" : "text-sm"}`}>
            Total payable
          </p>
          <p className="text-[11px] text-[#5B7A70]">Incl. tolls, insurance & GST</p>
        </div>
        <span className={`font-bold text-primary tabular-nums ${compact ? "text-base" : "text-xl"}`}>
          ₹{Number(pricing.total || 0).toLocaleString("en-IN")}
        </span>
      </div>
    </div>
  );
}
