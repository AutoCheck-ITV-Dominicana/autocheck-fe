import "server-only";
import { vehicleYearBounds } from "./validation";

export function configuredVehicleYears() {
  return vehicleYearBounds(process.env.AUTOCHECK_VEHICLE_MIN_YEAR, process.env.AUTOCHECK_VEHICLE_YEAR_OFFSET);
}
