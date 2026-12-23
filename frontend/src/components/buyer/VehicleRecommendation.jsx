import { useMemo, useState } from "react";
import {
  Truck,
  Package,
  ShieldCheck,
  Clock3,
  IndianRupee,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { estimateFreightFare, formatDuration } from "../../utils/fareEstimate";
import BillDetails from "./BillDetails";
import useVehicleCatalog, { smallestFittingClass } from "../../hooks/useVehicleCatalog";
import Skeleton from "../ui/Skeleton";
import { ErrorState } from "../ui/ScreenStates";

// Suggests the smallest catalog truck class whose limit fits the cargo
// weight. Truck classes and limits come from the backend catalog.
export default function VehicleRecommendation({
  formData,
  distance = 0,
  duration = "",
  onSelectVehicle,
}) {
  const [showBill, setShowBill] = useState(false);
  const { vehicles, loading, error, retry } = useVehicleCatalog();

  const recommendation = useMemo(() => {
    const weight = Number(formData.weight || 0);
    const vehicle = smallestFittingClass(vehicles, weight);
    if (!vehicle) return null;

    const fare = estimateFreightFare({
      distance: Math.max(distance, 1),
      vehicleType: vehicle.name,
      weight,
      goodsCategory: formData.goodsCategory,
      fragile: formData.fragile,
      hazardous: formData.hazardous,
      refrigerated: formData.refrigerated,
      insurance: formData.insurance,
      deliveryType: formData.deliveryType,
    });

    return { vehicle, fare, estimatedPrice: fare.total };
  }, [formData, distance, vehicles]);

  if (loading) {
    return (
      <div className="rounded-xl border border-primary/10 bg-background p-6" role="status" aria-live="polite">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="mt-6 h-32 w-full" />
      </div>
    );
  }

  if (error) return <ErrorState onRetry={retry} />;

  if (!recommendation) {
    const largest = vehicles.reduce((m, v) => Math.max(m, v.maxWeightKg), 0);
    return (
      <div role="alert" className="rounded-xl border border-danger/30 bg-background p-6 text-sm text-primary">
        No truck class carries {Number(formData.weight || 0).toLocaleString("en-IN")} kg. The largest takes{" "}
        {largest.toLocaleString("en-IN")} kg. Split the load into smaller bookings.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-primary/10 shadow-sm p-6">

      <div className="flex items-center justify-between">

        <div>

          <h2 className="text-xl font-semibold text-primary">
            Suggested truck
          </h2>

          <p className="text-sm text-muted mt-1">
            The smallest truck class that fits your cargo weight.
          </p>

        </div>

        <div className="rounded-full bg-success/10 px-4 py-2 text-success text-sm font-semibold">
          Recommended
        </div>

      </div>

      <div className="mt-8">

        <div className="rounded-xl border border-primary/10 p-6">

          <div className="flex items-center gap-4">

            <div className="rounded-full bg-primary/10 p-4">

              <Truck
                className="text-primary"
                size={30}
              />

            </div>

            <div>

              <h3 className="text-xl font-semibold text-primary">
                {recommendation.vehicle.name}
              </h3>


            </div>

          </div>

          <div className="grid md:grid-cols-2 gap-5 mt-8">

            <InfoCard
              icon={<Package size={18} />}
              title="Capacity"
              value={`Up to ${recommendation.vehicle.maxWeightKg.toLocaleString("en-IN")} kg`}
            />

            <InfoCard
              icon={<Clock3 size={18} />}
              title="Estimated Travel Time"
              value={formatDuration(duration)}
            />

            <InfoCard
              icon={<IndianRupee size={18} />}
              title="Estimated Cost"
              value={`₹ ${Number(recommendation.estimatedPrice || 0).toLocaleString("en-IN")}`}
            />

            <InfoCard
              icon={<ShieldCheck size={18} />}
              title="Insurance"
              value={formData.insurance || "None"}
            />

          </div>

          {/* Swiggy / Zomato-style expandable Bill Details */}
          <div className="mt-5 rounded-lg border border-primary/10 bg-background overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBill((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-primary hover:bg-primary/5 transition"
            >
              <span>How is ₹{Number(recommendation.estimatedPrice || 0).toLocaleString("en-IN")} calculated?</span>
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                {showBill ? "Hide bill" : "View bill"}
                {showBill ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </span>
            </button>
            {showBill && (
              <div className="border-t border-primary/10 px-4 py-3">
                <BillDetails pricing={recommendation.fare} compact />
              </div>
            )}
          </div>

          <button
            onClick={() =>
              onSelectVehicle(recommendation.vehicle)
            }
            className="mt-8 w-full rounded-lg bg-primary py-3 text-white font-medium hover:opacity-90 transition"
          >
            Select This Vehicle
          </button>

        </div>

      </div>

    </div>
  );
}

function InfoCard({
  icon,
  title,
  value,
}) {
  return (
    <div className="rounded-lg border border-primary/10 p-4">

      <div className="flex items-center gap-3">

        <div className="text-primary">
          {icon}
        </div>

        <div>

          <p className="text-xs text-muted">
            {title}
          </p>

          <h4 className="font-semibold text-primary">
            {value}
          </h4>

        </div>

      </div>

    </div>
  );
}
