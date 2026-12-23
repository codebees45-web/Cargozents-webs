import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/common/DashboardLayout";

import BookingStepper from "../../components/buyer/BookingStepper";
import PickupDeliveryCard from "../../components/buyer/PickupDeliveryCard";
import GoodsInformation from "../../components/buyer/GoodsInformation";
import VehicleRecommendation from "../../components/buyer/VehicleRecommendation";
import PriceBreakdown from "../../components/buyer/PriceBreakdown";
import ShipmentSummary from "../../components/buyer/ShipmentSummary";
import UploadDocuments from "../../components/buyer/UploadDocuments";
import ShipmentOptions from "../../components/buyer/ShipmentOptions";
import DeliveryContact from "../../components/buyer/DeliveryContact";
import ReviewBooking from "../../components/buyer/ReviewBooking";
import orderService from "../../services/orderService";
import pricingService from "../../services/pricingService";
import mapsService from "../../services/mapsService";
import AIRouteVisualizer from "../../components/buyer/AIRouteVisualizer";
import AIPricePredictor from "../../components/common/AIPricePredictor";
import { flash } from "../../utils/flash";
import { useTranslation } from "react-i18next";
import { isPincode } from "../../utils/addressParts";


export default function BookShipment() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const TOTAL_STEPS = 5;
  const [distance, setDistance] = useState(0);
  
  const [duration, setDuration] = useState("");

  const [loadingDistance, setLoadingDistance] = useState(false);

  const [estimatedPrice, setEstimatedPrice] = useState(0);

  const [loading, setLoading] = useState(false);

  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [whereErrors, setWhereErrors] = useState({});
  const { t } = useTranslation("common");

  const [formData, setFormData] = useState({
    deliveryType: "Standard",
    pickupSchedule: "",
    notes: "",

    receiverName: "",
    receiverPhone: "",
    pickupAddress: "",
    deliveryAddress: "",

    pickupLatitude: "",
    pickupLongitude: "",
    pickupCity: "",
    pickupState: "",
    pickupPincode: "",
    deliveryCity: "",
    deliveryState: "",
    deliveryPincode: "",

    deliveryLatitude: "",
    deliveryLongitude: "",
    deliveryLandmark: "",

    goodsName: "",
    goodsCategory: "",

    quantity: "",

    weight: "",

    length: "",
    width: "",
    height: "",
    isBulkMaterial: false,

    fragile: false,
    hazardous: false,
    refrigerated: false,
    stackable: false,

    insurance: "Standard",

    documents: [],
  });

  const submitBooking = async () => {
        // The server computes the real fare, but don't let the buyer book
        // without having seen a price.
        if (!(estimatedPrice > 0)) {
          flash.error("We couldn't calculate a price yet. Check the pickup, delivery, vehicle and weight, then try again.");
          return;
        }

        try {
          setLoading(true);

          const payload = {
            pickup: {
              address: formData.pickupAddress,
              city: formData.pickupCity.trim(),
              state: formData.pickupState.trim(),
              pincode: formData.pickupPincode.trim(),
              ...(formData.pickupLatitude !== "" ? { latitude: Number(formData.pickupLatitude) } : {}),
              ...(formData.pickupLongitude !== "" ? { longitude: Number(formData.pickupLongitude) } : {}),
            },

            delivery: {
              address: formData.deliveryLandmark
                ? `${formData.deliveryAddress} (Landmark: ${formData.deliveryLandmark})`
                : formData.deliveryAddress,
              city: formData.deliveryCity.trim(),
              state: formData.deliveryState.trim(),
              pincode: formData.deliveryPincode.trim(),
              contactName: formData.receiverName,
              contactPhone: formData.receiverPhone,
              ...(formData.deliveryLatitude !== "" ? { latitude: Number(formData.deliveryLatitude) } : {}),
              ...(formData.deliveryLongitude !== "" ? { longitude: Number(formData.deliveryLongitude) } : {}),
            },

            goods: {
              name: formData.goodsName,
              category: formData.goodsCategory,
              quantity: Number(formData.quantity),
              weight: Number(formData.weight),

              dimensions: {
                length: Number(formData.length) || 0,
                width: Number(formData.width) || 0,
                height: Number(formData.height) || 0,
              },

              fragile: formData.fragile,
              hazardous: formData.hazardous,
              refrigerated: formData.refrigerated,
              stackable: formData.stackable,

              notes: formData.notes,
            },

            shipment: {
              deliveryType: formData.deliveryType,
              // datetime-local has no timezone; send the moment the customer meant.
              ...(formData.pickupSchedule
                ? { pickupSchedule: new Date(formData.pickupSchedule).toISOString() }
                : {}),
            },

            vehicle: {
              name: selectedVehicle?.name,
            },

            insurance: formData.insurance,

            // Road distance hint only; the server prices the order itself.
            ...(Number(distance) > 0 ? { distanceKm: Number(distance) } : {}),

            documents: formData.documents,
          };

          const response = await orderService.createOrder(payload);

          navigate("/buyer/order-confirmation", { state: { order: response.order } });

        } catch (err) {

          console.error(err);

          const firstErr = err.response?.data?.errors?.[0];
          const detail = firstErr
            ? `${firstErr.path?.join(".") || "Field"}: ${firstErr.message}`
            : null;
          flash.error(
            detail || err.response?.data?.message || "Booking failed. Please check all required fields."
          );

        } finally {

          setLoading(false);

        }
      };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
      ...(name === "goodsCategory" && value === "Construction Materials"
        ? { isBulkMaterial: true, length: "0", width: "0", height: "0" }
        : {}),
      ...(name === "isBulkMaterial" && checked
        ? { length: "0", width: "0", height: "0" }
        : {}),
    }));
  };

  const calculatePrice = async () => {
    if (!selectedVehicle) return;

    try {
      const pricing = await pricingService.calculatePrice({
        distance,
        vehicleType: selectedVehicle.name,
        weight: Number(formData.weight),
        goodsCategory: formData.goodsCategory,
        fragile: formData.fragile,
        hazardous: formData.hazardous,
        refrigerated: formData.refrigerated,
        insurance: formData.insurance,
        deliveryType: formData.deliveryType,
      });

      setEstimatedPrice(pricing?.pricing?.total ?? pricing?.total ?? 0);
    } catch (err) {
      console.error("Price calculation failed:", err);
      setEstimatedPrice(0);
    }
  };

  const calculateDistance = async () => {
      if (
        !formData.pickupLatitude ||
        !formData.pickupLongitude ||
        !formData.deliveryLatitude ||
        !formData.deliveryLongitude
      ) {
        return;
      }

      try {
        setLoadingDistance(true);

        const result =
          await mapsService.calculateDistance(
            formData.pickupLatitude,
            formData.pickupLongitude,
            formData.deliveryLatitude,
            formData.deliveryLongitude
          );

        setDistance(result.distance);

        setDuration(result.duration);

      } catch (err) {
        console.error("Distance calculation failed", err);
      } finally {
        setLoadingDistance(false);
      }
    };

    useEffect(() => {
      calculateDistance();
    }, [
      formData.pickupLatitude,
      formData.pickupLongitude,
      formData.deliveryLatitude,
      formData.deliveryLongitude,
    ]);

  useEffect(() => {
    calculatePrice();
  }, [
    selectedVehicle,
    distance,
    formData.weight,
    formData.goodsCategory,
    formData.fragile,
    formData.hazardous,
    formData.refrigerated,
    formData.insurance,
    formData.deliveryType,
  ]);

  const swapLocations = () => {
    setFormData((prev) => ({
      ...prev,
      pickupAddress: prev.deliveryAddress,
      deliveryAddress: prev.pickupAddress,
      pickupLatitude: prev.deliveryLatitude,
      pickupLongitude: prev.deliveryLongitude,
      deliveryLatitude: prev.pickupLatitude,
      deliveryLongitude: prev.pickupLongitude,
      pickupCity: prev.deliveryCity,
      pickupState: prev.deliveryState,
      pickupPincode: prev.deliveryPincode,
      deliveryCity: prev.pickupCity,
      deliveryState: prev.pickupState,
      deliveryPincode: prev.pickupPincode,
    }));
  };

  // Step 1 needs both points with city, state and a 6-digit pincode.
  const validateWhere = () => {
    const e = {};
    if (formData.pickupLatitude === "" || !formData.pickupAddress) e.pickupAddress = t("form.pickupRequired");
    if (formData.deliveryLatitude === "" || !formData.deliveryAddress) e.deliveryAddress = t("form.deliveryRequired");
    for (const p of ["pickup", "delivery"]) {
      if (!formData[`${p}City`]?.trim()) e[`${p}City`] = t("form.cityRequired");
      if (!formData[`${p}State`]?.trim()) e[`${p}State`] = t("form.stateRequired");
      if (!isPincode(formData[`${p}Pincode`])) e[`${p}Pincode`] = t("form.pincodeInvalid");
    }
    setWhereErrors(e);
    return Object.keys(e).length === 0;
  };

  const nextStep = () => {
    if (step === 1 && !validateWhere()) {
      const first = document.querySelector('[aria-invalid="true"]');
      first?.focus();
      return;
    }
    if (step < TOTAL_STEPS){
      setStep((prev) => prev + 1);
    }
  };

  const previousStep = () => {
    if (step > 1) {
      setStep((prev) => prev - 1);
    }
  };

  return (
    <DashboardLayout
      title="Book Shipment"
      subtitle="Create a new logistics booking."
    >
      <div className="space-y-8">

        <BookingStepper
          currentStep={step}
        />

        <div className="grid lg:grid-cols-3 gap-8">

          {/* Left Side */}

          <div className="lg:col-span-2 space-y-8">

            {step === 1 && (

              <PickupDeliveryCard
                  formData={formData}
                  handleChange={handleChange}
                  swapLocations={swapLocations}
                  onPickupSelect={(location) => {
                    setFormData((prev) => ({
                      ...prev,
                      pickupAddress: location.address,
                      pickupLatitude: location.latitude,
                      pickupLongitude: location.longitude,
                      ...(location.city !== undefined
                        ? { pickupCity: location.city || "", pickupState: location.state || "", pickupPincode: location.pincode || "" }
                        : {}),
                    }));
                  }}
                  onDeliverySelect={(location) => {
                    setFormData((prev) => ({
                      ...prev,
                      deliveryAddress: location.address,
                      deliveryLatitude: location.latitude,
                      deliveryLongitude: location.longitude,
                      ...(location.city !== undefined
                        ? { deliveryCity: location.city || "", deliveryState: location.state || "", deliveryPincode: location.pincode || "" }
                        : {}),
                    }));
                  }}
                  distance={distance}
                  duration={duration}
                  loadingDistance={loadingDistance}
                  errors={whereErrors}
                />

            )}

            {step === 2 && (
              <>
                <GoodsInformation
                  formData={formData}
                  handleChange={handleChange}
                />

                <ShipmentOptions
                  formData={formData}
                  handleChange={handleChange}
                />

                <DeliveryContact
                  formData={formData}
                  handleChange={handleChange}
                />
              </>
            )}

            {step === 3 && (

              <VehicleRecommendation
                formData={formData}
                distance={distance}
                duration={duration}
                onSelectVehicle={
                  setSelectedVehicle
                }
              />

            )}

            {step === 4 && (

              <UploadDocuments
                formData={formData}
                setFormData={setFormData}
              />

            )}
            {step === 5 && (
              <ReviewBooking
                formData={formData}
                selectedVehicle={selectedVehicle}
                estimatedPrice={estimatedPrice}
                distance={distance}
                duration={duration}
                onConfirm={submitBooking}
                loading={loading}
              />
            )}

            {step < TOTAL_STEPS && (
              <div className="sticky bottom-16 sm:static z-20 flex justify-between gap-3 bg-background/95 backdrop-blur-sm py-3 sm:py-0 sm:bg-transparent">

                <button
                  disabled={step === 1}
                  onClick={previousStep}
                  className="min-h-[44px] rounded-lg border border-primary/20 bg-white dark:bg-secondary px-5 sm:px-6 py-3 text-sm font-medium disabled:opacity-50"
                >
                  Previous
                </button>

                <button
                  onClick={nextStep}
                  className="min-h-[44px] flex-1 sm:flex-initial rounded-lg bg-primary px-6 sm:px-8 py-3 text-sm font-medium text-white disabled:opacity-50"
                >
                  {step === 4 ? "Review Booking" : "Next"}
                </button>

              </div>
            )}

            {step === TOTAL_STEPS && (
              <div className="flex justify-start">

                <button
                  disabled={loading}
                  onClick={previousStep}
                  className="min-h-[44px] rounded-lg border border-primary/20 px-6 py-3 disabled:opacity-50"
                >
                  Previous
                </button>

              </div>
            )}

          </div>

          {/* Right Side */}

          <div className="lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] space-y-6 sm:space-y-8 lg:overflow-y-auto pb-4">

            <ShipmentSummary
              formData={formData}
              selectedVehicle={
                selectedVehicle
              }
              distance={distance}
              eta={duration || ""}
              estimatedPrice={estimatedPrice}
            />
            {formData.pickupLatitude &&
                formData.deliveryLatitude && (
                  <AIRouteVisualizer
                    pickup={{
                      lat: Number(formData.pickupLatitude),
                      lng: Number(formData.pickupLongitude),
                    }}
                    delivery={{
                      lat: Number(formData.deliveryLatitude),
                      lng: Number(formData.deliveryLongitude),
                    }}
                    distance={distance}
                  />
              )}

            <PriceBreakdown
              distance={distance}
              selectedVehicle={selectedVehicle}
              weight={Number(formData.weight)}
              goodsCategory={formData.goodsCategory}
              fragile={formData.fragile}
              hazardous={formData.hazardous}
              refrigerated={formData.refrigerated}
              deliveryType={formData.deliveryType}
              insurance={formData.insurance}
              onContinue={step < TOTAL_STEPS ? nextStep : undefined}
            />
            {selectedVehicle &&
              formData.pickupLatitude &&
              formData.deliveryLatitude && (
                <AIPricePredictor
                  pickupCoordinates={[Number(formData.pickupLongitude), Number(formData.pickupLatitude)]}
                  dropCoordinates={[Number(formData.deliveryLongitude), Number(formData.deliveryLatitude)]}
                  weight={Number(formData.weight)}
                  vehicleType={selectedVehicle.vehicleType}
                  insuranceOpted={formData.insurance !== "None"}
                  isBackhaulMatch={false}
                />
              )}

          </div>

        </div>

      </div>
    </DashboardLayout>
  );
}