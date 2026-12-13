import React from "react";

const steps = [
  {
    id: 1,
    title: "Pickup",
    description: "Pickup & Delivery",
  },
  {
    id: 2,
    title: "Cargo",
    description: "Goods Information",
  },
  {
    id: 3,
    title: "Vehicle",
    description: "Vehicle Selection",
  },
  {
    id: 4,
    title: "Documents",
    description: "Upload Documents",
  },
  {
    id: 5,
    title: "Review",
    description: "Price & Review",
  },
];

export default function BookingStepper({
  currentStep = 1,
}) {
  return (
    <div className="bg-white rounded-xl border border-primary/10 shadow-sm p-3 sm:p-6">

      <div className="flex items-start sm:items-center justify-between gap-1">

        {steps.map((step, index) => {

          const completed = currentStep > step.id;
          const active = currentStep === step.id;

          return (
            <React.Fragment key={step.id}>

              <div className="flex flex-col items-center flex-1 min-w-0">

                <div
                  className={`flex h-9 w-9 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 text-xs sm:text-sm font-bold transition-all
                  ${
                    completed
                      ? "bg-primary border-primary text-white"
                      : active
                      ? "border-primary text-primary bg-primary/10"
                      : "border-gray-300 text-gray-400"
                  }`}
                >
                  {completed ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4 sm:h-5 sm:w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  ) : (
                    step.id
                  )}
                </div>

                <h3
                  className={`mt-2 sm:mt-3 text-[11px] sm:text-sm font-semibold text-center leading-tight ${
                    active || completed
                      ? "text-primary"
                      : "text-gray-400"
                  }`}
                >
                  {step.title}
                </h3>

                <p className="hidden sm:block mt-1 text-xs text-[#5B7A70] text-center">
                  {step.description}
                </p>

              </div>

              {index !== steps.length - 1 && (

                <div
                  className={`flex-1 h-1 rounded-full mx-1 sm:mx-4 mt-4 sm:mt-0
                  ${
                    completed
                      ? "bg-primary"
                      : "bg-gray-200"
                  }`}
                />

              )}

            </React.Fragment>
          );
        })}

      </div>

    </div>
  );
}