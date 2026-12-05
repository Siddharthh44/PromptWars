import type { TrustedBrand } from "./types";

/**
 * Curated registry of verified Indian banks, government portals, payment
 * networks, and major platforms. Domains are verified against official
 * directories (RBI Banklinks, IDRBT .bank.in, and NIC IGOD .gov.in).
 */
export const TRUSTED_BRANDS: readonly TrustedBrand[] = [
  {
    id: "sbi",
    displayName: "State Bank of India",
    aliases: [
      "sbi",
      "state bank of india",
      "state bank",
      "onlinesbi",
      "yono sbi",
      "sbi yono",
      "sbi kyc",
    ],
    officialDomains: ["sbi.bank.in", "sbi.co.in", "onlinesbi.sbi"],
    officialUrl: "https://sbi.bank.in",
    category: "Bank",
    safetyFact:
      "SBI never asks you to verify KYC, share an OTP, or enter your PIN through random links.",
  },
  {
    id: "hdfc",
    displayName: "HDFC Bank",
    aliases: ["hdfc", "hdfc bank", "hdfc netbanking", "hdfcbank"],
    officialDomains: ["hdfcbank.com", "hdfc.bank.in"],
    officialUrl: "https://www.hdfcbank.com",
    category: "Bank",
    safetyFact:
      "HDFC Bank handles account updates only on its official hdfcbank.com or hdfc.bank.in websites.",
  },
  {
    id: "icici",
    displayName: "ICICI Bank",
    aliases: ["icici", "icici bank", "imobile", "icicibank"],
    officialDomains: ["icicibank.com", "icici.bank.in"],
    officialUrl: "https://www.icicibank.com",
    category: "Bank",
    safetyFact:
      "ICICI Bank never asks for your OTP, card PIN, or password via unverified web links.",
  },
  {
    id: "axis",
    displayName: "Axis Bank",
    aliases: ["axis bank", "axisbank", "axis netbanking"],
    officialDomains: ["axisbank.com", "axis.bank.in"],
    officialUrl: "https://www.axisbank.com",
    category: "Bank",
    safetyFact:
      "Axis Bank services are hosted only on axisbank.com and axis.bank.in.",
  },
  {
    id: "kotak",
    displayName: "Kotak Mahindra Bank",
    aliases: [
      "kotak",
      "kotak bank",
      "kotak mahindra",
      "kotak mahindra bank",
      "kotak 811",
    ],
    officialDomains: ["kotak.com", "kotak.bank.in"],
    officialUrl: "https://www.kotak.com",
    category: "Bank",
    safetyFact:
      "Kotak Mahindra Bank never requests OTPs or KYC updates through third-party links.",
  },
  {
    id: "pnb",
    displayName: "Punjab National Bank",
    aliases: ["punjab national bank", "pnb", "pnb bank", "pnb one"],
    officialDomains: ["pnbindia.in", "pnb.bank.in"],
    officialUrl: "https://www.pnbindia.in",
    category: "Bank",
    safetyFact:
      "Punjab National Bank operates only on pnbindia.in and pnb.bank.in.",
  },
  {
    id: "bob",
    displayName: "Bank of Baroda",
    aliases: ["bank of baroda", "baroda bank", "bob world"],
    officialDomains: ["bankofbaroda.in", "bankofbaroda.bank.in"],
    officialUrl: "https://www.bankofbaroda.in",
    category: "Bank",
    safetyFact:
      "Bank of Baroda handles online banking only on bankofbaroda.in and bankofbaroda.bank.in.",
  },
  {
    id: "canara",
    displayName: "Canara Bank",
    aliases: ["canara", "canara bank", "canarabank"],
    officialDomains: ["canarabank.com", "canarabank.bank.in"],
    officialUrl: "https://canarabank.com",
    category: "Bank",
    safetyFact:
      "Canara Bank never asks for passwords, PINs, or OTPs on external links.",
  },
  {
    id: "unionbank",
    displayName: "Union Bank of India",
    aliases: ["union bank", "union bank of india", "unionbankofindia"],
    officialDomains: [
      "unionbankofindia.bank.in",
      "unionbankonline.bank.in",
      "unionbankofindia.co.in",
    ],
    officialUrl: "https://www.unionbankofindia.bank.in",
    category: "Bank",
    safetyFact:
      "Union Bank of India official portals run on unionbankofindia.bank.in and unionbankofindia.co.in.",
  },
  {
    id: "indusind",
    displayName: "IndusInd Bank",
    aliases: ["indusind", "indusind bank"],
    officialDomains: ["indusind.com", "indusind.bank.in"],
    officialUrl: "https://www.indusind.com",
    category: "Bank",
    safetyFact:
      "IndusInd Bank only operates on indusind.com and indusind.bank.in.",
  },
  {
    id: "idfcfirst",
    displayName: "IDFC FIRST Bank",
    aliases: ["idfc", "idfc first", "idfc first bank", "idfcfirst"],
    officialDomains: ["idfcfirstbank.com", "idfcfirst.bank.in"],
    officialUrl: "https://www.idfcfirstbank.com",
    category: "Bank",
    safetyFact:
      "IDFC FIRST Bank never asks for your OTP or card PIN through external web pages.",
  },
  {
    id: "yesbank",
    displayName: "Yes Bank",
    aliases: ["yes bank", "yesbank"],
    officialDomains: ["yesbank.in", "yes.bank.in"],
    officialUrl: "https://www.yesbank.in",
    category: "Bank",
    safetyFact:
      "Yes Bank handles official banking only on yesbank.in and yes.bank.in.",
  },
  {
    id: "rbi",
    displayName: "Reserve Bank of India",
    aliases: ["rbi", "reserve bank", "reserve bank of india"],
    officialDomains: ["rbi.org.in"],
    officialUrl: "https://www.rbi.org.in",
    category: "Central Bank / Regulator",
    safetyFact:
      "The RBI never asks individuals to pay fees, fines, or verification charges to release funds.",
  },
  {
    id: "nhai",
    displayName: "NHAI / Rajmargyatra",
    aliases: [
      "nhai",
      "fastag",
      "rajmargyatra",
      "nhai fastag",
      "fastag annual pass",
    ],
    officialDomains: ["nhai.gov.in", "rajmargyatra.nhai.gov.in"],
    officialUrl: "https://rajmargyatra.nhai.gov.in",
    category: "Government / FASTag",
    safetyFact:
      "Official NHAI and Rajmargyatra FASTag services are hosted on nhai.gov.in government websites.",
  },
  {
    id: "indiapost",
    displayName: "India Post",
    aliases: ["india post", "indiapost", "dak sewa", "speed post"],
    officialDomains: ["indiapost.gov.in"],
    officialUrl: "https://www.indiapost.gov.in",
    category: "Courier / Government",
    safetyFact:
      "India Post does not ask for card details or small redelivery fees on third-party websites.",
  },
  {
    id: "incometax",
    displayName: "Income Tax Department",
    aliases: ["income tax", "incometax", "income tax department", "e-filing"],
    officialDomains: ["incometax.gov.in"],
    officialUrl: "https://www.incometax.gov.in",
    category: "Government / Tax",
    safetyFact:
      "Official tax refunds and PAN/ITR e-filing are handled only on incometax.gov.in.",
  },
  {
    id: "uidai",
    displayName: "UIDAI (Aadhaar)",
    aliases: ["uidai", "aadhaar", "myaadhaar"],
    officialDomains: ["uidai.gov.in"],
    officialUrl: "https://uidai.gov.in",
    category: "Government / Identity",
    safetyFact:
      "Official Aadhaar services are hosted strictly under uidai.gov.in.",
  },
  {
    id: "epfo",
    displayName: "EPFO",
    aliases: ["epfo", "epfindia", "provident fund"],
    officialDomains: ["epfindia.gov.in"],
    officialUrl: "https://www.epfindia.gov.in",
    category: "Government / PF",
    safetyFact:
      "EPFO never charges fees through private links to process PF withdrawals or KYC.",
  },
  {
    id: "irctc",
    displayName: "IRCTC",
    aliases: ["irctc", "indian railways"],
    officialDomains: ["irctc.co.in"],
    officialUrl: "https://www.irctc.co.in",
    category: "Government / Railways",
    safetyFact:
      "Official IRCTC railway ticket bookings and refunds only run on irctc.co.in.",
  },
  {
    id: "cybercrime",
    displayName: "National Cyber Crime Portal",
    aliases: ["cybercrime", "cyber crime portal", "national cyber crime"],
    officialDomains: ["cybercrime.gov.in"],
    officialUrl: "https://cybercrime.gov.in",
    category: "Government / Cyber Safety",
    safetyFact:
      "Official cybercrime reports in India are filed only on cybercrime.gov.in or by calling 1930.",
  },
  {
    id: "sancharsaathi",
    displayName: "Sanchar Saathi (DoT)",
    aliases: ["sanchar saathi", "sancharsaathi", "chakshu"],
    officialDomains: ["sancharsaathi.gov.in"],
    officialUrl: "https://sancharsaathi.gov.in",
    category: "Government / Telecom",
    safetyFact:
      "Official DoT SIM-check and Chakshu fraud reporting tools live on sancharsaathi.gov.in.",
  },
  {
    id: "npci",
    displayName: "NPCI",
    aliases: ["npci", "upi", "bhim", "rupay"],
    officialDomains: ["npci.org.in"],
    officialUrl: "https://www.npci.org.in",
    category: "Payments",
    safetyFact:
      "NPCI never asks users to enter a UPI PIN or claim cash rewards on external web pages.",
  },
  {
    id: "paytm",
    displayName: "Paytm",
    aliases: ["paytm"],
    officialDomains: ["paytm.com"],
    officialUrl: "https://paytm.com",
    category: "Payments",
    safetyFact:
      "Paytm never asks you to install remote-access apps or pay to complete KYC.",
  },
  {
    id: "phonepe",
    displayName: "PhonePe",
    aliases: ["phonepe", "phone pe"],
    officialDomains: ["phonepe.com"],
    officialUrl: "https://www.phonepe.com",
    category: "Payments",
    safetyFact:
      "PhonePe never requires entering your UPI PIN to receive money or claim cashback.",
  },
  {
    id: "amazon_in",
    displayName: "Amazon India",
    aliases: ["amazon", "amazon india", "amazon pay", "amazon.in"],
    officialDomains: ["amazon.in"],
    officialUrl: "https://www.amazon.in",
    category: "Shopping",
    safetyFact:
      "Official Amazon India offers and account pages only run on amazon.in.",
  },
  {
    id: "flipkart",
    displayName: "Flipkart",
    aliases: ["flipkart"],
    officialDomains: ["flipkart.com"],
    officialUrl: "https://www.flipkart.com",
    category: "Shopping",
    safetyFact:
      "Official Flipkart orders, offers, and lucky draws only happen on flipkart.com.",
  },
] as const;

export function isOfficialHostForDomain(
  hostname: string,
  officialDomain: string,
): boolean {
  const normalizedHost = hostname.toLowerCase().replace(/\.+$/, "");
  const normalizedOfficial = officialDomain.toLowerCase().replace(/\.+$/, "");
  if (!normalizedHost || !normalizedOfficial) {
    return false;
  }
  return (
    normalizedHost === normalizedOfficial ||
    normalizedHost.endsWith(`.${normalizedOfficial}`)
  );
}

export function matchOfficialBrandByHost(hostname: string): {
  brand: TrustedBrand | null;
  isExact: boolean;
  isSubdomain: boolean;
} {
  const normalizedHost = hostname.toLowerCase().replace(/\.+$/, "");

  for (const brand of TRUSTED_BRANDS) {
    for (const domain of brand.officialDomains) {
      if (normalizedHost === domain) {
        return { brand, isExact: true, isSubdomain: false };
      }
    }
  }

  for (const brand of TRUSTED_BRANDS) {
    for (const domain of brand.officialDomains) {
      if (normalizedHost.endsWith(`.${domain}`)) {
        return { brand, isExact: false, isSubdomain: true };
      }
    }
  }

  return { brand: null, isExact: false, isSubdomain: false };
}

export function findTrustedBrandByName(
  name: string | null | undefined,
): TrustedBrand | null {
  if (!name) return null;
  const cleaned = name.trim().toLowerCase();
  if (!cleaned) return null;

  for (const brand of TRUSTED_BRANDS) {
    if (
      brand.id.toLowerCase() === cleaned ||
      brand.displayName.toLowerCase() === cleaned
    ) {
      return brand;
    }
    for (const alias of brand.aliases) {
      if (alias.toLowerCase() === cleaned) {
        return brand;
      }
    }
  }

  for (const brand of TRUSTED_BRANDS) {
    if (
      cleaned.includes(brand.displayName.toLowerCase()) ||
      brand.aliases.some(
        (alias) => alias.length >= 3 && cleaned.includes(alias.toLowerCase()),
      )
    ) {
      return brand;
    }
  }

  return null;
}
