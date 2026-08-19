/** Reliable predefined dataset of African countries used by SOMA Admin. */
export interface AfricaCountry {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  flag: string;
  dial: string;
}

export const AFRICA_COUNTRIES: AfricaCountry[] = [
  { code: "DZ", name: "Algeria", flag: "🇩🇿", dial: "+213" },
  { code: "AO", name: "Angola", flag: "🇦🇴", dial: "+244" },
  { code: "BJ", name: "Benin", flag: "🇧🇯", dial: "+229" },
  { code: "BW", name: "Botswana", flag: "🇧🇼", dial: "+267" },
  { code: "BF", name: "Burkina Faso", flag: "🇧🇫", dial: "+226" },
  { code: "BI", name: "Burundi", flag: "🇧🇮", dial: "+257" },
  { code: "CV", name: "Cabo Verde", flag: "🇨🇻", dial: "+238" },
  { code: "CM", name: "Cameroon", flag: "🇨🇲", dial: "+237" },
  { code: "CF", name: "Central African Republic", flag: "🇨🇫", dial: "+236" },
  { code: "TD", name: "Chad", flag: "🇹🇩", dial: "+235" },
  { code: "KM", name: "Comoros", flag: "🇰🇲", dial: "+269" },
  { code: "CG", name: "Congo (Republic)", flag: "🇨🇬", dial: "+242" },
  { code: "CD", name: "Congo (DRC)", flag: "🇨🇩", dial: "+243" },
  { code: "CI", name: "Côte d'Ivoire", flag: "🇨🇮", dial: "+225" },
  { code: "DJ", name: "Djibouti", flag: "🇩🇯", dial: "+253" },
  { code: "EG", name: "Egypt", flag: "🇪🇬", dial: "+20" },
  { code: "GQ", name: "Equatorial Guinea", flag: "🇬🇶", dial: "+240" },
  { code: "ER", name: "Eritrea", flag: "🇪🇷", dial: "+291" },
  { code: "SZ", name: "Eswatini", flag: "🇸🇿", dial: "+268" },
  { code: "ET", name: "Ethiopia", flag: "🇪🇹", dial: "+251" },
  { code: "GA", name: "Gabon", flag: "🇬🇦", dial: "+241" },
  { code: "GM", name: "Gambia", flag: "🇬🇲", dial: "+220" },
  { code: "GH", name: "Ghana", flag: "🇬🇭", dial: "+233" },
  { code: "GN", name: "Guinea", flag: "🇬🇳", dial: "+224" },
  { code: "GW", name: "Guinea-Bissau", flag: "🇬🇼", dial: "+245" },
  { code: "KE", name: "Kenya", flag: "🇰🇪", dial: "+254" },
  { code: "LS", name: "Lesotho", flag: "🇱🇸", dial: "+266" },
  { code: "LR", name: "Liberia", flag: "🇱🇷", dial: "+231" },
  { code: "LY", name: "Libya", flag: "🇱🇾", dial: "+218" },
  { code: "MG", name: "Madagascar", flag: "🇲🇬", dial: "+261" },
  { code: "MW", name: "Malawi", flag: "🇲🇼", dial: "+265" },
  { code: "ML", name: "Mali", flag: "🇲🇱", dial: "+223" },
  { code: "MR", name: "Mauritania", flag: "🇲🇷", dial: "+222" },
  { code: "MU", name: "Mauritius", flag: "🇲🇺", dial: "+230" },
  { code: "MA", name: "Morocco", flag: "🇲🇦", dial: "+212" },
  { code: "MZ", name: "Mozambique", flag: "🇲🇿", dial: "+258" },
  { code: "NA", name: "Namibia", flag: "🇳🇦", dial: "+264" },
  { code: "NE", name: "Niger", flag: "🇳🇪", dial: "+227" },
  { code: "NG", name: "Nigeria", flag: "🇳🇬", dial: "+234" },
  { code: "RW", name: "Rwanda", flag: "🇷🇼", dial: "+250" },
  { code: "ST", name: "São Tomé and Príncipe", flag: "🇸🇹", dial: "+239" },
  { code: "SN", name: "Senegal", flag: "🇸🇳", dial: "+221" },
  { code: "SC", name: "Seychelles", flag: "🇸🇨", dial: "+248" },
  { code: "SL", name: "Sierra Leone", flag: "🇸🇱", dial: "+232" },
  { code: "SO", name: "Somalia", flag: "🇸🇴", dial: "+252" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦", dial: "+27" },
  { code: "SS", name: "South Sudan", flag: "🇸🇸", dial: "+211" },
  { code: "SD", name: "Sudan", flag: "🇸🇩", dial: "+249" },
  { code: "TZ", name: "Tanzania", flag: "🇹🇿", dial: "+255" },
  { code: "TG", name: "Togo", flag: "🇹🇬", dial: "+228" },
  { code: "TN", name: "Tunisia", flag: "🇹🇳", dial: "+216" },
  { code: "UG", name: "Uganda", flag: "🇺🇬", dial: "+256" },
  { code: "ZM", name: "Zambia", flag: "🇿🇲", dial: "+260" },
  { code: "ZW", name: "Zimbabwe", flag: "🇿🇼", dial: "+263" },
];

export const findAfricaCountry = (code: string) =>
  AFRICA_COUNTRIES.find((c) => c.code === code.toUpperCase()) ?? null;
