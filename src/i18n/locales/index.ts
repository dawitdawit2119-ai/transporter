import commonEn from "./en/common.json";
import authEn from "./en/auth.json";
import validationEn from "./en/validation.json";
import dashboardEn from "./en/dashboard.json";
import shipmentsEn from "./en/shipments.json";
import fleetEn from "./en/fleet.json";
import driversEn from "./en/drivers.json";
import organizationEn from "./en/organization.json";
import profileEn from "./en/profile.json";
import gpsEn from "./en/gps.json";
import priceQuotesEn from "./en/price_quotes.json";
import podEn from "./en/pod.json";
import commonAm from "./am/common.json";
import authAm from "./am/auth.json";
import validationAm from "./am/validation.json";
import dashboardAm from "./am/dashboard.json";
import shipmentsAm from "./am/shipments.json";
import fleetAm from "./am/fleet.json";
import driversAm from "./am/drivers.json";
import organizationAm from "./am/organization.json";
import profileAm from "./am/profile.json";
import gpsAm from "./am/gps.json";
import priceQuotesAm from "./am/price_quotes.json";
import podAm from "./am/pod.json";
import onboardingEn from "./en/onboarding.json";
import financeEn from "./en/finance.json";
import tripsEn from "./en/trips.json";
import complianceEn from "./en/compliance.json";
import claimsEn from "./en/claims.json";
import settingsEn from "./en/settings.json";
import onboardingAm from "./am/onboarding.json";
import financeAm from "./am/finance.json";
import tripsAm from "./am/trips.json";
import complianceAm from "./am/compliance.json";
import claimsAm from "./am/claims.json";
import settingsAm from "./am/settings.json";

export const resources = {
  en: {
    common: commonEn,
    auth: authEn,
    validation: validationEn,
    dashboard: dashboardEn,
    shipments: shipmentsEn,
    fleet: fleetEn,
    drivers: driversEn,
    organization: organizationEn,
    profile: profileEn,
    gps: gpsEn,
    price_quotes: priceQuotesEn,
    pod: podEn,
    onboarding: onboardingEn,
    finance: financeEn,
    trips: tripsEn,
    compliance: complianceEn,
    claims: claimsEn,
    settings: settingsEn,
  },
  am: {
    common: commonAm,
    auth: authAm,
    validation: validationAm,
    dashboard: dashboardAm,
    shipments: shipmentsAm,
    fleet: fleetAm,
    drivers: driversAm,
    organization: organizationAm,
    profile: profileAm,
    gps: gpsAm,
    price_quotes: priceQuotesAm,
    pod: podAm,
    onboarding: onboardingAm,
    finance: financeAm,
    trips: tripsAm,
    compliance: complianceAm,
    claims: claimsAm,
    settings: settingsAm,
  },
} as const;
