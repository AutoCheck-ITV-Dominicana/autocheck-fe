CREATE TABLE IF NOT EXISTS autocheck."VehiclePhoto" (
  "VehicleId" uuid PRIMARY KEY REFERENCES autocheck."Vehicle"("Id") ON DELETE CASCADE,
  "DataUrl" text NOT NULL,
  "UpdatedAt" timestamptz NOT NULL DEFAULT now()
);
