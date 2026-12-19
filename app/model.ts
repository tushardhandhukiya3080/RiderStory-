export const statuses = [
  "New Lead",
  "Contacted",
  "Interested",
  "Quote Shared",
  "Follow-up Required",
  "Booking Requested",
  "Converted",
  "Not Interested",
  "Closed",
];
export const bookingStates = [
  "Pending",
  "Confirmed",
  "Active",
  "Completed",
  "Cancelled",
  "Declined",
];
export const channels = ["Call", "WhatsApp", "Email", "SMS"];
export const sources = [
  "Welcome Popup",
  "Vehicle Quote",
  "Contact",
  "Hosting",
  "Booking",
  "Correction",
  "Deletion",
];
export const events = [
  "homepage",
  "landing",
  "location_selected",
  "dates_selected",
  "vehicle_search",
  "vehicle_detail",
  "selected_vehicle",
  "booking_start",
  "auth_start",
  "registered",
  "login",
  "request_quote",
  "booking_request",
  "whatsapp_click",
  "phone_click",
  "hosting_enquiry",
  "lead_submitted",
];
export const defaultOffer = {
  enabled: true,
  title: "Planning Your Next Drive?",
  copy: "Share your details and get a personalised rental quote from our team.",
};
export type Customer = {
  id: string;
  name: string;
  mobile: string;
  email: string;
  city: string;
  saved: string[];
  marketing: string[];
  status: string;
  verified: boolean;
  email_verified: boolean;
};
export type Rental = {
  id: string;
  car: string;
  trip: import("./trip").Trip;
  minutes: number;
  amount?: string;
  created: string;
  updated: string;
  submitted?: string;
  status: string;
  customer: string;
  step: string;
};
export const days = [
  "dashboard",
  "bookings",
  "saved-cars",
  "profile",
  "support",
];
export const dashboardNames = [
  "Dashboard",
  "My Bookings",
  "Saved Cars",
  "My Profile",
  "Help & Support",
];
export const titleFor = (k: string) =>
  !days.includes(k)
    ? "/"
    : k === "dashboard"
      ? "/dashboard/"
      : "/dashboard/" + k + "/";
export const formatDate = (v?: string) =>
  v
    ? new Date(v).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
export const rupees = (n: string) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });
