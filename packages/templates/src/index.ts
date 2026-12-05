import type { Template } from '@munshi/core';

import billsBroadband from './data/bills.broadband.json';
import billsCreditCard from './data/bills.credit_card.json';
import billsElectricity from './data/bills.electricity.json';
import billsEmi from './data/bills.emi.json';
import billsFreeTrial from './data/bills.free_trial.json';
import billsInsurancePremium from './data/bills.insurance_premium.json';
import billsMobilePostpaid from './data/bills.mobile_postpaid.json';
import billsOttSubscription from './data/bills.ott_subscription.json';
import billsPropertyTax from './data/bills.property_tax.json';
import billsRent from './data/bills.rent.json';
import billsSip from './data/bills.sip.json';
import billsSocietyMaintenance from './data/bills.society_maintenance.json';
import datesAlarm from './data/dates.alarm.json';
import datesAnniversary from './data/dates.anniversary.json';
import datesBirthday from './data/dates.birthday.json';
import datesCountdown from './data/dates.countdown.json';
import datesExam from './data/dates.exam.json';
import datesReminder from './data/dates.reminder.json';
import datesTravel from './data/dates.travel.json';
import documentsDrivingLicence from './data/documents.driving_licence.json';
import documentsHealthInsurance from './data/documents.health_insurance.json';
import documentsLicenceRenewal from './data/documents.licence_renewal.json';
import documentsPanAadhaar from './data/documents.pan_aadhaar.json';
import documentsPassport from './data/documents.passport.json';
import documentsVehicleRc from './data/documents.vehicle_rc.json';
import documentsVisa from './data/documents.visa.json';
import homeAcService from './data/home.ac_service.json';
import homeChimneyCleaning from './data/home.chimney_cleaning.json';
import homeGasCylinder from './data/home.gas_cylinder.json';
import homePestControl from './data/home.pest_control.json';
import homeWaterPurifier from './data/home.water_purifier.json';
import homeHelpCook from './data/home_help.cook.json';
import homeHelpDriver from './data/home_help.driver.json';
import homeHelpMaid from './data/home_help.maid.json';
import homeHelpMilk from './data/home_help.milk.json';
import homeHelpNanny from './data/home_help.nanny.json';
import homeHelpNewspaper from './data/home_help.newspaper.json';
import homeHelpWaterCan from './data/home_help.water_can.json';
import lentMoneyBorrowed from './data/lent.money_borrowed.json';
import lentMoneyLent from './data/lent.money_lent.json';
import taxAdvanceTax from './data/tax.advance_tax.json';
import taxFdMaturity from './data/tax.fd_maturity.json';
import taxInvestmentProof from './data/tax.investment_proof.json';
import taxItrDue from './data/tax.itr_due.json';

import vehicleFastag from './data/vehicle.fastag.json';
import vehicleInsurance from './data/vehicle.insurance.json';
import vehiclePuc from './data/vehicle.puc.json';
import vehicleService from './data/vehicle.service.json';
import healthMedicine from './data/health.medicine.json';
import healthRefill from './data/health.refill.json';
import healthDoctorVisit from './data/health.doctor_visit.json';
import healthVaccination from './data/health.vaccination.json';
import healthCheckup from './data/health.checkup.json';
import healthPetVaccine from './data/health.pet_vaccine.json';
import homeWarranty from './data/home.warranty.json';
import billsMembership from './data/bills.membership.json';
import billsSchoolFees from './data/bills.school_fees.json';
import datesRepeat from './data/dates.repeat.json';
import billsOther from './data/bills.other.json';
import billsRentReceived from './data/bills.rent_received.json';
import billsRecurringDeposit from './data/bills.recurring_deposit.json';
import taxGstReturn from './data/tax.gst_return.json';
import taxPpfDeposit from './data/tax.ppf_deposit.json';
import documentsLifeCertificate from './data/documents.life_certificate.json';
import datesFestival from './data/dates.festival.json';
import packsJson from './packs.json';
import { packSchema, templateSchema, type Pack } from './schema';

export { packSchema, templateSchema, type Pack } from './schema';
export { checkTemplate } from './check';

// Parsed once at load so a malformed bundled template fails loudly in tests, not on a user's phone.
export const templates: readonly Template[] = [
  healthMedicine,
  healthRefill,
  healthDoctorVisit,
  healthVaccination,
  healthCheckup,
  healthPetVaccine,
  homeWarranty,
  billsMembership,
  billsSchoolFees,
  datesAlarm,
  datesReminder,
  datesRepeat,
  billsOther,
  billsRentReceived,
  billsRecurringDeposit,
  taxGstReturn,
  taxPpfDeposit,
  documentsLifeCertificate,
  datesFestival,
  datesBirthday,
  datesCountdown,
  datesAnniversary,
  datesExam,
  datesTravel,
  billsCreditCard,
  billsRent,
  billsEmi,
  billsSip,
  billsInsurancePremium,
  billsElectricity,
  billsBroadband,
  billsMobilePostpaid,
  billsOttSubscription,
  billsFreeTrial,
  billsPropertyTax,
  billsSocietyMaintenance,
  documentsPassport,
  documentsDrivingLicence,
  documentsVehicleRc,
  documentsVisa,
  documentsPanAadhaar,
  documentsHealthInsurance,
  documentsLicenceRenewal,
  vehiclePuc,
  vehicleInsurance,
  vehicleService,
  vehicleFastag,
  homeWaterPurifier,
  homeAcService,
  homePestControl,
  homeGasCylinder,
  homeChimneyCleaning,
  homeHelpMaid,
  homeHelpCook,
  homeHelpDriver,
  homeHelpNanny,
  homeHelpMilk,
  homeHelpNewspaper,
  homeHelpWaterCan,
  lentMoneyLent,
  lentMoneyBorrowed,
  taxAdvanceTax,
  taxItrDue,
  taxFdMaturity,
  taxInvestmentProof,
].map((t) => templateSchema.parse(t));

export const packs: readonly Pack[] = packSchema
  .array()
  .parse(packsJson)
  .sort((a, b) => a.order - b.order);

const byId = new Map(templates.map((t) => [t.id, t]));

export const getTemplate = (id: string): Template | undefined => byId.get(id);

export const onboardingChips = (): Template[] =>
  templates.filter((t) => t.onboarding?.chip).sort((a, b) => a.onboarding!.order - b.onboarding!.order);
